import { getObzorLocale } from "./localization.js?v=aaaf19a80109e0fe";
import { normalizeAreaSettings, } from "./settings.js?v=aaaf19a80109e0fe";
class ObzorPlusDashboardEditor extends HTMLElement {
    _config = {};
    _hass;
    setConfig(config) {
        this._config = config;
        this._render();
    }
    set hass(hass) {
        this._hass = hass;
        this._render();
    }
    _render() {
        if (!this._hass)
            return;
        const hass = this._hass;
        const locale = getObzorLocale(hass.language);
        const areaOptions = this._config.area_options && typeof this._config.area_options === "object"
            ? this._config.area_options
            : {};
        const areas = Object.values(hass.areas ?? {}).sort((a, b) => a.name.localeCompare(b.name));
        const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
        root.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color)}
        .editor{display:grid;gap:16px}
        .area{border:1px solid var(--divider-color);border-radius:12px;padding:12px}
        .area h3{margin:0 0 10px}
        .row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px}
        input[type="text"]{width:min(260px,55vw);padding:7px 9px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color)}
      </style>
      <div class="editor">
        ${areas.map((area) => this._renderArea(area, areaOptions[area.area_id], locale)).join("")}
      </div>`;
        root.querySelectorAll("details.area").forEach((details) => {
            details.querySelectorAll("input,textarea").forEach((input) => input.addEventListener("change", () => this._save()));
            const picker = details.querySelector(".area-type-picker");
            if (picker) {
                const areaId = details.dataset.area;
                const value = areaId
                    ? normalizeAreaSettings(areaOptions[areaId]).hide_types
                    : [];
                picker.hass = hass;
                picker.label = locale.hideTypes;
                picker.value = [...value];
                picker.addEventListener("value-changed", () => this._save());
            }
        });
    }
    _renderArea(area, raw, locale) {
        const settings = normalizeAreaSettings(raw);
        const sectionKeys = [
            ["main", locale.main],
            ["lighting", locale.lighting],
            ["sockets", locale.sockets],
            ["mobile", locale.mobile],
            ["automations", locale.automations],
            ["other", locale.other],
        ];
        return `
      <details class="area" data-area="${area.area_id}">
        <summary><strong>${area.name}</strong></summary>
        <div class="row">
          <span>${locale.applyIndividualSettings}</span>
          <input data-setting="apply_individual" type="checkbox" ${settings.apply_individual ? "checked" : ""}>
        </div>
        <div class="row">
          <span>${locale.hideIfEmpty}</span>
          <input data-setting="hide_empty_sections" type="checkbox" ${settings.hide_empty_sections ? "checked" : ""}>
        </div>
        <div class="row">
          <span>${locale.minimizeCards}</span>
          <input data-setting="main_minimize_cards" type="checkbox" ${settings.main_minimize_cards ? "checked" : ""}>
        </div>
        ${sectionKeys.map(([key, title]) => `
          <div class="row">
            <span>${title}</span>
            <input data-section="${key}" type="checkbox" ${settings.sections[key] !== false ? "checked" : ""}>
            <input class="section-name" data-name="${key}" type="text" placeholder="${locale.name}" value="${(settings.section_names[key] ?? "").replaceAll('"', "&quot;")}">
          </div>
        `).join("")}
        <div class="row">
          <obzor-plus-entity-type-picker class="area-type-picker" data-setting="hide_types"></obzor-plus-entity-type-picker>
        </div>
      </details>`;
    }
    _save() {
        const root = this.shadowRoot;
        if (!root)
            return;
        const areaOptions = {};
        root.querySelectorAll("details.area").forEach((details) => {
            const areaId = details.dataset.area;
            if (!areaId)
                return;
            const settings = normalizeAreaSettings(this._readAreaSettings(details));
            areaOptions[areaId] = settings;
        });
        this._config = { ...this._config, area_options: areaOptions };
        this.dispatchEvent(new CustomEvent("config-changed", {
            detail: { config: this._config },
        }));
    }
    _readAreaSettings(details) {
        const checked = (selector) => details.querySelector(selector)?.checked === true;
        const sections = {};
        details.querySelectorAll("input[data-section]").forEach((input) => {
            if (input.dataset.section)
                sections[input.dataset.section] = input.checked;
        });
        const sectionNames = {};
        details.querySelectorAll("input[data-name]").forEach((input) => {
            if (input.dataset.name && input.value.trim()) {
                sectionNames[input.dataset.name] = input.value.trim();
            }
        });
        const hideTypes = details.querySelector(".area-type-picker")?.value ?? [];
        return {
            apply_individual: checked("input[data-setting='apply_individual']"),
            hide_empty_sections: checked("input[data-setting='hide_empty_sections']"),
            main_minimize_cards: checked("input[data-setting='main_minimize_cards']"),
            sections,
            section_names: sectionNames,
            hide_types: hideTypes,
        };
    }
}
customElements.define("obzor-plus-dashboard-editor", ObzorPlusDashboardEditor);
