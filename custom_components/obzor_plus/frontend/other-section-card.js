class ObzorOtherSectionCard extends HTMLElement {
    _config;
    _hass;
    _collapsed = true;
    _root;
    _translationDomains;
    _domainLocalize;
    _domainLocalizePromise;
    constructor() {
        super();
        this._root = this.attachShadow({ mode: "open" });
    }
    setConfig(config) {
        if (!Array.isArray(config.groups)) {
            throw new Error("groups is required");
        }
        this._config = config;
    }
    set hass(hass) {
        this._hass = hass;
        this._render();
    }
    connectedCallback() {
        this._render();
    }
    async _toggle() {
        this._collapsed = !this._collapsed;
        await this._render();
    }
    async _localizeDomains(domains) {
        const hass = this._hass;
        if (!hass?.loadBackendTranslation || domains.length === 0) {
            return hass?.localize ?? ((key) => key);
        }
        const cacheKey = domains.join(",");
        if (this._translationDomains !== cacheKey) {
            this._translationDomains = cacheKey;
            this._domainLocalizePromise = hass
                .loadBackendTranslation("title", domains)
                .then((localize) => {
                if (this._translationDomains === cacheKey) {
                    this._domainLocalize = localize;
                }
                return localize;
            })
                .catch(() => hass.localize);
        }
        return (this._domainLocalize ??
            (await this._domainLocalizePromise) ??
            hass.localize);
    }
    async _render() {
        if (!this._config || !this._hass || !this.isConnected)
            return;
        const config = this._config;
        const hass = this._hass;
        const helpers = (await window.loadCardHelpers?.());
        const groups = this._collapsed ? [] : config.groups;
        const localize = groups.length
            ? await this._localizeDomains(groups.map(({ domain }) => domain))
            : hass.localize;
        const visibleGroups = await Promise.all(groups.map(async ({ domain, cards: cardConfigs }) => {
            const cards = await Promise.all(cardConfigs.map(async (cardConfig) => {
                const card = (helpers?.createCardElement
                    ? helpers.createCardElement(cardConfig)
                    : document.createElement("hui-error-card"));
                card.hass = hass;
                card.setConfig?.(cardConfig);
                return card;
            }));
            const translationKey = `component.${domain}.title`;
            const translatedTitle = localize(translationKey);
            return {
                title: translatedTitle && translatedTitle !== translationKey
                    ? translatedTitle
                    : domain,
                cards,
            };
        }));
        const emptyCard = visibleGroups.length === 0 && !this._collapsed && config.emptyText
            ? helpers?.createCardElement({
                type: "markdown",
                content: config.emptyText,
            })
            : undefined;
        if (emptyCard)
            emptyCard.hass = hass;
        this._root.innerHTML = `
      <style>
        .heading {
          display:flex;
          align-items:center;
          gap:var(--ha-space-2, 8px);
          width:100%;
          border:0;
          background:none;
          color:var(--ha-heading-card-title-color, var(--primary-text-color));
          cursor:pointer;
          padding:8px 0;
          font-size:var(--ha-heading-card-title-font-size, var(--ha-font-size-l));
          font-weight:var(--ha-heading-card-title-font-weight, var(--ha-font-weight-normal));
          line-height:var(--ha-heading-card-title-line-height, var(--ha-line-height-normal));
          letter-spacing:0.1px;
          font-family:inherit;
        }
        .heading span { flex:1; margin:0; text-align:left; }
        .heading .arrow { flex:none; font-size:inherit; }
        .group+.group { margin-top:14px; }
        .group-title {
          margin:4px 0 8px;
          color:var(--primary-text-color);
          font-size:var(--ha-font-size-m, 16px);
          font-weight:var(--ha-font-weight-medium, 500);
        }
        .cards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
        @media (max-width:600px) { .cards { grid-template-columns:1fr; } }
      </style>
      <button class="heading" type="button" title="${this._collapsed ? config.expandLabel : config.collapseLabel}" aria-expanded="${!this._collapsed}">
        <span class="title"></span>
        <span class="arrow">${this._collapsed ? "▼" : "▲"}</span>
      </button>
      <div class="groups"></div>
    `;
        this._root.querySelector(".title").textContent = config.title;
        this._root
            .querySelector("button")
            ?.addEventListener("click", () => void this._toggle());
        const container = this._root.querySelector(".groups");
        for (const group of visibleGroups) {
            const section = document.createElement("section");
            section.className = "group";
            const title = document.createElement("h4");
            title.className = "group-title";
            title.textContent = group.title;
            const cards = document.createElement("div");
            cards.className = "cards";
            cards.append(...group.cards);
            section.append(title, cards);
            container?.append(section);
        }
        if (emptyCard) {
            const cards = document.createElement("div");
            cards.className = "cards";
            cards.append(emptyCard);
            container?.append(cards);
        }
    }
}
if (!customElements.get("obzor-other-section-card")) {
    customElements.define("obzor-other-section-card", ObzorOtherSectionCard);
}
export {};
