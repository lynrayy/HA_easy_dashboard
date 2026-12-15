"""The Obzor+ custom integration."""

from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up the Obzor+ integration."""
    hass.data.setdefault(DOMAIN, {})
    return True
