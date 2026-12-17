import { getObzorLocale } from "./localization.js?v=aaaf19a80109e0fe";
import { groupOtherEntitiesByDomain, groupUnassignedEntities, } from "./device-sections.js?v=aaaf19a80109e0fe";
class ObzorPlusUnassignedSectionCard extends HTMLElement {
    _config;
    _hass;
    _automationAreas;
    _hiddenTypes = [];
    _unsubscribe;
    _subscribing = false;
    _renderVersion = 0;
    _root = this.attachShadow({ mode: "open" });
    setConfig(config) {
        this._config = config;
        void this._render();
    }
    set hass(hass) {
        this._hass = hass;
        void this._ensureSubscriptions();
        void this._render();
    }
    connectedCallback() {
        void this._render();
    }
    disconnectedCallback() {
        void this._unsubscribe?.();
        this._unsubscribe = undefined;
    }
    async _ensureSubscriptions() {
        if (!this._hass || this._subscribing)
            return;
        this._subscribing = true;
        const hass = this._hass;
        try {
            if (!this._automationAreas) {
                try {
                    this._automationAreas = await hass.callWS({
                        type: "obzor_plus/automation_areas",
                    });
                }
                catch (error) {
                    console.error("Unable to load automation areas for Obzor+", error);
                    this._automationAreas = {};
                }
            }
            if (!this._unsubscribe) {
                try {
                    this._unsubscribe = await hass.connection.subscribeMessage((settings) => {
                        this._hiddenTypes = Array.isArray(settings.hidden_device_types)
                            ? settings.hidden_device_types
                            : [];
                        void this._render();
                    }, { type: "obzor_plus/subscribe_settings" });
                }
                catch (error) {
                    console.error("Unable to subscribe to Obzor+ settings", error);
                }
            }
        }
        finally {
            this._subscribing = false;
        }
    }
    async _render() {
        if (!this._config || !this._hass || !this.isConnected)
            return;
        const renderVersion = ++this._renderVersion;
        const hass = this._hass;
        const config = this._config;
        const locale = getObzorLocale(config.locale);
        let helpers;
        try {
            helpers = await window.loadCardHelpers();
        }
        catch (error) {
            console.error("Unable to load card helpers for Obzor+ unassigned devices", error);
            return;
        }
        if (renderVersion !== this._renderVersion || this._hass !== hass || !this.isConnected)
            return;
        const grouped = groupUnassignedEntities(hass, this._hiddenTypes, this._automationAreas);
        const allEntityIds = [
            ...grouped.lighting,
            ...grouped.sockets,
            ...grouped.mobile,
            ...grouped.automations,
            ...grouped.other,
        ];
        const groups = groupOtherEntitiesByDomain(allEntityIds);
        this._root.innerHTML = `
      <style>
        :host{display:block;min-width:0;color:var(--primary-text-color)}
        .heading{display:flex;align-items:center;gap:8px;width:100%;padding:8px 0;border:0;background:none;color:var(--ha-heading-card-title-color,var(--primary-text-color));font:inherit;font-size:var(--ha-heading-card-title-font-size,var(--ha-font-size-l));font-weight:var(--ha-heading-card-title-font-weight,var(--ha-font-weight-medium));cursor:pointer;text-align:left}
        .heading span:first-child{flex:1}
        .groups[hidden]{display:none}
        .group+.group{margin-top:14px}
        .group-title{margin:4px 0 8px;font-size:var(--ha-font-size-m,16px);font-weight:var(--ha-font-weight-medium,500)}
        .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
        @media(max-width:600px){.cards{grid-template-columns:1fr}}
      </style>
      <button class="heading" type="button" aria-expanded="true">
        <span></span><span class="arrow">▲</span>
      </button>
      <div class="groups"></div>`;
        this._root.querySelector(".heading span").textContent = config.title;
        const button = this._root.querySelector(".heading");
        const container = this._root.querySelector(".groups");
        button?.addEventListener("click", () => {
            if (!button || !container)
                return;
            const expanded = button.getAttribute("aria-expanded") !== "true";
            button.setAttribute("aria-expanded", String(expanded));
            button.title = expanded ? config.collapseLabel : config.expandLabel;
            this._root.querySelector(".arrow").textContent = expanded ? "▲" : "▼";
            container.hidden = !expanded;
        });
        for (const group of groups) {
            const section = document.createElement("section");
            section.className = "group";
            const heading = document.createElement("h4");
            heading.className = "group-title";
            heading.textContent = await this._domainName(hass, group.domain);
            const cards = document.createElement("div");
            cards.className = "cards";
            for (const entityId of group.entityIds) {
                const card = helpers.createCardElement({
                    type: "tile",
                    entity: entityId,
                    grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
                });
                card.hass = hass;
                cards.append(card);
            }
            section.append(heading, cards);
            container?.append(section);
        }
        if (groups.length === 0) {
            const empty = document.createElement("p");
            empty.textContent = locale.emptySection;
            container?.append(empty);
        }
    }
    async _domainName(hass, domain) {
        if (!hass.loadBackendTranslation)
            return domain;
        try {
            const localize = await hass.loadBackendTranslation("title", [domain]);
            const key = `component.${domain}.title`;
            return localize(key) || domain;
        }
        catch (error) {
            console.error(`Unable to translate Obzor+ domain ${domain}`, error);
            return domain;
        }
    }
}
customElements.define("obzor-plus-unassigned-section-card", ObzorPlusUnassignedSectionCard);
