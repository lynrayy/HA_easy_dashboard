"""Config flow for the development-only outlet fixture."""

from homeassistant.config_entries import ConfigFlow

from . import DOMAIN


class ObzorTestPlugConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create the test outlet from YAML import."""

    VERSION = 1

    async def async_step_import(self, user_input: dict) -> dict:
        """Create one test outlet entry."""
        await self.async_set_unique_id("obzor_plus_test_plug")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="Obzor+ Test Plug", data={})
