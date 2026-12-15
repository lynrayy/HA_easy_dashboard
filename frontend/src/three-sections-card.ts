interface ThreeSectionConfig {
  title: string;
  cards: Array<Record<string, unknown>>;
  emptyText: string;
}

interface ThreeSectionsCardConfig {
  sections: ThreeSectionConfig[];
}

class ObzorThreeSectionsCard extends HTMLElement {
  private _config?: ThreeSectionsCardConfig;
  private _hass: any;
  private _root: ShadowRoot;

  constructor() {
    super();
    this._root = this.attachShadow({ mode: "open" });
  }

  setConfig(config: ThreeSectionsCardConfig): void {
    if (!Array.isArray(config.sections)) {
      throw new Error("sections is required");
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

  private async _render(): Promise<void> {
    if (!this._config || !this.isConnected) return;

    const helpers = await (
      window as Window & {
        loadCardHelpers?: () => Promise<{
          createCardElement: (config: Record<string, unknown>) => any;
        }>;
      }
    ).loadCardHelpers?.();

    this._root.innerHTML = `
      <style>
        .grid {
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:16px;
          align-items:start;
        }
        .section { min-width:0; }
        .heading {
          color:var(--ha-heading-card-title-color, var(--primary-text-color));
          font-size:var(--ha-heading-card-title-font-size, var(--ha-font-size-l));
          font-weight:var(--ha-heading-card-title-font-weight, var(--ha-font-weight-normal));
          line-height:var(--ha-heading-card-title-line-height, var(--ha-line-height-normal));
          letter-spacing:0.1px;
          margin:8px 0;
        }
        .cards {
          display:grid;
          grid-template-columns:repeat(auto-fill,minmax(160px,160px));
          gap:8px;
        }
        @media (max-width:900px) {
          .grid { grid-template-columns:1fr; }
          .cards { grid-template-columns:1fr; }
        }
      </style>
      <div class="grid"></div>
    `;

    const grid = this._root.querySelector(".grid");
    for (const section of this._config.sections) {
      const sectionElement = document.createElement("div");
      sectionElement.className = "section";
      sectionElement.innerHTML = `<div class="heading">${section.title}</div><div class="cards"></div>`;
      const cardsElement = sectionElement.querySelector(".cards");

      const configs =
        section.cards.length > 0
          ? section.cards
          : [{ type: "markdown", content: section.emptyText }];

      for (const config of configs) {
        const card = (helpers?.createCardElement
          ? helpers.createCardElement(config)
          : document.createElement("hui-error-card")) as HTMLElement & {
            hass?: unknown;
            setConfig?: (config: Record<string, unknown>) => void;
          };
        card.hass = this._hass;
        card.setConfig?.(config);
        cardsElement?.append(card);
      }
      grid?.append(sectionElement);
    }
  }
}

customElements.define("obzor-three-sections-card", ObzorThreeSectionsCard);
