export {};

interface OtherCardConfig {
  cards: Array<Record<string, unknown>>;
  title: string;
  emptyText?: string;
  expandLabel: string;
  collapseLabel: string;
}

class ObzorOtherSectionCard extends HTMLElement {
  private _config?: OtherCardConfig;
  private _hass: any;
  private _collapsed = true;
  private _root: ShadowRoot;

  constructor() {
    super();
    this._root = this.attachShadow({ mode: "open" });
  }

  setConfig(config: OtherCardConfig): void {
    if (!Array.isArray(config.cards)) {
      throw new Error("cards is required");
    }
    this._config = config;
  }

  set hass(hass: any) {
    this._hass = hass;
    this._render();
  }

  connectedCallback(): void {
    this._render();
  }

  private async _toggle(): Promise<void> {
    this._collapsed = !this._collapsed;
    await this._render();
  }

  private async _render(): Promise<void> {
    if (!this._config || !this.isConnected) return;

    const helpers = await (
      window as Window & {
        loadCardHelpers?: () => Promise<{
          createCardElement: (config: Record<string, unknown>) => any;
        }>;
      }
    ).loadCardHelpers?.();
    const visibleConfigs =
      this._collapsed
        ? []
        : this._config.cards.length > 0
          ? this._config.cards
          : this._config.emptyText
            ? [{ type: "markdown", content: this._config.emptyText }]
            : [];
    const cards = await Promise.all(
      visibleConfigs.map(async (config) => {
            const card = (helpers?.createCardElement
              ? helpers.createCardElement(config)
              : document.createElement("hui-error-card")) as HTMLElement & {
                hass?: unknown;
                setConfig?: (config: Record<string, unknown>) => void;
              };
            card.hass = this._hass;
            card.setConfig?.(config);
            return card;
          })
    );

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
        .cards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
        @media (max-width:600px) { .cards { grid-template-columns:1fr; } }
      </style>
      <button class="heading" title="${this._collapsed ? this._config.expandLabel : this._config.collapseLabel}">
        <span>${this._config.title}</span>
        <span class="arrow">${this._collapsed ? "▼" : "▲"}</span>
      </button>
      <div class="cards"></div>
    `;
    this._root
      .querySelector("button")
      ?.addEventListener("click", () => void this._toggle());
    const container = this._root.querySelector(".cards");
    for (const card of cards) container?.append(card);
  }
}

customElements.define("obzor-other-section-card", ObzorOtherSectionCard);
