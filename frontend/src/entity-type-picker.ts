import {
  getEntityTypeName,
  getAvailableEntityTypes,
  type ObzorEntityType,
} from "./entity-type-picker-data.js";
import { getObzorLocale } from "./localization.js";

export interface ObzorTypePickerHass {
  language: string;
  states: Record<
    string,
    { entity_id: string; attributes: Record<string, unknown> }
  >;
  localize: (key: string) => string;
  loadBackendTranslation?: (
    category: "title" | "entity_component",
    integrations?: string | string[]
  ) => Promise<(key: string) => string>;
}

interface EntityTypePickerElement extends HTMLElement {
  disabled?: boolean;
  label?: string;
  value?: string[];
}

interface GenericPickerElement extends HTMLElement {
  disabled?: boolean;
  emptyLabel?: string;
  getItems?: () => PickerItem[];
  label?: string;
  noSort?: boolean;
  open?: (event?: Event) => Promise<void>;
  searchKeys?: Array<{ name: string; weight: number }>;
  searchLabel?: string;
  searchFn?: (
    search: string,
    filteredItems: PickerItem[],
    allItems: PickerItem[]
  ) => PickerItem[];
  rowRenderer?: (item: PickerItem, index: number) => Node;
  value?: string;
}

interface PickerItem {
  id: string;
  primary: string;
  icon?: string;
  domain?: string;
  deviceClass?: string;
  last?: boolean;
  search_labels?: Record<string, string>;
}

interface DomainIconElement extends HTMLElement {
  brandFallback?: boolean;
  deviceClass?: string;
  domain?: string;
  icon?: string;
  state?: string;
}

interface TreeIndicatorElement extends HTMLElement {
  end?: boolean;
}

const DOMAIN_ICONS: Record<string, string> = {
  automation: "mdi:robot",
  binary_sensor: "mdi:checkbox-marked-circle",
  button: "mdi:gesture-tap-button",
  climate: "mdi:thermostat",
  cover: "mdi:window-shutter",
  device_tracker: "mdi:cellphone",
  fan: "mdi:fan",
  input_boolean: "mdi:toggle-switch",
  input_number: "mdi:ray-vertex",
  light: "mdi:lightbulb",
  lock: "mdi:lock",
  media_player: "mdi:play-circle",
  number: "mdi:ray-vertex",
  scene: "mdi:palette",
  script: "mdi:script-text",
  sensor: "mdi:eye",
  switch: "mdi:toggle-switch",
  vacuum: "mdi:robot-vacuum",
};

class ObzorEntityTypePicker extends HTMLElement {
  private _hass?: ObzorTypePickerHass;
  private _value: string[] = [];
  private _label = "";
  private _disabled = false;
  private _translations: Record<string, string> = {};
  private _translationKey?: string;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  set hass(hass: ObzorTypePickerHass) {
    this._hass = hass;
    if (!customElements.get("ha-entity-type-picker")) {
      this._loadTranslations(hass);
    }
    this._render();
  }

  set value(value: string[] | undefined) {
    this._value = Array.isArray(value) ? [...value] : [];
    this._render();
  }

  get value(): string[] {
    return [...this._value];
  }

  set disabled(disabled: boolean) {
    this._disabled = disabled === true;
    this.toggleAttribute("disabled", this._disabled);
    this._render();
  }

  get disabled(): boolean {
    return this._disabled;
  }

  set label(label: string) {
    this._label = label;
    this._render();
  }

  connectedCallback(): void {
    this._render();
    this._watchForNativePicker();
  }

  private _hasHomeAssistantPrimitives(): boolean {
    return [
      "ha-generic-picker",
      "ha-chip-set",
      "ha-input-chip",
      "ha-button",
      "ha-icon",
      "ha-combo-box-item",
    ].every((tag) => customElements.get(tag));
  }

  private _watchForNativePicker(): void {
    void customElements.whenDefined("ha-entity-type-picker").then(() => {
      if (this.isConnected) this._render();
    });
    for (const tag of [
      "ha-generic-picker",
      "ha-chip-set",
      "ha-input-chip",
      "ha-button",
      "ha-icon",
      "ha-combo-box-item",
      "ha-domain-icon",
      "ha-tree-indicator",
    ]) {
      void customElements.whenDefined(tag).then(() => {
        if (this.isConnected) this._render();
      });
    }
  }

  private _loadTranslations(hass: ObzorTypePickerHass): void {
    if (!hass.loadBackendTranslation) {
      console.error("Home Assistant backend translations are unavailable for Obzor+");
      return;
    }
    const types = getAvailableEntityTypes(hass.states);
    const domains = [...new Set(types.map((type) => type.domain))];
    const translationKey = `${hass.language}:${domains.join(",")}`;
    if (this._translationKey === translationKey) return;
    this._translationKey = translationKey;

    void (async () => {
      await hass.loadBackendTranslation!("title", domains);
      const localize = await hass.loadBackendTranslation!(
        "entity_component",
        domains
      );
      if (this._translationKey !== translationKey) return;

      this._translations = Object.fromEntries(
        types.map((type) => {
          const key = type.deviceClass
            ? `component.${type.domain}.entity_component.${type.deviceClass}.name`
            : `component.${type.domain}.title`;
          return [key, localize(key)];
        })
      );
      this._render();
    })().catch((error: unknown) => {
      if (this._translationKey === translationKey) {
        this._translationKey = undefined;
      }
      console.error("Unable to load Home Assistant entity type translations", error);
    });
  }

  private _render(): void {
    const root = this.shadowRoot;
    const hass = this._hass;
    if (!root || !hass) return;

    if (customElements.get("ha-entity-type-picker")) {
      this._renderHomeAssistantPicker(root);
      return;
    }

    if (this._hasHomeAssistantPrimitives()) {
      this._renderHomeAssistantPrimitives(root);
      return;
    }

    this._renderFallback(root, hass);
  }

  private _renderHomeAssistantPicker(root: ShadowRoot): void {
    root.replaceChildren();
    const style = document.createElement("style");
    style.textContent = ":host([disabled]){opacity:.5;pointer-events:none}";
    const picker = document.createElement(
      "ha-entity-type-picker"
    ) as EntityTypePickerElement;
    picker.disabled = this._disabled;
    picker.label = this._label;
    picker.value = [...this._value];
    picker.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (this._disabled) return;
      const value = (event as CustomEvent<{ value: string[] }>).detail.value;
      this._value = [...value];
      this.dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: [...value] },
          bubbles: true,
          composed: true,
        })
      );
    });
    root.append(style, picker);
  }

  private _renderHomeAssistantPrimitives(root: ShadowRoot): void {
    const hass = this._hass!;
    const locale = getObzorLocale(hass.language);
    const types = getAvailableEntityTypes(hass.states);
    const items = this._createItems(types);
    root.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color)}
        :host([disabled]){opacity:.5;pointer-events:none}
        label{display:block;margin-bottom:var(--ha-space-2);font-weight:var(--ha-font-weight-medium)}
        ha-generic-picker{display:block;width:100%}
        ha-chip-set{background-color:var(--mdc-text-field-fill-color);border-bottom:1px solid var(--ha-color-border-neutral-normal);border-top-left-radius:var(--ha-border-radius-sm);border-top-right-radius:var(--ha-border-radius-sm);padding:var(--ha-space-3)}
        .tree-indicator{position:absolute;inset-inline-start:var(--ha-space-1,4px);top:0;width:var(--ha-space-12,48px);height:100%;pointer-events:none}
        .tree-indicator::before,.tree-indicator::after{position:absolute;content:""}
        .tree-indicator::before{inset-inline-start:50%;top:0;bottom:0;border-inline-start:1px dashed var(--divider-color)}
        .tree-indicator--end::before{bottom:50%}
        .tree-indicator::after{inset-inline-start:50%;top:50%;width:12px;border-top:1px dashed var(--divider-color)}
      </style>
      <label id="entity-type-label"></label>
      <ha-generic-picker>
        <ha-chip-set slot="field" aria-labelledby="entity-type-label"></ha-chip-set>
      </ha-generic-picker>`;
    root.querySelector("label")!.textContent = this._label;

    const picker = root.querySelector<GenericPickerElement>("ha-generic-picker")!;
    picker.label = this._label;
    picker.disabled = this._disabled;
    picker.searchLabel = locale.typePickerSearch;
    picker.emptyLabel = locale.typePickerNoTypes;
    picker.value = "";
    picker.noSort = true;
    picker.searchKeys = [
      { name: "primary", weight: 10 },
      { name: "id", weight: 3 },
      { name: "search_labels.domain", weight: 5 },
    ];
    picker.getItems = () => items.filter((item) => this._isAvailable(item));
    picker.rowRenderer = (item) => this._renderPickerRow(item);
    picker.searchFn = (_search, filteredItems, allItems) => {
      const matchedIds = new Set(filteredItems.map((item) => item.id));
      const matchedDomains = new Set(
        filteredItems.map((item) => item.id.split("/", 1)[0])
      );
      const ordered = [...matchedDomains].flatMap((domain) =>
        allItems.filter((item) => {
          const [itemDomain, deviceClass] = item.id.split("/", 2);
          return (
            itemDomain === domain && (!deviceClass || matchedIds.has(item.id))
          );
        })
      );
      const allIds = new Set(allItems.map((item) => item.id));
      return this._markLastDeviceClasses([
        ...ordered,
        ...filteredItems.filter((item) => !allIds.has(item.id)),
      ]);
    };

    const chips = root.querySelector("ha-chip-set")!;
    for (const key of this._value) {
      const chip = this._createChip(key, types, locale.typePickerRemove);
      chips.append(chip);
    }

    const addButton = document.createElement("ha-button");
    addButton.setAttribute("size", "s");
    addButton.setAttribute("appearance", "filled");
    if (this._disabled) addButton.setAttribute("disabled", "");
    const addIcon = document.createElement("ha-icon");
    addIcon.setAttribute("slot", "start");
    addIcon.setAttribute("icon", "mdi:plus");
    addButton.append(addIcon, document.createTextNode(locale.typePickerAdd));
    addButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (this._disabled) return;
      void picker.open?.(event);
    });
    chips.append(addButton);

    picker.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      const key = (event as CustomEvent<{ value?: string }>).detail.value;
      if (!key) return;
      const type = types.find((candidate) => candidate.key === key);
      if (!type) return;
      const next = type.deviceClass
        ? [...this._value, key]
        : [
            ...this._value.filter(
              (selected) => selected.split("/", 1)[0] !== type.domain
            ),
            key,
          ];
      this._setValue(next);
    });
  }

  private _createItems(types: ObzorEntityType[]): PickerItem[] {
    const domains = types
      .filter((type) => !type.deviceClass)
      .sort((left, right) =>
        this._domainName(left.domain).localeCompare(
          this._domainName(right.domain),
          this._hass?.language
        )
      );
    return domains.flatMap((domain) => {
      const classes = types
        .filter((type) => type.domain === domain.domain && type.deviceClass)
        .sort((left, right) =>
          this._deviceClassName(left).localeCompare(
            this._deviceClassName(right),
            this._hass?.language
          )
        );
      return [
        {
          id: domain.key,
          primary: this._domainName(domain.domain),
          icon: DOMAIN_ICONS[domain.domain],
          domain: domain.domain,
        },
        ...classes.map((type, index) => ({
          id: type.key,
          primary: this._deviceClassName(type),
          icon: DOMAIN_ICONS[type.domain],
          domain: type.domain,
          deviceClass: type.deviceClass,
          last: index === classes.length - 1,
          search_labels: { domain: this._domainName(type.domain) },
        })),
      ];
    });
  }

  private _markLastDeviceClasses(items: PickerItem[]): PickerItem[] {
    return items.map((item, index) => {
      if (!item.deviceClass) return item;
      const next = items[index + 1];
      return {
        ...item,
        last: !next?.deviceClass || next.domain !== item.domain,
      };
    });
  }

  private _renderPickerRow(item: PickerItem): Node {
    const row = document.createElement("ha-combo-box-item");
    row.setAttribute("type", "button");
    row.setAttribute("compact", "");

    if (item.deviceClass) {
      row.style.position = "relative";
      const tree = customElements.get("ha-tree-indicator")
        ? (document.createElement(
            "ha-tree-indicator"
          ) as TreeIndicatorElement)
        : document.createElement("span");
      tree.slot = "start";
      if ("end" in tree) {
        (tree as TreeIndicatorElement).end = item.last;
        tree.style.cssText =
          "width:var(--ha-space-12);position:absolute;top:0;height:100%;inset-inline-start:var(--ha-space-1)";
      } else {
        tree.style.cssText =
          "position:absolute;inset-inline-start:var(--ha-space-1,4px);top:0;width:var(--ha-space-12,48px);height:100%;pointer-events:none";
        const verticalLine = document.createElement("span");
        verticalLine.style.cssText = `position:absolute;inset-inline-start:50%;top:0;bottom:${item.last ? "50%" : "0"};border-inline-start:1px dashed var(--divider-color)`;
        const horizontalLine = document.createElement("span");
        horizontalLine.style.cssText =
          "position:absolute;inset-inline-start:50%;top:50%;width:12px;border-top:1px dashed var(--divider-color)";
        tree.append(verticalLine, horizontalLine);
      }
      row.append(tree);
    }

    const icon = customElements.get("ha-domain-icon")
      ? (document.createElement("ha-domain-icon") as DomainIconElement)
      : document.createElement("ha-icon");
    icon.slot = "start";
    if (item.deviceClass) {
      icon.style.marginInlineStart = "var(--ha-space-12,48px)";
    }
    if ("domain" in icon) {
      const domainIcon = icon as DomainIconElement;
      domainIcon.domain = item.domain;
      domainIcon.deviceClass = item.deviceClass;
      domainIcon.state = item.domain === "binary_sensor" ? "on" : undefined;
      domainIcon.icon = item.id === "sensor/battery" ? "mdi:battery" : undefined;
      domainIcon.brandFallback = !item.deviceClass;
    } else {
      icon.setAttribute("icon", item.icon ?? "mdi:shape");
    }
    row.append(icon);

    const label = document.createElement("span");
    label.slot = "headline";
    label.textContent = item.primary;
    row.append(label);
    return row;
  }

  private _createChip(
    key: string,
    types: ObzorEntityType[],
    removeLabel: string
  ): HTMLElement {
    const type = types.find((candidate) => candidate.key === key);
    const label = type ? this._chipLabel(type, types) : key.replace("/", " · ");
    const chip = document.createElement("ha-input-chip");
    chip.setAttribute("selected", "");
    chip.setAttribute("label", label);
    if (this._disabled) chip.setAttribute("disabled", "");
    chip.dataset.key = key;
    const icon = document.createElement("ha-icon");
    icon.setAttribute("slot", "icon");
    icon.setAttribute("icon", type ? this._iconForType(type) : "mdi:shape");
    chip.append(icon, document.createTextNode(label));
    chip.setAttribute("aria-label", `${removeLabel}: ${label}`);
    chip.addEventListener("remove", () => {
      this._setValue(this._value.filter((selected) => selected !== key));
    });
    return chip;
  }

  private _chipLabel(type: ObzorEntityType, types: ObzorEntityType[]): string {
    if (!type.deviceClass) return this._domainName(type.domain);
    const deviceClassName = this._deviceClassName(type);
    const duplicate = types.filter(
      (candidate) =>
        candidate.deviceClass &&
        this._deviceClassName(candidate) === deviceClassName
    ).length > 1;
    return duplicate
      ? `${this._domainName(type.domain)} · ${deviceClassName}`
      : deviceClassName;
  }

  private _domainName(domain: string): string {
    return this._localized({ key: domain, domain });
  }

  private _deviceClassName(type: ObzorEntityType): string {
    return getEntityTypeName(type, this._localize, this._translations);
  }

  private _localize = (key: string): string => this._hass?.localize(key) ?? "";

  private _localized(type: ObzorEntityType): string {
    return getEntityTypeName(type, this._localize, this._translations);
  }

  private _iconForType(type: ObzorEntityType): string {
    if (type.key === "sensor/battery") return "mdi:battery";
    if (type.deviceClass === "problem") return "mdi:alert-circle";
    return DOMAIN_ICONS[type.domain] ?? "mdi:shape";
  }

  private _isAvailable(item: PickerItem): boolean {
    if (this._value.includes(item.id)) return false;
    const [domain, deviceClass] = item.id.split("/", 2);
    return !deviceClass || !this._value.includes(domain);
  }

  private _renderFallback(root: ShadowRoot, hass: ObzorTypePickerHass): void {
    const locale = getObzorLocale(hass.language);
    const types = getAvailableEntityTypes(hass.states);
    root.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color);font-family:inherit}
        :host([disabled]){opacity:.5;pointer-events:none}
        .label{display:block;margin-bottom:8px;font-weight:var(--ha-font-weight-medium,500)}
        .field{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:44px;padding:8px 12px;background:var(--mdc-text-field-fill-color,var(--secondary-background-color));border-bottom:1px solid var(--divider-color)}
        .chip{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding:0 10px;border:0;border-radius:20px;background:var(--disabled-color,#d6d6d6);color:var(--primary-text-color);font:inherit}
        .remove{padding:0;border:0;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
        .add{display:inline-flex;align-items:center;gap:7px;min-height:32px;padding:0 12px;border:0;border-radius:20px;background:var(--primary-color);color:var(--text-primary-color,#fff);font:inherit;cursor:pointer}
        .popup{position:absolute;z-index:10;top:calc(100% + 4px);left:0;right:0;max-height:340px;padding:8px;background:var(--card-background-color);border-radius:8px;box-shadow:var(--ha-card-box-shadow,0 4px 16px #0004);overflow:auto}
        .popup[hidden]{display:none}
        .search{box-sizing:border-box;width:100%;height:40px;margin-bottom:8px;padding:0 12px;border:1px solid var(--primary-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
        .option{position:relative;display:block;width:100%;min-height:44px;padding:8px 12px;border:0;background:transparent;color:var(--primary-text-color);font:inherit;text-align:left;cursor:pointer}
        .option:hover,.option:focus-visible{background:var(--secondary-background-color)}
        .option--class{padding-left:36px}
        .tree-indicator{position:absolute;inset-inline-start:var(--ha-space-1,4px);top:0;width:var(--ha-space-12,48px);height:100%;pointer-events:none}
        .tree-indicator::before,.tree-indicator::after{position:absolute;content:""}
        .tree-indicator::before{inset-inline-start:50%;top:0;bottom:0;border-inline-start:1px dashed var(--divider-color)}
        .tree-indicator--end::before{bottom:50%}
        .tree-indicator::after{inset-inline-start:50%;top:50%;width:12px;border-top:1px dashed var(--divider-color)}
      </style>
      <label class="label"></label>
      <div class="field">
        <div class="chips"></div>
        <button class="add" type="button" aria-expanded="false"><span aria-hidden="true">＋</span><span></span></button>
        <div class="popup" hidden><input class="search" type="search" autocomplete="off"><div class="options"></div></div>
      </div>`;
    root.querySelector(".label")!.textContent = this._label;
    root.querySelector(".add span:last-child")!.textContent = locale.typePickerAdd;
    const search = root.querySelector<HTMLInputElement>(".search")!;
    search.placeholder = locale.typePickerSearch;
    search.disabled = this._disabled;
    const chips = root.querySelector<HTMLElement>(".chips")!;

    for (const key of this._value) {
      const type = types.find((candidate) => candidate.key === key);
      const chip = document.createElement("span");
      chip.className = "chip";
      const text = document.createElement("span");
      text.textContent = type
        ? this._chipLabel(type, types)
        : key.replace("/", " · ");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.disabled = this._disabled;
      remove.setAttribute("aria-label", `${locale.typePickerRemove}: ${text.textContent}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        this._setValue(this._value.filter((item) => item !== key));
      });
      chip.append(text, remove);
      chips.append(chip);
    }

    const options = root.querySelector<HTMLElement>(".options")!;
    const addButton = root.querySelector<HTMLButtonElement>(".add")!;
    addButton.disabled = this._disabled;
    const renderOptions = () => {
      options.replaceChildren();
      const query = search.value.trim().toLocaleLowerCase();
      const visible = types.filter((type) => {
        if (this._value.includes(type.key)) return false;
        if (
          type.deviceClass &&
          this._value.includes(type.domain)
        ) return false;
        return !query || this._deviceClassName(type).toLocaleLowerCase().includes(query) ||
          this._domainName(type.domain).toLocaleLowerCase().includes(query);
      });
      for (const type of visible) {
        const option = document.createElement("button");
        option.type = "button";
        option.disabled = this._disabled;
        option.className = type.deviceClass ? "option option--class" : "option";
        const label = document.createElement("span");
        label.textContent = type.deviceClass
          ? this._deviceClassName(type)
          : this._domainName(type.domain);
        if (type.deviceClass) {
          const index = types.indexOf(type);
          const next = types[index + 1];
          const tree = document.createElement("span");
          tree.className = `tree-indicator${!next?.deviceClass || next.domain !== type.domain ? " tree-indicator--end" : ""}`;
          option.append(tree);
        }
        option.append(label);
        option.addEventListener("click", () => {
          const next = type.deviceClass
            ? [...this._value, type.key]
            : [
                ...this._value.filter((item) => item.split("/", 1)[0] !== type.domain),
                type.key,
              ];
          this._setValue(next);
        });
        options.append(option);
      }
      if (visible.length === 0) {
        const empty = document.createElement("div");
        empty.className = "option";
        empty.textContent = locale.typePickerNoTypes;
        options.append(empty);
      }
    };
    addButton.addEventListener("click", () => {
      const popup = root.querySelector<HTMLElement>(".popup")!;
      const open = popup.hidden;
      popup.hidden = !open;
      addButton.setAttribute("aria-expanded", String(open));
      if (open) search.focus();
    });
    search.addEventListener("input", renderOptions);
    renderOptions();
  }

  private _setValue(value: string[]): void {
    if (this._disabled) return;
    this._value = value;
    this._render();
    this.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: { value: [...value] },
        bubbles: true,
        composed: true,
      })
    );
  }
}

customElements.define("obzor-plus-entity-type-picker", ObzorEntityTypePicker);
