import { expect, test } from "@playwright/test";

test("Gemeinsamer Prätest, Sortierung und Sprung zum gewählten Nomogramm", async ({page}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const section = page.locator("#testCompare");
  const rows = section.locator(".lr-test");
  const slider = section.getByRole("slider");
  await page.locator("#toTestCompare").click();
  await expect(rows).toHaveCount(5);
  await expect(section.locator('[data-profile="dst-2mg-48h-statpearls"]')).toContainText("48 h");
  await expect(section.locator('[data-profile="dst-macs-context-guideline"]')).toHaveCount(0);
  if (page.viewportSize()!.width <= 980) {
    const box = (await section.boundingBox())!;
    const chart = (await page.locator("#nomogramCard").boundingBox())!;
    expect(box.width).toBeGreaterThan(page.viewportSize()!.width * 0.85);
    expect(box.y).toBeGreaterThan(chart.y + chart.height);
    expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await expect(section.getByRole("button", {name: "Nach Fragestellung"})).toHaveAttribute("aria-pressed", "true");
  await section.getByRole("button", {name: "Hohe LR+ zuerst"}).click();
  await expect(rows.first()).toHaveAttribute("data-profile", "lnsc-meta-analysis");
  await section.getByRole("button", {name: "Niedrige LR− zuerst"}).click();
  await expect(rows.first()).toHaveAttribute("data-profile", "dst-1mg-statpearls");
  await page.locator("#pretestNumber").fill("0,006");
  await expect(section.locator(".lr-heading")).toContainText("0,006 %");
  await slider.press("End");
  await expect(page.locator("#pretestNumber")).toHaveValue("100");
  await page.locator("#pretestNumber").fill("12,3");
  const ufc = section.locator('[data-profile="ufc-24h-meta-analysis"]');
  await ufc.click();
  await expect(page.locator("#nomogramCard")).toBeFocused();
  await expect(page.locator("#nomogramProfile")).toContainText("24-h-Urin");
  await expect(page.locator("#pretestNumber")).toHaveValue("12,3");
  for (const result of ["Positive", "Negative"])
    await expect(ufc).toContainText(await page.locator("#summary"+result).innerText());
  await page.locator("#backToTestCompare").click();
  await expect(section).toBeFocused();
  await expect(ufc).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-finder="search"]').click();
  await page.locator("#conditionSelect").selectOption("primarer-hyperaldosteronismus");
  await page.locator("#settingSelect").selectOption("hausarztpraxis");
  await expect(page.locator("#pretestNumber")).toHaveValue("5,9");
  const sit = section.locator('[data-profile="saline-infusion-lcms-prosaldo"]');
  await expect(sit).toContainText("Andere Ausgangslage");
  await expect(sit.locator(".lr-plot")).toBeHidden();
  await sit.click();
  await expect(page.locator("#pretestNumber")).toHaveValue("32,9");
  await expect(page.locator("#summaryTest")).toContainText("Übertragene Studiendaten");
  await expect(sit.locator(".lr-plot")).toBeVisible();
  await page.locator("#conditionSelect").selectOption("chronische-nierenkrankheit");
  await expect(rows).toHaveCount(0);
  expect((await section.boundingBox())!.width).toBeGreaterThan(300);
  await expect(section.locator(".lr-hint")).toContainText("fehlt ein belastbares LR-Paar");
  await expect(slider).toBeHidden();
  for (const id of ["nebenniereninsuffizienz", "hyperprolaktinamie", "zoliakie"]) {
    await page.locator("#conditionSelect").selectOption(id);
    await expect(page.locator("#conditionSelect")).toHaveValue(id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("Vortrag: Nur Profile der gewählten Erkrankung, kein Vergleich im freien Szenario", async ({page}) => {
  await page.goto("/simulation/");
  await page.locator("#exampleSelect").selectOption("ntprobnp-400");
  const section = page.locator("#testCompare");
  await expect(section.locator(".lr-test")).toHaveCount(7);
  await expect(section.locator("h4")).toHaveCount(4);
  for (const [prefix, title] of [["af", "mit bekanntem"], ["no-af", "ohne bekanntes"]]) {
    const subgroup = section.locator(`[data-profile^="ntprobnp-${prefix}-"]`);
    await expect(subgroup).toHaveCount(2);
    await expect(subgroup.first().locator("xpath=preceding-sibling::h4[1]")).toContainText(title);
  }
  await page.locator("#pretestNumber").fill("15");
  await section.locator('[data-profile="ntprobnp-125"]').click();
  await expect(page.locator("#exampleSelect")).toHaveValue("ntprobnp-125");
  await expect(page.locator("#resultLine")).toContainText("15,0 %");
  await page.locator("#exampleSelect").selectOption("dst-1mg-statpearls");
  await expect(section.locator(".lr-test")).toHaveCount(5);
  await expect(section).not.toContainText("NT-proBNP");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator("#lrPositiveNumber").fill("3");
  await expect(section).toBeHidden();
});
