export interface ObzorEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  area_id?: string | null;
  disabled_by?: unknown;
  hidden?: boolean;
  entity_category?: unknown;
  platform?: string;
}

export interface ObzorDeviceRegistryEntry {
  id: string;
  area_id?: string | null;
  disabled_by?: unknown;
  manufacturer?: string | null;
  model?: string | null;
  name_by_user?: string | null;
  name?: string | null;
}

export interface ObzorState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export function isHiddenEntityType(
  entityId: string,
  state: ObzorState | undefined,
  hiddenTypes: readonly string[]
): boolean {
  const [domain] = entityId.split(".", 1);
  return hiddenTypes.some((type) => {
    const separator = type.indexOf("/");
    if (separator === -1) return type === domain;
    return (
      type.slice(0, separator) === domain &&
      type.slice(separator + 1) ===
        (state?.attributes.device_class ?? "none")
    );
  });
}

export interface ObzorGroupingHass {
  states: Record<string, ObzorState>;
  areas?: Record<string, unknown>;
  entities?: Record<string, ObzorEntityRegistryEntry>;
  devices?: Record<string, ObzorDeviceRegistryEntry>;
}

export interface ObzorGroupedEntities {
  main: string[];
  lighting: string[];
  sockets: string[];
  mobile: string[];
  automations: string[];
  other: string[];
}

export interface ObzorOtherEntityGroup {
  domain: string;
  entityIds: string[];
}

const EXCLUDED_DEVICE_NAME_PARTS = [
  "phone",
  "telephone",
  "smartphone",
  "mobile",
  "laptop",
  "notebook",
  "remote",
];

function isHiddenOnDashboard(
  hass: ObzorGroupingHass,
  entityId: string
): boolean {
  return hass.entities?.[entityId]?.hidden === true;
}

export function isRealEntity(
  hass: ObzorGroupingHass,
  entityId: string,
  includeHidden = false
): ObzorEntityRegistryEntry | undefined {
  const entry = getVisibleEntityEntry(hass, entityId, includeHidden);
  if (!entry) return undefined;

  if (entry.device_id) return entry;
  if (entry.platform !== "template") return undefined;
  return entry;
}

export function getVisibleEntityEntry(
  hass: ObzorGroupingHass,
  entityId: string,
  includeHidden = false,
  includeDiagnostic = false
): ObzorEntityRegistryEntry | undefined {
  const entry = hass.entities?.[entityId];
  const isDiagnostic =
    includeDiagnostic && entry?.entity_category === "diagnostic";
  if (
    !entry ||
    (entry.hidden && !includeHidden) ||
    entry.disabled_by ||
    (entry.entity_category && !isDiagnostic)
  ) {
    return undefined;
  }
  if (entry.device_id) {
    const device = hass.devices?.[entry.device_id];
    if (!device || device.disabled_by) return undefined;
  }
  return entry;
}

function isBatteryEntity(
  hass: ObzorGroupingHass,
  entityId: string
): boolean {
  const domain = entityId.split(".", 1)[0];
  return (
    (domain === "sensor" || domain === "binary_sensor") &&
    hass.states[entityId]?.attributes.device_class === "battery"
  );
}

function getDiagnosticEntityEntry(
  hass: ObzorGroupingHass,
  entityId: string,
  includeHidden = false
): ObzorEntityRegistryEntry | undefined {
  const entry = getVisibleEntityEntry(hass, entityId, includeHidden, true);
  if (!entry || entry.entity_category !== "diagnostic") return undefined;
  return entry;
}

function getDiagnosticBatteryEntry(
  hass: ObzorGroupingHass,
  entityId: string,
  includeHidden = false
): ObzorEntityRegistryEntry | undefined {
  if (!isBatteryEntity(hass, entityId)) return undefined;
  const entry = getDiagnosticEntityEntry(hass, entityId, includeHidden);
  if (!entry) return undefined;
  if (!entry.device_id && entry.platform !== "template") return undefined;
  return entry;
}

export function resolveAreaId(
  hass: ObzorGroupingHass,
  entityId: string,
  includeHidden = false
): string | undefined {
  const entry =
    getVisibleEntityEntry(hass, entityId, includeHidden) ??
    getDiagnosticEntityEntry(hass, entityId, includeHidden);
  if (!entry) return undefined;
  if (entry.area_id) return entry.area_id;
  if (!entry.device_id) return undefined;
  return hass.devices?.[entry.device_id]?.area_id ?? undefined;
}

export function resolveAutomationAreaId(
  hass: ObzorGroupingHass,
  entityId: string,
  automationAreas?: Record<string, string[]>
): string | undefined {
  const referencedAreas = automationAreas?.[entityId];
  if (referencedAreas?.length) return referencedAreas[0];
  const entry = hass.entities?.[entityId];
  if (!entry) return undefined;
  if (entry.area_id) return entry.area_id;
  if (entry.device_id) {
    return hass.devices?.[entry.device_id]?.area_id ?? undefined;
  }
  return undefined;
}

function isExcludedMobileDevice(
  device: ObzorDeviceRegistryEntry | undefined
): boolean {
  if (!device) return false;
  const text = [
    device.name_by_user,
    device.name,
    device.manufacturer,
    device.model,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return EXCLUDED_DEVICE_NAME_PARTS.some((part) => text.includes(part));
}

export function isMobileEntity(
  hass: ObzorGroupingHass,
  entityId: string
): boolean {
  const entry =
    isRealEntity(hass, entityId) ?? getDiagnosticBatteryEntry(hass, entityId);
  if (!entry) return false;
  const device = entry.device_id
    ? hass.devices?.[entry.device_id]
    : undefined;
  if (isExcludedMobileDevice(device)) return false;

  const domain = entityId.split(".", 1)[0];
  if (domain === "vacuum" || domain === "lawn_mower") return true;

  if (domain !== "sensor" && domain !== "binary_sensor") return false;
  return hass.states[entityId]?.attributes.device_class === "battery";
}

export function groupEntitiesByArea(
  hass: ObzorGroupingHass,
  areaId: string,
  automationAreas?: Record<string, string[]>,
  hiddenTypes: readonly string[] = []
): ObzorGroupedEntities {
  const result: ObzorGroupedEntities = {
    main: [],
    lighting: [],
    sockets: [],
    mobile: [],
    automations: [],
    other: [],
  };

  for (const entityId of Object.keys(hass.states)) {
    if (isHiddenOnDashboard(hass, entityId)) continue;
    const domain = entityId.split(".", 1)[0];
    if (isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes)) continue;
    if (domain === "automation") {
      const referencedAreas = automationAreas?.[entityId];
      const belongsToArea =
        referencedAreas?.length
          ? referencedAreas.includes(areaId)
          : resolveAutomationAreaId(hass, entityId, automationAreas) === areaId;
      if (belongsToArea) {
        result.automations.push(entityId);
      }
    } else if (resolveAreaId(hass, entityId) === areaId) {
      const isReal = isRealEntity(hass, entityId) !== undefined;
      if (isReal && domain === "light") {
        result.lighting.push(entityId);
      } else if (isReal && domain === "switch") {
        result.sockets.push(entityId);
      } else if (isMobileEntity(hass, entityId)) {
        result.mobile.push(entityId);
      } else {
        result.other.push(entityId);
      }
    }
  }

  return result;
}

export function groupOtherEntitiesByDomain(
  entityIds: string[]
): ObzorOtherEntityGroup[] {
  const groups = new Map<string, string[]>();
  for (const entityId of entityIds) {
    const [domain] = entityId.split(".", 1);
    const entities = groups.get(domain) ?? [];
    entities.push(entityId);
    groups.set(domain, entities);
  }
  return [...groups.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([domain, ids]) => ({ domain, entityIds: ids }));
}

export function groupUnassignedEntities(
  hass: ObzorGroupingHass,
  hiddenTypes: readonly string[] = [],
  automationAreas?: Record<string, string[]>
): ObzorGroupedEntities {
  const result: ObzorGroupedEntities = {
    main: [],
    lighting: [],
    sockets: [],
    mobile: [],
    automations: [],
    other: [],
  };
  for (const entityId of Object.keys(hass.states)) {
    if (isHiddenOnDashboard(hass, entityId)) continue;
    const domain = entityId.split(".", 1)[0];
    if (domain === "automation") {
      if (
        isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes) ||
        resolveAutomationAreaId(hass, entityId, automationAreas) !== undefined
      ) continue;
      result.automations.push(entityId);
      continue;
    }
    if (
      isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes) ||
      resolveAreaId(hass, entityId) !== undefined
    ) continue;
    if (domain === "light") {
      result.lighting.push(entityId);
    } else if (domain === "switch") {
      result.sockets.push(entityId);
    } else if (isMobileEntity(hass, entityId)) {
      result.mobile.push(entityId);
    } else {
      result.other.push(entityId);
    }
  }
  return result;
}

export function shouldRegenerateForRegistryChanges(
  oldHass: ObzorGroupingHass,
  newHass: ObzorGroupingHass
): boolean {
  return (
    oldHass.entities !== newHass.entities ||
    oldHass.devices !== newHass.devices ||
    oldHass.areas !== newHass.areas
  );
}
