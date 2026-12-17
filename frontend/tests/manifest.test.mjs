import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("custom integration manifest is valid for setup", async () => {
  const root = new URL("../../", import.meta.url);
  const manifest = JSON.parse(
    await readFile(
      new URL("custom_components/obzor_plus/manifest.json", root),
      "utf8"
    )
  );
  const hacs = JSON.parse(await readFile(new URL("hacs.json", root), "utf8"));
  const brandIcon = await readFile(
    new URL("custom_components/obzor_plus/brand/icon.png", root)
  );

  assert.equal(manifest.domain, "obzor_plus");
  assert.equal(manifest.config_flow, true);
  assert.equal(manifest.version, "0.1.1");
  assert.ok(manifest.documentation);
  assert.ok(manifest.issue_tracker);
  assert.deepEqual(manifest.codeowners, ["@lynrayy"]);
  assert.equal(hacs.name, "Obzor+");
  assert.equal(hacs.homeassistant, "2026.5.0");
  assert.deepEqual(
    brandIcon.subarray(0, 8),
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );
});

test("frontend registration defines the custom dashboard strategy", async () => {
  const source = await readFile(
    new URL("../src/index.ts", import.meta.url),
    "utf8"
  );

  assert.match(source, /type:\s*"obzor_plus"/);
  assert.match(source, /strategyType:\s*"dashboard"/);
  assert.match(source, /ll-strategy-dashboard-obzor_plus/);
  assert.match(source, /path:\s*"obzor-plus"/);
});
