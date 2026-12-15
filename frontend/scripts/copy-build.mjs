import { mkdirSync, copyFileSync, rmSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const targetDirectory = resolve("../custom_components/obzor_plus/frontend");

mkdirSync(targetDirectory, { recursive: true });
for (const file of readdirSync(resolve("dist"))) {
  if (file.endsWith(".js")) {
    const targetName = file === "index.js" ? "obzor-plus.js" : file;
    copyFileSync(resolve("dist", file), resolve(targetDirectory, targetName));
  }
}
rmSync(resolve("dist"), { recursive: true, force: true });
