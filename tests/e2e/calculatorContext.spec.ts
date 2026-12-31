import { expect, test } from "@playwright/test";

test("L01b · ungeklärte Buchstelle: Direktlink ohne Werte, Wechsel nach Erhebungsmethode", async ({page}) => {
  const id = "atemgeraeusche-und-stimmfremitus-reduced-vocal-fremitus-detecting-pleural-effusion-in-hosp";
  await page.goto("/rechner/#befund=" + id);
  const detail = page.locator("#physicalDetail");
  await expect(detail.locator("#physicalContext")).toContainText("Keine Rechnung");
  await expect(detail.locator("#physicalPretestNumber")).toBeHidden();
  await expect(page.locator("#physicalRows [data-finding='" + id + "']")).toHaveCount(0);
  await detail.getByRole("button", {name: /getastet/}).click();
  await detail.locator("#physicalDemo").click();
  await expect(detail.locator("#physicalLrPositive")).toContainText("5,7");
  await expect(detail.locator("#physicalNomogramPositive")).toBeVisible();
  await page.locator("#physicalSearch").fill("Stimmfremitus");
  await page.locator("#physicalMatches [data-finding='" + id + "']").click();
  await expect(detail.locator("#physicalNomogramPositive")).toBeHidden();
  await expect(detail.locator("#physicalPretestNumber")).toHaveValue("");
  await expect(detail.locator("#physicalContext")).toContainText("Stimmresonanz");
  await detail.getByRole("button", {name: /abgehört/}).click();
  await expect(detail.locator("#physicalLrPositive")).toContainText("6,5");
  await expect(detail.locator("#physicalPretestNumber")).toHaveValue("");
});

test("L01c · nur die beobachtete Ergebnisklasse, kein erfundenes Gegenstück", async ({page}) => {
  await page.goto("/rechner/#beispiel=herzton");
  await expect(page.locator("#physicalNomogramPositive")).toBeVisible();
  await page.locator("#physicalSearch").fill("Exspirationszeit");
  await page.locator('#physicalMatches [data-finding="copd-forced-expiratory-time-3-9-seconds"]').click();
  await expect(page.locator("#physicalFindingHint")).toContainText("3 bis < 9 s");
  await expect(page.locator("#physicalContext")).toContainText("9 s");
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
  await page.locator("#physicalDemo").click();
  await expect(page.locator("#physicalPostPositiveValue")).toHaveText("21,6 %");
  await expect(page.locator("#physicalNomogramPositive")).toBeVisible();
  await expect(page.locator("#physicalNomogramNegative")).toBeHidden();
  await expect(page.locator("#physicalLrNegative")).toContainText("nicht berichtet");
  await expect(page.locator("#physicalPostNegativeValue")).toHaveText("–");
  await page.locator('#physicalRows [data-finding="copd-forced-expiratory-time-9-or-more-seconds"]').click();
  await expect(page.locator("#physicalPostPositiveValue")).toHaveText("49,4 %");
  await expect(page.locator("#physicalNomogramNegative")).toBeHidden();
  await page.locator('#physicalRows [data-finding="copd-early-inspiratory-crackles-detecting-severe-disease"]').click();
  await expect(page.locator("#physicalContext")).toContainText("Schweregrad");
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
  await expect(page.locator("#physicalNomogramPositive")).toBeHidden();
});

test("Sehr kleine manuelle Werte werden bei Ansichtswechsel und Wiederaufruf nicht zu 0 oder 100", async ({page}) => {
  await page.goto("/rechner/");
  const exam = page.locator("#physicalPretestNumber");
  const test = page.locator("#pretestNumber");
  await exam.fill("0,00000000000001");
  await page.locator("#diagnosticModeTab").click();
  await test.fill("99,9999999999999");
  await page.reload();
  await expect(test).toHaveValue("99,9999999999999");
  await expect(page.locator("#probabilitySummary")).toContainText(">99,999 %");
  await page.locator("#physicalModeTab").click();
  await expect(exam).toHaveValue("0,00000000000001");
  await expect(page.locator("#physicalPretestValue")).toContainText("1,0e-14 %");
});

test("P04 · präzise Suche ist kein Ersatz für die Befunddefinition", async ({page}) => {
  await page.goto("/rechner/");
  const search = page.locator("#physicalSearch");
  await search.fill("Sklerosiphonie");
  const list = page.locator("#physicalMatches");
  await expect(list.locator("[data-finding]")).toHaveCount(0);
  await expect(list).toContainText("Kein Treffer");
  await search.fill("Honigwabenmuster");
  await list.locator('[data-finding$="honeycombing-on-ct"]').click();
  await expect(page.locator("#physicalContext")).toContainText("nicht die Diagnose IPF");
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
});

test("P01 · Pneumologie übernimmt weder allgemeine Referenz noch letzten Wert", async ({page}) => {
  await page.goto("/rechner/#beispiel=cushing");
  const number = page.locator("#pretestNumber");
  await number.fill("71");
  await page.locator("#settingSelect").selectOption("ambulant-pneumologie");
  await expect(number).toHaveValue("");
  await expect(page.locator("#summaryPositive")).toBeEmpty();
  await expect(page.locator("#positiveRange")).toBeEmpty();
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await expect(page.locator("#pretestSuggestionHint")).toContainText("pneumologische");
  await expect(page.locator("#testCompare .lr-plot:visible")).toHaveCount(0);
  await page.locator("#useExamplePretestButton").click();
  await expect(page.locator("#summaryTest")).toContainText("Lehrbeispiel");
  await page.reload();
  await expect(number).toHaveValue("5");
  await expect(page.locator("#summaryTest")).toContainText("Lehrbeispiel");
  await number.fill("12,5");
  await page.locator("#testRows [data-test=lnsc]").click();
  await expect(number).toHaveValue("12,5");
  await expect(page.locator("#summaryTest")).toContainText("Manuelle Arbeitsannahme");
  await page.locator('[data-finder="search"]').click();
  await page.locator("#conditionSelect").selectOption("herzinsuffizienz");
  await expect(number).toHaveValue("");
  await expect(page.locator("#probabilitySummary")).toBeHidden();
});

test.describe("Rechnerziele ohne vorgewärmten Cache", () => {
  test.use({ serviceWorkers: "block" });

  test("Unbekannte oder mehrdeutige Rechnerziele zeigen keine frühere Rechnung", async ({page}) => {
    await page.goto("/rechner/#beispiel=cushing");
    await page.locator("#pretestNumber").fill("13,75");
    await expect(page.locator("#summaryPre")).toContainText("13,8");
    for (const address of ["#praxis=pleuraerguss", "#befund=falsch", "#beispiel=falsch", "#testprofil=leer", "#beispiel=cushing&beispiel=herzton", "?beispiel=herzton&beispiel=cushing"]) {
      await page.goto("/rechner/" + address);
      await expect(page.locator("#loadingStatus")).toContainText("nicht verfügbar");
      await expect(page.locator("#nomogramCard")).toBeHidden();
      await expect(page.locator("#physicalDetail")).toBeHidden();
      await page.locator("#loadingStatus button").click();
      await expect(page.locator("#pretestNumber")).toHaveValue("13,75");
      await expect(page.locator("#nomogramCard")).toBeVisible();
    }
  });
});
