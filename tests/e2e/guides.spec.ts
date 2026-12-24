import { expect, test } from "@playwright/test";

const guides = [
  ["tests/dexamethason-hemmtest", "5,0 %", "35,6 %", "dst-1mg"],
  ["tests/trak-morbus-basedow", "37,6 %", "98,7 %", "trab-graves"],
  ["tests/zoeliakie-ttg-iga", "1,0 %", "0,11 %", "ttg-iga-celiac"],
  ["befunde/dritter-herzton", "30,0 %", "77,0 %", "herzton"],
  ["wissen/nachtestwahrscheinlichkeit", "10,0 %", "35,7 %", "simulation"],
  ["wissen/fagan-nomogramm", "10,0 %", "35,7 %", "simulation"],
];

test("Öffentliche Seiten und interne Links stimmen ohne JavaScript mit der Sitemap überein", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop-1440", "Statische HTML-Seiten");
  const site = "https://likelihood.engert.me/";
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, serviceWorkers: "block" });
  try {
    const sitemap = await page.request.get("/sitemap.xml");
    const urls = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      return [...doc.querySelectorAll("url > loc")].map(loc => loc.textContent!.trim());
    }, await sitemap.text());
    expect(urls).toContain(site);
    for (const url of urls) {
      const response = await page.goto(new URL(url).pathname);
      expect(response?.status(), url).toBe(200);
      await expect(page.locator("head link[rel~=canonical]")).toHaveAttribute("href", url);
      const rules = await page.locator('meta[name="robots" i], meta[name="googlebot" i]')
        .evaluateAll(items => items.map(el => el.getAttribute("content")).join(" "));
      expect(rules, url).not.toMatch(/\b(noindex|none)\b/i);
      const links = await page.evaluate(() => [...document.links].map(link => link.getAttribute("href")!));
      for (const href of links) {
        const target = new URL(href, url);
        if (target.origin !== new URL(site).origin) continue;
        target.hash = "";
        expect(urls, url + " → " + href).toContain(target.href);
      }
    }
  } finally { await page.close(); }
});

test("Einordnung und Ausgangswerte sind auch ohne JavaScript lesbar", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop-1440", "Statische HTML-Seiten");
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    for (const [path, prior, post] of guides) {
      await page.goto("/" + path + "/");
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator("#priorText")).toHaveText(prior);
      await expect(page.locator(".guide-outcomes [aria-pressed=true] strong")).toHaveText(post);
      await expect(page.locator(".guide-notes a[href^='https:']").first()).toBeVisible();
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://likelihood.engert.me/" + path + "/");
      await expect(page.locator("#guideChart")).toBeHidden();
    }
  } finally { await page.close(); }
});

test("Praxis und Wissen: Grafik, Tastatur, Zielprofil und Rückweg", async ({ page }) => {
  await page.goto("/");
  for (const [path, prior, post, target] of guides) {
    await page.locator('a[href="./' + path + '/"]').click();
    const canvas = page.locator("#guideChart");
    await expect(canvas).toBeVisible();
    const expected = new RegExp("Posttest " + post);
    await expect(canvas).toHaveAttribute("aria-label", expected);
    await expect(page.locator("#priorText")).toHaveText(prior);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator(".guide-outcomes [aria-pressed=false]").press("Enter");
    await expect(canvas).not.toHaveAttribute("aria-label", expected);
    await page.locator("#prior").press("End");
    await expect(canvas).toHaveAttribute("aria-label", /Prätest 99,90* %/);
    await page.locator("#guideReset").click();
    await expect(canvas).toHaveAttribute("aria-label", expected);
    await page.locator(".guide-context .jump").click();
    if (target === "simulation") {
      await expect(page.locator("#resultLine")).toContainText(post);
    } else if (target === "herzton") {
      await expect(page.locator("#physicalBaseline")).toHaveText(prior);
      await expect(page.locator("#physicalNomogramPositive")).toHaveAttribute("aria-label", /77,0 %/);
    } else {
      await expect(page.locator("#testSelect")).toHaveValue(target);
      await expect(page.locator("#summaryPre")).toHaveText(prior);
      const chart = target === "ttg-iga-celiac" ? "#nomogramNegative" : "#nomogramPositive";
      await expect(page.locator(chart)).toHaveAttribute("aria-label", new RegExp(post));
    }
    await page.goBack();
    await expect(page.locator("#guideChart")).toBeVisible();
    await page.locator(".site-home").click();
  }
});
