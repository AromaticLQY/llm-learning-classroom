import { copyFileSync, mkdirSync } from "node:fs";
const target = new URL("../client/public/sampling/", import.meta.url);
mkdirSync(target, { recursive: true });
for (const name of ["index.html", "lab.js", "challenge.js"]) {
  copyFileSync(
    new URL("../docs/" + name, import.meta.url),
    new URL(name, target),
  );
}
