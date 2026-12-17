import {
  lightAccentColor,
  outletDetailsText,
  outletReadingsText,
} from "./favorite-controls-data.js";
import type { ObzorGroupingHass } from "./device-sections.js";
import { getObzorLocale } from "./localization.js";
import "./favorite-controls.js";

interface FavoriteCardHass extends ObzorGroupingHass {
  language: string;
  locale?: unknown;
  callService(
    domain: string,
    service: string,
    serviceData: Record<string, unknown>
  ): Promise<unknown>;
}

interface FavoriteEntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

interface FavoriteCardConfig {
  type?: string;
  entity?: string;
  grid_options?: Record<string, unknown>;
}

interface EntityPicker extends HTMLElement {
  value?: string;
  label?: string;
  hass?: FavoriteCardHass;
}

interface FavoriteCardElement extends HTMLElement {
  hass?: FavoriteCardHass;
  setConfig(config: FavoriteCardConfig): void;
  getGridOptions(): Record<string, unknown>;
}

function entityName(state: FavoriteEntityState): string {
  return String(state.attributes.friendly_name ?? state.entity_id);
}

function stateText(state: FavoriteEntityState, hass: FavoriteCardHass): string {
  const locale = getObzorLocale(hass.language);
  if (state.state === "on") {
    const brightness = Number(state.attributes.brightness);
    if (state.entity_id.startsWith("light.") && Number.isFinite(brightness)) {
      return `${Math.round((brightness * 100) / 255)}%`;
    }
    return locale.enabled;
  }
  if (state.state === "off") return locale.disabled;
  if (state.state === "unavailable") return locale.unavailable;
  if (state.state === "unknown") return locale.unknown;
  return state.state;
}

function lightDetailsText(
  state: FavoriteEntityState,
  hass: FavoriteCardHass,
  entityId: string
): string {
  return [
    stateText(state, hass),
    outletReadingsText(hass, entityId),
  ]
    .filter(Boolean)
    .join(" · ");
}

function fireMoreInfo(element: HTMLElement, entityId: string): void {
  element.dispatchEvent(
    new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    })
  );
}

abstract class ObzorPlusEntityCard extends HTMLElement implements FavoriteCardElement {
  protected _config?: FavoriteCardConfig;
  protected _hass?: FavoriteCardHass;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  setConfig(config: FavoriteCardConfig): void {
    this._config = config;
    this._render();
  }

  set hass(hass: FavoriteCardHass) {
    this._hass = hass;
    this._render();
  }

  getGridOptions(): Record<string, unknown> {
    return this._config?.grid_options ?? {
      columns: 7,
      rows: "auto",
      min_columns: 7,
    };
  }

  protected get entityId(): string | undefined {
    return this._config?.entity;
  }

  protected get state(): FavoriteEntityState | undefined {
    return this.entityId ? this._hass?.states[this.entityId] : undefined;
  }

  protected renderHeader(
    iconElement: HTMLElement,
    name: string,
    subtitle: string
  ): void {
    const root = this.shadowRoot!;
    root.innerHTML = `
      <style>
        :host{display:block;min-width:0;color:var(--primary-text-color)}
        ha-card{height:100%;box-sizing:border-box;padding:12px;background:var(--card-background-color);border-radius:var(--ha-card-border-radius,12px);box-shadow:var(--ha-card-box-shadow,0 2px 4px #0002)}
        .header{display:flex;align-items:center;gap:12px;min-width:0}
        .icon-bubble{appearance:none;display:grid;place-items:center;flex:none;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:var(--secondary-background-color);color:var(--state-icon-color, var(--secondary-text-color));cursor:pointer}
        .icon-bubble:has(ha-state-icon){background:color-mix(in srgb,var(--obzor-icon-accent,var(--secondary-background-color)) 16%,var(--card-background-color));color:var(--obzor-icon-accent,var(--state-icon-color,var(--secondary-text-color)))}
        .icon-bubble ha-state-icon{--mdc-icon-size:22px}
        .icon-bubble:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
        .icon-bubble:disabled{cursor:default}
        .info{display:flex;flex-direction:column;justify-content:center;min-width:0;flex:1;line-height:20px}
        .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--ha-font-size-m,16px);font-weight:var(--ha-font-weight-medium,500)}
        .subtitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--secondary-text-color);font-size:var(--ha-font-size-s,14px)}
        .more-info{display:contents;color:inherit;text-align:left;font:inherit;cursor:pointer}
        .more-info:focus-visible{outline:2px solid var(--primary-color);outline-offset:3px;border-radius:8px}
      </style>
      <ha-card><div class="header"><button class="icon-bubble" type="button"></button><button class="more-info" type="button"><span class="info"><span class="name"></span><span class="subtitle"></span></span></button></div></ha-card>`;
    const iconButton = root.querySelector<HTMLButtonElement>(".icon-bubble");
    iconButton?.replaceChildren(iconElement);
    iconButton?.addEventListener("click", (event) => {
      event.stopPropagation();
      const entityId = this.entityId;
      const hass = this._hass;
      if (!hass || !entityId) return;
      const domain = entityId.split(".", 1)[0];
      if (domain !== "light" && domain !== "switch") return;
      void hass
        .callService(domain, "toggle", { entity_id: entityId })
        .catch((error) =>
          console.error("Unable to toggle favorite entity", error)
        );
    });
    const nameElement = root.querySelector<HTMLElement>(".name");
    const subtitleElement = root.querySelector<HTMLElement>(".subtitle");
    if (nameElement) nameElement.textContent = name;
    if (subtitleElement) subtitleElement.textContent = subtitle;
    root.querySelector(".more-info")?.addEventListener("click", () => {
      if (this.entityId) fireMoreInfo(this, this.entityId);
    });
  }

  protected updateIconButton(
    state: FavoriteEntityState,
    hass: FavoriteCardHass
  ): void {
    const button =
      this.shadowRoot?.querySelector<HTMLButtonElement>(".icon-bubble");
    if (!button) return;
    const locale = getObzorLocale(hass.language);
    const action =
      state.state === "on" ? locale.turnEntityOff : locale.turnEntityOn;
    const label = `${action} ${entityName(state)}`;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.disabled = ["unavailable", "unknown"].includes(state.state);
  }

  protected createStateIcon(state: FavoriteEntityState): HTMLElement {
    const icon = document.createElement("ha-state-icon") as HTMLElement & {
      stateObj?: FavoriteEntityState;
    };
    icon.stateObj = state;
    return icon;
  }

  protected abstract _render(): void;
}

class ObzorPlusLightCard extends ObzorPlusEntityCard {
  private _previewAccent?: string;

  static getStubConfig(hass?: FavoriteCardHass): FavoriteCardConfig {
    return { entity: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("light.")) ?? "" };
  }

  static getConfigElement(): HTMLElement {
    return document.createElement("obzor-plus-light-card-editor");
  }

  protected _render(): void {
    const state = this.state;
    const hass = this._hass;
    const entityId = this.entityId;
    if (!this.shadowRoot || !state || !hass || !entityId) return;
    let card = this.shadowRoot.querySelector("ha-card");
    if (!card) {
      this.renderHeader(
        this.createStateIcon(state),
        entityName(state),
        lightDetailsText(state, hass, entityId)
      );
      card = this.shadowRoot.querySelector("ha-card");
    } else {
      const icon = this.shadowRoot.querySelector("ha-state-icon") as HTMLElement & {
        stateObj?: FavoriteEntityState;
      } | null;
      if (icon) icon.stateObj = state;
      const name = this.shadowRoot.querySelector<HTMLElement>(".name");
      const subtitle = this.shadowRoot.querySelector<HTMLElement>(".subtitle");
      if (name) name.textContent = entityName(state);
      if (subtitle) subtitle.textContent = lightDetailsText(state, hass, entityId);
    }
    this.updateIconButton(state, hass);
    let controls = this.shadowRoot.querySelector(".light-controls") as (HTMLElement & {
      hass?: FavoriteCardHass;
      context?: { entity_id: string };
      setConfig?: (config: Record<string, unknown>) => void;
    }) | null;
    if (!controls) {
      controls = document.createElement("obzor-plus-light-mode-feature") as HTMLElement & {
        hass?: FavoriteCardHass;
        context?: { entity_id: string };
        setConfig?: (config: Record<string, unknown>) => void;
      };
      controls.className = "light-controls";
      controls.setConfig?.({});
      controls.context = { entity_id: entityId };
      controls.addEventListener(
        "light-control-accent-preview",
        (event: Event) => {
          const detail = (
            event as CustomEvent<{ entityId: string; accent?: string }>
          ).detail;
          if (detail.entityId !== this.entityId) return;
          this._previewAccent = detail.accent;
          const previewAccent =
            this._previewAccent ??
            (this.state?.state === "on" && this._hass && this.entityId
              ? lightAccentColor(this._hass, this.entityId)
              : undefined);
          const style = previewAccent
            ? `--obzor-accent:${previewAccent};--obzor-icon-accent:${previewAccent};--feature-color:${previewAccent};--tile-color:${previewAccent}`
            : "";
          if (style) {
            this.shadowRoot?.host.setAttribute("style", style);
            this.shadowRoot?.querySelector("ha-card")?.setAttribute("style", style);
          } else {
            this.shadowRoot?.host.removeAttribute("style");
            this.shadowRoot?.querySelector("ha-card")?.removeAttribute("style");
          }
        }
      );
      card?.append(controls);
    }
    controls.hass = hass;
    const accent =
      this._previewAccent ??
      (state.state === "on" ? lightAccentColor(hass, entityId) : undefined);
    if (accent) {
      this.shadowRoot.host.setAttribute("style", `--obzor-accent:${accent};--obzor-icon-accent:${accent};--feature-color:${accent};--tile-color:${accent}`);
      card?.setAttribute("style", `--obzor-accent:${accent};--obzor-icon-accent:${accent};--feature-color:${accent};--tile-color:${accent}`);
    } else {
      this.shadowRoot.host.removeAttribute("style");
      card?.removeAttribute("style");
    }
    if (!this.shadowRoot.querySelector(".controls-style")) {
      const style = document.createElement("style");
      style.className = "controls-style";
      style.textContent = ".light-controls{display:block;margin-top:12px;--feature-color:var(--obzor-accent,var(--primary-color));--tile-color:var(--obzor-accent,var(--primary-color))}";
      this.shadowRoot.append(style);
    }
  }
}

class ObzorPlusOutletCard extends ObzorPlusEntityCard {
  static getStubConfig(hass?: FavoriteCardHass): FavoriteCardConfig {
    return { entity: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("switch.")) ?? "" };
  }

  static getConfigElement(): HTMLElement {
    return document.createElement("obzor-plus-outlet-card-editor");
  }

  protected _render(): void {
    const state = this.state;
    const hass = this._hass;
    const entityId = this.entityId;
    if (!this.shadowRoot || !state || !hass || !entityId) return;
    if (!this.shadowRoot.querySelector("ha-card")) {
      const stateIcon = this.createStateIcon(state) as HTMLElement & { icon?: string };
      stateIcon.icon = String(state.attributes.icon ?? "mdi:power-socket-eu");
      this.renderHeader(stateIcon, entityName(state), outletDetailsText(hass, entityId));
    } else {
      const icon = this.shadowRoot.querySelector("ha-state-icon") as HTMLElement & {
        stateObj?: FavoriteEntityState;
        icon?: string;
      } | null;
      if (icon) {
        icon.stateObj = state;
        icon.icon = String(state.attributes.icon ?? "mdi:power-socket-eu");
      }
      const name = this.shadowRoot.querySelector<HTMLElement>(".name");
      const subtitle = this.shadowRoot.querySelector<HTMLElement>(".subtitle");
      if (name) name.textContent = entityName(state);
      if (subtitle) subtitle.textContent = outletDetailsText(hass, entityId);
    }
    this.updateIconButton(state, hass);
    const accent = state.state === "on" ? "var(--warning-color, #ffb900)" : "var(--secondary-text-color)";
    const accentStyle = `--obzor-icon-accent:${accent}`;
    this.shadowRoot.host.setAttribute("style", accentStyle);
    this.shadowRoot.querySelector("ha-card")?.setAttribute("style", accentStyle);
    let toggle = this.shadowRoot.querySelector(".outlet-control") as (HTMLElement & {
      checked: boolean;
      disabled: boolean;
      label: string;
    }) | null;
    if (!toggle) {
      const controlRow = document.createElement("div");
      controlRow.className = "outlet-control-row";
      toggle = document.createElement("ha-control-switch") as HTMLElement & {
        checked: boolean;
        disabled: boolean;
        label: string;
      };
      toggle.className = "outlet-control";
      for (const slot of ["icon-on", "icon-off"]) {
        const icon = document.createElement("ha-icon");
        icon.setAttribute("icon", "mdi:power");
        icon.slot = slot;
        toggle.append(icon);
      }
      toggle.addEventListener("change", (event) => {
        event.stopPropagation();
        if (!this._hass || !this.entityId) return;
        void this._hass.callService("switch", toggle!.checked ? "turn_on" : "turn_off", {
          entity_id: this.entityId,
        }).catch((error) => console.error("Unable to control favorite outlet", error));
      });
      controlRow.append(toggle);
      this.shadowRoot.querySelector("ha-card")?.append(controlRow);
    }
    toggle.checked = state.state === "on";
    toggle.disabled = ["unavailable", "unknown"].includes(state.state);
    const locale = getObzorLocale(hass.language);
    toggle.label = state.state === "on" ? locale.turnOutletOff : locale.turnOutletOn;
    if (!this.shadowRoot.querySelector(".outlet-style")) {
      const style = document.createElement("style");
      style.className = "outlet-style";
      style.textContent = ".outlet-control-row{margin-top:12px;width:100%}.outlet-control{display:block;width:100%;height:42px;--control-switch-on-color:var(--warning-color,#ffb900);--control-switch-off-color:var(--disabled-color)}.more-info{min-width:0}";
      this.shadowRoot.append(style);
    }
  }
}

abstract class ObzorPlusCardEditor extends HTMLElement {
  protected _hass?: FavoriteCardHass;
  protected _config?: FavoriteCardConfig;
  protected abstract readonly domain: "light" | "switch";
  protected abstract readonly labelKey: "lightCardEntity" | "outletCardEntity";

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  setConfig(config: FavoriteCardConfig): void {
    this._config = config;
    this._render();
  }

  set hass(hass: FavoriteCardHass) {
    this._hass = hass;
    this._render();
  }

  private _render(): void {
    if (!this.shadowRoot || !this._hass) return;
    const locale = getObzorLocale(this._hass.language);
    const updateEntity = (entity?: string): void => {
      this.dispatchEvent(
        new CustomEvent("config-changed", {
          detail: { config: { ...this._config, entity } },
          bubbles: true,
          composed: true,
        })
      );
    };

    if (customElements.get("ha-entity-picker")) {
      const picker = document.createElement("ha-entity-picker") as EntityPicker;
      picker.setAttribute("include-domains", JSON.stringify([this.domain]));
      picker.label = locale[this.labelKey];
      picker.value = this._config?.entity;
      picker.hass = this._hass;
      picker.addEventListener("value-changed", (event) => {
        updateEntity((event as CustomEvent<{ value?: string }>).detail.value);
      });
      this.shadowRoot.replaceChildren(picker);
      return;
    }

    const picker = document.createElement("select");
    picker.setAttribute("aria-label", locale[this.labelKey]);
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = locale.selectEntity;
    picker.append(placeholder);
    for (const [entityId, state] of Object.entries(this._hass.states)) {
      if (!entityId.startsWith(`${this.domain}.`)) continue;
      const option = document.createElement("option");
      option.value = entityId;
      option.textContent = String(state.attributes.friendly_name ?? entityId);
      option.selected = entityId === this._config?.entity;
      picker.append(option);
    }
    picker.addEventListener("change", () => updateEntity(picker.value || undefined));
    const style = document.createElement("style");
    style.textContent = ":host{display:block}select{box-sizing:border-box;width:100%;min-height:48px;padding:0 12px;border:0;border-bottom:1px solid var(--primary-text-color);border-radius:4px 4px 0 0;background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit}select:focus{outline:2px solid var(--primary-color);outline-offset:2px}";
    this.shadowRoot.replaceChildren(style, picker);
  }
}

class ObzorPlusLightCardEditor extends ObzorPlusCardEditor {
  protected readonly domain = "light" as const;
  protected readonly labelKey = "lightCardEntity" as const;
}

class ObzorPlusOutletCardEditor extends ObzorPlusCardEditor {
  protected readonly domain = "switch" as const;
  protected readonly labelKey = "outletCardEntity" as const;
}

interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
}

interface CustomCardsWindow extends Window {
  customCards?: CustomCardEntry[];
}

const cardsWindow = window as CustomCardsWindow;
const pickerLocale = getObzorLocale(document.documentElement.lang || "en");

if (!customElements.get("obzor-plus-light-card")) {
  customElements.define("obzor-plus-light-card", ObzorPlusLightCard);
}
if (!customElements.get("obzor-plus-outlet-card")) {
  customElements.define("obzor-plus-outlet-card", ObzorPlusOutletCard);
}
if (!customElements.get("obzor-plus-light-card-editor")) {
  customElements.define("obzor-plus-light-card-editor", ObzorPlusLightCardEditor);
}
if (!customElements.get("obzor-plus-outlet-card-editor")) {
  customElements.define("obzor-plus-outlet-card-editor", ObzorPlusOutletCardEditor);
}

cardsWindow.customCards ??= [];
for (const card of [
  {
    type: "obzor-plus-light-card",
    name: pickerLocale.lightCardName,
    description: pickerLocale.lightCardDescription,
  },
  {
    type: "obzor-plus-outlet-card",
    name: pickerLocale.outletCardName,
    description: pickerLocale.outletCardDescription,
  },
]) {
  if (!cardsWindow.customCards.some((entry) => entry.type === card.type)) {
    cardsWindow.customCards.push(card);
  }
}
