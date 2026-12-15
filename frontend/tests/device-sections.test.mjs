import assert from "node:assert/strict";
import test from "node:test";

import {
  groupEntitiesByArea,
  isMobileEntity,
  resolveAreaId,
} from "../dist-tests/device-sections.js";
import {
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
    createTileCard("light.kitchen", true),
    {
      type: "tile",
      entity: "light.kitchen",
      grid_options: { columns: 6, rows: 2 },
      features: [{ type: "light-brightness" }],
      features_position: "bottom",
    }
  );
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
