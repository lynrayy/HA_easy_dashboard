export function isHiddenEntityType(entityId, state, hiddenTypes) {
    const [domain] = entityId.split(".", 1);
    return hiddenTypes.some((type) => {
        const separator = type.indexOf("/");
        if (separator === -1)
            return type === domain;
        return (type.slice(0, separator) === domain &&
            type.slice(separator + 1) ===
                (state?.attributes.device_class ?? "none"));
    });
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
function isHiddenOnDashboard(hass, entityId) {
    return hass.entities?.[entityId]?.hidden === true;
}
export function isRealEntity(hass, entityId, includeHidden = false) {
    const entry = getVisibleEntityEntry(hass, entityId, includeHidden);
    if (!entry)
        return undefined;
    if (entry.device_id)
        return entry;
    if (entry.platform !== "template")
        return undefined;
    return entry;
}
export function getVisibleEntityEntry(hass, entityId, includeHidden = false, includeDiagnostic = false) {
    const entry = hass.entities?.[entityId];
    const isDiagnostic = includeDiagnostic && entry?.entity_category === "diagnostic";
    if (!entry ||
        (entry.hidden && !includeHidden) ||
        entry.disabled_by ||
        (entry.entity_category && !isDiagnostic)) {
        return undefined;
    }
    if (entry.device_id) {
        const device = hass.devices?.[entry.device_id];
        if (!device || device.disabled_by)
            return undefined;
    }
    return entry;
}
function isBatteryEntity(hass, entityId) {
    const domain = entityId.split(".", 1)[0];
    return ((domain === "sensor" || domain === "binary_sensor") &&
        hass.states[entityId]?.attributes.device_class === "battery");
}
function getDiagnosticEntityEntry(hass, entityId, includeHidden = false) {
    const entry = getVisibleEntityEntry(hass, entityId, includeHidden, true);
    if (!entry || entry.entity_category !== "diagnostic")
        return undefined;
    return entry;
}
function getDiagnosticBatteryEntry(hass, entityId, includeHidden = false) {
    if (!isBatteryEntity(hass, entityId))
        return undefined;
    const entry = getDiagnosticEntityEntry(hass, entityId, includeHidden);
    if (!entry)
        return undefined;
    if (!entry.device_id && entry.platform !== "template")
        return undefined;
    return entry;
}
export function resolveAreaId(hass, entityId, includeHidden = false) {
    const entry = getVisibleEntityEntry(hass, entityId, includeHidden) ??
        getDiagnosticEntityEntry(hass, entityId, includeHidden);
    if (!entry)
        return undefined;
    if (entry.area_id)
        return entry.area_id;
    if (!entry.device_id)
        return undefined;
    return hass.devices?.[entry.device_id]?.area_id ?? undefined;
}
export function resolveAutomationAreaId(hass, entityId, automationAreas) {
    const referencedAreas = automationAreas?.[entityId];
    if (referencedAreas?.length)
        return referencedAreas[0];
    const entry = hass.entities?.[entityId];
    if (!entry)
        return undefined;
    if (entry.area_id)
        return entry.area_id;
    if (entry.device_id) {
        return hass.devices?.[entry.device_id]?.area_id ?? undefined;
    }
    return undefined;
}
function isExcludedMobileDevice(device) {
    if (!device)
        return false;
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
export function isMobileEntity(hass, entityId) {
    const entry = isRealEntity(hass, entityId) ?? getDiagnosticBatteryEntry(hass, entityId);
    if (!entry)
        return false;
    const device = entry.device_id
        ? hass.devices?.[entry.device_id]
        : undefined;
    if (isExcludedMobileDevice(device))
        return false;
    const domain = entityId.split(".", 1)[0];
    if (domain === "vacuum" || domain === "lawn_mower")
        return true;
    if (domain !== "sensor" && domain !== "binary_sensor")
        return false;
    return hass.states[entityId]?.attributes.device_class === "battery";
}
export function groupEntitiesByArea(hass, areaId, automationAreas, hiddenTypes = []) {
    const result = {
        main: [],
        lighting: [],
        sockets: [],
        mobile: [],
        automations: [],
        other: [],
    };
    for (const entityId of Object.keys(hass.states)) {
        if (isHiddenOnDashboard(hass, entityId))
            continue;
        const domain = entityId.split(".", 1)[0];
        if (isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes))
            continue;
        if (domain === "automation") {
            const referencedAreas = automationAreas?.[entityId];
            const belongsToArea = referencedAreas?.length
                ? referencedAreas.includes(areaId)
                : resolveAutomationAreaId(hass, entityId, automationAreas) === areaId;
            if (belongsToArea) {
                result.automations.push(entityId);
            }
        }
        else if (resolveAreaId(hass, entityId) === areaId) {
            const isReal = isRealEntity(hass, entityId) !== undefined;
            if (isReal && domain === "light") {
                result.lighting.push(entityId);
            }
            else if (isReal && domain === "switch") {
                result.sockets.push(entityId);
            }
            else if (isMobileEntity(hass, entityId)) {
                result.mobile.push(entityId);
            }
            else {
                result.other.push(entityId);
            }
        }
    }
    return result;
}
export function groupOtherEntitiesByDomain(entityIds) {
    const groups = new Map();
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
export function groupUnassignedEntities(hass, hiddenTypes = [], automationAreas) {
    const result = {
        main: [],
        lighting: [],
        sockets: [],
        mobile: [],
        automations: [],
        other: [],
    };
    for (const entityId of Object.keys(hass.states)) {
        if (isHiddenOnDashboard(hass, entityId))
            continue;
        const domain = entityId.split(".", 1)[0];
        if (domain === "automation") {
            if (isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes) ||
                resolveAutomationAreaId(hass, entityId, automationAreas) !== undefined)
                continue;
            result.automations.push(entityId);
            continue;
        }
        if (isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes) ||
            resolveAreaId(hass, entityId) !== undefined)
            continue;
        if (domain === "light") {
            result.lighting.push(entityId);
        }
        else if (domain === "switch") {
            result.sockets.push(entityId);
        }
        else if (isMobileEntity(hass, entityId)) {
            result.mobile.push(entityId);
        }
        else {
            result.other.push(entityId);
        }
    }
    return result;
}
export function shouldRegenerateForRegistryChanges(oldHass, newHass) {
    return (oldHass.entities !== newHass.entities ||
        oldHass.devices !== newHass.devices ||
        oldHass.areas !== newHass.areas);
}
