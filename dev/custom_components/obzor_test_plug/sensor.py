"""Test voltage and power measurement entities."""

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory, UnitOfElectricPotential, UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .device import DEVICE_INFO


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up the test outlet sensors."""
    async_add_entities([ObzorTestVoltageSensor(), ObzorTestPowerSensor()])


class ObzorTestVoltageSensor(SensorEntity):
    """A diagnostic voltage sensor for the test outlet."""

    _attr_has_entity_name = True
    _attr_name = "Voltage"
    _attr_unique_id = "obzor_test_plug_voltage"
    _attr_device_info = DEVICE_INFO
    _attr_device_class = SensorDeviceClass.VOLTAGE
    _attr_native_unit_of_measurement = UnitOfElectricPotential.VOLT
    _attr_native_value = 220
    _attr_entity_category = EntityCategory.DIAGNOSTIC


class ObzorTestPowerSensor(SensorEntity):
    """A diagnostic power sensor for the test outlet."""

    _attr_has_entity_name = True
    _attr_name = "Power"
    _attr_unique_id = "obzor_test_plug_power"
    _attr_device_info = DEVICE_INFO
    _attr_device_class = SensorDeviceClass.POWER
    _attr_native_unit_of_measurement = UnitOfPower.WATT
    _attr_native_value = 15
    _attr_entity_category = EntityCategory.DIAGNOSTIC
