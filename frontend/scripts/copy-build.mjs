import { mkdirSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("dist/index.js");
const areasSource = resolve("dist/areas.js");
const targetDirectory = resolve("../custom_components/obzor_plus/frontend");
const target = resolve(targetDirectory, "obzor-plus.js");
const areasTarget = resolve(targetDirectory, "areas.js");

mkdirSync(targetDirectory, { recursive: true });
copyFileSync(source, target);
copyFileSync(areasSource, areasTarget);
rmSync(resolve("dist"), { recursive: true, force: true });
