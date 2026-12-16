"""Test outlet entity."""

from homeassistant.components.switch import SwitchDeviceClass, SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .device import DEVICE_INFO


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up the test outlet."""
    async_add_entities([ObzorTestPlugSwitch()])


class ObzorTestPlugSwitch(SwitchEntity):
    """A controllable demo outlet with linked measurement sensors."""

    _attr_has_entity_name = True
    _attr_name = "Outlet"
    _attr_unique_id = "obzor_test_plug_outlet"
    _attr_device_info = DEVICE_INFO
    _attr_device_class = SwitchDeviceClass.OUTLET
    _attr_icon = "mdi:power-socket-us"

    def __init__(self) -> None:
        """Initialize the test outlet as on."""
        self._is_on = True

    @property
    def is_on(self) -> bool:
        """Return the outlet state."""
        return self._is_on

    async def async_turn_on(self, **kwargs: object) -> None:
        """Turn the test outlet on."""
        self._is_on = True
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: object) -> None:
        """Turn the test outlet off."""
        self._is_on = False
        self.async_write_ha_state()
