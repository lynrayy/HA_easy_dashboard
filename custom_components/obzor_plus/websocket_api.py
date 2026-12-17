"""WebSocket commands for Obzor+ favorites."""

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import (
    async_dispatcher_connect,
    async_dispatcher_send,
)

from .const import SIGNAL_FAVORITES_UPDATED, SIGNAL_SETTINGS_UPDATED
from .storage import FavoritesStore


@websocket_api.async_response
async def websocket_get_favorites(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the shared favorite device IDs."""
    connection.send_result(
        msg["id"],
        {
            "device_ids": hass.data["obzor_plus"]["favorites"].device_ids,
            "entity_ids": hass.data["obzor_plus"]["favorites"].entity_ids,
        },
    )


@callback
def websocket_subscribe_favorites(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Subscribe to shared favorite changes."""
    @callback
    def send_favorites() -> None:
        connection.send_event(
            msg["id"],
            {
                "device_ids": hass.data["obzor_plus"]["favorites"].device_ids,
                "entity_ids": hass.data["obzor_plus"]["favorites"].entity_ids,
            },
        )

    unsub = async_dispatcher_connect(hass, SIGNAL_FAVORITES_UPDATED, send_favorites)
    connection.subscriptions[msg["id"]] = unsub
    connection.send_result(msg["id"])
    send_favorites()


@websocket_api.async_response
async def websocket_toggle_favorite(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Toggle a favorite device for every user."""
    device_id = msg.get("device_id")
    entity_id = msg.get("entity_id")
    if bool(device_id) == bool(entity_id):
        connection.send_error(
            msg["id"], websocket_api.ERR_INVALID_FORMAT,
            "Exactly one of device_id or entity_id is required",
        )
        return
    if device_id and not dr.async_get(hass).async_get(device_id):
        connection.send_error(
            msg["id"], websocket_api.ERR_NOT_FOUND, "Unknown device"
        )
        return
    if entity_id:
        entity_entry = er.async_get(hass).async_get(entity_id)
        if not entity_entry:
            connection.send_error(
                msg["id"], websocket_api.ERR_NOT_FOUND, "Unknown entity"
            )
            return
        favorites = hass.data["obzor_plus"]["favorites"]
        if "favorite" in msg:
            await favorites.async_set_entity_favorite(
                entity_id,
                device_id=entity_entry.device_id,
                favorite=msg["favorite"],
            )
        else:
            await favorites.async_toggle(entity_id=entity_id)
    else:
        await hass.data["obzor_plus"]["favorites"].async_toggle(
            device_id=device_id
        )
    async_dispatcher_send(hass, SIGNAL_FAVORITES_UPDATED)
    connection.send_result(
        msg["id"],
        {
            "device_ids": hass.data["obzor_plus"]["favorites"].device_ids,
            "entity_ids": hass.data["obzor_plus"]["favorites"].entity_ids,
        },
    )


@websocket_api.async_response
async def websocket_get_settings(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    connection.send_result(msg["id"], hass.data["obzor_plus"]["settings"].data)


@callback
def websocket_subscribe_settings(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    @callback
    def send_settings() -> None:
        connection.send_event(
            msg["id"],
            hass.data["obzor_plus"]["settings"].data,
        )

    unsub = async_dispatcher_connect(hass, SIGNAL_SETTINGS_UPDATED, send_settings)
    connection.subscriptions[msg["id"]] = unsub
    connection.send_result(msg["id"])
    send_settings()


@websocket_api.async_response
async def websocket_save_settings(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    settings = msg.get("settings")
    if not isinstance(settings, dict):
        connection.send_error(
            msg["id"], websocket_api.ERR_INVALID_FORMAT, "settings must be an object"
        )
        return
    await hass.data["obzor_plus"]["settings"].async_save(settings)
    async_dispatcher_send(hass, SIGNAL_SETTINGS_UPDATED)
    connection.send_result(msg["id"], hass.data["obzor_plus"]["settings"].data)


def async_setup(hass: HomeAssistant) -> None:
    """Register favorite commands."""
    websocket_api.async_register_command(
        hass,
        "obzor_plus/favorites",
        websocket_get_favorites,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {vol.Required("type"): "obzor_plus/favorites"}
        ),
    )
    websocket_api.async_register_command(
        hass,
        "obzor_plus/subscribe_favorites",
        websocket_subscribe_favorites,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {vol.Required("type"): "obzor_plus/subscribe_favorites"}
        ),
    )
    websocket_api.async_register_command(
        hass,
        "obzor_plus/toggle_favorite",
        websocket_toggle_favorite,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {
                vol.Required("type"): "obzor_plus/toggle_favorite",
                vol.Optional("device_id"): str,
                vol.Optional("entity_id"): str,
                vol.Optional("favorite"): bool,
            }
        ),
    )
    websocket_api.async_register_command(
        hass,
        "obzor_plus/settings",
        websocket_get_settings,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {vol.Required("type"): "obzor_plus/settings"}
        ),
    )
    websocket_api.async_register_command(
        hass,
        "obzor_plus/subscribe_settings",
        websocket_subscribe_settings,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {vol.Required("type"): "obzor_plus/subscribe_settings"}
        ),
    )
    websocket_api.async_register_command(
        hass,
        "obzor_plus/save_settings",
        websocket_save_settings,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {
                vol.Required("type"): "obzor_plus/save_settings",
                vol.Required("settings"): dict,
            }
        ),
    )
