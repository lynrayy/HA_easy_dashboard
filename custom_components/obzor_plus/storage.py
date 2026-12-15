"""Persistent storage for Obzor+ favorites."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import FAVORITES_STORAGE_KEY, FAVORITES_STORAGE_VERSION


class FavoritesStore:
    """Store the shared set of favorite device IDs."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, list[str]]] = Store(
            hass, FAVORITES_STORAGE_VERSION, FAVORITES_STORAGE_KEY
        )
        self._device_ids: set[str] = set()
        self._entity_ids: set[str] = set()

    async def async_load(self) -> None:
        """Load favorites from Home Assistant storage."""
        data = await self._store.async_load()
        if isinstance(data, dict):
            device_ids = data.get("device_ids", [])
            if isinstance(device_ids, list):
                self._device_ids = {
                    device_id
                    for device_id in device_ids
                    if isinstance(device_id, str) and device_id
                }
            entity_ids = data.get("entity_ids", [])
            if isinstance(entity_ids, list):
                self._entity_ids = {
                    entity_id
                    for entity_id in entity_ids
                    if isinstance(entity_id, str) and entity_id
                }

    @property
    def device_ids(self) -> list[str]:
        """Return a stable list of favorite device IDs."""
        return sorted(self._device_ids)

    @property
    def entity_ids(self) -> list[str]:
        """Return favorites for entities without a device registry entry."""
        return sorted(self._entity_ids)

    async def async_toggle(self, *, device_id: str | None = None, entity_id: str | None = None) -> None:
        """Toggle a device or standalone entity favorite and persist it."""
        favorites = self._device_ids if device_id else self._entity_ids
        favorite_id = device_id or entity_id
        if favorite_id is None:
            raise ValueError("A device_id or entity_id is required")
        if favorite_id in favorites:
            favorites.remove(favorite_id)
        else:
            favorites.add(favorite_id)
        await self._store.async_save(
            {"device_ids": self.device_ids, "entity_ids": self.entity_ids}
        )
