import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const manifest = JSON.parse(
  fs.readFileSync("dist/.vite/manifest.json", "utf8"),
);
const byFile = new Map(Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]));
for (const entry of ["index.html", "rechner/index.html", "simulation/index.html", "simulation/informationsgewinn/index.html"]) {
  const files = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk) throw new Error("Bundle-Verweis fehlt: " + key);
    if (files.has(chunk.file)) return;
    files.add(chunk.file);
    (chunk.imports ?? []).forEach(visit);
  };
  // Vite can inline identical HTML entries as several shared module scripts.
  const html = fs.readFileSync(path.join("dist", entry), "utf8");
  for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    const file = path.posix.join(path.posix.dirname(entry), src);
    const key = byFile.get(file);
    if (!key) throw new Error("Bundle-Verweis fehlt: " + file);
    visit(key);
  }
  if (!files.size) throw new Error("Keine Skripte gefunden: " + entry);
  const sizes = [...files].map((file) =>
    fs.readFileSync(path.join("dist", file)),
  );
  const raw = sizes.reduce((sum, b) => sum + b.byteLength, 0),
    gzip = sizes.reduce((sum, b) => sum + gzipSync(b).byteLength, 0);
  // Keep the entry point independent of the two clinical catalogues.
  const [maxRaw, maxGzip] = entry === "rechner/index.html" ? [260000, 80000] : [600000, 120000];
  if (raw > maxRaw || gzip > maxGzip)
    throw new Error(
      entry +
        `: initialer statischer Importgraph überschreitet ${maxRaw}/${maxGzip} B: ` +
        raw +
        "/" +
        gzip,
    );
  console.log(
    entry +
      ": " +
      raw +
      " B roh, " +
      gzip +
      " B gzip; " +
      files.size +
      " statisch benötigte JS-Dateien.",
  );
}
if (fs.readdirSync("dist/assets").some((f) => f.endsWith(".map")))
  throw new Error("Produktions-Sourcemaps gefunden.");
