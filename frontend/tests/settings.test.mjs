import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  defaultAreaSettings,
  defaultGlobalSettings,
  normalizeAreaSettings,
  normalizeGlobalSettings,
  resolveAreaSettings,
} from "../dist-tests/settings.js";
import {
  getAvailableEntityTypes,
  getEntityTypeName,
} from "../dist-tests/entity-type-picker-data.js";
import { getObzorLocale } from "../dist-tests/localization.js";

test("builds domain and device-class options for the type picker", () => {
  assert.deepEqual(
    getAvailableEntityTypes({
      "light.room": {
        entity_id: "light.room",
        attributes: { supported_color_modes: ["rgb"] },
      },
      "sensor.temperature": {
        entity_id: "sensor.temperature",
        attributes: { device_class: "temperature" },
      },
      "sensor.humidity": {
        entity_id: "sensor.humidity",
        attributes: { device_class: "humidity" },
      },
    }),
    [
      { key: "light", domain: "light" },
      { key: "sensor", domain: "sensor" },
      { key: "sensor/humidity", domain: "sensor", deviceClass: "humidity" },
      { key: "sensor/temperature", domain: "sensor", deviceClass: "temperature" },
    ]
  );
});

test("uses Home Assistant translations for domain and device-class names", () => {
  const translations = {
    "component.binary_sensor.title": "Датчик бинарный",
    "component.binary_sensor.entity_component.motion.name": "Движение",
  };
  const localize = (key) => key;

  assert.equal(
    getEntityTypeName(
      { key: "binary_sensor", domain: "binary_sensor" },
      localize,
      translations
    ),
    "Датчик бинарный"
  );
  assert.equal(
    getEntityTypeName(
      {
        key: "binary_sensor/motion",
        domain: "binary_sensor",
        deviceClass: "motion",
      },
      localize,
      translations
    ),
    "Движение"
  );
});

test("uses the updated label for hiding empty sections in both locales", () => {
  assert.equal(getObzorLocale("ru").hideIfEmpty, "Скрывать секции без устройств");
  assert.equal(getObzorLocale("en").hideIfEmpty, "Hide sections without devices");
});

test("global settings use compact Home Assistant forms", async () => {
  const source = await readFile(
    new URL("../src/settings-card.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /<ha-form id="hide-empty-form"><\/ha-form>/);
  assert.match(source, /<ha-form id="sections-form"><\/ha-form>/);
  assert.match(source, /<ha-form id="hidden-tabs-form"><\/ha-form>/);
  assert.match(
    source,
    /\.settings-content\{display:flex;flex-direction:column;gap:8px\}/
  );
  assert.match(source, /selector: \{ boolean: \{\} \}/);
  assert.doesNotMatch(source, /<input\b/);
});

test("normalizes global defaults and stored settings", () => {
  assert.deepEqual(normalizeGlobalSettings(), defaultGlobalSettings());
  assert.deepEqual(
    normalizeGlobalSettings({
      hide_empty_sections: true,
      sections: { lighting: false, mobile: false },
      hidden_device_types: ["sensor", 42],
      hidden_tabs: ["kitchen"],
    }),
    {
      hide_empty_sections: true,
      sections: {
        main: true,
        lighting: false,
        sockets: true,
        mobile: false,
        automations: true,
        other: true,
      },
      hidden_device_types: ["sensor"],
      hidden_tabs: ["kitchen"],
    }
  );
});

test("area overrides are isolated and fall back to global settings", () => {
  const globalSettings = normalizeGlobalSettings({
    hide_empty_sections: true,
    sections: { lighting: true, sockets: false },
  });
  const inherited = resolveAreaSettings(globalSettings, defaultAreaSettings());
  assert.equal(inherited.hide_empty_sections, true);
  assert.equal(inherited.sections.sockets, false);

  const override = resolveAreaSettings(
    globalSettings,
    normalizeAreaSettings({
      apply_individual: true,
      sections: { sockets: true },
      section_names: { lighting: "Свет" },
      main_minimize_cards: true,
      hide_types: ["sensor"],
    })
  );
  assert.equal(override.apply_individual, true);
  assert.equal(override.sections.sockets, true);
  assert.equal(override.section_names.lighting, "Свет");
  assert.equal(override.main_minimize_cards, true);
  assert.deepEqual(override.hide_types, ["sensor"]);
});
