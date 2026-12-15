const EXCLUDED_DEVICE_NAME_PARTS = [
    "phone",
    "telephone",
    "smartphone",
    "mobile",
    "laptop",
    "notebook",
    "remote",
];
export function isRealEntity(hass, entityId) {
    const entry = hass.entities?.[entityId];
    if (!entry || !entry.device_id)
        return undefined;
    if (entry.hidden_by || entry.disabled_by || entry.entity_category)
        return undefined;
    const device = hass.devices?.[entry.device_id];
    if (!device || device.disabled_by)
        return undefined;
    return entry;
}
export function resolveAreaId(hass, entityId) {
    const entry = isRealEntity(hass, entityId);
    if (!entry)
        return undefined;
    if (entry.area_id)
        return entry.area_id;
    if (!entry.device_id)
        return undefined;
    return hass.devices?.[entry.device_id]?.area_id ?? undefined;
}
export function resolveAutomationAreaId(hass, entityId) {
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
    const entry = isRealEntity(hass, entityId);
    if (!entry || !entry.device_id)
        return false;
    const device = hass.devices?.[entry.device_id];
    if (isExcludedMobileDevice(device))
        return false;
    const domain = entityId.split(".", 1)[0];
    if (domain === "vacuum" || domain === "lawn_mower")
        return true;
    if (domain !== "sensor" && domain !== "binary_sensor")
        return false;
    return hass.states[entityId]?.attributes.device_class === "battery";
}
export function groupEntitiesByArea(hass, areaId) {
    const result = {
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
            if (resolveAutomationAreaId(hass, entityId) === areaId) {
                result.automations.push(entityId);
            }
        }
        else if (resolveAreaId(hass, entityId) === areaId) {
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
    }
    return result;
}
