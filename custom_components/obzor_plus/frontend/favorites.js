import { favoriteEntityIds } from "./favorites-data.js?v=b10a1fb6f611f6f0";
import { groupEntitiesByArea, } from "./device-sections.js?v=b10a1fb6f611f6f0";
import { getObzorLocale } from "./localization.js?v=b10a1fb6f611f6f0";
import { createFavoriteCardConfig } from "./sections.js?v=b10a1fb6f611f6f0";
import "./favorite-cards.js?v=b10a1fb6f611f6f0";
import "./favorite-controls.js?v=b10a1fb6f611f6f0";
import { normalizeAreaSettings, saveAreaSettings, } from "./settings.js?v=b10a1fb6f611f6f0";
const GRID_OPTIONS = { columns: 6, rows: 1, min_columns: 6, min_rows: 1 };
class ObzorPlusMainSection extends HTMLElement {
    _config;
    _hass;
    _deviceIds = [];
    _entityIds = [];
    _unsubscribe;
    _subscribing = false;
    _closed = false;
    _entitiesRegistry;
    _devicesRegistry;
    setConfig(config) {
        this._config = config;
        this._render();
    }
    getGridOptions() {
        return this._config?.grid_options ?? { columns: "full", rows: "auto" };
    }
    set hass(hass) {
        const registryChanged = hass.entities !== this._entitiesRegistry ||
            hass.devices !== this._devicesRegistry;
        this._entitiesRegistry = hass.entities;
        this._devicesRegistry = hass.devices;
        this._hass = hass;
        if (this._config?.settingsOnly !== true &&
            !this._unsubscribe &&
            !this._subscribing) {
            this._subscribe();
        }
        if (registryChanged || !this.shadowRoot?.querySelector(".section")) {
            this._render();
        }
        else {
            this.shadowRoot
                ?.querySelectorAll(".favorite-card, ha-card, ha-tile-card, hui-tile-card, hui-heading-card")
                .forEach((card) => {
                card.hass = hass;
            });
        }
    }
    disconnectedCallback() {
        this._closed = true;
        this._unsubscribe?.();
        this._unsubscribe = undefined;
        this._subscribing = false;
    }
    async _subscribe() {
        if (!this._hass)
            return;
        this._closed = false;
        this._subscribing = true;
        try {
            const unsubscribe = await this._hass.connection.subscribeMessage(({ device_ids, entity_ids }) => {
                this._deviceIds = device_ids;
                this._entityIds = entity_ids;
                this._render();
            }, { type: "obzor_plus/subscribe_favorites" });
            if (this._closed)
                await unsubscribe();
            else
                this._unsubscribe = unsubscribe;
        }
        catch (error) {
            console.error("Unable to subscribe to Obzor+ favorites", error);
        }
        finally {
            this._subscribing = false;
        }
    }
    _render() {
        if (!this._config || !this._hass)
            return;
        const hass = this._hass;
        const config = this._config;
        const locale = getObzorLocale(config.locale);
        const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
        const keepDialogOpen = root.querySelector("dialog.manager")?.open ?? false;
        const keepAreaSettingsOpen = root.querySelector("ha-dialog.area-settings")?.open ??
            false;
        const settingsOnly = config.settingsOnly === true;
        root.innerHTML = `
      <style>
        :host{display:block;grid-column:1/-1;min-width:0;color:var(--primary-text-color)}
        .section{min-width:0}
        .section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 8px}
        .heading-card{min-width:0;flex:1}
        .heading-card ha-card{box-shadow:none;background:transparent}
        .manage-button,.row-action,.close-button{display:grid;place-items:center;flex:none;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--primary-text-color);cursor:pointer}
        .heading-actions{display:flex;align-items:center;gap:4px}
        .settings-button{display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--primary-text-color);cursor:pointer}
        .manage-button:hover,.settings-button:hover{background:rgba(0,0,0,.05)}
        .settings-only-card{height:100%}
        .settings-only-link{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:16px;border:0;background:transparent;color:var(--primary-text-color);font:inherit;text-align:start;cursor:pointer}
        .settings-only-link:hover{background:var(--secondary-background-color)}
        .settings-only-link ha-icon{flex:none;color:var(--primary-color);--mdc-icon-size:24px}
        .row-action:hover,.close-button:hover{background:var(--secondary-background-color)}
        .manage-button:focus-visible,.row-action:focus-visible,.close-button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
        .manage-button ha-icon,.row-action ha-icon,.close-button ha-icon{--mdc-icon-size:24px}
        .favorite-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px;align-items:start}
        .favorite-card{grid-column:span 2;min-width:0}
        ha-dialog.area-settings{--dialog-content-padding:16px var(--ha-space-6) var(--ha-space-6)}
        .area-settings-content{display:flex;flex-direction:column;gap:8px}
        #area-settings-form{--ha-space-6:var(--ha-space-2,8px)}
        .empty-card{grid-column:1/-1}
        .area-type-picker{margin-top:16px}
        .area-settings-error{color:var(--error-color);margin-top:12px}
        dialog.manager{width:min(920px,calc(100vw - 32px));max-width:none;max-height:calc(100vh - 48px);padding:0;border:0;border-radius:16px;background:var(--card-background-color);color:var(--primary-text-color);box-shadow:var(--ha-card-box-shadow,0 8px 28px #0005);overflow:hidden}
        dialog.manager::backdrop{background:rgba(0,0,0,.4)}
        .dialog-layout{display:flex;flex-direction:column;max-height:calc(100vh - 48px)}
        .dialog-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 20px;border-bottom:1px solid var(--divider-color)}
        .dialog-title{margin:0;font-size:var(--ha-font-size-2xl,24px);font-weight:var(--ha-font-weight-medium,500)}
        .dialog-content{overflow:auto;padding:16px 20px 24px}
        .list-section+.list-section{margin-top:24px}
        .list-title{margin:0 0 10px;font-size:var(--ha-font-size-l,20px);font-weight:var(--ha-font-weight-medium,500)}
        .entity-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:center}
        .device-category+.device-category{margin-top:18px}
        .category-title{margin:0 0 8px;font-size:var(--ha-font-size-m,16px);font-weight:var(--ha-font-weight-medium,500)}
        .manage-row{display:grid;grid-template-columns:minmax(0,1fr) 40px;gap:4px;align-items:center;min-width:0}
        .manage-row ha-card{width:100%;min-width:0}
        .empty-message{padding:10px 0;color:var(--secondary-text-color)}
        @media(max-width:1040px){.favorite-card{grid-column:span 6}.favorite-card--narrow{grid-column:span 4}}
        @media(max-width:560px){.favorite-card{grid-column:span 12}.favorite-card--narrow{grid-column:span 8}}
        @media(max-width:700px){.entity-list{grid-template-columns:1fr}dialog.manager{width:calc(100vw - 20px);max-height:calc(100vh - 20px);border-radius:12px}.dialog-layout{max-height:calc(100vh - 20px)}.dialog-header{padding:12px 16px}.dialog-content{padding:14px 16px 20px}}
      </style>
      <section class="section">
        ${settingsOnly
            ? `<ha-card class="settings-only-card"><button class="settings-only-link" type="button"><ha-icon icon="mdi:cog"></ha-icon><span>${locale.settings}</span></button></ha-card>`
            : `<div class="section-heading">
                <div class="heading-card"></div>
                <div class="heading-actions">
                  <button class="manage-button" type="button" aria-label="${locale.manageFavorites}" title="${locale.manageFavorites}"><ha-icon icon="mdi:plus"></ha-icon></button>
                  <button class="settings-button" type="button" aria-label="${locale.settings}" title="${locale.settings}"><ha-icon icon="mdi:cog"></ha-icon></button>
                </div>
              </div>
              <div class="favorite-grid"></div>`}
      </section>
      <dialog class="manager" aria-labelledby="favorites-dialog-title">
        <div class="dialog-layout">
          <header class="dialog-header">
            <h2 class="dialog-title" id="favorites-dialog-title">${locale.favoritesTitle}</h2>
            <button class="close-button" type="button" aria-label="${locale.close}" title="${locale.close}"><ha-icon icon="mdi:close"></ha-icon></button>
          </header>
          <div class="dialog-content">
            <section class="list-section">
              <h3 class="list-title">${locale.favoritesIn}</h3>
              <div class="favorite-list entity-list"></div>
            </section>
            <section class="list-section">
              <h3 class="list-title">${locale.devices}</h3>
              <div class="device-groups"></div>
            </section>
          </div>
        </div>
      </dialog>
      <ha-dialog
        class="area-settings"
        header-title="${locale.individualSettings}"
      >
        <div class="area-settings-content">
          <ha-form id="apply-individual-form"></ha-form>
          <ha-form id="area-settings-form"></ha-form>
          <obzor-plus-entity-type-picker class="area-type-picker"></obzor-plus-entity-type-picker>
          <div class="area-settings-error" role="alert" hidden></div>
        </div>
      </ha-dialog>`;
        const dialog = root.querySelector("dialog.manager");
        root.querySelector(".manage-button")?.addEventListener("click", () => {
            dialog?.showModal();
        });
        root.querySelector(".close-button")?.addEventListener("click", () => dialog?.close());
        dialog?.addEventListener("click", (event) => {
            if (event.target === dialog)
                dialog.close();
        });
        const areaSettingsDialog = root.querySelector("ha-dialog.area-settings");
        const areaSettings = normalizeAreaSettings(config.areaSettings);
        const areaSectionKeys = [
            ["main", locale.main],
            ["lighting", locale.lighting],
            ["sockets", locale.sockets],
            ["mobile", locale.mobile],
            ["automations", locale.automations],
            ["other", locale.other],
        ];
        const areaFormLabels = {
            apply_individual: locale.applyIndividualSettings,
            hide_empty_sections: locale.hideIfEmpty,
            main_minimize_cards: locale.minimizeCards,
        };
        const applyForm = root.querySelector("#apply-individual-form");
        if (applyForm) {
            applyForm.hass = hass;
            applyForm.data = { apply_individual: areaSettings.apply_individual };
            applyForm.schema = [
                { name: "apply_individual", selector: { boolean: {} } },
            ];
            applyForm.computeLabel = (schema) => areaFormLabels[schema.name ?? ""] ?? schema.name ?? "";
        }
        const areaFormData = {
            hide_empty_sections: areaSettings.hide_empty_sections === true,
            main_minimize_cards: areaSettings.main_minimize_cards,
        };
        for (const [key, title] of areaSectionKeys) {
            areaFormLabels[`section_${key}`] = title;
            areaFormLabels[`name_${key}`] = `${locale.name}: ${title}`;
            areaFormData[`section_${key}`] = areaSettings.sections[key] !== false;
            areaFormData[`name_${key}`] = areaSettings.section_names[key] ?? "";
        }
        const areaFormSchema = [
            {
                name: "area_options",
                type: "grid",
                flatten: true,
                column_min_width: "100%",
                schema: [
                    { name: "hide_empty_sections", type: "boolean" },
                    { name: "main_minimize_cards", type: "boolean" },
                    {
                        name: "section_options",
                        type: "expandable",
                        flatten: true,
                        title: locale.sectionsTitle,
                        expanded: true,
                        schema: [
                            {
                                name: "section_fields",
                                type: "grid",
                                flatten: true,
                                column_min_width: "100%",
                                schema: areaSectionKeys.flatMap(([key]) => [
                                    { name: `section_${key}`, selector: { boolean: {} } },
                                    { name: `name_${key}`, selector: { text: {} } },
                                ]),
                            },
                        ],
                    },
                ],
            },
        ];
        const areaForm = root.querySelector("#area-settings-form");
        if (areaForm) {
            areaForm.hass = hass;
            areaForm.data = areaFormData;
            areaForm.schema = areaFormSchema;
            areaForm.disabled = !areaSettings.apply_individual;
            areaForm.computeLabel = (schema) => areaFormLabels[schema.name ?? ""] ?? schema.name ?? "";
        }
        const areaTypePicker = root.querySelector(".area-type-picker");
        if (areaTypePicker) {
            areaTypePicker.hass = hass;
            areaTypePicker.label = locale.hideTypes;
            areaTypePicker.value = [...areaSettings.hide_types];
            areaTypePicker.disabled = !areaSettings.apply_individual;
        }
        root
            .querySelector(".settings-button, .settings-only-link")
            ?.addEventListener("click", () => {
            if (areaSettingsDialog)
                areaSettingsDialog.open = true;
        });
        let saveQueue = Promise.resolve();
        const saveAreaSettingsForm = (value) => {
            const sections = {};
            const sectionNames = {};
            for (const [key] of areaSectionKeys) {
                sections[key] = value[`section_${key}`] === true;
                const name = value[`name_${key}`];
                if (typeof name === "string" && name.trim()) {
                    sectionNames[key] = name.trim();
                }
            }
            const next = {
                ...areaSettings,
                apply_individual: value.apply_individual === true,
                hide_empty_sections: value.hide_empty_sections === true,
                main_minimize_cards: value.main_minimize_cards === true,
                sections,
                section_names: sectionNames,
                hide_types: areaTypePicker?.value ?? [],
            };
            const error = root.querySelector(".area-settings-error");
            if (error)
                error.hidden = true;
            saveQueue = saveQueue
                .catch(() => undefined)
                .then(() => saveAreaSettings((message) => hass.callWS(message), config.areaId, next))
                .catch((reason) => {
                console.error("Unable to save Obzor+ area settings", reason);
                if (error) {
                    error.textContent = locale.settingsSaveFailed;
                    error.hidden = false;
                }
                if (areaSettingsDialog?.isConnected && !areaSettingsDialog.open) {
                    areaSettingsDialog.open = true;
                }
            });
        };
        let draftFormData = {
            ...areaFormData,
            apply_individual: areaSettings.apply_individual,
        };
        let areaSettingsDirty = false;
        const updateAreaOptionsDisabled = (enabled) => {
            if (areaForm)
                areaForm.disabled = !enabled;
            if (areaTypePicker)
                areaTypePicker.disabled = !enabled;
        };
        applyForm?.addEventListener("value-changed", (event) => {
            const value = event
                .detail.value;
            draftFormData = { ...draftFormData, ...value };
            areaSettingsDirty = true;
            updateAreaOptionsDisabled(value.apply_individual === true);
        });
        areaForm?.addEventListener("value-changed", (event) => {
            const value = event
                .detail.value;
            draftFormData = { ...draftFormData, ...value };
            areaSettingsDirty = true;
        });
        areaTypePicker?.addEventListener("value-changed", () => {
            areaSettingsDirty = true;
        });
        areaSettingsDialog?.addEventListener("closed", () => {
            if (areaSettingsDialog.open)
                areaSettingsDialog.open = false;
            if (!areaSettingsDirty)
                return;
            areaSettingsDirty = false;
            saveAreaSettingsForm(draftFormData);
        });
        if (keepDialogOpen) {
            requestAnimationFrame(() => {
                if (dialog?.isConnected && !dialog.open)
                    dialog.showModal();
            });
        }
        if (keepAreaSettingsOpen) {
            requestAnimationFrame(() => {
                if (areaSettingsDialog?.isConnected && !areaSettingsDialog.open) {
                    areaSettingsDialog.open = true;
                }
            });
        }
        if (!settingsOnly) {
            void this._populate(root, hass, config, locale, keepDialogOpen);
        }
    }
    async _populate(root, hass, config, locale, reopenDialog) {
        const helpers = await window.loadCardHelpers();
        if (!root.isConnected || this._hass !== hass)
            return;
        const heading = helpers.createCardElement({
            type: "heading",
            heading: config.title,
            heading_style: "title",
        });
        heading.hass = hass;
        root.querySelector(".heading-card")?.replaceChildren(heading);
        const favorites = favoriteEntityIds(hass, config.areaId, this._deviceIds, this._entityIds, config.hiddenTypes);
        const favoriteGrid = root.querySelector(".favorite-grid");
        const favoriteList = root.querySelector(".favorite-list");
        const deviceGroups = root.querySelector(".device-groups");
        if (!favoriteGrid || !favoriteList || !deviceGroups)
            return;
        favoriteGrid.replaceChildren();
        favoriteList.replaceChildren();
        deviceGroups.replaceChildren();
        if (favorites.length === 0) {
            const empty = helpers.createCardElement({
                type: "heading",
                heading: config.emptyText,
                icon: "mdi:emoticon-sad",
                heading_style: "title",
            });
            empty.hass = hass;
            empty.classList.add("empty-card");
            favoriteGrid.append(empty);
            const emptyMessage = document.createElement("div");
            emptyMessage.className = "empty-message";
            emptyMessage.textContent = locale.emptyMain;
            favoriteList.append(emptyMessage);
        }
        else {
            for (const entityId of favorites) {
                favoriteGrid.append(this._createFavoriteCard(helpers, hass, entityId));
                favoriteList.append(this._createManageRow(helpers, hass, entityId, locale.removeFavorite, "mdi:minus", () => this._toggleFavorite(entityId)));
            }
        }
        const grouped = groupEntitiesByArea(hass, config.areaId, config.automationAreas);
        const categories = [
            ["lighting", locale.lighting],
            ["sockets", locale.sockets],
            ["mobile", locale.mobile],
            ["automations", locale.automations],
            ["other", locale.other],
        ];
        for (const [key, title] of categories) {
            const category = document.createElement("section");
            category.className = "device-category";
            const categoryHeading = document.createElement("h4");
            categoryHeading.className = "category-title";
            categoryHeading.textContent = title;
            const rows = document.createElement("div");
            rows.className = "entity-list";
            for (const entityId of grouped[key]) {
                const isFavorite = favorites.some((favoriteId) => this._sameFavorite(hass, favoriteId, entityId));
                rows.append(this._createManageRow(helpers, hass, entityId, isFavorite ? locale.removeFavorite : locale.addFavorite, isFavorite ? "mdi:minus" : "mdi:plus", () => this._toggleFavorite(entityId)));
            }
            category.append(categoryHeading, rows);
            deviceGroups.append(category);
        }
        if (reopenDialog) {
            const dialog = root.querySelector("dialog.manager");
            if (dialog && !dialog.open)
                dialog.showModal();
        }
    }
    _createFavoriteCard(helpers, hass, entityId) {
        const config = createFavoriteCardConfig(entityId, this._config?.minimizeCards === true);
        const tile = helpers.createCardElement(config);
        tile.classList.add("favorite-card");
        if (entityId.startsWith("switch.") || entityId.startsWith("vacuum.")) {
            tile.classList.add("favorite-card--narrow");
        }
        tile.hass = hass;
        return tile;
    }
    _createManageRow(helpers, hass, entityId, label, icon, action) {
        const row = document.createElement("div");
        row.className = "manage-row";
        const tile = helpers.createCardElement({
            type: "tile",
            entity: entityId,
            grid_options: GRID_OPTIONS,
        });
        tile.hass = hass;
        row.append(tile);
        const button = document.createElement("button");
        button.className = "row-action";
        button.type = "button";
        button.setAttribute("aria-label", label);
        button.title = label;
        const iconElement = document.createElement("ha-icon");
        iconElement.setAttribute("icon", icon);
        button.append(iconElement);
        button.addEventListener("click", action);
        row.append(button);
        return row;
    }
    _sameFavorite(hass, favoriteEntityId, candidateEntityId) {
        if (favoriteEntityId === candidateEntityId)
            return true;
        const favoriteDeviceId = hass.entities?.[favoriteEntityId]?.device_id;
        return !!favoriteDeviceId && favoriteDeviceId === hass.entities?.[candidateEntityId]?.device_id;
    }
    async _toggleFavorite(entityId) {
        if (!this._hass)
            return;
        const deviceId = this._hass.entities?.[entityId]?.device_id;
        try {
            const result = await this._hass.callWS({
                type: "obzor_plus/toggle_favorite",
                ...(deviceId ? { device_id: deviceId } : { entity_id: entityId }),
            });
            this._deviceIds = result.device_ids;
            this._entityIds = result.entity_ids;
            this._render();
        }
        catch (error) {
            console.error("Unable to update Obzor+ favorite", error);
        }
    }
}
if (!customElements.get("obzor-plus-main-section")) {
    customElements.define("obzor-plus-main-section", ObzorPlusMainSection);
}
