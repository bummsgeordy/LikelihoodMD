import { test, expect } from "@playwright/test";

test("Gebiete, Suche und Fragen verwenden dieselbe Auswahl", async ({page}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const buttons = page.locator("[data-finder]");
  await expect(buttons).toHaveText(["A · Gebiete", "B · Suche", "C · Fragen"]);
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  const tiles = page.locator("#finderAreas button");
  await expect(tiles).toHaveCount(6);
  await tiles.filter({hasText:"Herz & Gefäße"}).click();
  await expect(page.locator("#conditionSelect option")).toHaveCount(5);
  await page.locator("#conditionSelect").selectOption("lungenembolie");
  await page.locator("#settingSelect").selectOption("pe-ptp-high");
  await page.locator("#pretestNumber").fill("38,2");
  await buttons.nth(1).click();
  const search = page.locator("#testQuery");
  await expect(search).toBeFocused();
  await search.fill("D-Dimer");
  await expect(page.locator('#testHits [data-test="d-dimer-pe"]')).toBeDisabled();
  await buttons.nth(2).click();
  await expect(page.locator("#questionSelect")).toHaveValue("condition:lungenembolie");
  await expect(page.locator("#pretestNumber")).toHaveValue("38,2");
  await page.locator("#questionSelect").selectOption("primary-ai");
  await expect(page.locator("#testSelect")).toHaveValue("primary-ai-context");
  await buttons.nth(1).click();
  await search.fill("ACTH 250");
  await search.press("Enter");
  await expect(page.locator("#testSelect")).toHaveValue("acth-stimulation-250");
  await expect(page.locator("#questionSelect")).toHaveValue("central-ai");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await search.fill("Elecsys");
  await page.locator('#testHits [data-test="lnsc"]').click();
  await expect(page.locator("#profileSelect")).toHaveValue("lnsc-elecsys-2024");
  await expect(page.locator("#nomogramCard #profileField .finder-picker > span")).toContainText("Elecsys");
  await expect(page.locator("#diagnosticChainSelect")).toHaveValue("cushing-lnsc-to-dst");
  if (page.viewportSize()!.width <= 640) {
    await expect(page.locator("#nomogramPositive")).toBeInViewport({ratio:0.85});
    await page.locator('[aria-controls="nomogramNegative"]').click();
    await expect(page.locator("#nomogramNegative")).toBeInViewport({ratio:0.85});
    await expect(page.locator("#pretestRange")).toBeInViewport();
  }
  await buttons.first().click();
  await expect(tiles.filter({hasText:"Nebenniere"})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#conditionSelect")).toHaveValue("cushing-syndrom-hyperkortisolismus");
  await expect(page.locator("#profileSelect")).toHaveValue("lnsc-elecsys-2024");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
