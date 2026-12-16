export interface ObzorEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  area_id?: string | null;
  disabled_by?: unknown;
  hidden_by?: unknown;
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

export function isRealEntity(
  hass: ObzorGroupingHass,
  entityId: string
): ObzorEntityRegistryEntry | undefined {
  const entry = hass.entities?.[entityId];
  if (!entry) return undefined;
  if (entry.hidden_by || entry.disabled_by || entry.entity_category) return undefined;

  if (entry.device_id) {
    const device = hass.devices?.[entry.device_id];
    if (!device || device.disabled_by) return undefined;
  } else if (entry.platform !== "template") {
    return undefined;
  }
  return entry;
}

export function resolveAreaId(
  hass: ObzorGroupingHass,
  entityId: string
): string | undefined {
  const entry = isRealEntity(hass, entityId);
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
  const entry = isRealEntity(hass, entityId);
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
    const domain = entityId.split(".", 1)[0];
    if (domain === "automation") {
      const referencedAreas = automationAreas?.[entityId];
      const belongsToArea =
        referencedAreas
          ? referencedAreas.includes(areaId)
          : resolveAutomationAreaId(hass, entityId) === areaId;
      if (belongsToArea) {
        result.automations.push(entityId);
      }
    } else if (resolveAreaId(hass, entityId) === areaId) {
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
