import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  favoriteEntityIds,
} from "../dist-tests/favorites-data.js";
import {
  currentLightHsColor,
  getLightModeGroups,
  getSupportedLightModes,
  lightAccentColor,
  outletDetailsText,
  rememberLightHue,
} from "../dist-tests/favorite-controls-data.js";

const hass = {
  states: {
    "light.one": { entity_id: "light.one", state: "on", attributes: {} },
    "sensor.one_battery": { entity_id: "sensor.one_battery", state: "80", attributes: {} },
    "switch.other": { entity_id: "switch.other", state: "off", attributes: {} },
    "light.hidden": { entity_id: "light.hidden", state: "on", attributes: {} },
    "light.standalone": { entity_id: "light.standalone", state: "on", attributes: {} },
  },
  entities: {
    "light.one": { entity_id: "light.one", device_id: "device-a", area_id: "living" },
    "sensor.one_battery": { entity_id: "sensor.one_battery", device_id: "device-a" },
    "switch.other": { entity_id: "switch.other", device_id: "device-b", area_id: "living" },
    "light.hidden": { entity_id: "light.hidden", device_id: "device-a", area_id: "living", hidden_by: "user" },
    "light.standalone": { entity_id: "light.standalone", platform: "template", area_id: "living" },
  },
  devices: {
    "device-a": { id: "device-a", area_id: "living" },
    "device-b": { id: "device-b", area_id: "living" },
  },
};

test("lists entities belonging to favorited devices in the selected area", () => {
  assert.deepEqual(favoriteEntityIds(hass, "living", ["device-a"]), [
    "light.one",
    "sensor.one_battery",
  ]);
});

test("does not render a removed or differently assigned device in an area", () => {
  assert.deepEqual(favoriteEntityIds(hass, "bedroom", ["device-a", "missing"]), []);
});

test("supports favorite template entities without a device registry ID", () => {
  assert.deepEqual(favoriteEntityIds(hass, "living", [], ["light.standalone"]), [
    "light.standalone",
  ]);
});

test("lists the controls supported by a light color mode", () => {
  assert.deepEqual(
    getSupportedLightModes({ supported_color_modes: ["rgbw"] }),
    ["brightness", "hue", "saturation"]
  );
  assert.deepEqual(
    getSupportedLightModes({ supported_color_modes: ["color_temp"] }),
    ["brightness", "color_temp"]
  );
  assert.deepEqual(
    getSupportedLightModes({ supported_color_modes: ["onoff"] }),
    []
  );
  assert.deepEqual(
    getSupportedLightModes({ supported_color_modes: ["color_temp", "rgbww"] }),
    ["brightness", "color_temp", "hue", "saturation"]
  );
});

test("groups white and RGB light modes under separate controls", () => {
  assert.deepEqual(
    getLightModeGroups({ supported_color_modes: ["color_temp", "rgbww"] }),
    {
      white: ["brightness", "color_temp"],
      rgb: ["hue", "saturation"],
    }
  );
  assert.deepEqual(
    getLightModeGroups({ supported_color_modes: ["rgb"] }),
    {
      white: [],
      rgb: ["hue", "saturation"],
    }
  );
  assert.deepEqual(
    getLightModeGroups({ supported_color_modes: ["rgbw"] }),
    {
      white: ["brightness"],
      rgb: ["hue", "saturation"],
    }
  );
});

test("uses the current light color and color temperature as its accent", () => {
  const states = {
    "light.rgb": {
      entity_id: "light.rgb",
      state: "on",
      attributes: { color_mode: "rgb", rgb_color: [12, 34, 56] },
    },
    "light.rgbw": {
      entity_id: "light.rgbw",
      state: "on",
      attributes: { color_mode: "rgbw", rgbw_color: [240, 120, 60, 255] },
    },
    "light.warm": {
      entity_id: "light.warm",
      state: "on",
      attributes: {
        color_mode: "color_temp",
        color_temp_kelvin: 2000,
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 6500,
      },
    },
    "light.cold": {
      entity_id: "light.cold",
      state: "on",
      attributes: {
        color_mode: "color_temp",
        color_temp_kelvin: 6500,
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 6500,
      },
    },
    "light.cool": {
      entity_id: "light.cool",
      state: "on",
      attributes: {
        color_mode: "color_temp",
        color_temp_kelvin: 5181,
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 6500,
      },
    },
  };
  const accentHass = { states };

  assert.equal(lightAccentColor(accentHass, "light.rgb"), "#0c2238");
  assert.equal(lightAccentColor(accentHass, "light.rgbw"), "#f0783c");
  assert.equal(lightAccentColor(accentHass, "light.warm"), "#ff9a3c");
  assert.equal(lightAccentColor(accentHass, "light.cold"), "#61b5f0");
  assert.equal(lightAccentColor(accentHass, "light.cool"), "#a8d0e7");
});

test("uses white as the accent when an RGB light has zero saturation", () => {
  const zeroSaturationHass = {
    states: {
      "light.gray": {
        entity_id: "light.gray",
        state: "on",
        attributes: {
          color_mode: "hs",
          hs_color: [218, 0],
          rgb_color: [0, 0, 0],
        },
      },
    },
  };

  assert.equal(lightAccentColor(zeroSaturationHass, "light.gray"), "#ffffff");
});

test("preserves a light hue while saturation is zero", () => {
  const entityId = "light.hue_memory_test";
  const vividColor = { hs_color: [218, 80] };
  assert.deepEqual(currentLightHsColor(entityId, vividColor), [218, 80]);

  const achromaticColor = { hs_color: [0, 0] };
  assert.deepEqual(currentLightHsColor(entityId, achromaticColor), [218, 0]);

  rememberLightHue(entityId, 278);
  assert.deepEqual(currentLightHsColor(entityId, achromaticColor), [278, 0]);
});

test("renders a filled brightness control and a white-to-color saturation track", async () => {
  const source = await readFile(
    new URL("../src/favorite-controls.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /mode === "brightness" \? "start" : "cursor"/);
  assert.match(source, /--control-slider-color[\s\S]*var\(--feature-color, var\(--tile-color/);
  assert.match(source, /color-mix\(in srgb, var\(--control-slider-color\)/);
  assert.doesNotMatch(source, /--control-slider-color", "#[0-9a-f]{6}"/i);
  assert.match(source, /hsl\(\$\{hue\} 100% 100%\), hsl\(\$\{hue\} 100% 50%\)/);
  assert.match(source, /addEventListener\("slider-moved"/);
  assert.match(source, /LIGHT_SERVICE_INTERVAL_MS = 500/);
  assert.match(source, /private _queueService\(/);
  assert.match(source, /private _isDragging = false/);
});

test("renders outlet readings above a full-width power control", async () => {
  const source = await readFile(
    new URL("../src/favorite-cards.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /outletDetailsText\(hass, entityId\)/);
  assert.match(source, /createElement\("ha-control-switch"\)/);
  assert.match(source, /controlRow\.className = "outlet-control-row"/);
  assert.match(source, /width:100%;height:42px;--control-switch-on-color/);
  assert.match(source, /callService\("switch", toggle!\.checked \? "turn_on" : "turn_off"/);
  assert.match(source, /locale\.turnOutletOn/);
  assert.match(source, /locale\.turnOutletOff/);
  assert.doesNotMatch(source, /transform:translateY/);
});

test("registers the light and outlet cards in the picker with an entity editor", async () => {
  const source = await readFile(
    new URL("../src/favorite-cards.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /static getStubConfig\(hass\?/);
  assert.match(source, /static getConfigElement\(\)/);
  assert.match(source, /include-domains/);
  assert.match(source, /type: "obzor-plus-light-card"/);
  assert.match(source, /type: "obzor-plus-outlet-card"/);
  assert.match(source, /customCards\.push\(card\)/);
});

test("formats outlet state with available voltage and power sensors", () => {
  const outletHass = {
    language: "en",
    states: {
      "switch.outlet": { entity_id: "switch.outlet", state: "on", attributes: {} },
      "sensor.outlet_voltage": {
        entity_id: "sensor.outlet_voltage",
        state: "220",
        attributes: { device_class: "voltage", unit_of_measurement: "V" },
      },
      "sensor.outlet_power": {
        entity_id: "sensor.outlet_power",
        state: "0.015",
        attributes: { device_class: "power", unit_of_measurement: "kW" },
      },
    },
    entities: {
      "switch.outlet": { entity_id: "switch.outlet", device_id: "plug" },
      "sensor.outlet_voltage": { entity_id: "sensor.outlet_voltage", device_id: "plug" },
      "sensor.outlet_power": { entity_id: "sensor.outlet_power", device_id: "plug" },
    },
  };

  assert.equal(outletDetailsText(outletHass, "switch.outlet"), "On · 220v · 15w");
});

test("omits unavailable outlet readings and retains the switch state", () => {
  const outletHass = {
    language: "en",
    states: {
      "switch.outlet": { entity_id: "switch.outlet", state: "off", attributes: {} },
      "sensor.outlet_voltage": {
        entity_id: "sensor.outlet_voltage",
        state: "unavailable",
        attributes: { device_class: "voltage", unit_of_measurement: "V" },
      },
    },
    entities: {
      "switch.outlet": { entity_id: "switch.outlet", device_id: "plug" },
      "sensor.outlet_voltage": { entity_id: "sensor.outlet_voltage", device_id: "plug" },
    },
  };

  assert.equal(outletDetailsText(outletHass, "switch.outlet"), "Off");
});

test("Main favorites section opens a localized room device manager", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  assert.match(source, /class="manage-button"/);
  assert.match(source, /dialog class="manager"/);
  assert.match(source, /class="favorite-list entity-list"/);
  assert.match(source, /class="device-groups"/);
  assert.match(source, /groupEntitiesByArea\(/);
  assert.match(source, /grid-template-columns:repeat\(12,minmax\(0,1fr\)\)/);
  assert.match(source, /favorite-card--narrow\{grid-column:span 2\}/);
  assert.match(source, /favorite-card--narrow\{grid-column:span 4\}/);
  assert.match(source, /favorite-card--narrow\{grid-column:span 8\}/);
  assert.match(source, /entityId\.startsWith\("switch\."\) \|\| entityId\.startsWith\("vacuum\."\)/);
  assert.match(source, /\["automations", locale\.automations\]/);
  assert.doesNotMatch(source, /menu-trigger|truncateLabelToWidth/);
});
