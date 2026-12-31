import { expect, test, type Page } from "@playwright/test";

// These check the visible teaching examples, not clinical validity.
const paths = [
  ["L01a", "obstruktion", "FEV₁/FVC", "300 ml", "Anhaltende Obstruktion", "0,58", "persistierende Obstruktion"],
  ["L01b", "pleuraerguss", "Konventionelle Perkussion", "Lungengewebe", "Atemgeräusch", "Spontanatmung", "Auskultationsbefund"],
  ["L01c", "knisterrasseln", "Beidseits basal", "HRCT", "Frühinspiratorisch", "Anfang", "anderes Zeitmuster"],
  ["L01d", "allergietest", "Gräserpollenextrakt", "Sensibilisierung", "Erdnuss vertragen", "Erdnuss", "keine Diagnose"],
  ["L02", "herzinsuffizienz", "200 pg/ml", "125 pg/ml", "Akute Luftnot", "Ruhedyspnoe", "300 pg/ml"],
  ["L03", "arr", "ohne Methode", "Nicht einordnen", "Direktes Renin", "4 mU/l", ">2,5"],
  ["L04", "albuminurie", "65 mg/g", "keine CKD-Diagnose", "Anhaltend", "vier Monate", "drei Monate"],
  ["L05", "calprotectin", "35 µg/g", "CED", "Mit Warnzeichen", "35 µg/g", "keine Entwarnung"],
  ["L06", "tvt", "Wells 1", "Ausschlusspfad", "TVT wahrscheinlich", "Wells 3", "Kompressionssonographie"],
  ["L07", "ferritin", "60 µg/l", "weniger naheliegend", "Mit Entzündung", "60 µg/l", "leere Speicher verdecken"],
  ["L08", "ana", "Müdigkeit", "keine Lupusdiagnose", "Passende Klinik", "Gelenkschwellungen", "Nierenbeteiligung"],
  ["L09", "urintest", "Nitrit positiv", "ODER", "Ohne Beschwerden", "zufällig positiv", "keinen symptomatischen Infekt"],
  ["L10", "mangelernaehrung", "MUST: 1", "ursächliches Kriterium", "Aufnahme vermindert", "Schluckbeschwerden", "GLIM erfüllt"],
  ["L11", "luftnot", "BNP und NT-proBNP", "demselben Vorläufer", "Zweimal derselbe Wert", "520 pg/ml", "nicht zwei Tests"],
  ["L12", "hba1c", "venöse Plasmaglukose", "126 mg/dl", "Hämolyse", "Erythrozyten", "Plasmaglukosekriterien"],
] as const;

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

async function show(page: Page, id: string) {
  await page.goto("/rechner/#praxis=" + id);
  await expect(page.locator(".case-answer")).toBeVisible();
  await expect(page.locator("#physicalExamGrid")).toBeHidden();
  await expect(page.locator("#calculatorGrid")).toBeHidden();
}

for (const [code, id, first, answer, option, alternate, second] of paths) {
  test(code + " · " + id + ": Ausgangsbefund und Gegenprobe", async ({page}) => {
    await show(page, id);
    const panel = page.locator(".case-panel");
    const result = panel.locator(".case-grid > div > .case-result");
    await expect(result).toContainText(first);
    await expect(result.locator(".case-answer")).toContainText(answer);
    await expect(result).toContainText("Grenze:");
    await expect(panel).toContainText("Vor dem Befund:");
    if (await panel.locator(".case-study").count()) {
      await panel.locator(".case-study summary").click();
      await panel.getByRole("button", {name: "Lehrwert 20 %"}).click();
      await expect(panel.locator(".case-study .case-result")).toContainText("20,0 % →");
    }
    await panel.getByRole("button", {name: option, exact: true}).click();
    await expect(result).toContainText(alternate);
    await expect(result.locator(".case-answer")).toContainText(second);
    if (id === "pleuraerguss") {
      await panel.locator(".case-study summary").click();
      await expect(panel.locator(".case-study input")).toHaveValue("");
      await expect(panel.locator(".case-study")).toContainText("LR+ 5,24");
      await expect(panel.locator(".case-study")).toContainText("Keine Nachtestwahrscheinlichkeit");
    } else await expect(panel.locator(".case-study")).toHaveCount(0);
    await expect(panel).not.toContainText(/20,0 % →|NaN|undefined|Infinity/);
    await panel.locator("summary").filter({hasText:"Methode"}).click();
    await expect(panel.locator("li a").first()).toHaveAttribute("rel", "noopener noreferrer");
    await expect(panel.locator("li a").first()).toHaveAttribute("href", /^https:\/\//);
    await expect(panel).toContainText("Ärztliche Prüfung ausstehend");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("P01 · Übersicht, optionale Fachauswahl, Tastatur und Rückkehr", async ({ page }) => {
  await page.goto("/rechner/");
  const picker = page.locator(".case-picker");
  await picker.locator("summary").press("Enter");
  await expect(picker.locator("select")).toHaveValue("");
  await expect(picker.locator("a")).toHaveCount(15);
  await picker.getByRole("combobox", {name: "Fachgebiet"}).selectOption("Allgemeine Innere Medizin");
  await expect(picker.locator(".finder-picker > span")).toHaveText("Allgemeine Innere Medizin");
  await expect(picker.locator("a")).toHaveCount(1);
  await picker.locator("select").selectOption("Pneumologie");
  await expect(picker.locator("a")).toHaveCount(4);
  await picker.locator("input").fill("ANA");
  await expect(picker.locator("a")).toHaveCount(0);
  await picker.locator("input").fill("Sklerosiphonie");
  await picker.locator("input").press("ArrowDown");
  const link = picker.locator("a");
  await expect(link).toBeFocused();
  expect(await link.evaluate(a => getComputedStyle(a).outlineStyle)).not.toBe("none");
  await link.press("Enter");
  await expect(page.locator(".case-panel h2")).toBeFocused();
  await page.getByRole("button", {name: "Nur „feinblasig“"}).click();
  await expect(page.locator(".case-answer")).toContainText("Klang");
  await page.getByRole("button", {name: "Frühinspiratorisch"}).click();
  await page.locator(".case-panel a.case-link").click();
  await expect(page.locator(".case-answer")).toContainText("300 ml");
  await page.getByRole("button", {name: "Zurück zur vorherigen Frage"}).click();
  await expect(page.locator(".case-panel a.case-link")).toBeFocused();
  await page.goBack();
  await expect(link).toBeFocused();
  await expect(picker.locator("input")).toHaveValue("Sklerosiphonie");
  await page.goForward();
  await expect(page.locator(".case-answer")).toContainText("Zeitmuster");
  await page.reload();
  await expect(page.locator(".case-answer")).toContainText("HRCT");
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

test("P01 · die gefilterte Frage verdeckt den letzten Befund, der Rechner bleibt erhalten", async ({page}) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/rechner/#beispiel=cushing");
  await page.locator("#pretestNumber").fill("12,5");
  const picker = page.locator(".case-picker");
  await picker.locator("summary").click();
  await picker.locator("input").fill("IgE");
  await expect(picker.locator("a")).toHaveCount(1);
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await page.setViewportSize({width: page.viewportSize()!.width > 640 ? 390 : 768, height: 900});
  await picker.locator("input").fill("Calprotectin");
  await picker.locator("input").press("Enter");
  await expect(page.locator(".case-answer")).toContainText("CED");
  await page.goBack();
  await expect(picker.locator("a")).toBeFocused();
  await expect(page.locator("#probabilitySummary")).toBeHidden();
  await picker.locator("summary").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("12,5");
  const canvas = page.locator("#nomogramPositive");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((chart: HTMLCanvasElement) => {
    const target = Math.round(Math.max(240, chart.getBoundingClientRect().width) * Math.min(devicePixelRatio, 3));
    return Math.abs(chart.width - target);
  })).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("P04 · präzise Suche ist kein Ersatz für die Befunddefinition", async ({page}) => {
  await page.goto("/rechner/");
  const search = page.locator("#physicalSearch");
  await search.fill("Sklerosiphonie");
  const list = page.locator("#physicalMatches");
  await expect(list.locator("[data-finding]")).toHaveCount(0);
  await expect(list.locator("a.case-link")).toContainText("Nicht jedes Rasseln");
  await search.fill("Honigwabenmuster");
  await list.locator('[data-finding$="honeycombing-on-ct"]').click();
  await expect(page.locator("#physicalContext")).toContainText("nicht die Diagnose IPF");
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
});

test("P03 · Browser vor und zurück auch ohne Umweg über eine Buchreferenz", async ({page}) => {
  await page.goto("/rechner/");
  const picker = page.locator(".case-picker");
  await picker.locator("summary").click();
  await picker.locator("input").fill("Pleuraerguss");
  await picker.locator("a").first().click();
  await page.locator(".case-panel").getByRole("button", {name: "Stimmfremitus"}).click();
  const study = page.locator(".case-study");
  await study.locator("summary").click();
  await study.locator("input").fill("29,05");
  const opposite = study.getByRole("button", {name: "Nicht abgeschwächt", exact: true});
  await opposite.click();
  const top = await page.evaluate(() => scrollY);
  await page.goBack();
  await expect(picker.locator("a").first()).toBeFocused();
  await page.goForward();
  await expect(opposite).toBeFocused();
  await expect(study.locator("input")).toHaveValue("29,05");
  await expect(study.locator(".case-result")).toContainText("LR− 0,38");
  expect(Math.abs(top - await page.evaluate(() => scrollY))).toBeLessThan(3);
  await page.reload();
  await expect(study.locator("input")).toHaveValue("");
});

test("P03 · Rückweg von der getrennten Quelle und sichere Ergebnisauswahl", async ({ page }) => {
  await page.goto("/rechner/");
  await page.locator("#physicalSearch").fill("Pleuraerguss");
  const origin = page.locator("#physicalMatches a.case-link").first();
  await origin.click();
  const panel = page.locator(".case-panel");
  await panel.getByRole("button", {name: "Stimmfremitus"}).click();
  await panel.locator(".case-study summary").click();
  const input = panel.locator(".case-study input");
  const output = panel.locator(".case-study .case-result");
  for (const invalid of ["20x", "-4", "0", "100", "20,0000000000x", ""]) {
    await input.fill(invalid);
    await expect(output).toContainText("Keine Nachtestwahrscheinlichkeit");
    await expect(output).not.toContainText("→");
  }
  await input.fill("12,5");
  await panel.getByRole("button", {name: "Stimmfremitus"}).click();
  await expect(input).toHaveValue("12,5");
  await expect(output).toContainText("Wie im Fall: Abgeschwächt");
  await expect(output).toContainText("LR+ 4,08");
  await panel.getByRole("button", {name: "Nicht abgeschwächt", exact: true}).click();
  await expect(output).toContainText("Gegenbeispiel statt des Fallbefunds: Nicht abgeschwächt");
  await expect(output).toContainText("LR− 0,38");
  const link = page.locator(".case-reference");
  await link.scrollIntoViewIfNeeded();
  const top = await page.evaluate(() => window.scrollY);
  await link.click();
  await expect(page.locator("#physicalDetail")).toBeFocused();
  await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
  await expect(page.locator("#physicalNomogramPositive")).toBeHidden();
  await expect(page.locator("#physicalFindingHint")).toContainText(/Fremitus|Stimmfremitus/);
  await page.goBack();
  await expect(link).toBeFocused();
  await expect(input).toHaveValue("12,5");
  await expect(output).toContainText("LR− 0,38");
  expect(Math.abs(top - await page.evaluate(() => window.scrollY))).toBeLessThan(3);
  await page.goForward();
  await expect(page.locator("#physicalDetail")).toBeFocused();
  await page.getByRole("button", {name: "Zurück zur Praxisfrage"}).click();
  await expect(link).toBeFocused();
  await page.goBack();
  await expect(origin).toBeFocused();
  await expect(page.locator("#physicalSearch")).toHaveValue("Pleuraerguss");
});

test("P02/P04 · Gebiete, Suche und Fragen ohne veraltete Rechnung", async ({page}) => {
  await page.goto("/rechner/#beispiel=cushing");
  await page.locator("#finderCases summary").click();
  await expect(page.locator("#nomogramPositive")).toBeHidden();
  await expect(page.locator("#testRows")).toBeHidden();
  await expect(page.locator("#conditionField")).toBeHidden();
  await expect(page.locator("#settingSelect")).toBeHidden();
  await expect(page.locator("#finderAreas [aria-pressed=true]")).toHaveCount(0);
  await page.locator("#finderCases [href='#praxis=obstruktion']").click();
  await page.getByRole("button", {name: "Messung fraglich"}).click();
  await expect(page.locator(".case-result")).toContainText("150 ml");
  await page.goBack();
  await page.locator("#finderAreas button").filter({hasText:"Nebenniere"}).click();
  await expect(page.locator('#testRows [aria-pressed=true]')).toContainText("Dexamethason");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await page.locator('[data-finder="search"]').click();
  await page.locator("#testQuery").fill("Velcro crackles");
  await expect(page.locator("#probabilitySummary")).toBeHidden();
  await expect(page.locator("#conditionField")).toBeHidden();
  await page.locator("#testQuery").press("Enter");
  await expect(page.locator(".case-answer")).toContainText("HRCT");
  await page.goBack();
  await page.locator('[data-finder="questions"]').click();
  await page.locator("#questionSelect").selectOption("praxis:allergietest");
  await expect(page.locator(".case-answer")).toContainText("Sensibilisierung");
  await page.goBack();
  await expect(page.locator("#questionSelect")).toBeFocused();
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

test("L03/L06 · dieselbe Zahl, aber andere Messgröße", async ({page}) => {
  await show(page, "arr");
  await page.getByRole("button",{name:"Reninaktivität"}).click();
  await expect(page.locator(".case-answer")).toContainText("ergibt 24");
  await page.getByRole("button",{name:"Unter Medikation"}).click();
  await expect(page.locator(".case-answer")).toContainText("Renin unterdrücken");
  await page.getByRole("button",{name:"Reninhemmer"}).click();
  await expect(page.locator(".case-answer")).toContainText("falsch hoch, mit DRC falsch niedrig");
  await expect(page.locator(".case-reference")).toHaveCount(0);
  await show(page, "tvt");
  await page.getByRole("button",{name:"Andere Einheit"}).click();
  await expect(page.locator(".case-result")).toContainText("DDU");
  await expect(page.locator(".case-answer")).toContainText("nicht derselbe Befund");
  await expect(page.locator(".case-reference")).toHaveCount(0);
  await page.getByRole("button",{name:"Älterer Patient"}).click();
  await expect(page.locator(".case-answer")).toContainText("720 µg/l");
});

test.describe("Praxisfragen ohne vorgewärmten Cache", () => {
  test.use({ serviceWorkers: "block" });

  test("Unbekannte oder mehrdeutige Rechnerziele zeigen keine frühere Rechnung", async ({page}) => {
    await page.goto("/rechner/#beispiel=cushing");
    await page.locator("#pretestNumber").fill("13,75");
    await expect(page.locator("#summaryPre")).toContainText("13,8");
    for (const address of ["#befund=falsch", "#beispiel=falsch", "#testprofil=leer", "#beispiel=cushing&beispiel=herzton", "?beispiel=herzton&beispiel=cushing"]) {
      await page.goto("/rechner/" + address);
      await expect(page.locator("#loadingStatus")).toContainText("nicht verfügbar");
      await expect(page.locator("#nomogramCard")).toBeHidden();
      await expect(page.locator("#physicalDetail")).toBeHidden();
      await page.locator("#loadingStatus button").click();
      await expect(page.locator("#pretestNumber")).toHaveValue("13,75");
      await expect(page.locator("#nomogramCard")).toBeVisible();
    }
  });

  test("Gültige Referenz nach defektem Einstieg, zurück zum gefilterten Ursprung", async ({page}) => {
    await page.goto("/rechner/#beispiel=unbekannt");
    const error = page.locator("#loadingStatus button");
    await expect(error).toBeVisible();
    const picker = page.locator(".case-picker");
    await picker.locator("summary").click();
    await picker.locator("input").fill("Klopfschall");
    const origin = picker.locator("a");
    await origin.click();
    await page.locator(".case-reference").click();
    await expect(page.locator("#physicalDetail")).toBeFocused();
    await expect(page.locator("#physicalFindingHint")).toContainText("Klopfschall");
    await expect(error).toBeHidden();
    await page.goBack();
    await expect(page.locator(".case-reference")).toBeFocused();
    await page.goBack();
    await expect(origin).toBeFocused();
    await expect(picker.locator("input")).toHaveValue("Klopfschall");
    await expect(error).toBeVisible();
    await expect(page.locator("#physicalDetail")).toBeHidden();
    await picker.locator("summary").click();
    await error.click();
    await expect(page.locator("#physicalDetail")).toBeVisible();
  });

  test("Fehlende oder widersprüchliche Zielangaben zeigen kein altes Resultat", async ({page}) => {
    await show(page, "ferritin");
    for (const hash of ["praxis=falsch", "praxis=arr&praxis=ana", "praxis=arr&befund=falsch", "praxis="]) {
      await page.goto("/rechner/#" + hash);
      await expect(page.locator(".case-panel [role=alert]")).toContainText("nicht verfügbar");
      await expect(page.locator(".case-answer")).toHaveCount(0);
      await expect(page.locator("#calculatorGrid")).toBeHidden();
      await expect(page.locator("#physicalExamGrid")).toBeHidden();
    }
    await page.locator(".case-panel>button").click();
    await expect(page.locator("#physicalSearch")).toBeVisible();
    await expect(page.locator(".case-picker summary")).toBeFocused();
  });

  test("Fall offline nicht geladen: eindeutiger Status und Weg zurück", async ({page}) => {
    await page.route("**/assets/caseDetail-*.js", route => route.abort());
    await page.goto("/rechner/#praxis=pleuraerguss");
    await expect(page.locator(".case-panel")).toContainText("nicht verfügbar");
    await expect(page.locator("#physicalDetail")).toBeHidden();
    await page.locator(".case-panel>button").click();
    await expect(page.locator("#physicalSearch")).toBeVisible();
  });

  test("Direkte Frage öffnet ohne Katalog, fehlende Referenz löscht den Fall nicht", async ({page}) => {
    const scripts: string[] = [];
    page.on("request", r => { if (r.resourceType() === "script") scripts.push(r.url()); });
    await page.route("**/assets/tests-*.js", route => route.abort());
    await show(page, "tvt");
    expect(scripts.some(s => /assets\/(physicalExam|tests|pretest-assumptions)-/.test(s))).toBe(false);
    await page.locator(".case-reference").click();
    await expect(page.locator(".case-panel [role=alert]")).toBeFocused();
    await expect(page.locator(".case-answer")).toContainText("Ausschlusspfad");
    await expect(page.locator("#nomogramNegative")).toBeHidden();
    await page.locator(".case-panel > button").click();
    await expect(page.locator("#physicalSearch")).toBeVisible();
  });

  test("Referenzen treffen den Katalog und führen ohne Zwischenstopp zurück", async ({page}) => {
    const cases = [
      ["herzinsuffizienz", "Stabil in der Praxis", "ntprobnp-125"],
      ["herzinsuffizienz", "Vorhofflimmern", "ntprobnp-af-125"],
      ["arr", "Reninaktivität", "arr-screening-guideline"],
      ["arr", "Direktes Renin", "arr-screening-guideline"],
      ["albuminurie", "Anhaltend", "uacr-ckd-kdigo-2024"],
      ["tvt", "TVT unwahrscheinlich", "d-dimer-dvt-high-sensitivity"],
      ["hba1c", "Erstdiagnostik", "glucose-hba1c-confirmation-guideline"],
    ];
    for (const [id, label, profile] of cases) {
      await show(page, id);
      await page.getByRole("button", {name: label, exact: true}).click();
      await page.locator(".case-reference").click();
      await expect(page.locator("#settingsTitle")).toBeFocused();
      await expect(page.locator("#profileSelect")).toHaveValue(profile);
      if (profile === "ntprobnp-af-125") await expect(page.locator("#pretestNumber")).toHaveValue("23,95");
      if (id === "tvt") await expect(page.locator("#nomogramCard")).toHaveAttribute("data-chart", "nomogramNegative");
      if (await page.locator("#jumpResult").isVisible()) {
        await page.locator("#jumpResult").click();
        await expect(page.locator("#nomogramCard")).toBeFocused();
        await page.locator(".finder-back").click();
      }
      await page.locator("#caseFinder>button").click();
      await expect(page.locator(".case-reference")).toBeFocused();
      await expect(page.getByRole("button", {name:label, exact:true})).toHaveAttribute("aria-pressed","true");
      await page.locator(".case-panel > button").click();
      await expect(page.locator("#physicalSearch")).toBeVisible();
    }
    await page.locator("#diagnosticModeTab").click();
    await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
    await expect(page.locator("#pretestNumber")).toHaveValue("5");
  });

  test("Öffentliche Slugs enthalten keine Suche oder eingegebene Vortestwerte", async ({page}) => {
    const requests: string[] = [];
    page.on("request", request => requests.push([request.url(),request.headers().referer,request.postData()].join(" ")));
    await page.goto("/rechner/");
    const picker = page.locator(".case-picker");
    await picker.locator("summary").click();
    await picker.locator("input").fill("probe-478031");
    await picker.locator("input").fill("Klopfschall");
    await picker.locator("a").click();
    await page.locator(".case-study summary").click();
    await page.locator(".case-study input").fill("27,840317");
    await page.locator(".case-panel details:not(.case-study) > summary").click();
    const publicLinks = await page.locator(".case-panel a").evaluateAll(links => links.map(a => a.getAttribute("href")));
    expect(await page.evaluate(() => JSON.stringify([location.href, history.state, localStorage, sessionStorage])))
      .not.toMatch(/478031|840317|Klopfschall/);
    await page.locator(".case-reference").click();
    await expect(page.locator("#physicalDetail")).toBeFocused();
    expect([...publicLinks, ...requests, page.url()].join(" ")).not.toMatch(/478031|840317|Klopfschall/);
    expect(requests.every(s => s.startsWith(new URL(page.url()).origin + "/"))).toBe(true);
  });
});

test.describe("Schmale Ansicht mit Touch", () => {
  test.use({hasTouch:true, isMobile:true});
  test("P01/P03 · Variante, Quellen, Referenz und Zurück bei doppelter Grundschrift", async ({page},info) => {
    test.skip(!["mobile-390","webkit-390"].includes(info.project.name), "Schmale Ansicht je Engine");
    await page.setViewportSize({width:320,height:844});
    await page.goto("/rechner/");
    await page.addStyleTag({content:"html {font-size:200% !important}"});
    const picker = page.locator(".case-picker");
    await picker.locator("summary").tap();
    const filter = picker.getByRole("combobox", {name: "Fachgebiet"});
    await filter.focus();
    await expect(filter).toBeFocused();
    const fields = await filter.locator("option").allTextContents();
    expect(fields).toHaveLength(13);
    for (const name of fields) {
      await filter.selectOption({label: name});
      const current = picker.locator(".finder-picker > span");
      await expect(current).toHaveText(name);
      expect(await current.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
    }
    await filter.selectOption("");
    await picker.locator("input").fill("Klopfschall");
    await picker.locator("a").tap();
    await page.locator(".case-panel").getByRole("button", {name:"Stimmfremitus"}).tap();
    await page.locator(".case-study summary").tap();
    await page.getByRole("button", {name:"Lehrwert 20 %"}).tap();
    await expect(page.locator(".case-study .case-result")).toContainText("50,5 %");
    await page.locator(".case-panel details:not(.case-study) summary").tap();
    expect(await page.locator(".case-panel :is(button,h2,input,summary,li,p)").evaluateAll(els =>
      els.filter(e => e.scrollWidth > e.clientWidth+1).map(e => e.textContent?.slice(0,40)))).toEqual([]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
    await page.locator(".case-reference").tap();
    await expect(page.locator("#physicalPretestNumber")).toHaveValue("");
    await page.locator("#caseFinder>button").tap();
    await expect(page.locator(".case-reference")).toBeInViewport();
    await expect(page.locator(".case-study input")).toHaveValue("20");
    await page.locator(".case-panel>button").tap();
    await expect(picker.locator("a")).toBeInViewport();
  });
});
