import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  groupEntitiesByArea,
  isMobileEntity,
  resolveAreaId,
  resolveAutomationAreaId,
  groupOtherEntitiesByDomain,
  shouldRegenerateForRegistryChanges,
} from "../dist-tests/device-sections.js";
import {
  createFavoriteCardConfig,
  createAutomationsSection,
  createEntitySection,
  createMainSection,
  createHeadingCard,
  createTileCard,
} from "../dist-tests/sections.js";

function hassWithEntities(overrides = {}) {
  return {
    states: {
      "light.living": { entity_id: "light.living", state: "on", attributes: {} },
      "switch.living": { entity_id: "switch.living", state: "on", attributes: {} },
      "sensor.phone_battery": { entity_id: "sensor.phone_battery", state: "50", attributes: { device_class: "battery" } },
      "sensor.vacuum_battery": { entity_id: "sensor.vacuum_battery", state: "70", attributes: { device_class: "battery" } },
      "vacuum.robot": { entity_id: "vacuum.robot", state: "cleaning", attributes: {} },
      "automation.living": { entity_id: "automation.living", state: "on", attributes: {} },
      "sensor.hidden": { entity_id: "sensor.hidden", state: "10", attributes: {} },
      ...overrides.states,
    },
    entities: {
      "light.living": { entity_id: "light.living", device_id: "light_device", area_id: null },
      "switch.living": { entity_id: "switch.living", device_id: "switch_device", area_id: null },
      "sensor.phone_battery": { entity_id: "sensor.phone_battery", device_id: "phone", area_id: "living_room" },
      "sensor.vacuum_battery": { entity_id: "sensor.vacuum_battery", device_id: "vacuum", area_id: null },
      "vacuum.robot": { entity_id: "vacuum.robot", device_id: "vacuum", area_id: null },
      "automation.living": { entity_id: "automation.living", area_id: "living_room" },
      "sensor.hidden": { entity_id: "sensor.hidden", device_id: "hidden", area_id: "living_room", hidden_by: "user" },
      ...overrides.entities,
    },
    devices: {
      light_device: { id: "light_device", area_id: "living_room" },
      switch_device: { id: "switch_device", area_id: "living_room" },
      phone: { id: "phone", area_id: "living_room", name: "My phone" },
      vacuum: { id: "vacuum", area_id: "living_room", name: "Robot vacuum" },
      hidden: { id: "hidden", area_id: "living_room", disabled_by: "user" },
      ...overrides.devices,
    },
  };
}

test("groups lighting, switches, mobile, automations and other entities by area", () => {
  const grouped = groupEntitiesByArea(hassWithEntities(), "living_room");

  assert.deepEqual(grouped.lighting, ["light.living"]);
  assert.deepEqual(grouped.sockets, ["switch.living"]);
  assert.ok(grouped.mobile.includes("sensor.vacuum_battery"));
  assert.ok(grouped.mobile.includes("vacuum.robot"));
  assert.ok(!grouped.mobile.includes("sensor.phone_battery"));
  assert.deepEqual(grouped.automations, ["automation.living"]);
  assert.ok(!grouped.other.includes("sensor.hidden"));
});

test("excludes phones and hidden or disabled entities", () => {
  const hass = hassWithEntities();
  assert.equal(isMobileEntity(hass, "sensor.phone_battery"), false);
  assert.equal(isMobileEntity(hass, "sensor.vacuum_battery"), true);
  assert.equal(resolveAreaId(hass, "sensor.hidden"), undefined);
});

test("groups every remaining entity by its domain, including new domains", () => {
  assert.deepEqual(
    groupOtherEntitiesByDomain([
      "sensor.room_temperature",
      "humidifier.room",
      "sensor.room_humidity",
      "cover.window",
    ]),
    [
      { domain: "cover", entityIds: ["cover.window"] },
      { domain: "humidifier", entityIds: ["humidifier.room"] },
      {
        domain: "sensor",
        entityIds: ["sensor.room_temperature", "sensor.room_humidity"],
      },
    ]
  );
});

test("regenerates the dashboard when entities, devices, or areas change", () => {
  const hass = hassWithEntities();
  assert.equal(shouldRegenerateForRegistryChanges(hass, hass), false);
  assert.equal(
    shouldRegenerateForRegistryChanges(hass, { ...hass, entities: { ...hass.entities } }),
    true
  );
  assert.equal(
    shouldRegenerateForRegistryChanges(hass, { ...hass, devices: { ...hass.devices } }),
    true
  );
  assert.equal(
    shouldRegenerateForRegistryChanges(hass, { ...hass, areas: {} }),
    true
  );
});

test("includes area-linked template demo entities", () => {
  const hass = {
    states: {
      "light.living_room_rgbw_1": {
        entity_id: "light.living_room_rgbw_1",
        state: "on",
        attributes: {},
      },
      "sensor.living_room_phone_1_battery": {
        entity_id: "sensor.living_room_phone_1_battery",
        state: "82",
        attributes: { device_class: "battery" },
      },
    },
    entities: {
      "light.living_room_rgbw_1": {
        entity_id: "light.living_room_rgbw_1",
        platform: "template",
        area_id: "living_room",
      },
      "sensor.living_room_phone_1_battery": {
        entity_id: "sensor.living_room_phone_1_battery",
        platform: "template",
        area_id: "living_room",
      },
    },
  };

  const grouped = groupEntitiesByArea(hass, "living_room");
  assert.deepEqual(grouped.lighting, ["light.living_room_rgbw_1"]);
  assert.deepEqual(grouped.mobile, ["sensor.living_room_phone_1_battery"]);
});

test("uses automation target area map before entity area fallback", () => {
  const hass = hassWithEntities();
  assert.equal(
    resolveAutomationAreaId(
      hass,
      "automation.living_room_test",
      { "automation.living_room_test": ["living_room"] }
    ),
    "living_room"
  );
});

test("creates native heading and tile card configs", () => {
  assert.deepEqual(
    createHeadingCard("Living"),
    {
      type: "heading",
      heading: "Living",
      heading_style: "title",
    }
  );

  assert.deepEqual(
    createHeadingCard("Cards have not been added", "mdi:emoticon-sad"),
    {
      type: "heading",
      heading: "Cards have not been added",
      icon: "mdi:emoticon-sad",
      heading_style: "title",
    }
  );

  assert.deepEqual(
    createTileCard("light.kitchen"),
    {
      type: "tile",
      entity: "light.kitchen",
      grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
    }
  );

  assert.deepEqual(
    createTileCard("light.kitchen", "ru"),
    {
      type: "tile",
      entity: "light.kitchen",
      grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
    }
  );

  assert.deepEqual(createFavoriteCardConfig("light.kitchen"), {
    type: "custom:obzor-plus-light-card",
    entity: "light.kitchen",
    grid_options: { columns: 7, rows: "auto", min_columns: 7 },
  });

  assert.deepEqual(createFavoriteCardConfig("switch.outlet"), {
    type: "custom:obzor-plus-outlet-card",
    entity: "switch.outlet",
    grid_options: { columns: 7, rows: "auto", min_columns: 7 },
  });

  assert.deepEqual(createFavoriteCardConfig("vacuum.robot"), {
    type: "tile",
    entity: "vacuum.robot",
    grid_options: { columns: 7, rows: "auto" },
    features_position: "bottom",
    features: [
      {
        type: "vacuum-commands",
        commands: ["start_pause", "stop", "return_home"],
      },
    ],
  });
});

test("creates a full-width green Main section with 25 percent opacity", () => {
  assert.deepEqual(
    createMainSection([createHeadingCard("Main")]),
    {
      column_span: 12,
      background: {
        color: "green",
        opacity: 25,
      },
      cards: [
        {
          type: "heading",
          heading: "Main",
          heading_style: "title",
        },
      ],
    }
  );
});

test("keeps standard sections visible even when they have no entities", () => {
  assert.deepEqual(
    createEntitySection("Lighting", [], false, "No objects matching this section were found."),
    {
      type: "grid",
      cards: [
        {
          type: "heading",
          heading: "Lighting",
          heading_style: "title",
        },
        {
          type: "markdown",
          content: "No objects matching this section were found.",
        },
      ],
    }
  );
});

test("uses default section span for three area sections", () => {
  for (const title of ["Lighting", "Outlets", "Mobile"]) {
    const section = createEntitySection(title, [], false, "No objects");
    assert.equal(section.column_span, undefined);
  }
});

test("creates full-width default-background automation section", () => {
  assert.deepEqual(
    createAutomationsSection(
      "Automations",
      [],
      "No objects matching this section were found."
    ),
    {
      column_span: 12,
      background: true,
      cards: [
        {
          type: "heading",
          heading: "Automations",
          heading_style: "title",
        },
        {
          type: "markdown",
          content: "No objects matching this section were found.",
        },
      ],
    }
  );
});

test("renders Other with heading-card title typography variables", async () => {
  const source = await readFile(
    new URL("../src/other-section-card.ts", import.meta.url),
    "utf8"
  );
  assert.match(source, /ha-heading-card-title-font-size/);
  assert.match(source, /ha-heading-card-title-font-weight/);
  assert.match(source, /ha-heading-card-title-line-height/);
});

