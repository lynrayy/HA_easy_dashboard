"""Development-only outlet fixture for the Obzor+ test Home Assistant."""

from homeassistant.config_entries import ConfigEntry, SOURCE_IMPORT
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.typing import ConfigType

DOMAIN = "obzor_test_plug"
PLATFORMS = [Platform.SWITCH, Platform.SENSOR]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Import the development fixture from configuration.yaml."""
    if DOMAIN not in config:
        return True
    if hass.config_entries.async_entries(DOMAIN):
        return True
    hass.async_create_task(
        hass.config_entries.flow.async_init(
            DOMAIN,
            context={"source": SOURCE_IMPORT},
            data={},
        ),
        "import Obzor+ test outlet",
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up the outlet and its sensors."""
    from .device import DEVICE_IDENTIFIERS

    dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers=DEVICE_IDENTIFIERS,
        name="Living Room Test Plug",
        manufacturer="Obzor+",
        model="Demo smart plug",
        suggested_area="Living Room",
    )
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the outlet and its sensors."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
