"""The Obzor+ custom integration."""

from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace.const import (
    LOVELACE_DATA,
    MODE_STORAGE,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, FRONTEND_MODULE_URL


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up the Obzor+ integration."""
    hass.data.setdefault(DOMAIN, {})

    frontend_dir = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [StaticPathConfig("/obzor_plus", str(frontend_dir), False)]
    )

    lovelace_data = hass.data.get(LOVELACE_DATA)
    if lovelace_data is not None and lovelace_data.resource_mode == MODE_STORAGE:
        resources = lovelace_data.resources
        await resources.async_get_info()
        if not any(
            resource.get("url") == FRONTEND_MODULE_URL
            for resource in resources.data.values()
        ):
            await resources.async_create_item(
                {"url": FRONTEND_MODULE_URL, "res_type": "module"}
            )

    return True
