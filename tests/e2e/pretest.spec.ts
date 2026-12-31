import { expect, test } from "@playwright/test";

test("Sofortige Prätesteingabe nach Settingwechsel bleibt bis zum nächsten Bild erhalten", async ({ page }) => {
  await page.goto("/rechner/#beispiel=cushing");
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  const changes = await page.evaluate(async () => {
    const setting = document.querySelector<HTMLSelectElement>("#settingSelect")!;
    const number = document.querySelector<HTMLInputElement>("#pretestNumber")!;
    function select(id: string) {
      setting.value = id;
      setting.dispatchEvent(new Event("change"));
      number.focus();
      number.select();
    }
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const selection = () => [number.value, number.selectionStart, number.selectionEnd];
    select("hausarztpraxis");
    const immediate = selection();
    await frame();
    const rendered = selection();
    select("ambulant-endokrinologie");
    number.value = "0,";
    number.dispatchEvent(new Event("input"));
    await frame();
    const comma = selection();
    select("hausarztpraxis");
    number.value = "12x";
    number.dispatchEvent(new Event("input"));
    await frame();
    return { immediate, rendered, comma };
  });
  expect(changes.immediate).toEqual(["0,2", 0, 3]);
  expect(changes.rendered).toEqual(changes.immediate);
  expect(changes.comma).toEqual(["0,", 2, 2]);
  const prior = page.locator("#pretestNumber");
  await expect(prior).toHaveValue("12x");
  await expect(prior).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await prior.fill("0,006");
  await expect(page.locator("#pretestValue")).toHaveText("0,006 %");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
});

test("Startannahmen, Populationen und Quellen wechseln passend zum Szenario", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "nicht validiert",
  );
  await expect(page.locator("#pretestStatus")).toContainText("5,0 %");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await expect(page.locator("#pretestEstimatePanel > p a")).toHaveAttribute(
    "href",
    "https://doi.org/10.1210/clinem/dgac379",
  );
  await page
    .locator("#conditionSelect")
    .selectOption("primarer-hyperaldosteronismus");
  await page.locator("#settingSelect").selectOption("hausarztpraxis");
  await expect(page.locator("#pretestNumber")).toHaveValue("5,9");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "Unselektierte erwachsene Hypertoniepopulation",
  );
  await page
    .locator("#settingSelect")
    .selectOption("pa-hypertension-hypokalemia");
  await expect(page.locator("#pretestNumber")).toHaveValue("28,1");
  await page.locator('[data-finder="search"]').click();
  await page.locator("#conditionSelect").selectOption("zoliakie");
  await expect(
    page.locator("#settingSelect option[value='pa-hypertension-hypokalemia']"),
  ).toHaveCount(0);
  await page.locator("#settingSelect").selectOption("ambulant-diabetologie");
  await expect(page.locator("#pretestNumber")).toHaveValue("2,7");
  await page.locator("#pretestNumber").fill("12,3");
  await page.locator("#pretestSuggestionMarker").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("2,7");
  await expect(page.locator("#pretestRange")).toHaveValue("2.7");
  await page.locator("#pretestNumber").fill("0,006");
  await page.reload();
  await expect(page.locator("#pretestNumber")).toHaveValue("0,006");
  await expect(page.locator("#pretestSuggestionMarker")).toContainText("2,7");
  await page.locator('[data-finder="questions"]').click();
  await page
    .locator("#questionSelect")
    .selectOption("macs-context");
  await expect(page.locator("#testSelect")).toHaveValue("dst-macs-context");
  await expect(page.locator("#pretestNumber")).toHaveValue("30");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "nicht manifestes Cushing",
  );
  await page
    .locator("#questionSelect")
    .selectOption("primary-ai");
  await expect(page.locator("#pretestNumber")).toHaveValue("10");
  await page
    .locator("#questionSelect")
    .selectOption("steroid-recovery");
  await expect(page.locator("#pretestNumber")).toHaveValue("48,7");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(
    "biochemische",
  );
  await page.locator('[data-finder="areas"]').click();
  await page
    .locator("#conditionSelect")
    .selectOption("cushing-syndrom-hyperkortisolismus");
  await page.getByLabel("Anlass", { exact: true }).selectOption("suspicion");
  await page.locator("#settingSelect").selectOption("ambulant-endokrinologie");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await page
    .locator("#pretestEstimatePanel")
    .screenshot({ path: `/tmp/likelihoodmd-pretest-${info.project.name}.png` });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("search, cohort, test and estimate stay in sync after reload", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const dropdown = page.locator("#questionSelect");
  const testSelect = page.locator("#testSelect");
  const pretest = page.locator("#pretestNumber");
  const setting = page.locator("#settingSelect");
  await page.locator('[data-finder="search"]').click();
  await page.locator("#testQuery").fill("Atemnot");
  await page.locator('#testHits [data-condition="herzinsuffizienz"]').click();
  await expect(testSelect).toHaveValue("ntprobnp");
  await expect(pretest).toHaveValue("9,39");
  await setting.selectOption("hf-refer");
  await expect(pretest).toHaveValue("34,2");
  await page.reload();
  await expect(setting).toHaveValue("hf-refer");
  await expect(pretest).toHaveValue("34,2");
  await setting.selectOption("klinik-notaufnahme");
  await expect(testSelect).toHaveValue("lung-ultrasound-b-lines-hf");
  await expect(testSelect.locator('option[value="ntprobnp"]')).toHaveCount(0);
  await expect(pretest).toHaveValue("47");
  await page.locator('[data-finder="questions"]').click();
  await dropdown.selectOption("central-ai");
  await expect(testSelect).toHaveValue("acth-stimulation-250");
  await expect(page.locator("#pretestEstimatePanel")).toContainText(/zentral/i);
  await expect(page.locator("#summaryPositive")).toBeVisible();
  await page.locator('[data-finder="search"]').click();
  await page
    .locator("#conditionSelect")
    .selectOption("schilddrusenknoten-malignitatsrisiko");
  for (const id of ["thyroid-eu-tirads-1", "thyroid-eu-tirads-2"]) {
    await setting.selectOption(id);
    await expect(pretest).toHaveValue("");
    await expect(pretest).toBeDisabled();
    await expect(page.locator("#probabilitySummary")).toBeHidden();
    await expect(testSelect.locator("option")).toHaveCount(1);
  }
  await setting.selectOption("thyroid-eu-tirads-4");
  await expect(pretest).toBeEnabled();
  await page.locator('#testRows [data-test="thyroid-mibi-indeterminate-nodule"]').click();
  await expect(pretest).toHaveValue("18,6");
});

test("risk group limits D-dimer eligibility for DVT and PE", async ({
  page,
}) => {
  await page.goto("/rechner/");
  await page.locator("#diagnosticModeTab").click();
  const condition = page.locator("#conditionSelect");
  const setting = page.locator("#settingSelect");
  const tests = page.locator("#testSelect");
  await page.locator('[data-finder="search"]').click();
  await condition.selectOption("tiefe-venenthrombose");
  await setting.selectOption("hausarztpraxis");
  await page.locator("#testRows [data-test=compression-ultrasound-dvt]").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("");
  await expect(page.locator("#pretestSuggestionHint")).toContainText("proximale TVT");
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await setting.selectOption("klinik-notaufnahme");
  await expect(setting.locator("option:checked")).toContainText("TVT-Modell: mittlere Wahrscheinlichkeit");
  await expect(page.locator("#diagnosticChainContext")).toContainText("Der Ort allein");
  await expect(page.locator("#pretestNumber")).toHaveValue("");
  await setting.selectOption("dvt-ptp-low");
  await page.locator("#finderDensity").click();
  await tests.selectOption("d-dimer-dvt");
  await setting.selectOption("dvt-ptp-intermediate");
  await expect(tests).toHaveValue("compression-ultrasound-dvt");
  await expect(page.locator("#pretestNumber")).toHaveValue("25");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await expect(tests.locator('option[value="d-dimer-dvt"]')).toHaveCount(0);
  await condition.selectOption("lungenembolie");
  await setting.selectOption("pe-ptp-intermediate");
  await tests.selectOption("d-dimer-pe");
  await page.locator("#pretestNumber").fill("60");
  await expect(page.locator("#applicabilityNote")).toContainText("Bildgebung");
  await expect(page.locator("#diagnosticChainContext")).toContainText("Bildgebung");
  await page.locator("#pretestNumber").fill("5");
  await expect(page.locator("#applicabilityNote")).toBeHidden();
  await setting.selectOption("pe-ptp-high");
  await expect(tests).toHaveValue("ctpa-pe");
  await expect(page.locator("#diagnosticChainContext")).toContainText("nicht anwendbar");
  await expect(tests.locator('option[value="d-dimer-pe"]')).toHaveCount(0);
});
