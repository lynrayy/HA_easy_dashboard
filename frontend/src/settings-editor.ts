import { getObzorLocale } from "./localization.js";
import {
  normalizeAreaSettings,
  type ObzorAreaSettings,
  type ObzorSectionKey,
} from "./settings.js";

interface EditorHass {
  language: string;
  localize: (key: string) => string;
  loadBackendTranslation?: (
    category: "title" | "entity_component",
    integrations?: string | string[]
  ) => Promise<(key: string) => string>;
  states: Record<string, { entity_id: string; attributes: Record<string, unknown> }>;
  areas?: Record<string, { area_id: string; name: string }>;
}

interface EntityTypePicker extends HTMLElement {
  hass?: EditorHass;
  label?: string;
  value?: string[];
}

class ObzorPlusDashboardEditor extends HTMLElement {
  private _config: Record<string, unknown> = {};
  private _hass?: EditorHass;

  setConfig(config: Record<string, unknown>): void {
    this._config = config;
    this._render();
  }

  set hass(hass: EditorHass) {
    this._hass = hass;
    this._render();
  }

  private _render(): void {
    if (!this._hass) return;
    const hass = this._hass;
    const locale = getObzorLocale(hass.language);
    const areaOptions =
      this._config.area_options && typeof this._config.area_options === "object"
        ? this._config.area_options as Record<string, Record<string, unknown>>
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

    root.querySelectorAll<HTMLDetailsElement>("details.area").forEach((details) => {
      details.querySelectorAll<HTMLInputElement>("input,textarea").forEach((input) =>
        input.addEventListener("change", () => this._save())
      );
      const picker = details.querySelector<EntityTypePicker>(".area-type-picker");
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

  private _renderArea(
    area: { area_id: string; name: string },
    raw: Record<string, unknown> | undefined,
    locale: ReturnType<typeof getObzorLocale>
  ): string {
    const settings = normalizeAreaSettings(raw);
    const sectionKeys: Array<[ObzorSectionKey, string]> = [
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

  private _save(): void {
    const root = this.shadowRoot;
    if (!root) return;
    const areaOptions: Record<string, ObzorAreaSettings> = {};
    root.querySelectorAll<HTMLDetailsElement>("details.area").forEach((details) => {
      const areaId = details.dataset.area;
      if (!areaId) return;
      const settings = normalizeAreaSettings(
        this._readAreaSettings(details)
      );
      areaOptions[areaId] = settings;
    });
    this._config = { ...this._config, area_options: areaOptions };
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config },
    }));
  }

  private _readAreaSettings(details: HTMLDetailsElement): Record<string, unknown> {
    const checked = (selector: string) =>
      details.querySelector<HTMLInputElement>(selector)?.checked === true;
    const sections: Record<string, boolean> = {};
    details.querySelectorAll<HTMLInputElement>("input[data-section]").forEach((input) => {
      if (input.dataset.section) sections[input.dataset.section] = input.checked;
    });
    const sectionNames: Record<string, string> = {};
    details.querySelectorAll<HTMLInputElement>("input[data-name]").forEach((input) => {
      if (input.dataset.name && input.value.trim()) {
        sectionNames[input.dataset.name] = input.value.trim();
      }
    });
    const hideTypes =
      details.querySelector<EntityTypePicker>(".area-type-picker")?.value ?? [];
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
