import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

const targetDirectory = resolve("../custom_components/obzor_plus/frontend");
const sourceDirectory = resolve("dist");
const javascriptFiles = readdirSync(sourceDirectory)
  .filter((file) => file.endsWith(".js"))
  .sort();
const hash = createHash("sha256");

for (const file of javascriptFiles) {
  hash.update(file);
  hash.update(readFileSync(resolve(sourceDirectory, file)));
}

const version = hash.digest("hex").slice(0, 16);

mkdirSync(targetDirectory, { recursive: true });
for (const file of javascriptFiles) {
  const targetName = file === "index.js" ? "obzor-plus.js" : file;
  const source = readFileSync(resolve(sourceDirectory, file), "utf8");
  const versioned = source.replace(
    /(["'])(\.\/[^"']+\.js)\1/g,
    (_match, quote, importPath) => `${quote}${importPath}?v=${version}${quote}`
  );
  writeFileSync(resolve(targetDirectory, targetName), versioned);
}
writeFileSync(resolve(targetDirectory, "frontend-version.txt"), `${version}\n`);
rmSync(resolve("dist"), { recursive: true, force: true });
