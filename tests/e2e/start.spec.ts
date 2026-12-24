import { expect, test } from "@playwright/test";

test("Die einmalige Installationshilfe lässt sich umstellen und schließen", async ({ page }) => {
  await page.goto("/");
  const banner = page.locator(".install-help");
  await banner.locator(".install-open").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".install-native")).toBeHidden();
  await dialog.getByLabel("Gerät und Browser").selectOption("safariIOS");
  await expect(dialog).toContainText("Home-Bildschirm");
  await dialog.getByLabel("Gerät und Browser").selectOption("safariMac");
  await expect(dialog).toContainText("Zum Dock hinzufügen");
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(banner).toBeHidden();
});

test("Installationsdialog nur nach bewusster Auswahl, in der installierten App kein Hinweis", async ({ page }) => {
  await page.goto("/rechner/");
  await page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => {
        document.body.dataset.prompted = "yes";
        return { outcome: "accepted" };
      },
    });
    window.dispatchEvent(event);
  });
  await page.locator(".install-open").click();
  await expect(page.locator("body")).not.toHaveAttribute("data-prompted", "yes");
  await page.locator(".install-native").click();
  await expect(page.locator("body")).toHaveAttribute("data-prompted", "yes");
  await expect(page.locator(".install-help")).toBeHidden();
  await page.addInitScript(() => {
    localStorage.removeItem("klinisch-denken:install-hint");
    Object.defineProperty(navigator, "standalone", { value: true });
  });
  await page.goto("/simulation/");
  await expect(page.locator(".install-help")).toBeHidden();
});

test("Startseite: Praxisfragen öffnen die passenden Nomogramme, der Direktlink behält die Auswahl", async ({ page }) => {
  await page.goto("/");
  const home = page.getByRole("link", { name: "LikelihoodMD", exact: true });
  const calculator = page.getByRole("link", { name: "Zum Rechner" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Was sagt ein Befund wirklich aus?");
  await expect(page.locator(".start-intro").getByRole("link", { name: "TANTE PIAV" })).toHaveAttribute("href", "https://piav.engert.me/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await calculator.click();
  await page.getByRole("tab", { name: "Körperliche Untersuchung" }).click();
  await expect(page.locator("#physicalNomogramPositive")).toBeVisible();
  await home.click();
  for (const [label, testId, prior, chart] of [
    ["Morbus Basedow", "trab-graves", "37,6 %", "nomogramPositive"],
    ["Cushing-Syndrom", "dst-1mg", "5,0 %", "nomogramPositive"],
    ["Zöliakie", "ttg-iga-celiac", "1,0 %", "nomogramNegative"],
  ]) {
    await page.getByRole("link", { name: new RegExp(label) }).click();
    await expect(page.locator("#testSelect")).toHaveValue(testId);
    await expect(page.locator("#summaryPre")).toHaveText(prior);
    await expect(page.locator('[aria-controls="' + chart + '"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#" + chart)).toBeInViewport();
    await expect(page).toHaveURL(/\/rechner\/$/);
    await home.click();
  }
  await calculator.click();
  await expect(page.locator("#testSelect")).toHaveValue("ttg-iga-celiac");
  await page.locator("#pretestNumber").fill("12,5");
  await home.click();
  await calculator.click();
  await expect(page.locator("#pretestNumber")).toHaveValue("12,5");
  await home.click();
  await page.getByRole("link", { name: /dritten Herzton/ }).click();
  await expect(page.locator("#physicalModeTab")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#physicalFindingHint")).toContainText("3. Herzton");
  await expect(page.locator("#physicalBaseline")).toHaveText("30,0 %");
  await expect(page.locator("#physicalNomogramPositive")).toBeInViewport();
  await expect(page).toHaveURL(/\/rechner\/$/);
});

test("Alte Beispiel-URLs und neue Sprungziele öffnen weiter das passende Nomogramm", async ({ page }) => {
  for (const [url, testId, prior, chart] of [
    ["/rechner/?beispiel=cushing", "dst-1mg", "5,0 %", "nomogramPositive"],
    ["/rechner/?beispiel=zoeliakie", "ttg-iga-celiac", "1,0 %", "nomogramNegative"],
    ["/rechner/#beispiel=basedow", "trab-graves", "37,6 %", "nomogramPositive"],
  ]) {
    await page.goto(url);
    await expect(page).toHaveURL("/rechner/");
    await expect(page.locator("#testSelect")).toHaveValue(testId);
    await expect(page.locator("#summaryPre")).toHaveText(prior);
    await expect(page.locator("#" + chart)).toBeInViewport();
  }
  await page.goto("/rechner/?beispiel=herzton");
  await expect(page).toHaveURL("/rechner/");
  await expect(page.locator("#physicalFindingHint")).toContainText("3. Herzton");
});

test("PIAV: Direktlinks öffnen den passenden Katalog, ohne Vorwerte zu übernehmen", async ({ page }) => {
  await page.goto("/rechner/#untersuchung=appendizitis");
  await expect(page.locator("#physicalTopic")).toHaveText("Appendizitis");
  await expect(page.locator("#physicalRows")).not.toBeEmpty();
  await expect(page).toHaveURL("/rechner/");
  await page.goto("/rechner/#erkrankung=morbus-basedow");
  await expect(page.locator("#testSelect")).toHaveValue("trab-graves");
  await page.locator("#pretestNumber").fill("12,5");
  await page.goto("/rechner/#erkrankung=cushing-syndrom-hyperkortisolismus");
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  await expect(page.locator("#pretestNumber")).not.toHaveValue("12,5");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await page.goto("/rechner/#frage=central-ai");
  await expect(page.locator("#questionSelect")).toHaveValue("central-ai");
  await expect(page.locator("#testRows")).toContainText("ACTH");
  await page.goto("/rechner/#frage=steroid-recovery");
  await expect(page.locator("#testSelect")).toHaveValue("morning-cortisol-recovery");
  await expect(page.locator("#contextSelect")).toHaveValue("follow-up");
  await expect(page).toHaveURL("/rechner/");
  await page.goto("/rechner/#erkrankung=unbekannt");
  await expect(page.locator("#loadingStatus")).toContainText("nicht verfügbar");
  await expect(page.locator("#testSelect")).toHaveValue("morning-cortisol-recovery");
});

test("PIAV: Fußinfekt öffnet die diagnostische Frage, Schilddrüsenbefunde führen zur Funktionsdiagnostik", async ({ page }) => {
  await page.goto("/rechner/#untersuchung=diabetischer-fuss");
  await expect(page.locator("#physicalRows .exam-group").first()).toHaveText("Osteomyelitis");
  await expect(page.locator("#physicalFindingHint")).toContainText("Osteomyelitis");
  await expect(page.locator("#physicalRows")).toContainText("Amputation");
  const symptoms = page.locator(".clinical-origin a");
  await expect(symptoms).toHaveAttribute("href", "https://piav.engert.me/symptome/");
  await expect(symptoms).toHaveAttribute("referrerpolicy", "no-referrer");

  for (const [id, label] of [
    ["hypothyreose", "Hypothyreose"],
    ["hyperthyreose", "Hyperthyreose"],
    ["schilddruesenerkrankung", "Schilddrüsenerkrankung"],
  ]) {
    await page.goto("/rechner/#untersuchung=" + id);
    await expect(page.locator("#physicalTopic")).toHaveText(label);
    await page.locator("#examTests").click();
    await expect(page.locator("#testSelect")).toHaveValue("thyroid-function-reflex");
  }
});

test("Die Vorschau verwendet die Werte der freien Simulation", async ({ page }) => {
  await page.goto("/");
  const preview = await page.locator("#previewBars strong").allTextContents();
  expect(preview).toEqual(["10,0 %", "35,7 %", "2,2 %"]);
  await page.getByRole("link", { name: "Beispiel in der Simulation öffnen" }).click();
  for (const value of preview) await expect(page.locator("#resultLine")).toContainText(value);
});
