"""Shared device information for the development-only outlet fixture."""

from homeassistant.helpers.device_registry import DeviceInfo

from . import DOMAIN

DEVICE_IDENTIFIERS = {(DOMAIN, "living_room_test_plug")}
DEVICE_INFO = DeviceInfo(
    identifiers=DEVICE_IDENTIFIERS,
    name="Living Room Test Plug",
    manufacturer="Obzor+",
    model="Demo smart plug",
    suggested_area="Living Room",
)
