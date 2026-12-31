import { expect, test } from "@playwright/test";
import chains from "../../src/data/diagnostic-chains.json" with { type: "json" };

test("Fragestellung und Erkrankung wählen dieselbe Diagnostikkette vor", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const question = page.locator("#questionSelect");
  const condition = page.locator("#conditionSelect");
  const chain = page.locator("#diagnosticChainSelect");
  const heading = page.locator("#diagnosticChainsPanel h3");
  await expect(chain).toHaveValue("cushing-lnsc-to-dst");
  for (const selector of [question, condition]) {
    await page.locator(selector === question ? '[data-finder="questions"]' : '[data-finder="search"]').click();
    for (const { conditionId, id, label } of chains) {
      await selector.selectOption(
        selector === question ? "condition:" + conditionId : conditionId,
      );
      await expect(chain).toHaveValue(id);
      await expect(heading).toHaveText(label);
    }
  }
  await page.locator('[data-finder="questions"]').click();
  await question.selectOption("pa-arr");
  await expect(chain).toHaveValue("pa-arr-to-oral-sodium-loading");
  await question.selectOption("macs-context");
  await expect(chain).toHaveValue("cushing-lnsc-to-dst");
  await expect(page.locator("#diagnosticChainContext")).toContainText(
    "nicht für die MACS-Abklärung",
  );
});

test("Ein manuelles Kettenbeispiel bleibt bis zum nächsten Erkrankungswechsel bestehen", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const condition = page.locator("#conditionSelect");
  const chain = page.locator("#diagnosticChainSelect");
  await page.locator('[data-finder="search"]').click();
  await condition.selectOption("morbus-basedow");
  await expect(chain).toHaveValue("graves-trab-to-doppler");
  await chain.selectOption("pe-ddimer-to-ctpa");
  await expect(page.locator("#diagnosticChainsPanel h3")).toContainText("CTPA");
  await page.locator("#pretestRange").press("ArrowRight");
  await expect(chain).toHaveValue("pe-ddimer-to-ctpa");
  await page.reload();
  await expect(condition).toHaveValue("morbus-basedow");
  await expect(chain).toHaveValue("pe-ddimer-to-ctpa");
  await page.locator('[data-finder="search"]').click();
  await condition.selectOption("akromegalie");
  await expect(chain).toHaveValue("");
  await expect(page.locator("#diagnosticChainsPanel")).toContainText(
    "keine kuratierte Diagnostikkette",
  );
  await chain.selectOption("cushing-lnsc-to-dst");
  await expect(condition).toHaveValue("akromegalie");
  await condition.selectOption("zoliakie");
  await expect(chain).toHaveValue("celiac-ttg-iga-to-ema-iga");
});

test("Nomogramme starten ohne Eingabe und bleiben bei Test- und Erkrankungswechsel benutzbar", async ({
  page,
}, info) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  await expect(page.locator("#pretestNumber")).toHaveValue("5");
  await expect(page.locator("#pretestRange")).toHaveValue("5");
  await expect(page.locator("#pretestValue")).toHaveText("5,0 %");
  await expect(page.locator("#postPositiveValue")).toHaveText("35,6 %");
  await expect(page.locator("#summaryPositive")).toHaveText("35,6 %");
  await expect(page.locator("#summaryNegative")).toHaveText("0,081 %");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "nicht validiert",
  );
  await expect(page.locator("#pretestSuggestionMarker")).toContainText(
    "Schätzung",
  );
  await page.locator("#pretestNumber").focus();
  await page.locator("#nomogramTitle").click();
  await expect(page.locator("#nomogramExampleNote")).toBeHidden();
  const singleChart = page.viewportSize()!.width <= 640;
  for (const id of ["nomogramPositive", "nomogramNegative"]) {
    if (singleChart) await page.locator(`[aria-controls="${id}"]`).click();
    const canvas = page.locator("#" + id);
    await expect(canvas).toBeVisible();
    await expect
      .poll(() =>
        canvas.evaluate((node: HTMLCanvasElement) => {
          const pixels = node
            .getContext("2d")!
            .getImageData(0, 0, node.width, node.height).data;
          let colored = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (
              pixels[i + 3] > 0 &&
              Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) -
                Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) >
                40
            )
              colored++;
          return colored;
        }),
      )
      .toBeGreaterThan(100);
  }
  await page.locator("#nomogramCard").screenshot({
    path: "/tmp/likelihoodmd-restored-nomograms-" + info.project.name + ".png",
  });
  await page.locator("#pretestNumber").fill("12,3");
  await expect(page.locator("#pretestRange")).toHaveValue("12.3");
  await expect(page.locator("#nomogramExampleNote")).toBeHidden();
  await expect(page.locator("#profileSelect")).toBeHidden();
  await page.locator('#testRows [data-test="lnsc"]').click();
  await page.locator("#profileSelect").selectOption("lnsc-elecsys-2024");
  await expect(page.locator("#profileField .finder-picker > span")).toContainText("Elecsys");
  await expect(page.locator("#pretestNumber")).toHaveValue("12,3");
  await page.reload();
  await expect(page.locator("#pretestNumber")).toHaveValue("12,3");
  await page.locator('[data-finder="search"]').click();
  for (const condition of [
    "morbus-basedow",
    "herzinsuffizienz",
    "tiefe-venenthrombose",
    "lungenembolie",
    "cushing-syndrom-hyperkortisolismus",
  ]) {
    await page.locator("#conditionSelect").selectOption(condition);
    if (singleChart) await page.locator('[aria-controls="nomogramPositive"]').click();
    await expect(page.locator("#nomogramPositive")).toBeVisible();
    if (singleChart) await page.locator('[aria-controls="nomogramNegative"]').click();
    await expect(page.locator("#nomogramNegative")).toBeVisible();
    await expect(page.locator("#postPositiveValue")).not.toHaveText("–");
    await expect(page.locator("#postNegativeValue")).not.toHaveText("–");
  }
  await page.locator("#pretestNumber").fill("");
  await expect(page.locator("#nomogramUnavailable")).toBeVisible();
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await expect(page.locator("#pretestRange")).toHaveAttribute(
    "data-unset",
    "true",
  );
  await expect(page.locator("#lrPositive")).toHaveText("10,49");
  await expect(page.locator("#probabilitySummary")).toBeHidden();
  await page.reload();
  await expect(page.locator("#pretestNumber")).toHaveValue("");
  await page.locator("#useExamplePretestButton").click();
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await expect(page.locator("#postPositiveValue")).toHaveText("35,6 %");
});

test("Gespeicherter leerer Altzustand erhält eine gekennzeichnete Startannahme", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "likelihood-ratio-rechner-state-v7",
      JSON.stringify({
        selectedTestId: "dst-1mg",
        selectedEvidenceProfileId: "dst-1mg-statpearls",
        selectedConditionId: "cushing-syndrom-hyperkortisolismus",
        selectedSettingId: "ambulant-endokrinologie",
        clinicalContext: "follow-up",
        manualPretestPercent: 50,
        pretestInputSource: "unset",
      }),
    );
  });
  await page.goto("/rechner/");
  await expect(page.locator("#pretestNumber")).toHaveValue("5");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await expect(page.locator("#postPositiveValue")).toHaveText("35,6 %");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "nicht validiert",
  );
  await expect(page.locator("#pretestSuggestionHint")).toContainText(
    "keine individuelle Verlaufs-",
  );
});

test("Rechner, Workflow-Zustand und Untersuchungsmodus funktionieren ohne Konsolenfehler", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  await expect(
    page.getByRole("heading", { name: "Likelihood-Ratio-Rechner" }),
  ).toBeVisible();
  await page.locator("#pretestNumber").fill("12,3");
  await expect(page.locator("#postPositiveValue")).not.toHaveText("–");

  await page.locator('[data-finder="search"]').click();
  await page
    .locator("#conditionSelect")
    .selectOption("chronische-nierenkrankheit");
  await expect(page.locator("#testSelect")).toHaveValue("egfr-creatinine-ckd");
  await expect(page.locator("#calculationUnavailable")).toBeVisible();
  await expect(page.locator("#postPositiveValue")).toHaveText("–");

  await page.getByRole("tab", { name: "Körperliche Untersuchung" }).click();
  await page.locator("#physicalSearch").fill("Herzschwäche");
  const finding = "3. Herzton · Herzinsuffizienz nach Konsensbeurteilung";
  await page.locator("#physicalMatches .exam-row")
    .filter({ hasText: "3. Herzton" })
    .filter({ hasText: "Konsensbeurteilung" }).click();
  await expect(page.locator("#physicalFindingHint")).toContainText(finding);
  await expect(page.locator("#physicalDetails")).toContainText("Kapitel 48");
  await expect(page.locator("#physicalDetails")).not.toContainText("needs-review");
  await expect(page.locator("#physicalLrPositive")).not.toHaveText("–");
  await page.locator("#physicalPretestNumber").fill("0,006");
  await expect(page.locator("#physicalPretestValue")).toContainText("0,006");
  await page.locator("#physicalPretestNumber").fill("12x");
  await expect(page.locator("#physicalPostPositiveValue")).toHaveText("–");
  await expect(page.locator("#physicalPretestNumber")).toHaveAttribute(
    "aria-invalid",
    "true",
  );

  expect(consoleErrors).toEqual([]);
});

test("Datenkatalog und statische Unterseiten sind erreichbar", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await page.getByRole("button", { name: /Administration/ }).click();
  await page.getByRole("button", { name: "Datenkatalog" }).click();
  await expect(page.locator("#catalogTableBody tr").first()).toBeVisible();
  await page.locator("#catalogSearchInput").fill("Troponin");
  await expect(page.locator("#catalogTableBody")).toContainText("Troponin");
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain("Troponin");

  await page.goto("/info/vierfeldertafel/index.html");
  await expect(
    page.getByRole("heading", { name: "Diagnostische Kennzahlen verstehen" }),
  ).toBeVisible();
  await page.goto("/simulation/index.html");
  await expect(
    page.getByRole("heading", { name: "Interaktive Testsimulation" }),
  ).toBeVisible();
  await page.goto("/info/ckd-risiko/index.html");
  await expect(page.getByRole("heading", { name: /CKD-Risiko/ })).toBeVisible();
});

test("Nomogramme und Rechner bleiben im Viewport", async ({ page }) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  await page.locator("#pretestNumber").fill("0,006");
  await expect(page.locator("#pretestValue")).toContainText("0,006");
  const layout = await page.locator("#calculatorGrid").evaluate((element) => {
    const positive = element
      .querySelector<HTMLCanvasElement>("#nomogramPositive")
      ?.getBoundingClientRect();
    const negative = element
      .querySelector<HTMLCanvasElement>("#nomogramNegative")
      ?.getBoundingClientRect();
    const settings = element
      .querySelector<HTMLElement>(".settings-card")
      ?.getBoundingClientRect();
    return {
      viewportWidth: document.documentElement.clientWidth,
      positive: positive && {
        left: positive.left,
        right: positive.right,
        top: positive.top,
        bottom: positive.bottom,
      },
      negative: negative && {
        left: negative.left,
        right: negative.right,
        top: negative.top,
        bottom: negative.bottom,
      },
      settings: settings && { left: settings.left, right: settings.right },
    };
  });

  expect(layout.positive?.left).toBeGreaterThanOrEqual(0);
  expect(layout.positive?.right).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.negative?.left).toBeGreaterThanOrEqual(0);
  expect(layout.negative?.right).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.settings?.left).toBeGreaterThanOrEqual(0);
  expect(layout.settings?.right).toBeLessThanOrEqual(layout.viewportWidth);
  if (layout.viewportWidth <= 640) {
    await expect(page.locator("#nomogramNegative")).toBeHidden();
    await page.locator('[aria-controls="nomogramNegative"]').click();
    await expect(page.locator("#nomogramNegative")).toBeVisible();
    await expect(page.locator("#nomogramPositive")).toBeHidden();
  } else if (layout.viewportWidth <= 980) {
    expect(layout.negative!.top).toBeGreaterThan(layout.positive!.bottom);
  }
});
