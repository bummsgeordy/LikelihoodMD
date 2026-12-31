import { defineConfig } from "vite";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { relative, resolve } from "node:path";
import { packFindings } from "./src/lib/physicalCatalog.ts";
import { guidePages, renderGuide } from "./scripts/guides.ts";

const site = "https://likelihood.engert.me/";
const pages = [
  { id: "start", path: "", label: "Startseite" },
  { id: "main", path: "rechner/", label: "Rechner" },
  { id: "background", path: "info/vierfeldertafel/", label: "Hintergrund" },
  { id: "ckd", path: "info/ckd-risiko/", label: "CKD-Risiko" },
  { id: "simulation", path: "simulation/", label: "Simulation / Vortrag" },
  { id: "about", path: "ueber/", label: "Über" },
];
const routes = [...pages, ...guidePages,
  { id: "thyroidSymptoms", path: "rechner/hypothyreose/", section: "main" },
  { id: "information", path: "simulation/informationsgewinn/", section: "simulation" },
];

// Generate ordinary relative links, including the active page, even without JavaScript.
function navigation(current: typeof pages[number], root: string, subpage: boolean) {
  const links = pages.filter(page => page.id !== "about").map(page =>
    `<a href="${root}${page.path}"${page === current ? ` aria-current="${subpage ? "location" : "page"}"` : ""}>${page.label}</a>`
  ).join("\n");
  return `<a class="skip-main" href="#inhalt">Zum Inhalt</a>
  <header class="site-header" data-tool="likelihood">
    <nav aria-label="Hauptnavigation">
      <a class="site-home" href="${root}" aria-label="LikelihoodMD" title="Zur Startseite">
        <img src="${root}favicon.svg" alt="" width="38" height="38"><span>LikelihoodMD</span>
      </a>
      <button class="site-menu" type="button" aria-controls="sitePanel" aria-expanded="false" aria-label="Navigation: ${current.label}">${current.label}</button>
      <div class="site-panel" id="sitePanel">
        <div id="siteLinks">${links}</div>
        <a class="site-partner" href="https://piav.engert.me/" referrerpolicy="no-referrer" title="Vom Symptom zur Verdachtsdiagnose"><img src="${root}piav.svg" alt="" width="20" height="20">TANTE PIAV</a>
      </div>
      <button class="site-back" type="button" aria-label="Zurück" title="Zurück" hidden><span>Zurück</span></button>
    </nav>
  </header>
  <div class="install-help" data-tool="likelihood" hidden>
    <button type="button" class="install-open" aria-haspopup="dialog">Als App speichern</button>
    <button type="button" class="install-hide" aria-label="Hinweis ausblenden" title="Hinweis ausblenden"></button>
  </div>
  <script type="module" src="/src/navigation.ts"></script>`;
}

function footer(root: string) {
  return `<footer class="project-footer" data-tool="likelihood">
      <div class="project-feedback">
        <p>Fehler entdeckt oder eine Idee zur Verbesserung?</p>
        <a href="https://github.com/bummsgeordy/LikelihoodMD/issues/new" target="_blank" rel="noopener noreferrer"><i data-footer-icon="MessageSquare"></i>Schreib mir auf GitHub</a>
        <small>Bitte keine Patientendaten veröffentlichen.</small>
      </div>
      <div class="project-links">
        <strong>LikelihoodMD</strong>
        <a href="https://engert.me/" referrerpolicy="no-referrer">Alle Projekte auf engert.me <i data-footer-icon="ExternalLink"></i></a>
        <a href="${root}ueber/">Über das Projekt</a>
        <a href="https://github.com/bummsgeordy/LikelihoodMD" target="_blank" rel="noopener noreferrer">Open Source auf GitHub <i data-footer-icon="ExternalLink"></i></a>
        <a href="https://github.com/bummsgeordy/LikelihoodMD/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT-Lizenz</a>
      </div>
    </footer>`;
}

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "physical-catalog",
      resolveId(source) {
        if (source === "virtual:physical-catalog") return "\0virtual:physical-catalog";
      },
      load(id) {
        if (id !== "\0virtual:physical-catalog") return;
        const path = resolve("src/data/physical-findings.json");
        this.addWatchFile(path);
        const catalog = packFindings(JSON.parse(readFileSync(path, "utf8")));
        return "export default " + JSON.stringify(catalog);
      },
    },
    {
      name: "shared-navigation",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const file = relative(process.cwd(), context.filename).replaceAll("\\", "/");
          const page = routes.find(item => file === item.path + "index.html");
          if (!page) return html;
          const section = "section" in page ? pages.find(item => item.id === page.section)! : page;
          const root = "../".repeat(page.path.split("/").length - 1) || "./";
          const guide = guidePages.find(item => item.id === page.id);
          if (section.id === "simulation") {
            const willis = page.id === "information";
            const partial = (path: string) => readFileSync(resolve("simulation", path), "utf8");
            const workbench = partial("workbench.html")
              .replace("<!-- information -->", partial("informationsgewinn/content.html"))
              .replaceAll("{{root}}", root)
              .replace("{{tests}}", String(!willis)).replace("{{willis}}", String(willis))
              .replace("{{hideTests}}", willis ? "hidden" : "")
              .replace("{{hideWillis}}", willis ? "" : "hidden");
            html = html.replace("<!-- simulation -->", workbench);
          }
          if (guide) html = renderGuide(html, guide);
          const siteName = page.id === "start" ? `<script type="application/ld+json">${JSON.stringify({
            "@context": "https://schema.org", "@type": "WebSite", name: "LikelihoodMD", url: site,
            inLanguage: "de",
          })}</script>` : "";
          return html.replace("<!-- navigation -->", navigation(section, root, section !== page))
            .replace("<main ", '<main id="inhalt" tabindex="-1" ')
            .replace("</body>", footer(root) + "\n  </body>")
            .replace("</head>", `
    <meta name="referrer" content="same-origin">
    <link rel="canonical" href="${site}${page.path}" />
    ${siteName}
    <meta name="theme-color" content="#205d4b" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="LikelihoodMD" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <link rel="manifest" href="${root}manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png" />
  </head>`);
        },
      },
      generateBundle() {
        const urls = routes.map(page => `  <url><loc>${site}${page.path}</loc></url>`);
        this.emitFile({
          type: "asset", fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>\n`,
        });
        this.emitFile({
          type: "asset", fileName: "robots.txt",
          source: `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`,
        });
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
          ...routes.map(page => page.path + "index.html"),
          "favicon.svg",
          "piav.svg",
          "likelihood-header.webp",
          "manifest.webmanifest",
          "icons/icon-192.png",
          "icons/icon-512.png",
          "icons/apple-touch-icon.png",
        ];
        const integrity = JSON.stringify(Object.fromEntries(
          [...shell.map(file => "./" + file), ...assets].map(file => [
            file, "sha256-" + createHash("sha256").update(readFileSync("dist/" + file)).digest("base64"),
          ]),
        ));
        const template = readFileSync("public/sw.js", "utf8");
        const revision = createHash("sha256").update(integrity).update(template).digest("hex").slice(0, 16);
        const worker = template
          .replace("'development-v7'", JSON.stringify(revision))
          .replace("const BUILD_ASSETS = {};", "const BUILD_ASSETS = " + integrity + ";");
        writeFileSync("dist/sw.js", worker);
      },
    },
  ],
  build: {
    manifest: true,
    rollupOptions: {
      input: Object.fromEntries(routes.map(page => [page.id, page.path + "index.html"])),
    },
    chunkSizeWarningLimit: 600,
    sourcemap: false,
  },
});
