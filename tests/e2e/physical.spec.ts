import { expect, test, type Page } from "@playwright/test";

async function expectVisibleChart(page: Page, side: "Positive" | "Negative") {
  const chart = page.locator("#physicalNomogram" + side);
  await expect(chart).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      chart.evaluate((canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        const top = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        if (top !== canvas || rect.width < 240) return false;
        const pixels = canvas
          .getContext("2d")!
          .getImageData(0, 0, canvas.width, canvas.height).data;
        let color = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (Math.abs(pixels[i] - pixels[i + 1]) > 50) color++;
        }
        return color > 100;
      }),
    )
    .toBe(true);
}

test("Erstbesuch: Untersuchung vor Tests, unabhängige Werte und bewusster Themenwechsel", async ({ page }) => {
  await page.goto("/rechner/");
  const physical = page.locator("#physicalModeTab");
  const tests = page.locator("#diagnosticModeTab");
  await expect(page.getByRole("tab").first()).toHaveAccessibleName("Körperliche Untersuchung");
  await expect(physical).toHaveAttribute("aria-selected", "true");
  await physical.press("End");
  await expect(tests).toBeFocused();
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  await tests.press("Home");
  await expect(physical).toBeFocused();
  await page.locator("#physicalSearch").fill("3. Herzton");
  await page.locator("#physicalMatches .exam-row").filter({hasText:"Konsensbeurteilung"}).first().click();
  await expect(page.locator("#physicalDetails")).toContainText("S. 786.e25");
  await expect(page.locator("#physicalDetails a")).toHaveAttribute("href", "https://doi.org/10.1111/acem.12878");
  await page.locator("#physicalPretestNumber").fill("13,7");
  await page.locator("#examTests").click();
  await expect(tests).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#conditionSelect")).toHaveValue("herzinsuffizienz");
  await expect(page.locator("#pretestNumber")).not.toHaveValue("13,7");
  await page.reload();
  await expect(tests).toHaveAttribute("aria-selected", "true");
  await tests.press("ArrowLeft");
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("13,7");
  await physical.press("ArrowRight");
  await expect(tests).toBeFocused();
});

test("Prognose ist als Ereignisrisiko erkennbar, auch nach einem Wechsel im selben Thema", async ({ page }) => {
  await page.goto("/rechner/#beispiel=herzton");
  const search = page.locator("#physicalSearch");
  const context = page.locator("#physicalContext");
  await expect(page.locator("#examTests")).toBeVisible();
  await search.fill("Frühsterblichkeit");
  await expect(page.locator("#physicalMatches .exam-row")).toContainText("Prognose");
  await search.press("Enter");
  await expect(context).toContainText("Prognose");
  await expect(page.locator("#examTests")).toBeHidden();
  await expect(page.locator("#physicalPretestNumber")).toHaveAccessibleName("Ausgangsrisiko in Prozent");
  await search.fill("CRB-65");
  await page.locator("#physicalMatches .exam-row").filter({ hasText: "2 Punkte" }).click();
  await expect(context).toContainText("Sterberisiko");
  await expect(page.locator("#physicalDetails a")).toHaveAttribute("href", /NG250/);
  await search.fill("Vitalzeichen im Normbereich");
  await search.press("Enter");
  await expect(context).toContainText("senkt");
  await expect(page.locator("#physicalPretestNumber")).toHaveAccessibleName("Prätestwahrscheinlichkeit in Prozent");
});

test("Körpersysteme, Auswahl und beide Nomogramme bleiben synchron", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await expect(page.locator("#physicalModeTab")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#physicalFindingHint")).toContainText("Striae");
  await expectVisibleChart(page, "Positive");
  const search = page.locator("#physicalSearch");
  await search.fill("SucheOhneTreffer");
  await expect(page.locator("#physicalMatches")).toContainText("Kein Treffer");
  await search.press("Escape");
  await expect(page.locator("#physicalCount")).toHaveText("732 Befunde");
  const compact = page.viewportSize()!.width <= 900;
  const regions = page.locator("#physicalRegions");
  if (compact) await regions.locator("summary").click();
  await expect(regions.locator(".exam-system")).toHaveCount(6);
  await regions.getByRole("button", { name: /Herz und Kreislauf/ }).click();
  await regions.getByRole("button", { name: /^Herzinsuffizienz/ }).click();
  await expect(page.locator("#physicalTopic")).toHaveText("Herzinsuffizienz");
  await expect(page.locator("#physicalRows .exam-row")).toHaveCount(11);
  await expect(page.locator("#physicalPostPositiveValue")).toHaveText("66,1 %");
  await expect(page.locator("#physicalPostNegativeValue")).toHaveText("18,4 %");
  await expectVisibleChart(page, "Positive");
  if (compact) {
    await expect(page.locator("#physicalNomogramNegative")).toBeHidden();
    await page.locator(".exam-outcome").last().click();
    await expect(page.locator("#physicalNomogramPositive")).toBeHidden();
  }
  await expectVisibleChart(page, "Negative");
  await page.locator("#physicalPretestNumber").fill("12,3");
  if (compact) await page.locator(".exam-down").click();
  const row = page
    .locator("#physicalRows .exam-row")
    .filter({ hasText: "Halsvenenstauung" });
  await row.click();
  await expect(page.locator("#physicalFindingHint")).toContainText(
    "Halsvenenstauung",
  );
  await expect(page.locator("#physicalBaseline")).toHaveText("12,3 %");
  await expect(row).toContainText(
    await page.locator("#physicalPostPositiveValue").innerText(),
  );
  await page.reload();
  await expect(page.locator("#physicalFindingHint")).toContainText(
    "Halsvenenstauung",
  );
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("12,3");
  await search.fill("Blasser Rand der Lidbindehaut");
  await search.press("Enter");
  await expect(page.locator("#physicalLrNegative")).toContainText(
    "nicht berichtet",
  );
  await expect(page.locator("#physicalNomogramNegative")).toBeHidden();
  await expectVisibleChart(page, "Positive");
  await expect(page.locator("#physicalPostNegativeValue")).toHaveText("–");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Vortrag: optionaler LR-Vergleich erhält das Testprofil und teilt den Prätest", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/simulation/");
  await page.locator("#exampleSelect").selectOption("dst-1mg-statpearls");
  await page.locator("#pretestNumber").fill("12,3");
  await page.locator("#lectureToggle").click();
  await page.locator("#examMode").click();
  await expect(page.locator("#testWorkbench")).toBeHidden();
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("12,3");
  await page.locator("#physicalSearch").fill("Cushing Striae");
  await page.locator("#physicalMatches .exam-row").click();
  await expect(page.locator("#physicalTopic")).toHaveText("Cushing-Syndrom");
  await page.locator("#physicalPretestNumber").fill("5");
  await expect(page.locator("#physicalBaseline")).toHaveText("5,0 %");
  await expectVisibleChart(page, "Positive");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("#testMode").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("5");
  await expect(page.locator("#exampleSelect")).toHaveValue(
    "dst-1mg-statpearls",
  );
  await expect(page.locator("#resultLine")).toContainText("Prätest 5,0 %");
  await page.locator("#examMode").click();
  await expect(page.locator("#physicalFindingHint")).toContainText("Striae");
  expect(errors).toEqual([]);
});
