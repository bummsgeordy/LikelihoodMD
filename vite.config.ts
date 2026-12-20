import { defineConfig } from "vite";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { relative } from "node:path";

const pages = [
  { id: "start", path: "", label: "Startseite" },
  { id: "main", path: "rechner/", label: "Rechner" },
  { id: "background", path: "info/vierfeldertafel/", label: "Hintergrund" },
  { id: "ckd", path: "info/ckd-risiko/", label: "CKD-Risiko" },
  { id: "simulation", path: "simulation/", label: "Simulation / Vortrag" },
];

// Generate ordinary relative links, including the active page, even without JavaScript.
function navigation(current: typeof pages[number]) {
  const root = "../".repeat(current.path.split("/").length - 1) || "./";
  const links = pages.map(page =>
    `<a href="${root}${page.path}"${page === current ? ' aria-current="page"' : ""}>${page.label}</a>`
  ).join("\n");
  return `<header class="site-header" data-tool="likelihood">
    <nav aria-label="Hauptnavigation">
      <a class="site-home" href="${root}" aria-label="LikelihoodMD" title="Zur Startseite">
        <img src="${root}favicon.svg" alt="" width="38" height="38"><span><small>Klinisch denken</small>LikelihoodMD</span>
      </a>
      <button class="site-menu" type="button" aria-controls="sitePanel" aria-expanded="false" aria-label="Navigation: ${current.label}">${current.label}</button>
      <div class="site-panel" id="sitePanel">
        <div id="siteLinks">${links}</div>
        <a class="site-partner" href="https://piav.engert.me/" referrerpolicy="no-referrer" title="Differenzialdiagnosen erkunden">TANTE PIAV</a>
      </div>
      <button class="site-back" type="button" aria-label="Zurück" title="Zurück" hidden><span>Zurück</span></button>
    </nav>
  </header>
  <script type="module" src="/src/navigation.ts"></script>`;
}

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "shared-navigation",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const file = relative(process.cwd(), context.filename).replaceAll("\\", "/");
          const page = pages.find(item => file === item.path + "index.html");
          return page ? html.replace("<!-- navigation -->", navigation(page)) : html;
        },
      },
    },
    {
      name: "revisioned-offline-assets",
      writeBundle() {
        const assets = readdirSync("dist/assets")
          .filter((name) => !name.endsWith(".map"))
          .sort()
          .map((name) => "./assets/" + name);
        const shell = [
          ...pages.map(page => page.path + "index.html"),
          "favicon.svg",
          "manifest.webmanifest",
          "icons/icon-192.png",
          "icons/icon-512.png",
          "icons/apple-touch-icon.png",
        ];
        const hash = createHash("sha256");
        for (const file of [...assets, ...shell]) {
          hash.update(file).update(readFileSync("dist/" + file));
        }
        hash.update(readFileSync("public/sw.js"));
        const revision = hash.digest("hex").slice(0, 16);
        const worker = readFileSync("public/sw.js", "utf8")
          .replace("'development-v7'", JSON.stringify(revision))
          .replace(
            "const BUILD_ASSETS = [];",
            "const BUILD_ASSETS = " + JSON.stringify(assets) + ";",
          );
        writeFileSync("dist/sw.js", worker);
      },
    },
  ],
  build: {
    manifest: true,
    rollupOptions: {
      input: Object.fromEntries(pages.map(page => [page.id, page.path + "index.html"])),
    },
    chunkSizeWarningLimit: 600,
    sourcemap: false,
  },
});
