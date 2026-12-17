"""The Obzor+ custom integration."""

from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.components import websocket_api as ha_websocket_api
from homeassistant.components.automation import areas_in_automation
from homeassistant.components.lovelace.const import (
    LOVELACE_DATA,
    MODE_STORAGE,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, FRONTEND_MODULE_URL
from .storage import FavoritesStore, SettingsStore
from .websocket_api import async_setup as async_setup_websocket


@ha_websocket_api.async_response
async def websocket_get_automation_areas(
    hass: HomeAssistant,
    connection: ha_websocket_api.ActiveConnection,
    msg: dict,
) -> None:
    """Get area references for automation entities."""
    result = {}
    for entity_id in hass.states.async_entity_ids("automation"):
        result[entity_id] = areas_in_automation(hass, entity_id)
    connection.send_result(msg["id"], result)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up the Obzor+ integration."""
    favorites = FavoritesStore(hass)
    await favorites.async_load()
    settings = SettingsStore(hass)
    await settings.async_load()
    hass.data.setdefault(DOMAIN, {})["favorites"] = favorites
    hass.data.setdefault(DOMAIN, {})["settings"] = settings
    async_setup_websocket(hass)

    ha_websocket_api.async_register_command(
        hass,
        "obzor_plus/automation_areas",
        websocket_get_automation_areas,
        ha_websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend(
            {"type": "obzor_plus/automation_areas"}
        ),
    )

    frontend_dir = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [StaticPathConfig("/obzor_plus", str(frontend_dir), False)]
    )

    lovelace_data = hass.data.get(LOVELACE_DATA)
    if lovelace_data is not None and lovelace_data.resource_mode == MODE_STORAGE:
        resources = lovelace_data.resources
        await resources.async_get_info()
        version_file = frontend_dir / "frontend-version.txt"
        version = (
            (
                await hass.async_add_executor_job(version_file.read_text, "utf-8")
            ).strip()
            if await hass.async_add_executor_job(version_file.is_file)
            else ""
        )
        frontend_module_url = (
            f"{FRONTEND_MODULE_URL}?v={version}" if version else FRONTEND_MODULE_URL
        )
        obzor_resources = [
            (resource_id, resource)
            for resource_id, resource in resources.data.items()
            if resource.get("url", "").split("?", 1)[0] == FRONTEND_MODULE_URL
        ]
        if not obzor_resources:
            await resources.async_create_item(
                {"url": frontend_module_url, "res_type": "module"}
            )
        else:
            resource_id, current_resource = obzor_resources[0]
            if current_resource.get("url") != frontend_module_url:
                await resources.async_update_item(
                    resource_id, {"url": frontend_module_url}
                )

    return True
