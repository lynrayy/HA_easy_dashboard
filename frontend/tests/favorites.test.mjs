import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  favoriteEntityIds,
} from "../dist-tests/favorites-data.js";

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

test("Main favorites section opens a localized room device manager", async () => {
  const source = await readFile(new URL("../src/favorites.ts", import.meta.url), "utf8");
  assert.match(source, /class="manage-button"/);
  assert.match(source, /dialog class="manager"/);
  assert.match(source, /class="favorite-list entity-list"/);
  assert.match(source, /class="device-groups"/);
  assert.match(source, /groupEntitiesByArea\(/);
  assert.match(source, /\["automations", locale\.automations\]/);
  assert.doesNotMatch(source, /menu-trigger|truncateLabelToWidth/);
});
