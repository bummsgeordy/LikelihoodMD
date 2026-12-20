import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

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
if (serviceWorker.includes("'development-v7'") || serviceWorker.includes('const BUILD_ASSETS = [];')) {
  console.error('sw.js enthält noch Entwicklungsplatzhalter statt einer Revision und gebauter Offline-Assets.');
  process.exit(1);
}
if (!serviceWorker.includes('CACHE_VERSION') || !serviceWorker.includes('precacheApp')) {
  console.error('sw.js enthält nicht die erwartete Offline-Cache-Logik.');
  process.exit(1);
}

if (['./index.html', './rechner/index.html', './simulation/index.html', './info/ckd-risiko/index.html',
     './info/vierfeldertafel/index.html', './ueber/index.html', './favicon.svg', './likelihood-header.webp', './manifest.webmanifest']
    .some(file => !serviceWorker.includes(file) || !existsSync(join(distPath, file)))) {
  console.error('Im Offline-Cache fehlen Seiten oder App-Dateien.');
  process.exit(1);
}

console.log('GitHub-Pages-Build geprüft: relative Assets, Info-/CKD-/Simulations-Unterseiten und PWA-Dateien sind vorhanden.');
