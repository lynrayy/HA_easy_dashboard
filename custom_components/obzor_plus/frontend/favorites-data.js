import { getVisibleEntityEntry, isHiddenEntityType, isRealEntity, resolveAreaId, } from "./device-sections.js?v=2c1361bdbb3bf518";
export function favoriteEntityIds(hass, areaId, deviceIds, entityIds = [], hiddenTypes = []) {
    const favorites = new Set(deviceIds);
    const favoriteEntities = new Set(entityIds);
    return Object.keys(hass.states).filter((entityId) => {
        const entry = favoriteEntities.has(entityId)
            ? getVisibleEntityEntry(hass, entityId, true)
            : isRealEntity(hass, entityId, true);
        return (!!entry &&
            !isHiddenEntityType(entityId, hass.states[entityId], hiddenTypes) &&
            (favoriteEntities.has(entityId) ||
                (!!entry.device_id && favorites.has(entry.device_id))) &&
            resolveAreaId(hass, entityId, true) === areaId);
    });
}
