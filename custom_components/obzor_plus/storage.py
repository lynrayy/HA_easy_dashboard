"""Persistent storage for Obzor+ favorites."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import (
    FAVORITES_STORAGE_KEY,
    FAVORITES_STORAGE_VERSION,
    SETTINGS_STORAGE_KEY,
    SETTINGS_STORAGE_VERSION,
)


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
        """Return explicitly favorited entity IDs."""
        return sorted(self._entity_ids)

    async def async_toggle(self, *, device_id: str | None = None, entity_id: str | None = None) -> None:
        """Toggle a device or entity favorite and persist it."""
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

    async def async_set_entity_favorite(
        self,
        entity_id: str,
        *,
        device_id: str | None,
        favorite: bool,
    ) -> None:
        """Set one entity favorite and replace any legacy whole-device favorite."""
        if device_id:
            self._device_ids.discard(device_id)
        if favorite:
            self._entity_ids.add(entity_id)
        else:
            self._entity_ids.discard(entity_id)
        await self._store.async_save(
            {"device_ids": self.device_ids, "entity_ids": self.entity_ids}
        )


DEFAULT_SETTINGS: dict[str, object] = {
    "hide_empty_sections": False,
    "sections": {
        "main": True,
        "lighting": True,
        "sockets": True,
        "mobile": True,
        "automations": True,
        "other": True,
    },
    "hidden_device_types": [],
    "hidden_tabs": [],
}


class SettingsStore:
    """Store shared global Obzor+ settings."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, object]] = Store(
            hass, SETTINGS_STORAGE_VERSION, SETTINGS_STORAGE_KEY
        )
        sections = DEFAULT_SETTINGS["sections"]
        self._settings: dict[str, object] = {
            **DEFAULT_SETTINGS,
            "sections": dict(sections) if isinstance(sections, dict) else {},
            "hidden_device_types": [],
            "hidden_tabs": [],
        }

    async def async_load(self) -> None:
        data = await self._store.async_load()
        if not isinstance(data, dict):
            return
        sections = data.get("sections")
        defaults_sections = DEFAULT_SETTINGS["sections"]
        if not isinstance(sections, dict):
            sections = {}
        if not isinstance(defaults_sections, dict):
            defaults_sections = {}
        self._settings = {
            **DEFAULT_SETTINGS,
            **data,
            "sections": {**defaults_sections, **sections},
            "hidden_device_types": data.get("hidden_device_types", [])
            if isinstance(data.get("hidden_device_types"), list)
            else [],
            "hidden_tabs": data.get("hidden_tabs", [])
            if isinstance(data.get("hidden_tabs"), list)
            else [],
        }

    @property
    def data(self) -> dict[str, object]:
        return self._settings

    async def async_save(self, settings: dict[str, object]) -> None:
        sections = settings.get("sections")
        defaults_sections = DEFAULT_SETTINGS["sections"]
        if not isinstance(sections, dict):
            sections = {}
        if not isinstance(defaults_sections, dict):
            defaults_sections = {}
        hidden_types = settings.get("hidden_device_types")
        hidden_tabs = settings.get("hidden_tabs")
        self._settings = {
            **DEFAULT_SETTINGS,
            **settings,
            "sections": {**defaults_sections, **sections},
            "hidden_device_types": hidden_types if isinstance(hidden_types, list) else [],
            "hidden_tabs": hidden_tabs if isinstance(hidden_tabs, list) else [],
        }
        await self._store.async_save(self._settings)
