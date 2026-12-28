import { expect, test } from "@playwright/test";

test("Anamnese: von der Untersuchung zum Nomogramm und weiter zur Laborfrage", async ({ page }) => {
  await page.goto("/rechner/#untersuchung=hypothyreose");
  await page.locator("#examHistory").click();
  await expect(page.locator("#symptom option")).toHaveCount(34);
  await expect(page.locator("#present")).toContainText("9,4 %");
  await expect(page.locator("#absent")).toContainText("1,7 %");
  await page.locator("#absent").click();
  await expect(page.locator("#symptomChart")).toHaveAttribute("aria-label", /1,7 %/);
  await page.locator("#symptom").selectOption({ label: "Husten tagsüber" });
  await page.locator("#present").click();
  await expect(page.locator("#estimate")).toContainText("0,997–2,10");
  await page.locator("#bandMode").click();
  await expect(page.locator("#symptomList li")).toHaveCount(13);
  await expect(page.locator("#bands button")).toHaveCount(6);
  await expect(page.locator("#estimate")).toContainText("1,1 %");
  await page.locator("#bands button").last().click();
  await expect(page.locator("#estimate")).toContainText("6,29 (95%-KI 2,30–17,70)");
  await expect(page.locator("#symptomChart")).toHaveAttribute("aria-label", /24,9 %/);
  await page.locator("#prior").fill("101");
  await expect(page.locator("#symptomChart")).toBeHidden();
  await expect(page.locator("#estimate")).toBeEmpty();
  await page.locator("#prior").fill("0,006");
  await expect(page.locator("#symptomChart")).toHaveAttribute("aria-label", /0,006 %/);
  await page.locator("#resetStudy").click();
  await expect(page.locator("#selectedTitle")).toContainText("Müdigkeit");
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: "TSH und freie Hormone" }).click();
  await expect(page.locator("#testSelect")).toHaveValue("thyroid-function-reflex");
  await expect(page.locator("#thyroidSymptoms")).toBeVisible();
});

test("Simulation trennt einen Befund vom Erwartungswert vor einem Test", async ({ page }) => {
  await page.goto("/simulation/#informationsgewinn");
  await expect(page.locator("#entropyResult")).toContainText("2,00 Bit → 1,36 Bit · Abnahme: 0,64 Bit");
  await page.locator("#diagnosisShare").press("End");
  await expect(page.locator("#entropyResult")).toContainText("Abnahme: 2,00 Bit");
  await page.locator("#resetEntropy").click();
  await expect(page.locator("#diagnosisShare")).toHaveValue("70");
  await page.locator("#pretestNumber").fill("10");
  await page.locator("#informationExample").click();
  await expect(page.locator("#exampleSelect")).toHaveValue("dst-1mg-statpearls");
  await expect(page.locator("#expectedBits")).toContainText("0,272 Bit");
  await page.locator("#lrPositiveNumber").fill("6");
  await expect(page.locator("#expectedBits")).toContainText("fehlen solche Daten");
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});
