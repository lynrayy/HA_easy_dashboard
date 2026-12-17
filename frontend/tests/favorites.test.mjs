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
  lightControlPreviewAccent,
  lightControlTargetMatchesState,
  lightAccentColor,
  nextLightControlMode,
  outletDetailsText,
  outletReadingsText,
  rememberLightHue,
} from "../dist-tests/favorite-controls-data.js";
import { serializeLightServiceCall } from "../dist-tests/light-service-queue.js";

const hass = {
  states: {
    "light.one": { entity_id: "light.one", state: "on", attributes: {} },
    "sensor.one_battery": { entity_id: "sensor.one_battery", state: "80", attributes: {} },
    "sensor.one_diagnostic": { entity_id: "sensor.one_diagnostic", state: "12", attributes: {} },
    "switch.other": { entity_id: "switch.other", state: "off", attributes: {} },
    "light.hidden": { entity_id: "light.hidden", state: "on", attributes: {} },
    "light.standalone": { entity_id: "light.standalone", state: "on", attributes: {} },
  },
  entities: {
    "light.one": { entity_id: "light.one", device_id: "device-a", area_id: "living" },
    "sensor.one_battery": { entity_id: "sensor.one_battery", device_id: "device-a" },
    "sensor.one_diagnostic": {
      entity_id: "sensor.one_diagnostic",
      device_id: "device-a",
      entity_category: "diagnostic",
    },
    "switch.other": { entity_id: "switch.other", device_id: "device-b", area_id: "living" },
    "light.hidden": { entity_id: "light.hidden", device_id: "device-a", area_id: "living", hidden: true },
    "light.standalone": { entity_id: "light.standalone", platform: "template", area_id: "living" },
  },
  devices: {
    "device-a": { id: "device-a", area_id: "living" },
    "device-b": { id: "device-b", area_id: "living" },
  },
};

test("keeps legacy whole-device favorites expanded in the selected area", () => {
  assert.deepEqual(favoriteEntityIds(hass, "living", ["device-a"]), [
    "light.one",
    "sensor.one_battery",
    "light.hidden",
  ]);
});

test("lists only the explicitly favorited entity from a multi-entity device", () => {
  assert.deepEqual(
    favoriteEntityIds(hass, "living", [], ["light.one"]),
    ["light.one"]
  );
});

test("allows a diagnostic entity to be explicitly added to Main", () => {
  assert.deepEqual(
    favoriteEntityIds(hass, "living", [], ["sensor.one_diagnostic"]),
    ["sensor.one_diagnostic"]
  );
});

test("keeps dashboard-hidden favorites visible in Main", () => {
  assert.deepEqual(favoriteEntityIds(hass, "living", [], ["light.hidden"]), [
    "light.hidden",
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

test("supports explicitly favorited standalone entities from other domains", () => {
  const standaloneHass = {
    states: {
      "water_heater.demo_water_heater": {
        entity_id: "water_heater.demo_water_heater",
        state: "eco",
        attributes: {},
      },
    },
    entities: {
      "water_heater.demo_water_heater": {
        entity_id: "water_heater.demo_water_heater",
        area_id: "living",
        platform: "demo",
      },
    },
  };

  assert.deepEqual(favoriteEntityIds(standaloneHass, "living", []), []);
  assert.deepEqual(
    favoriteEntityIds(standaloneHass, "living", [], [
      "water_heater.demo_water_heater",
    ]),
    ["water_heater.demo_water_heater"]
  );
});

test("global device-type filters also exclude matching favorites", () => {
  assert.deepEqual(
    favoriteEntityIds(hass, "living", ["device-a"], [], ["sensor"]),
    ["light.one", "light.hidden"]
  );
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
    getLightModeGroups({ supported_color_modes: ["color_temp", "hs"] }),
    {
      white: ["brightness", "color_temp"],
      rgb: ["hue", "saturation"],
    }
  );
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

test("cycles the white control to color temperature even after using RGB controls", () => {
  const groups = getLightModeGroups({
    supported_color_modes: ["color_temp", "hs"],
  });
  assert.equal(nextLightControlMode("white", "brightness", groups), "color_temp");
  assert.equal(nextLightControlMode("white", "color_temp", groups), "brightness");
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

test("previews light accent and confirms optimistic slider targets", () => {
  const temperatureAttributes = {
    min_color_temp_kelvin: 2000,
    max_color_temp_kelvin: 6500,
  };
  assert.equal(
    lightControlPreviewAccent(
      { mode: "color_temp", value: 2000, hue: 0, saturation: 100 },
      temperatureAttributes
    ),
    "#ff9a3c"
  );
  assert.equal(
    lightControlPreviewAccent(
      { mode: "hue", value: 120, hue: 120, saturation: 100 },
      {}
    ),
    "#00ff00"
  );
  assert.equal(
    lightControlTargetMatchesState("light.temp", {
      mode: "color_temp",
      value: 3000,
      hue: 0,
      saturation: 100,
    }, { color_temp_kelvin: 3020 }),
    true
  );
  assert.equal(
    lightControlTargetMatchesState("light.temp", {
      mode: "color_temp",
      value: 3000,
      hue: 0,
      saturation: 100,
    }, { color_temp_kelvin: 4000 }),
    false
  );
  assert.equal(
    lightControlTargetMatchesState("light.hs", {
      mode: "hue",
      value: 120,
      hue: 120,
      saturation: 80,
    }, { hs_color: [122, 82] }),
    true
  );
  assert.equal(
    lightControlTargetMatchesState("light.brightness", {
      mode: "brightness",
      value: 75,
      hue: 0,
      saturation: 100,
    }, { brightness: 191 }),
    true
  );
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
  assert.match(source, /groups\.white\.length > 0/);
  assert.match(source, /groups\.rgb\.length > 0/);
  assert.match(source, /nextLightControlMode\(group, selection!\[group\], groups\)/);
  assert.match(source, /modeIcon\(next\)/);
  assert.match(source, /mode === "brightness" \? "start" : "cursor"/);
  assert.match(source, /--control-slider-color[\s\S]*var\(--feature-color, var\(--tile-color/);
  assert.match(source, /color-mix\(in srgb, var\(--control-slider-color\)/);
  assert.doesNotMatch(source, /--control-slider-color", "#[0-9a-f]{6}"/i);
  assert.match(source, /hsl\(\$\{hue\} 100% 100%\), hsl\(\$\{hue\} 100% 50%\)/);
  assert.match(source, /addEventListener\("slider-moved"/);
  const sliderMovedStart = source.indexOf("private _sliderMoved(");
  const serviceDataStart = source.indexOf("private _serviceData(", sliderMovedStart);
  const sliderMovedHandler = source.slice(sliderMovedStart, serviceDataStart);
  assert.match(sliderMovedHandler, /this\._setOptimisticTarget/);
  assert.doesNotMatch(sliderMovedHandler, /this\._sendService|callService/);
  assert.match(source, /lightControlTargetMatchesState/);
  assert.match(source, /light-control-accent-preview/);
  assert.match(source, /private _isDragging = false/);
  assert.match(source, /this\._isDragging \|\| this\._pendingServiceCount > 0/);
  assert.match(source, /this\._pendingServiceCount === 0 && !this\._isDragging/);
});

test("sends a released light slider value after earlier drag updates", async () => {
  const calls = [];
  let finishDragUpdate;
  const dragUpdate = serializeLightServiceCall(
    Promise.resolve(),
    () =>
      new Promise((resolve) => {
        calls.push("drag");
        finishDragUpdate = resolve;
      }),
    (error) => {
      throw error;
    }
  );
  const releaseUpdate = serializeLightServiceCall(
    dragUpdate,
    async () => {
      calls.push("release");
    },
    (error) => {
      throw error;
    }
  );

  await Promise.resolve();
  assert.deepEqual(calls, ["drag"]);
  finishDragUpdate();
  await releaseUpdate;
  assert.deepEqual(calls, ["drag", "release"]);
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

test("custom favorite card icons toggle lights and switches", async () => {
  const source = await readFile(
    new URL("../src/favorite-cards.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /<button class="icon-bubble" type="button"><\/button>/);
  assert.match(source, /callService\(domain, "toggle", \{ entity_id: entityId \}\)/);
  assert.match(source, /button\.disabled = \["unavailable", "unknown"\]/);
  assert.match(source, /root\.querySelector\("\.more-info"\)\?\.addEventListener/);
  assert.match(source, /outletReadingsText\(hass, entityId\)/);
  assert.match(source, /lightDetailsText\(state, hass, entityId\)/);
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

test("shows outlet voltage and power on light entities from the same device", () => {
  const hassWithLightOutlet = {
    language: "en",
    states: {
      "light.outlet": { entity_id: "light.outlet", state: "on", attributes: {} },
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
      "light.outlet": { entity_id: "light.outlet", device_id: "plug" },
      "sensor.outlet_voltage": {
        entity_id: "sensor.outlet_voltage",
        device_id: "plug",
      },
      "sensor.outlet_power": {
        entity_id: "sensor.outlet_power",
        device_id: "plug",
      },
    },
  };

  assert.equal(outletReadingsText(hassWithLightOutlet, "light.outlet"), "220v · 15w");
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
  assert.match(source, /\.favorite-card\{grid-column:span 2;min-width:0\}/);
  assert.match(source, /favorite-card--narrow\{grid-column:span 4\}/);
  assert.match(source, /favorite-card--narrow\{grid-column:span 8\}/);
  assert.match(source, /entityId\.startsWith\("switch\."\) \|\| entityId\.startsWith\("vacuum\."\)/);
  assert.match(source, /\["automations", locale\.automations\]/);
  assert.doesNotMatch(source, /menu-trigger|truncateLabelToWidth/);
});

test("favorite manager updates only the selected entity", async () => {
  const source = await readFile(
    new URL("../src/favorites.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /this\._toggleFavorite\(entityId, !isFavorite\)/);
  assert.match(
    source,
    /type: "obzor_plus\/toggle_favorite",\s*entity_id: entityId,\s*favorite,/
  );
  assert.doesNotMatch(
    source,
    /const deviceId = this\._hass\.entities\?\.\[entityId\]\?\.device_id/
  );
});

test("hidden Main keeps a settings-only link that opens the area settings dialog", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  assert.match(source, /settingsOnly\?: boolean/);
  assert.match(source, /class="settings-only-link"/);
  assert.match(source, /\.settings-button, \.settings-only-link/);
  assert.match(source, /areaSettingsDialog\.open = true/);
});

test("area settings use Home Assistant form controls and the device type picker", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  assert.match(source, /<ha-form id="apply-individual-form"><\/ha-form>/);
  assert.match(source, /<ha-form id="area-settings-form"><\/ha-form>/);
  assert.match(source, /\.area-settings-content\{display:flex;flex-direction:column;gap:8px\}/);
  assert.match(source, /name: "apply_individual", selector: \{ boolean: \{\} \}/);
  const optionsSchemaStart = source.indexOf("const areaFormSchema:");
  const optionsSchemaEnd = source.indexOf(
    "const areaForm = root.querySelector",
    optionsSchemaStart
  );
  assert.notEqual(optionsSchemaStart, -1);
  assert.notEqual(optionsSchemaEnd, -1);
  assert.doesNotMatch(
    source.slice(optionsSchemaStart, optionsSchemaEnd),
    /name: "apply_individual"/
  );
  assert.match(
    source.slice(optionsSchemaStart, optionsSchemaEnd),
    /name: "area_options",[\s\S]*?type: "grid"[\s\S]*?column_min_width: "100%"/
  );
  assert.match(source, /name: "hide_empty_sections", type: "boolean"/);
  assert.match(source, /name: "main_minimize_cards", type: "boolean"/);
  assert.match(source, /selector: \{ text: \{\} \}/);
  assert.match(source, /column_min_width: "100%"/);
  assert.match(source, /#area-settings-form\{--ha-space-6:var\(--ha-space-2,8px\)\}/);
  assert.match(source, /<obzor-plus-entity-type-picker class="area-type-picker"><\/obzor-plus-entity-type-picker>/);
  assert.doesNotMatch(source, /id="area-hide-types" type="text"/);
});

test("disables individual options until their apply switch is enabled", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  const pickerSource = await readFile(
    new URL("../src/entity-type-picker.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /areaForm\.disabled = !areaSettings\.apply_individual/);
  assert.match(source, /areaTypePicker\.disabled = !areaSettings\.apply_individual/);
  assert.match(source, /updateAreaOptionsDisabled\(value\.apply_individual === true\)/);
  assert.match(pickerSource, /set disabled\(disabled: boolean\)/);
  assert.match(pickerSource, /if \(this\._disabled\) chip\.setAttribute\("disabled", ""\)/);
  assert.match(pickerSource, /private _setValue\(value: string\[\]\): void \{\s*if \(this\._disabled\) return;/);
});

test("saves individual area settings only after the dialog closes", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  const changeHandlerStart = source.indexOf(
    'areaForm?.addEventListener("value-changed"'
  );
  const changeHandlerEnd = source.indexOf(
    'areaTypePicker?.addEventListener("value-changed"',
    changeHandlerStart
  );
  const changeHandler = source.slice(changeHandlerStart, changeHandlerEnd);

  assert.notEqual(changeHandlerStart, -1);
  assert.notEqual(changeHandlerEnd, -1);
  assert.match(changeHandler, /draftFormData =/);
  assert.match(changeHandler, /areaSettingsDirty = true/);
  assert.doesNotMatch(changeHandler, /saveAreaSettingsForm/);
  assert.match(
    source,
    /areaSettingsDialog\?\.addEventListener\("closed", \(\) => \{\s*if \(areaSettingsDialog\.open\) areaSettingsDialog\.open = false;[\s\S]*?saveAreaSettingsForm\(draftFormData\)/
  );
  assert.match(
    source,
    /areaTypePicker\?\.addEventListener\("value-changed", \(\) => \{\s*areaSettingsDirty = true;/
  );
});

test("uses the native Home Assistant dialog header for area settings", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  assert.match(
    source,
    /<ha-dialog\s+class="area-settings"\s+header-title="\$\{locale\.individualSettings\}"/
  );
  assert.doesNotMatch(source, /<dialog class="area-settings"/);
  assert.doesNotMatch(source, /close-area-settings/);
});
