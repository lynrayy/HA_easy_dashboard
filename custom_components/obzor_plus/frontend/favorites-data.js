import { isRealEntity, resolveAreaId } from "./device-sections.js?v=a46af252f478db68";
export function favoriteEntityIds(hass, areaId, deviceIds, entityIds = []) {
    const favorites = new Set(deviceIds);
    const favoriteEntities = new Set(entityIds);
    return Object.keys(hass.states).filter((entityId) => {
        const entry = isRealEntity(hass, entityId);
        return (!!entry &&
            (favoriteEntities.has(entityId) ||
                (!!entry.device_id && favorites.has(entry.device_id))) &&
            resolveAreaId(hass, entityId) === areaId);
    });
}
