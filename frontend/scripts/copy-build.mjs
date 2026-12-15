import { mkdirSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("dist/index.js");
const targetDirectory = resolve("../custom_components/obzor_plus/frontend");
const target = resolve(targetDirectory, "obzor-plus.js");

mkdirSync(targetDirectory, { recursive: true });
copyFileSync(source, target);
rmSync(resolve("dist"), { recursive: true, force: true });
