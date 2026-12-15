import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("custom integration manifest is valid for setup", async () => {
  const manifest = JSON.parse(
    await readFile(
      new URL("../../custom_components/obzor_plus/manifest.json", import.meta.url),
      "utf8"
    )
  );

  assert.equal(manifest.domain, "obzor_plus");
  assert.equal(manifest.config_flow, false);
  assert.equal(manifest.version, "0.1.0");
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
