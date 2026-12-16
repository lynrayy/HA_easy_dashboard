import { favoriteEntityIds } from "./favorites-data.js";
import {
  groupEntitiesByArea,
  type ObzorGroupedEntities,
  type ObzorGroupingHass,
} from "./device-sections.js";
import { getObzorLocale } from "./localization.js";
import { createFavoriteCardConfig } from "./sections.js";
import "./favorite-cards.js";
import "./favorite-controls.js";

interface FavoriteConnection {
  subscribeMessage<T>(
    callback: (message: T) => void,
    message: Record<string, unknown>
  ): Promise<() => Promise<void>>;
}

type FavoriteEntityHass = ObzorGroupingHass & {
  language: string;
  connection: FavoriteConnection;
  callWS<T>(message: Record<string, unknown>): Promise<T>;
};

interface FavoritesMessage {
  device_ids: string[];
  entity_ids: string[];
}

interface CardHelpers {
  createCardElement: (
    config: Record<string, unknown>
  ) => HTMLElement & { hass?: unknown };
}

declare global {
  interface Window {
    loadCardHelpers: () => Promise<CardHelpers>;
  }
}

const GRID_OPTIONS = { columns: 6, rows: 1, min_columns: 6, min_rows: 1 };

class ObzorPlusMainSection extends HTMLElement {
  private _config?: {
    areaId: string;
    locale: string;
    title: string;
    emptyText: string;
    automationAreas?: Record<string, string[]>;
    grid_options?: Record<string, unknown>;
  };
  private _hass?: FavoriteEntityHass;
  private _deviceIds: string[] = [];
  private _entityIds: string[] = [];
  private _unsubscribe?: () => Promise<void>;
  private _subscribing = false;
  private _closed = false;
  private _entitiesRegistry?: FavoriteEntityHass["entities"];
  private _devicesRegistry?: FavoriteEntityHass["devices"];

  setConfig(config: {
    areaId: string;
    locale: string;
    title: string;
    emptyText: string;
    automationAreas?: Record<string, string[]>;
    grid_options?: Record<string, unknown>;
  }): void {
    this._config = config;
    this._render();
  }

  getGridOptions(): Record<string, unknown> {
    return this._config?.grid_options ?? { columns: "full", rows: "auto" };
  }

  set hass(hass: FavoriteEntityHass) {
    const registryChanged =
      hass.entities !== this._entitiesRegistry ||
      hass.devices !== this._devicesRegistry;
    this._entitiesRegistry = hass.entities;
    this._devicesRegistry = hass.devices;
    this._hass = hass;
    if (!this._unsubscribe && !this._subscribing) this._subscribe();
    if (registryChanged || !this.shadowRoot?.querySelector(".section")) {
      this._render();
    } else {
      this.shadowRoot
        ?.querySelectorAll<HTMLElement & { hass?: FavoriteEntityHass }>(".favorite-card, ha-card, ha-tile-card, hui-tile-card, hui-heading-card")
        .forEach((card) => {
          card.hass = hass;
        });
    }
  }

  disconnectedCallback(): void {
    this._closed = true;
    this._unsubscribe?.();
    this._unsubscribe = undefined;
    this._subscribing = false;
  }

  private async _subscribe(): Promise<void> {
    if (!this._hass) return;
    this._closed = false;
    this._subscribing = true;
    try {
      const unsubscribe = await this._hass.connection.subscribeMessage<FavoritesMessage>(
        ({ device_ids, entity_ids }) => {
          this._deviceIds = device_ids;
          this._entityIds = entity_ids;
          this._render();
        },
        { type: "obzor_plus/subscribe_favorites" }
      );
      if (this._closed) await unsubscribe();
      else this._unsubscribe = unsubscribe;
    } catch (error) {
      console.error("Unable to subscribe to Obzor+ favorites", error);
    } finally {
      this._subscribing = false;
    }
  }

  private _render(): void {
    if (!this._config || !this._hass) return;
    const hass = this._hass;
    const config = this._config;
    const locale = getObzorLocale(config.locale);
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const keepDialogOpen =
      root.querySelector<HTMLDialogElement>("dialog.manager")?.open ?? false;

    root.innerHTML = `
      <style>
        :host{display:block;grid-column:1/-1;min-width:0;color:var(--primary-text-color)}
        .section{min-width:0}
        .section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 8px}
        .heading-card{min-width:0;flex:1}
        .heading-card ha-card{box-shadow:none;background:transparent}
        .manage-button,.row-action,.close-button{display:grid;place-items:center;flex:none;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--primary-text-color);cursor:pointer}
        .manage-button:hover,.row-action:hover,.close-button:hover{background:var(--secondary-background-color)}
        .manage-button:focus-visible,.row-action:focus-visible,.close-button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
        .manage-button ha-icon,.row-action ha-icon,.close-button ha-icon{--mdc-icon-size:24px}
        .favorite-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px;align-items:start}
        .favorite-card{grid-column:span 3;min-width:0}
        .favorite-card--narrow{grid-column:span 2}
        .empty-card{grid-column:1/-1}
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
        <div class="section-heading">
          <div class="heading-card"></div>
          <button class="manage-button" type="button" aria-label="${locale.manageFavorites}" title="${locale.manageFavorites}"><ha-icon icon="mdi:plus"></ha-icon></button>
        </div>
        <div class="favorite-grid"></div>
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
      </dialog>`;

    const dialog = root.querySelector<HTMLDialogElement>("dialog.manager");
    root.querySelector(".manage-button")?.addEventListener("click", () => {
      dialog?.showModal();
    });
    root.querySelector(".close-button")?.addEventListener("click", () => dialog?.close());
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });

    if (keepDialogOpen) {
      requestAnimationFrame(() => {
        if (dialog?.isConnected && !dialog.open) dialog.showModal();
      });
    }

    void this._populate(root, hass, config, locale, keepDialogOpen);
  }

  private async _populate(
    root: ShadowRoot,
    hass: FavoriteEntityHass,
    config: NonNullable<ObzorPlusMainSection["_config"]>,
    locale: ReturnType<typeof getObzorLocale>,
    reopenDialog: boolean
  ): Promise<void> {
    const helpers = await window.loadCardHelpers();
    if (!root.isConnected || this._hass !== hass) return;

    const heading = helpers.createCardElement({
      type: "heading",
      heading: config.title,
      heading_style: "title",
    });
    heading.hass = hass;
    root.querySelector(".heading-card")?.replaceChildren(heading);

    const favorites = favoriteEntityIds(
      hass,
      config.areaId,
      this._deviceIds,
      this._entityIds
    );
    const favoriteGrid = root.querySelector<HTMLElement>(".favorite-grid");
    const favoriteList = root.querySelector<HTMLElement>(".favorite-list");
    const deviceGroups = root.querySelector<HTMLElement>(".device-groups");
    if (!favoriteGrid || !favoriteList || !deviceGroups) return;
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
    } else {
      for (const entityId of favorites) {
        favoriteGrid.append(this._createFavoriteCard(helpers, hass, entityId));
        favoriteList.append(
          this._createManageRow(helpers, hass, entityId, locale.removeFavorite, "mdi:minus", () =>
            this._toggleFavorite(entityId)
          )
        );
      }
    }

    const grouped = groupEntitiesByArea(
      hass,
      config.areaId,
      config.automationAreas
    );
    const categories: Array<[keyof ObzorGroupedEntities, string]> = [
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
        const isFavorite = favorites.some((favoriteId) =>
          this._sameFavorite(hass, favoriteId, entityId)
        );
        rows.append(
          this._createManageRow(
            helpers,
            hass,
            entityId,
            isFavorite ? locale.removeFavorite : locale.addFavorite,
            isFavorite ? "mdi:minus" : "mdi:plus",
            () => this._toggleFavorite(entityId)
          )
        );
      }
      category.append(categoryHeading, rows);
      deviceGroups.append(category);
    }

    if (reopenDialog) {
      const dialog = root.querySelector<HTMLDialogElement>("dialog.manager");
      if (dialog && !dialog.open) dialog.showModal();
    }
  }

  private _createFavoriteCard(
    helpers: CardHelpers,
    hass: FavoriteEntityHass,
    entityId: string
  ): HTMLElement & { hass?: unknown; setConfig?: (config: Record<string, unknown>) => void } {
    const config = createFavoriteCardConfig(entityId);
    const tile = helpers.createCardElement(config);
    tile.classList.add("favorite-card");
    if (entityId.startsWith("switch.") || entityId.startsWith("vacuum.")) {
      tile.classList.add("favorite-card--narrow");
    }
    tile.hass = hass;
    return tile;
  }

  private _createManageRow(
    helpers: CardHelpers,
    hass: FavoriteEntityHass,
    entityId: string,
    label: string,
    icon: string,
    action: () => void
  ): HTMLElement {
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

  private _sameFavorite(
    hass: FavoriteEntityHass,
    favoriteEntityId: string,
    candidateEntityId: string
  ): boolean {
    if (favoriteEntityId === candidateEntityId) return true;
    const favoriteDeviceId = hass.entities?.[favoriteEntityId]?.device_id;
    return !!favoriteDeviceId && favoriteDeviceId === hass.entities?.[candidateEntityId]?.device_id;
  }

  private async _toggleFavorite(entityId: string): Promise<void> {
    if (!this._hass) return;
    const deviceId = this._hass.entities?.[entityId]?.device_id;
    try {
      const result = await this._hass.callWS<FavoritesMessage>({
        type: "obzor_plus/toggle_favorite",
        ...(deviceId ? { device_id: deviceId } : { entity_id: entityId }),
      });
      this._deviceIds = result.device_ids;
      this._entityIds = result.entity_ids;
      this._render();
    } catch (error) {
      console.error("Unable to update Obzor+ favorite", error);
    }
  }
}

if (!customElements.get("obzor-plus-main-section")) {
  customElements.define("obzor-plus-main-section", ObzorPlusMainSection);
}
