import assert from "node:assert/strict";
import test from "node:test";

import { createAreaViews } from "../dist-tests/areas.js";

test("creates one view per area using area id as path", () => {
  const views = createAreaViews([
    { area_id: "kitchen", name: "Kitchen", icon: "mdi:stove" },
    { area_id: "living_room", name: "Living room", icon: "mdi:sofa" },
  ]);

  assert.deepEqual(
    views.map((view) => [view.title, view.path, view.icon, view.show_icon_and_title]),
    [
      ["Kitchen", "kitchen", "mdi:stove", true],
      ["Living room", "living_room", "mdi:sofa", true],
    ]
  );
  assert.ok(views.every((view) => view.subview !== true));
});

test("updates and removes area views from current area registry", () => {
  assert.deepEqual(
    createAreaViews([{ area_id: "bedroom", name: "Bedroom" }]),
    [
      {
        title: "Bedroom",
        path: "bedroom",
        icon: undefined,
        show_icon_and_title: true,
        cards: [],
      },
    ]
  );

  assert.deepEqual(createAreaViews([]), []);
});
