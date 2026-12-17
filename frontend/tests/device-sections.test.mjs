import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import {
  groupEntitiesByArea,
  groupUnassignedEntities,
  isHiddenEntityType,
  isMobileEntity,
  resolveAreaId,
  resolveAutomationAreaId,
  groupOtherEntitiesByDomain,
  shouldRegenerateForRegistryChanges,
} from "../dist-tests/device-sections.js";
import {
  createAreaSettingsAccessSection,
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
      "sensor.hidden": { entity_id: "sensor.hidden", device_id: "hidden", area_id: "living_room", hidden: true },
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

test("places diagnostic battery entities in their device's area", () => {
  const hass = hassWithEntities({
    entities: {
      "sensor.vacuum_battery": {
        entity_id: "sensor.vacuum_battery",
        device_id: "vacuum",
        area_id: null,
        entity_category: "diagnostic",
      },
    },
  });

  assert.equal(resolveAreaId(hass, "sensor.vacuum_battery"), "living_room");
  assert.ok(
    groupEntitiesByArea(hass, "living_room").mobile.includes(
      "sensor.vacuum_battery"
    )
  );
  const unassigned = groupUnassignedEntities(hass);
  assert.ok(!unassigned.mobile.includes("sensor.vacuum_battery"));
  assert.ok(!unassigned.other.includes("sensor.vacuum_battery"));
});

test("keeps diagnostic battery entities without an area under Unassigned Mobile", () => {
  const hass = hassWithEntities({
    entities: {
      "sensor.vacuum_battery": {
        entity_id: "sensor.vacuum_battery",
        device_id: "vacuum",
        area_id: null,
        entity_category: "diagnostic",
      },
    },
    devices: {
      vacuum: { id: "vacuum", area_id: null, name: "Robot vacuum" },
    },
  });

  assert.ok(
    groupUnassignedEntities(hass).mobile.includes("sensor.vacuum_battery")
  );
});

test("includes diagnostic entities in Other but excludes configuration entities", () => {
  const hass = hassWithEntities({
    states: {
      "sensor.diagnostic": {
        entity_id: "sensor.diagnostic",
        state: "12",
        attributes: {},
      },
      "sensor.configuration": {
        entity_id: "sensor.configuration",
        state: "12",
        attributes: {},
      },
    },
    entities: {
      "sensor.diagnostic": {
        entity_id: "sensor.diagnostic",
        device_id: "diagnostics",
        area_id: null,
        entity_category: "diagnostic",
      },
      "sensor.configuration": {
        entity_id: "sensor.configuration",
        device_id: "diagnostics",
        area_id: null,
        entity_category: "config",
      },
    },
    devices: {
      diagnostics: {
        id: "diagnostics",
        area_id: "living_room",
      },
    },
  });

  const grouped = groupEntitiesByArea(hass, "living_room");
  assert.ok(grouped.other.includes("sensor.diagnostic"));
  assert.ok(!grouped.other.includes("sensor.configuration"));
});

test("includes directly assigned entities without device IDs in Other", () => {
  const hass = hassWithEntities({
    states: {
      "water_heater.demo_water_heater": {
        entity_id: "water_heater.demo_water_heater",
        state: "eco",
        attributes: {},
      },
      "water_heater.demo_water_heater_celsius": {
        entity_id: "water_heater.demo_water_heater_celsius",
        state: "eco",
        attributes: {},
      },
    },
    entities: {
      "water_heater.demo_water_heater": {
        entity_id: "water_heater.demo_water_heater",
        device_id: null,
        area_id: "living_room",
        platform: "demo",
      },
      "water_heater.demo_water_heater_celsius": {
        entity_id: "water_heater.demo_water_heater_celsius",
        device_id: null,
        area_id: "living_room",
        platform: "demo",
      },
    },
  });

  const grouped = groupEntitiesByArea(hass, "living_room");
  assert.deepEqual(
    grouped.other.filter((entityId) => entityId.startsWith("water_heater.")),
    [
      "water_heater.demo_water_heater",
      "water_heater.demo_water_heater_celsius",
    ]
  );
  assert.ok(
    !groupUnassignedEntities(hass).other.includes("water_heater.demo_water_heater")
  );
});

test("excludes phones and hidden or disabled entities", () => {
  const hass = hassWithEntities();
  assert.equal(isMobileEntity(hass, "sensor.phone_battery"), false);
  assert.equal(isMobileEntity(hass, "sensor.vacuum_battery"), true);
  assert.equal(resolveAreaId(hass, "sensor.hidden"), undefined);
});

test("filters dashboard-hidden entities from every automatic section", () => {
  const hass = hassWithEntities({
    states: {
      "light.hidden": { entity_id: "light.hidden", state: "on", attributes: {} },
      "switch.hidden": { entity_id: "switch.hidden", state: "on", attributes: {} },
      "vacuum.hidden": { entity_id: "vacuum.hidden", state: "cleaning", attributes: {} },
      "automation.hidden": { entity_id: "automation.hidden", state: "on", attributes: {} },
      "water_heater.hidden": { entity_id: "water_heater.hidden", state: "eco", attributes: {} },
    },
    entities: {
      "light.hidden": { entity_id: "light.hidden", device_id: "hidden_on_dashboard", hidden: true },
      "switch.hidden": { entity_id: "switch.hidden", device_id: "hidden_on_dashboard", hidden: true },
      "vacuum.hidden": { entity_id: "vacuum.hidden", device_id: "hidden_on_dashboard", hidden: true },
      "automation.hidden": { entity_id: "automation.hidden", area_id: "living_room", hidden: true },
      "water_heater.hidden": { entity_id: "water_heater.hidden", area_id: "living_room", hidden: true },
    },
    devices: {
      hidden_on_dashboard: { id: "hidden_on_dashboard", area_id: "living_room" },
    },
  });
  const hiddenAutomations = { "automation.hidden": ["living_room"] };

  const area = groupEntitiesByArea(hass, "living_room", hiddenAutomations);
  const unassigned = groupUnassignedEntities(hass, [], hiddenAutomations);
  for (const entityId of [
    "light.hidden",
    "switch.hidden",
    "vacuum.hidden",
    "automation.hidden",
    "water_heater.hidden",
  ]) {
    assert.ok(!Object.values(area).some((entities) => entities.includes(entityId)));
    assert.ok(!Object.values(unassigned).some((entities) => entities.includes(entityId)));
  }
});

test("filters entity domains and device classes using Home Assistant entity type keys", () => {
  const hass = hassWithEntities();
  assert.equal(isHiddenEntityType("sensor.phone_battery", hass.states["sensor.phone_battery"], ["sensor"]), true);
  assert.equal(isHiddenEntityType("sensor.phone_battery", hass.states["sensor.phone_battery"], ["sensor/battery"]), true);
  assert.equal(isHiddenEntityType("sensor.phone_battery", hass.states["sensor.phone_battery"], ["sensor/temperature"]), false);
  assert.equal(isHiddenEntityType("sensor.phone_battery", { entity_id: "sensor.no_class", state: "1", attributes: {} }, ["sensor/none"]), true);
});

test("groups area-less entities for the settings tab and filters their entity types", () => {
  const hass = hassWithEntities({
    states: {
      "sensor.unassigned": {
        entity_id: "sensor.unassigned",
        state: "1",
        attributes: { device_class: "temperature" },
      },
    },
    entities: {
      "sensor.unassigned": {
        entity_id: "sensor.unassigned",
        platform: "template",
      },
    },
  });
  const grouped = groupUnassignedEntities(hass, ["light"]);
  assert.deepEqual(grouped.lighting, []);
  assert.deepEqual(grouped.sockets, []);
  assert.ok(grouped.other.includes("sensor.unassigned"));
  assert.ok(!grouped.automations.includes("automation.living"));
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

test("falls back to the automation's assigned area when its target area list is empty", () => {
  const hass = hassWithEntities({
    states: {
      "automation.bedroom": {
        entity_id: "automation.bedroom",
        state: "on",
        attributes: {},
      },
    },
    entities: {
      "automation.bedroom": {
        entity_id: "automation.bedroom",
        area_id: "bedroom",
      },
    },
  });
  const automationAreas = { "automation.bedroom": [] };

  assert.ok(
    groupEntitiesByArea(hass, "bedroom", automationAreas).automations.includes(
      "automation.bedroom"
    )
  );
  assert.ok(
    !groupUnassignedEntities(hass, [], automationAreas).automations.includes(
      "automation.bedroom"
    )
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
    grid_options: { columns: 6, rows: "auto", min_columns: 6 },
  });

  assert.deepEqual(createFavoriteCardConfig("switch.outlet"), {
    type: "custom:obzor-plus-outlet-card",
    entity: "switch.outlet",
    grid_options: { columns: 6, rows: "auto", min_columns: 6 },
  });

  assert.deepEqual(createFavoriteCardConfig("cover.window"), {
    type: "tile",
    entity: "cover.window",
    grid_options: { columns: 6, rows: "auto", min_columns: 6 },
    features: [{ type: "cover-open-close" }],
  });

  assert.deepEqual(
    createFavoriteCardConfig("water_heater.water_heater"),
    {
      type: "tile",
      entity: "water_heater.water_heater",
      grid_options: { columns: 6, rows: "auto", min_columns: 6 },
      features: [{ type: "target-temperature" }],
    }
  );

  assert.deepEqual(createFavoriteCardConfig("sensor.temperature"), {
    type: "tile",
    entity: "sensor.temperature",
    grid_options: { columns: 6, rows: "auto", min_columns: 6 },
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

test("minimized favorite cards match automatic tile cards across device domains", () => {
  for (const entityId of [
    "light.living_room",
    "switch.outlet",
    "vacuum.robot",
    "sensor.temperature",
    "climate.living_room",
  ]) {
    const expected = createTileCard(entityId);
    if (entityId.startsWith("light.") || entityId.startsWith("switch.")) {
      expected.icon_tap_action = { action: "toggle" };
    }
    assert.deepEqual(
      createFavoriteCardConfig(entityId, true),
      expected,
      entityId
    );
  }
});

test("adds a titleless settings access section for a hidden Main section", () => {
  const areaSettings = { apply_individual: true, sections: { main: false } };
  assert.deepEqual(
    createAreaSettingsAccessSection("living_room", "ru", areaSettings),
    {
      type: "grid",
      cards: [
        {
          type: "custom:obzor-plus-main-section",
          areaId: "living_room",
          locale: "ru",
          title: "",
          emptyText: "",
          settingsOnly: true,
          areaSettings,
          grid_options: { columns: "full", rows: "auto" },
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

