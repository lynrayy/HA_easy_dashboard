import { currentLightHsColor, getLightModeGroups, lightControlPreviewAccent, lightControlTargetMatchesState, nextLightControlMode, rememberLightHue, } from "./favorite-controls-data.js?v=aaaf19a80109e0fe";
import { serializeLightServiceCall } from "./light-service-queue.js?v=aaaf19a80109e0fe";
import { getObzorLocale } from "./localization.js?v=aaaf19a80109e0fe";
const LIGHT_MODE_BY_ENTITY = new Map();
function modeLabel(mode, locale) {
    switch (mode) {
        case "brightness":
            return locale.brightness;
        case "color_temp":
            return locale.colorTemperature;
        case "hue":
            return locale.color;
        case "saturation":
            return locale.saturation;
    }
}
function modeIcon(mode) {
    switch (mode) {
        case "brightness":
            return "mdi:brightness-6";
        case "color_temp":
            return "mdi:thermometer";
        case "hue":
            return "mdi:palette";
        case "saturation":
            return "mdi:gradient-horizontal";
    }
}
class ObzorPlusLightModeFeature extends HTMLElement {
    _hass;
    _context;
    _config;
    _isDragging = false;
    _lastServiceSignature;
    _serviceQueue = Promise.resolve();
    _pendingServiceCount = 0;
    _optimisticTarget;
    constructor() {
        super();
        this.attachShadow({ mode: "open" });
    }
    setConfig(config) {
        this._config = config;
        this._render();
    }
    set hass(hass) {
        this._hass = hass;
        this._reconcileOptimisticTarget();
        if (this._isDragging || this._pendingServiceCount > 0)
            return;
        this._render();
    }
    set context(context) {
        if (context.entity_id !== this._context?.entity_id) {
            this._clearOptimisticTarget(this._context?.entity_id);
        }
        this._context = context;
        this._render();
    }
    _render() {
        const root = this.shadowRoot;
        const entityId = this._context?.entity_id;
        const stateObj = entityId ? this._hass?.states[entityId] : undefined;
        if (!root || !this._hass || !entityId || !stateObj || !this._config)
            return;
        const groups = getLightModeGroups(stateObj.attributes);
        const modes = [...groups.white, ...groups.rgb];
        if (!modes.length) {
            root.replaceChildren();
            return;
        }
        let selection = LIGHT_MODE_BY_ENTITY.get(entityId);
        if (!selection || !modes.includes(selection.active)) {
            selection = {
                active: groups.white[0] ?? groups.rgb[0],
                white: groups.white[0] ?? "brightness",
                rgb: groups.rgb[0] ?? "hue",
            };
            LIGHT_MODE_BY_ENTITY.set(entityId, selection);
        }
        if (!groups.white.includes(selection.white))
            selection.white = groups.white[0] ?? "brightness";
        if (!groups.rgb.includes(selection.rgb))
            selection.rgb = groups.rgb[0] ?? "hue";
        if (!modes.includes(selection.active))
            selection.active = modes[0];
        const mode = selection.active;
        const locale = getObzorLocale(this._hass.language);
        const [hue, saturation] = currentLightHsColor(entityId, stateObj.attributes);
        const attributes = stateObj.attributes;
        const minKelvin = Number(attributes.min_color_temp_kelvin) || 2000;
        const maxKelvin = Number(attributes.max_color_temp_kelvin) || 6500;
        const optimisticTarget = this._optimisticTarget?.entityId === entityId &&
            this._optimisticTarget.target.mode === mode
            ? this._optimisticTarget.target
            : undefined;
        const slider = document.createElement("ha-control-slider");
        slider.mode = mode === "brightness" ? "start" : "cursor";
        slider.min = mode === "brightness" ? 1 : mode === "color_temp" ? minKelvin : 0;
        slider.max =
            mode === "brightness"
                ? 100
                : mode === "color_temp"
                    ? maxKelvin
                    : mode === "hue"
                        ? 360
                        : 100;
        slider.value =
            mode === "brightness"
                ? optimisticTarget
                    ? optimisticTarget.value
                    : typeof attributes.brightness === "number"
                        ? Math.max(1, Math.round((attributes.brightness * 100) / 255))
                        : undefined
                : mode === "color_temp"
                    ? optimisticTarget
                        ? optimisticTarget.value
                        : Number(attributes.color_temp_kelvin) ||
                            Math.round((minKelvin + maxKelvin) / 2)
                    : mode === "hue"
                        ? optimisticTarget
                            ? optimisticTarget.value
                            : hue
                        : optimisticTarget
                            ? optimisticTarget.value
                            : saturation;
        slider.label = modeLabel(mode, locale);
        slider.unit =
            mode === "brightness" || mode === "saturation"
                ? "%"
                : mode === "color_temp"
                    ? "K"
                    : "°";
        slider.disabled = stateObj.state === "unavailable";
        slider.showHandle = stateObj.state !== "off";
        slider.locale = this._hass.locale;
        if (mode === "hue")
            slider.unit = String.fromCharCode(176);
        if (mode === "brightness") {
            slider.style.setProperty("--control-slider-color", "var(--feature-color, var(--tile-color, var(--primary-color)))");
            slider.style.setProperty("--control-slider-background", "color-mix(in srgb, var(--control-slider-color) 20%, var(--card-background-color))");
            slider.style.setProperty("--control-slider-background-opacity", "1");
        }
        const gradient = mode === "color_temp"
            ? "linear-gradient(90deg, #ff9a3c, #fff1d6, #c7e8ff)"
            : mode === "hue"
                ? "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)"
                : mode === "saturation"
                    ? `linear-gradient(90deg, hsl(${hue} 100% 100%), hsl(${hue} 100% 50%))`
                    : undefined;
        if (gradient) {
            slider.style.setProperty("--control-slider-background", gradient);
            slider.style.setProperty("--control-slider-background-opacity", "1");
        }
        slider.addEventListener("slider-moved", (event) => this._sliderMoved(event, mode, entityId, hue, saturation));
        slider.addEventListener("value-changed", (event) => this._valueChanged(event, mode, entityId, hue, saturation));
        const buttonGroups = [
            ...(groups.white.length > 0 ? ["white"] : []),
            ...(groups.rgb.length > 0 ? ["rgb"] : []),
        ];
        const buttonMarkup = buttonGroups
            .map((group) => {
            const selected = selection[group];
            const next = nextLightControlMode(group, selected, groups);
            const groupLabel = group === "white" ? locale.whiteLightMode : locale.rgbLightMode;
            const label = `${groupLabel}: ${modeLabel(next, locale)}`;
            return `<button class="mode-button" type="button" data-group="${group}" aria-label="${label}" title="${label}"><ha-icon icon="${modeIcon(next)}"></ha-icon></button>`;
        })
            .join("");
        root.innerHTML = `<style>:host{display:block;width:100%;pointer-events:auto}.row{display:grid;grid-template-columns:minmax(0,1fr) repeat(${buttonGroups.length},42px);gap:10px;align-items:center;width:100%}.slider{min-width:0}.mode-button{display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-radius:var(--feature-border-radius,12px);background:var(--secondary-background-color);color:var(--primary-text-color);cursor:pointer}.mode-button:hover{filter:brightness(.96)}.mode-button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}.mode-button ha-icon{--mdc-icon-size:22px}</style><div class="row"><div class="slider"></div>${buttonMarkup}</div>`;
        root.querySelector(".slider")?.replaceChildren(slider);
        root.querySelectorAll(".mode-button").forEach((button) => {
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                const group = button.dataset.group;
                const next = nextLightControlMode(group, selection[group], groups);
                selection[group] = next;
                selection.active = next;
                this._render();
            });
        });
    }
    _valueChanged(event, mode, entityId, hue, saturation) {
        event.stopPropagation();
        this._isDragging = false;
        const value = Number(event.detail.value);
        if (!Number.isFinite(value)) {
            if (this._pendingServiceCount === 0)
                this._render();
            return;
        }
        this._setOptimisticTarget(mode, entityId, value, hue, saturation);
        const serviceData = this._serviceData(mode, entityId, value, hue, saturation);
        if (JSON.stringify(serviceData) !== this._lastServiceSignature) {
            this._sendService(serviceData);
        }
        else {
            this._reconcileOptimisticTarget();
        }
    }
    _sliderMoved(event, mode, entityId, hue, saturation) {
        event.stopPropagation();
        const value = event.detail.value;
        if (typeof value !== "number" || !Number.isFinite(value)) {
            this._isDragging = false;
            return;
        }
        this._isDragging = true;
        if (mode === "hue")
            rememberLightHue(entityId, value);
        this._setOptimisticTarget(mode, entityId, value, hue, saturation);
    }
    _serviceData(mode, entityId, value, hue, saturation) {
        const serviceData = { entity_id: entityId };
        if (mode === "brightness")
            serviceData.brightness_pct = value;
        else if (mode === "color_temp")
            serviceData.color_temp_kelvin = value;
        else
            serviceData.hs_color = mode === "hue" ? [value, saturation] : [hue, value];
        return serviceData;
    }
    _sendService(serviceData) {
        const hass = this._hass;
        if (!hass)
            return;
        this._lastServiceSignature = JSON.stringify(serviceData);
        this._pendingServiceCount += 1;
        this._serviceQueue = serializeLightServiceCall(this._serviceQueue, () => hass.callService("light", "turn_on", serviceData), (error) => {
            console.error("Unable to control favorite light", error);
            if (this._optimisticTarget?.signature ===
                JSON.stringify(serviceData)) {
                this._lastServiceSignature = undefined;
                this._clearOptimisticTarget(this._optimisticTarget.entityId);
            }
        }).finally(() => {
            this._pendingServiceCount -= 1;
            if (this._pendingServiceCount === 0 && !this._isDragging) {
                this._render();
            }
        });
    }
    _setOptimisticTarget(mode, entityId, value, hue, saturation) {
        const target = { mode, value, hue, saturation };
        const serviceData = this._serviceData(mode, entityId, value, hue, saturation);
        this._optimisticTarget = {
            entityId,
            target,
            signature: JSON.stringify(serviceData),
        };
        this._dispatchAccentPreview(entityId, lightControlPreviewAccent(target, this._hass?.states[entityId]?.attributes ?? {}));
    }
    _reconcileOptimisticTarget() {
        const pending = this._optimisticTarget;
        if (!pending)
            return;
        const stateObj = this._hass?.states[pending.entityId];
        if (stateObj?.state === "unavailable" ||
            (stateObj &&
                lightControlTargetMatchesState(pending.entityId, pending.target, stateObj.attributes))) {
            this._clearOptimisticTarget(pending.entityId);
        }
    }
    _clearOptimisticTarget(entityId) {
        if (!this._optimisticTarget)
            return;
        const targetEntityId = this._optimisticTarget.entityId;
        this._optimisticTarget = undefined;
        if (entityId)
            this._dispatchAccentPreview(entityId, undefined);
        else
            this._dispatchAccentPreview(targetEntityId, undefined);
    }
    _dispatchAccentPreview(entityId, accent) {
        this.dispatchEvent(new CustomEvent("light-control-accent-preview", {
            detail: { entityId, accent },
            bubbles: true,
            composed: true,
        }));
    }
}
if (!customElements.get("obzor-plus-light-mode-feature")) {
    customElements.define("obzor-plus-light-mode-feature", ObzorPlusLightModeFeature);
}
