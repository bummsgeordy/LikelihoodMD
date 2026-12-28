import { readFileSync, existsSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const distPath = join(process.cwd(), 'dist');
const indexPath = join(distPath, 'index.html');
const calculatorPath = join(distPath, 'rechner', 'index.html');
const infoPath = join(distPath, 'info', 'vierfeldertafel', 'index.html');
const ckdInfoPath = join(distPath, 'info', 'ckd-risiko', 'index.html');
const simulationPath = join(distPath, 'simulation', 'index.html');
const aboutPath = join(distPath, 'ueber', 'index.html');
const manifestPath = join(distPath, 'manifest.webmanifest');
const serviceWorkerPath = join(distPath, 'sw.js');
const faviconPath = join(distPath, 'favicon.svg');
const icon192Path = join(distPath, 'icons', 'icon-192.png');
const icon512Path = join(distPath, 'icons', 'icon-512.png');
if (!existsSync(indexPath)) {
  console.error('dist/index.html fehlt. Bitte zuerst npm run build ausführen.');
  process.exit(1);
}

if (!existsSync(infoPath)) {
  console.error('dist/info/vierfeldertafel/index.html fehlt. Die Info-Unterseite wurde nicht in den Pages-Build kopiert.');
  process.exit(1);
}

if (!existsSync(ckdInfoPath)) {
  console.error('dist/info/ckd-risiko/index.html fehlt. Die CKD-Unterseite wurde nicht in den Pages-Build kopiert.');
  process.exit(1);
}

if (!existsSync(simulationPath)) {
  console.error('dist/simulation/index.html fehlt. Die Simulations-Unterseite wurde nicht in den Pages-Build kopiert.');
  process.exit(1);
}

for (const [filePath, label] of [
  [manifestPath, 'manifest.webmanifest'],
  [serviceWorkerPath, 'sw.js'],
  [faviconPath, 'favicon.svg'],
  [icon192Path, 'icons/icon-192.png'],
  [icon512Path, 'icons/icon-512.png']
]) {
  if (!existsSync(filePath)) {
    console.error(`dist/${label} fehlt. Die PWA-Dateien wurden nicht in den Pages-Build kopiert.`);
    process.exit(1);
  }
}

const html = readFileSync(indexPath, 'utf8');
const calculator = readFileSync(calculatorPath, 'utf8');
if (html.includes('src/start.ts') || calculator.includes('src/main.ts') || !calculator.includes('../assets/')) {
  console.error('Startseite oder Rechner verweist nicht auf relative gebaute Assets.');
  process.exit(1);
}

if (!html.includes('./assets/')) {
  console.error('dist/index.html enthält keine relativen ./assets/-Referenzen für GitHub Pages.');
  process.exit(1);
}

for (const path of [indexPath, calculatorPath, infoPath, ckdInfoPath, simulationPath, aboutPath]) {
  const page = readFileSync(path, 'utf8');
  if (!page.includes('./manifest.webmanifest') || !page.includes('./icons/apple-touch-icon.png') || !page.includes('./favicon.svg')) {
    console.error(path, 'enthält nicht die erwarteten PWA-/iOS-Metadaten.');
    process.exit(1);
  }
}

const infoHtml = readFileSync(infoPath, 'utf8');
if (!infoHtml.includes('Diagnostische Kennzahlen verstehen') || !infoHtml.includes('Vierfeldertafel diagnostischer Tests')) {
  console.error('Info-Unterseite enthält nicht die erwarteten Inhalte.');
  process.exit(1);
}

const ckdInfoHtml = readFileSync(ckdInfoPath, 'utf8');
if (!ckdInfoHtml.includes('CKD-Risiko nach eGFR und Albuminurie') || !ckdInfoHtml.includes('KDIGO')) {
  console.error('CKD-Unterseite enthält nicht die erwarteten Inhalte.');
  process.exit(1);
}

const simulationHtml = readFileSync(simulationPath, 'utf8');
if (!simulationHtml.includes('Interaktive Testsimulation') ||
    !simulationHtml.includes('Diagnostische Tests vergleichen') ||
    !simulationHtml.includes('id="testCompare"') ||
    !simulationHtml.includes('id="exampleSelect"')) {
  console.error('Simulations-Unterseite enthält nicht die erwarteten Inhalte.');
  process.exit(1);
}

const manifest = readFileSync(manifestPath, 'utf8');
if (!manifest.includes('"display": "standalone"') || !manifest.includes('./icons/icon-192.png')) {
  console.error('manifest.webmanifest enthält nicht die erwarteten PWA-Angaben.');
  process.exit(1);
}

const serviceWorker = readFileSync(serviceWorkerPath, 'utf8');
if (serviceWorker.includes("'development-v7'") || serviceWorker.includes('const BUILD_ASSETS = {};')) {
  console.error('sw.js enthält noch Entwicklungsplatzhalter statt einer Revision und gebauter Offline-Assets.');
  process.exit(1);
}
if (!serviceWorker.includes('CACHE_VERSION') || !serviceWorker.includes('precacheApp')) {
  console.error('sw.js enthält nicht die erwartete Offline-Cache-Logik.');
  process.exit(1);
}

if (['./index.html', './rechner/index.html', './simulation/index.html', './simulation/informationsgewinn/index.html', './info/ckd-risiko/index.html',
     './info/vierfeldertafel/index.html', './ueber/index.html', './favicon.svg', './likelihood-header.webp', './manifest.webmanifest']
    .some(file => !serviceWorker.includes(file) || !existsSync(join(distPath, file)))) {
  console.error('Im Offline-Cache fehlen Seiten oder App-Dateien.');
  process.exit(1);
}

const buildAssets = JSON.parse(serviceWorker.match(/^const BUILD_ASSETS = (.+);$/m)?.[1] ?? 'null');
assert(buildAssets && !Array.isArray(buildAssets), 'Offline-Prüfsummen fehlen');
for (const [file, integrity] of Object.entries(buildAssets)) {
  const expected = createHash('sha256').update(readFileSync(join(distPath, file))).digest('base64');
  assert.equal(integrity, 'sha256-' + expected, 'Falsche Offline-Version: ' + file);
}
for (const asset of readdirSync(join(distPath, 'assets'))) {
  assert(buildAssets['./assets/' + asset], 'Nicht im Offlinepaket: ' + asset);
}

const site = 'https://likelihood.engert.me/';
const paths = readdirSync(distPath, { recursive: true })
  .map(file => file.replaceAll('\\', '/')).filter(file => file.endsWith('index.html'));
const sitemap = readFileSync(join(distPath, 'sitemap.xml'), 'utf8');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const routeFor = file => file.slice(0, -'index.html'.length);
assert.deepEqual(locations.sort(), paths.map(file => site + routeFor(file)).sort(), 'Sitemap und Seiten stimmen nicht überein');
const robots = readFileSync(join(distPath, 'robots.txt'), 'utf8');
assert(robots.includes('Sitemap: ' + site + 'sitemap.xml'));
assert.doesNotMatch(robots, /^\s*Disallow:\s*\//im, 'Öffentliche Seiten nicht für Crawler sperren');
const { start_url, shortcuts } = JSON.parse(manifest);
for (const path of [start_url, ...shortcuts.map(shortcut => shortcut.url)]) {
  const target = new URL(path, site + 'manifest.webmanifest');
  target.hash = '';
  assert(locations.includes(target.href), 'Nicht kanonisches PWA-Ziel: ' + path);
}
const titles = new Set();
const descriptions = new Set();
for (const file of paths) {
  const page = readFileSync(join(distPath, file), 'utf8');
  const route = routeFor(file);
  assert(page.includes('<link rel="canonical" href="' + site + route + '"'), file);
  assert.equal(page.match(/rel="canonical"/g)?.length, 1, file);
  assert(serviceWorker.includes('./' + file), 'Nicht im Offlinepaket: ' + file);
  const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = page.match(/name="description"\s+content="([^"]+)"/)?.[1];
  assert(title && !titles.has(title), 'Titel fehlt oder ist doppelt: ' + file);
  assert(description && !descriptions.has(description), 'Beschreibung fehlt oder ist doppelt: ' + file);
  titles.add(title);
  descriptions.add(description);
  if (/^(tests|befunde|wissen)\//.test(route)) {
    assert(html.includes('href="./' + route + '"'), 'Kein Startseitenlink: ' + route);
    assert(page.includes('id="guideChart"') && page.match(/data-lr="/g)?.length === 2, file);
    assert(!page.includes('<!-- example -->') && !page.includes('<!-- evidence -->'), file);
  }
}
console.log(`GitHub-Pages-Build geprüft: ${paths.length} Seiten mit Metadaten, Sitemap und Offline-Paket.`);
