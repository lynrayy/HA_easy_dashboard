import { isRealEntity, resolveAreaId } from "./device-sections.js";
import type { ObzorGroupingHass } from "./device-sections.js";

export function favoriteEntityIds(
  hass: ObzorGroupingHass,
  areaId: string,
  deviceIds: readonly string[],
  entityIds: readonly string[] = []
): string[] {
  const favorites = new Set(deviceIds);
  const favoriteEntities = new Set(entityIds);
  return Object.keys(hass.states).filter((entityId) => {
    const entry = isRealEntity(hass, entityId);
    return (
      !!entry &&
      (favoriteEntities.has(entityId) ||
        (!!entry.device_id && favorites.has(entry.device_id))) &&
      resolveAreaId(hass, entityId) === areaId
    );
  });
}
