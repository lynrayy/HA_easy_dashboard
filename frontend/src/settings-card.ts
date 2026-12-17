import { getObzorLocale } from "./localization.js";
import {
  defaultGlobalSettings,
  normalizeGlobalSettings,
  type ObzorGlobalSettings,
  type ObzorSectionKey,
} from "./settings.js";
import type { ObzorGroupingHass } from "./device-sections.js";

interface SettingsConnection {
  subscribeMessage<T>(
    callback: (message: T) => void,
    message: Record<string, unknown>
  ): Promise<() => Promise<void>>;
}

interface SettingsHass {
  language: string;
  localize: (key: string) => string;
  loadBackendTranslation?: (
    category: "title" | "entity_component",
    integrations?: string | string[]
  ) => Promise<(key: string) => string>;
  areas?: Record<string, { area_id: string; name: string }>;
  entities?: ObzorGroupingHass["entities"];
  devices?: ObzorGroupingHass["devices"];
  states: ObzorGroupingHass["states"];
  connection: SettingsConnection;
  callWS: (message: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

interface EntityTypePicker extends HTMLElement {
  hass?: SettingsHass;
  label?: string;
  value?: string[];
}

interface HaFormElement extends HTMLElement {
  computeLabel?: (schema: { name?: string }) => string;
  data?: Record<string, unknown>;
  hass?: SettingsHass;
  schema?: readonly Record<string, unknown>[];
}

class ObzorPlusSettingsCard extends HTMLElement {
  private _config?: { locale: string };
  private _hass?: SettingsHass;
  private _areas?: SettingsHass["areas"];
  private _settings: ObzorGlobalSettings = defaultGlobalSettings();
  private _unsubscribe?: () => Promise<void>;

  setConfig(config: { locale: string }): void {
    this._config = config;
  }

  set hass(hass: SettingsHass) {
    const areasChanged = this._areas !== hass.areas;
    this._areas = hass.areas;
    this._hass = hass;
    if (!this._unsubscribe) {
      void this._subscribe();
    } else if (areasChanged) {
      this._render();
    }
  }

  private async _subscribe(): Promise<void> {
    if (!this._hass) return;
    try {
      this._unsubscribe = await this._hass.connection.subscribeMessage<ObzorGlobalSettings>(
        (settings) => {
          this._settings = normalizeGlobalSettings(
            settings as unknown as Record<string, unknown>
          );
          this._render();
        },
        { type: "obzor_plus/subscribe_settings" }
      );
    } catch (error) {
      console.error("Unable to subscribe to Obzor+ settings", error);
      try {
        this._settings = normalizeGlobalSettings(
          await this._hass.callWS({ type: "obzor_plus/settings" })
        );
      } catch {
        this._settings = defaultGlobalSettings();
      }
      this._render();
    }
  }

  private _render(): void {
    if (!this._hass) return;
    const hass = this._hass;
    const locale = getObzorLocale(this._config?.locale ?? hass.language);
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const sectionKeys: Array<[ObzorSectionKey, string]> = [
      ["main", locale.main],
      ["lighting", locale.lighting],
      ["sockets", locale.sockets],
      ["mobile", locale.mobile],
      ["automations", locale.automations],
      ["other", locale.other],
    ];

    root.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color)}
        .settings{padding:16px 20px;max-width:720px}
        h2{margin:0 0 8px}
        .settings-content{display:flex;flex-direction:column;gap:8px}
        .settings-section{display:flex;flex-direction:column;gap:4px}
        h3{margin:0}
        #hide-empty-form,#sections-form,#hidden-tabs-form{--ha-space-6:var(--ha-space-2,8px)}
        .save-error{color:var(--error-color);margin-top:12px}
      </style>
      <div class="settings">
        <h2>${locale.settings}</h2>
        <div class="settings-content">
          <ha-form id="hide-empty-form"></ha-form>
          <section class="settings-section">
            <h3>${locale.sectionsTitle}</h3>
            <ha-form id="sections-form"></ha-form>
          </section>
          <obzor-plus-entity-type-picker id="hidden-types"></obzor-plus-entity-type-picker>
          <section class="settings-section">
            <h3>${locale.hideTabs}</h3>
            <ha-form id="hidden-tabs-form"></ha-form>
          </section>
          <div class="save-error" role="alert"></div>
        </div>
      </div>`;

    const formLabels: Record<string, string> = {
      hide_empty_sections: locale.hideEmptySections,
    };
    const hideEmptyForm = root.querySelector<HaFormElement>("#hide-empty-form");
    if (hideEmptyForm) {
      hideEmptyForm.hass = hass;
      hideEmptyForm.data = {
        hide_empty_sections: this._settings.hide_empty_sections,
      };
      hideEmptyForm.schema = [
        { name: "hide_empty_sections", type: "boolean" },
      ];
      hideEmptyForm.computeLabel = (schema) =>
        formLabels[schema.name ?? ""] ?? schema.name ?? "";
    }

    const sectionsForm = root.querySelector<HaFormElement>("#sections-form");
    const sectionFormData: Record<string, unknown> = {};
    for (const [key, title] of sectionKeys) {
      const name = `section_${key}`;
      sectionFormData[name] = this._settings.sections[key];
      formLabels[name] = title;
    }
    if (sectionsForm) {
      sectionsForm.hass = hass;
      sectionsForm.data = sectionFormData;
      sectionsForm.schema = [
        {
          name: "section_options",
          type: "grid",
          flatten: true,
          column_min_width: "100%",
          schema: sectionKeys.map(([key]) => ({
            name: `section_${key}`,
            selector: { boolean: {} },
          })),
        },
      ];
      sectionsForm.computeLabel = (schema) =>
        formLabels[schema.name ?? ""] ?? schema.name ?? "";
    }

    const areas = Object.values(hass.areas ?? {});
    const tabsForm = root.querySelector<HaFormElement>("#hidden-tabs-form");
    const tabsFormData: Record<string, unknown> = {};
    for (const area of areas) {
      const name = `tab_${area.area_id}`;
      tabsFormData[name] = this._settings.hidden_tabs.includes(area.area_id);
      formLabels[name] = area.name;
    }
    if (tabsForm) {
      tabsForm.hass = hass;
      tabsForm.data = tabsFormData;
      tabsForm.schema = areas.length
        ? [
            {
              name: "tab_options",
              type: "grid",
              flatten: true,
              column_min_width: "100%",
              schema: areas.map((area) => ({
                name: `tab_${area.area_id}`,
                selector: { boolean: {} },
              })),
            },
          ]
        : [];
      tabsForm.computeLabel = (schema) =>
        formLabels[schema.name ?? ""] ?? schema.name ?? "";
    }

    const typePicker = root.querySelector<EntityTypePicker>("#hidden-types");
    if (typePicker) {
      typePicker.hass = hass;
      typePicker.label = locale.hideDeviceTypes;
      typePicker.value = [...this._settings.hidden_device_types];
      typePicker.addEventListener("value-changed", () => void this._saveFromControls());
    }

    [hideEmptyForm, sectionsForm, tabsForm].forEach((form) =>
      form?.addEventListener("value-changed", (event) => {
        const value = (event as CustomEvent<{ value: Record<string, unknown> }>)
          .detail.value;
        void this._saveFromControls(form, value);
      })
    );
  }

  private async _saveFromControls(
    changedForm?: HaFormElement,
    changedValue?: Record<string, unknown>
  ): Promise<void> {
    const root = this.shadowRoot;
    if (!root || !this._hass) return;
    const hideEmptyForm =
      root.querySelector<HaFormElement>("#hide-empty-form");
    const sectionsForm = root.querySelector<HaFormElement>("#sections-form");
    const tabsForm = root.querySelector<HaFormElement>("#hidden-tabs-form");
    const formData = (form: HaFormElement | null) =>
      form === changedForm
        ? { ...form.data, ...changedValue }
        : form?.data;
    const hideEmpty = formData(hideEmptyForm)?.hide_empty_sections === true;
    const sections = { ...this._settings.sections };
    for (const key of Object.keys(sections) as ObzorSectionKey[]) {
      sections[key] = formData(sectionsForm)?.[`section_${key}`] !== false;
    }
    const hiddenTypes =
      root.querySelector<EntityTypePicker>("#hidden-types")?.value ?? [];
    const hiddenTabs = Object.values(this._hass.areas ?? {})
      .filter((area) => formData(tabsForm)?.[`tab_${area.area_id}`] === true)
      .map((area) => area.area_id);
    const locale = getObzorLocale(this._config?.locale ?? this._hass.language);
    const error = root.querySelector<HTMLElement>(".save-error");
    try {
      await this._hass.callWS({
        type: "obzor_plus/save_settings",
        settings: {
          hide_empty_sections: hideEmpty,
          sections,
          hidden_device_types: hiddenTypes,
          hidden_tabs: hiddenTabs,
        },
      });
      if (error) error.textContent = "";
    } catch (saveError) {
      console.error("Unable to save Obzor+ global settings", saveError);
      if (error) error.textContent = locale.settingsSaveFailed;
    }
  }

  disconnectedCallback(): void {
    void this._unsubscribe?.();
    this._unsubscribe = undefined;
  }
}

customElements.define("obzor-plus-settings-card", ObzorPlusSettingsCard);
