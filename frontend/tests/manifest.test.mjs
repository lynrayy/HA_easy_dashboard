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
