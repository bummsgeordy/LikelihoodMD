import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEY } from "../../src/lib/sessionKey";

const session = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), STORAGE_KEY);

test.describe("Unabhängige Rechnerbereiche", () => {
  test.use({ serviceWorkers: "block" });

  test("Ein neuer PIAV-Link hat Vorrang vor einer noch ladenden Untersuchung", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const examScript = "**/assets/physicalExam-*.js";
    await page.route(examScript, async route => {
      await pending;
      await route.continue();
    }, { times: 1 });
    const requested = page.waitForRequest(examScript);
    try {
      await page.goto("/rechner/#beispiel=herzton", { waitUntil: "domcontentloaded" });
      await requested;
      await page.evaluate(() => { location.hash = "frage=central-ai"; });
    } finally {
      release();
    }
    await expect(page.locator("#questionSelect")).toHaveValue("central-ai");
    await expect(page.locator("#diagnosticModeTab")).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(/\/rechner\/$/);
    expect((await session(page)).selectedPracticeQuestionId).toBe("central-ai");
  });

  test("Drucken zeigt beide gezeichneten Nomogramme und stellt die Bildschirmansicht wieder her", async ({ page }) => {
    for (const [view, scope] of [
      ["/rechner/#beispiel=zoeliakie", "#nomogramCard"],
      ["/rechner/#beispiel=herzton", "#physicalDetail"],
    ]) {
      await page.goto(view);
      const charts = page.locator(scope + " canvas:visible");
      await expect(charts.first()).toHaveAttribute("aria-label", /Posttest/);
      const current = await charts.evaluateAll(list => list.map(c => c.id));
      await page.emulateMedia({media: "print"});
      await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      await expect(charts).toHaveCount(2);
      await expect(page.locator(".skip-main")).toBeHidden();
      expect(await charts.evaluateAll(list => list.every(el => {
        const c = el as HTMLCanvasElement;
        const pixels = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] && Math.abs(pixels[i] - pixels[i + 1]) > 50) return true;
        }
        return false;
      }))).toBe(true);
      await page.emulateMedia({media: "screen"});
      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      await expect.poll(() => charts.evaluateAll(list => list.map(c => c.id))).toEqual(current);
    }
  });

  test("Nicht lesbarer Speicher bleibt unverändert und ist als Original verfügbar", async ({ page }) => {
    const raw = '{"customTests":[';
    await page.addInitScript(([key, data]) => localStorage.setItem(key, data), [STORAGE_KEY, raw]);
    await page.goto("/rechner/#beispiel=cushing");
    await page.locator("#pretestNumber").fill("10");
    await expect(page.locator("#summaryPre")).toHaveText("10,0 %");
    await expect(page.locator("#storageWarning")).toContainText("Original bleibt unverändert");
    expect(await page.evaluate(key => localStorage.getItem(key), STORAGE_KEY)).toBe(raw);
    const backup = page.waitForEvent("download");
    await page.locator("#backupSession").click();
    expect((await backup).suggestedFilename()).toBe("likelihoodmd-original.txt");
  });

  test("Zöliakie: Spannweite, Einordnung, klinische Pfade und familiäres Risiko", async ({ page }) => {
    await page.goto("/rechner/#beispiel=zoeliakie");
    await expect(page.locator("#uncertaintySummary")).toBeVisible();
    await expect(page.locator("#positiveRange")).toContainText("%");
    await expect(page.locator("#negativeRange")).toContainText("%");
    await page.locator("#toResults").click();
    await expect(page.locator("#resultsCard")).toBeFocused();
    const details = page.locator("#calculationDetails");
    await expect(details).toHaveJSProperty("open", false);
    await details.locator("summary").click();
    await expect(details).toHaveJSProperty("open", true);
    await expect(page.locator(".chain-decisions .status-stop .status-name")).toHaveText("Beenden");
    await page.locator("#settingSelect").selectOption("celiac-first-degree-relative");
    await expect(page.locator("#summaryPre")).toHaveText("7,0 %");
  });

  test("Modifikator direkt nach dem Erstaufruf bearbeiten und der richtigen Erkrankung zuordnen", async ({ page }) => {
    await page.goto("/rechner/");
    await expect(page.locator("#physicalSearch")).toBeVisible();
    await page.locator("#drawerOpenButton").click();
    const modifier = page.locator('[data-admin-mode="modifier"]');
    await modifier.click();
    const disease = page.locator("#modifierConditionSelect");
    await expect(disease).toContainText("Herzinsuffizienz");
    await disease.selectOption("herzinsuffizienz");
    await page.locator("#modifierLabel").fill("Testeintrag");
    await page.locator('[data-admin-mode="data"]').click();
    await modifier.click();
    await expect(disease).toHaveValue("herzinsuffizienz");
    await expect(page.locator("#modifierLabel")).toHaveValue("Testeintrag");
    await page.locator("#modifierLikelihoodRatio").fill("3");
    await page.locator("#modifierProbabilityFactor").fill("2");
    await page.locator("#saveModifierButton").click();
    await expect(page.locator("#modifierMessage")).toContainText("nicht beides");
    await page.locator("#modifierProbabilityFactor").fill("");
    await page.locator("#modifierRationale").fill("Fiktiver Hinweis für den Test");
    await page.locator("#modifierLimitations").fill("Keine klinische Anwendung");
    await page.locator("#modifierSourceTitle").fill("Eigenes Lehrbeispiel");
    await page.locator("#modifierSourceYear").fill("2026");
    await page.locator("#modifierSourceUrl").fill("https://example.org/");
    await page.locator("#modifierSourceNote").fill("Beispiel ohne klinische Aussage");
    await page.locator("#saveModifierButton").click();
    await expect(page.locator("#modifierMessage")).toContainText("gespeichert");
    await page.keyboard.press("Escape");
    await expect(page.locator("#summaryTest")).toContainText("Herzinsuffizienz");
    expect((await session(page)).customModifiers[0]).toMatchObject({ conditionId: "herzinsuffizienz", likelihoodRatio: 3 });
  });

  test("Testdaten und Katalog nur bei Bedarf laden", async ({ page }) => {
    const scripts: string[] = [];
    page.on("request", r => { if (r.resourceType() === "script") scripts.push(r.url()); });
    const loaded = (name: string) => scripts.some(url => url.includes("/assets/" + name + "-"));
    await page.goto("/rechner/");
    await expect(page.locator("#physicalSearch")).toBeVisible();
    expect(loaded("tests")).toBe(false);
    expect(loaded("pretest-assumptions")).toBe(false);
    await page.locator("#diagnosticModeTab").click();
    await expect(page.locator("#summaryPositive")).toBeVisible();
    await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
    expect(loaded("tests")).toBe(true);
    expect(loaded("pretest-assumptions")).toBe(true);
    expect(loaded("pretest-evidence-gaps")).toBe(false);
    await page.locator("#drawerOpenButton").click();
    await page.locator('[data-admin-mode="catalog"]').click();
    await expect.poll(() => loaded("pretest-evidence-gaps")).toBe(true);
  });

  test("Fehlgeschlagener Download lässt den aktiven Bereich nutzbar", async ({ page }) => {
    await page.route("**/assets/tests-*.js", route => route.abort());
    await page.goto("/rechner/#beispiel=herzton");
    await expect(page.locator("#physicalSearch")).toBeVisible();
    await page.locator("#diagnosticModeTab").click();
    await expect(page.locator("#loadingStatus")).toContainText("Testdaten nicht verfügbar");
    await expect(page.locator("#physicalModeTab")).toHaveAttribute("aria-selected", "true");
    await page.locator("#physicalSearch").fill("Herzton");
    await expect(page.locator("#physicalSearch")).toHaveValue("Herzton");
    await page.locator("#physicalModeTab").click();
    await expect(page.locator("#loadingStatus")).toBeHidden();
  });
});

test("Startbeispiel per Tastatur übernehmen und ungültige Simulation leeren", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#resumeNote")).toBeHidden();
  await page.locator('#previewPrior input[value="10"]').press("ArrowRight");
  await expect(page.locator("#previewBars strong")).toHaveText(["50,0 %", "83,3 %", "16,7 %"]);
  await page.locator("#previewLink").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("50");
  await expect(page.locator("#resultLine")).toContainText("83,3");
  await page.locator("#lrPositiveNumber").fill("0");
  await expect(page.locator("#lrPositiveNumber")).toHaveAttribute("aria-invalid", "true");
  for (const chart of ["#nomogramPositive", "#nomogramNegative"])
    await expect(page.locator(chart)).toHaveAttribute("aria-label", /Keine Berechnung/);
  await expect(page.locator("#scenarioAResult")).toBeEmpty();
  await page.goto("/rechner/#beispiel=cushing");
  await page.locator("#pretestNumber").fill("9,5");
  await page.goto("/");
  await expect(page.locator("#resumeNote")).toBeVisible();
  await page.locator(".start-action").click();
  await expect(page.locator("#pretestNumber")).toHaveValue("9,5");
});

test("Katalog öffnet das gewählte Profil mit passender Studienpopulation", async ({page}) => {
  await page.goto("/rechner/#beispiel=cushing");
  await page.locator("#drawerOpenButton").click();
  await page.locator('[data-admin-mode="catalog"]').click();
  await page.locator("#catalogTestFilter").selectOption("ntprobnp-af");
  const entries = page.locator("#catalogTableBody tr");
  await expect(entries.locator('[data-catalog-action="select"]')).toHaveCount(4);
  await expect(page.locator('#catalogTableBody tr[data-id="heart-failure-ed-acute-dyspnea-direct"]')).toHaveCount(0);
  const entry = page.locator('#catalogTableBody tr[data-id="ntprobnp-af-400"]');
  await expect(entry).toHaveCount(1);
  expect(await page.locator(".catalog-table-wrap").evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
  await entry.locator(".catalog-entry").press("Enter");
  await expect(page.locator("#catalogDetailPanel")).toBeFocused();
  await expect(page.locator("#catalogDetailPanel")).toContainText("23,9 %");
  await page.locator('#catalogDetailPanel [data-catalog-action="select"]').click();
  await expect(page.locator("#adminDrawer")).not.toBeVisible();
  await expect(page.locator("#profileSelect")).toHaveValue("ntprobnp-af-400");
  await expect(page.locator("#summaryPre")).toHaveText("23,9 %");
  await page.locator("#drawerOpenButton").click();
  await page.locator('[data-admin-mode="catalog"]').click();
  await page.locator("#catalogClear").click();
  await expect(page.locator("#catalogTestFilter")).toHaveValue("all");
  await page.locator("#catalogTestFilter").selectOption("d-dimer-pe");
  await page.locator("#catalogSettingFilter").selectOption("pe-ptp-high");
  await expect(page.locator('#catalogTableBody tr[data-kind="profile"]')).toHaveCount(0);
});

test("Prätest ändern behält Tastaturfokus und geöffnete Quellen", async ({ page }) => {
  await page.goto("/rechner/#beispiel=cushing");
  await expect(page.locator("#summaryPositive")).toHaveText("35,6 %");
  const modifier = page.locator("#modifierOptions input").first();
  await modifier.press("Space");
  await expect(modifier).toBeChecked();
  await expect(page.locator("#modifierSummary")).toContainText("Ausgewählt");
  await expect(modifier).toBeFocused();
  await page.locator(".estimate-disclosure.context > summary").click();
  await page.locator(".estimate-sources > summary").click();
  await page.locator("#diagnosticChainsPanel details > summary").click();
  const range = page.locator("#pretestRange");
  await range.press("ArrowRight");
  await expect(page.locator("#summaryPositive")).not.toHaveText("35,6 %");
  await expect(page.locator("#diagnosticChainsPanel details")).toHaveJSProperty("open", true);
  await expect(page.locator(".estimate-sources a").first()).toBeVisible();
  await expect(page.locator(".estimate-disclosure.interference")).toHaveJSProperty("open", false);
  await expect(range).toBeFocused();
  await page.locator("#pretestNumber").fill("101");
  await expect(page.locator("#probabilitySummary")).toBeHidden();
  await expect(page.locator("#nomogramUnavailable")).toBeVisible();
  await page.locator("#pretestNumber").fill("5");
  await expect(page.locator("#summaryPositive")).toHaveText("35,6 %");
  await expect(page.locator(".estimate-sources a").first()).toBeVisible();
});

test("Eigener Test wird mit Profil gespeichert und überlebt das Zurücksetzen", async ({ page }) => {
  await page.goto("/rechner/#beispiel=cushing");
  const drawer = page.locator("#drawerOpenButton");
  await drawer.click();
  await page.locator('[data-admin-mode="test"]').click();
  await page.locator("#customTestName").fill("Lokaler Übungstest");
  await page.locator("#customTestCondition").fill("Eigene Fragestellung");
  await page.locator("#customTestDescription").fill("Prüft die lokale Datenspeicherung.");
  await page.locator("#saveCustomTestButton").click();
  await expect(page.locator("#profileTestSelect option:checked")).toHaveText("Lokaler Übungstest");
  await page.locator("#profileSourceUrl").fill("https://example.org/studie");
  await page.locator("#profileSourceTitle").fill("Testquelle");
  await page.locator("#profileSourceNote").fill("Nur zu Übungszwecken");
  await page.locator("#profileSourceYear").fill("2025");
  await page.locator("#profilePopulation").fill("Fiktive Gruppe");
  await page.locator("#profileRationale").fill("Rechenbeispiel");
  await page.locator("#profileLimitations").fill("Keine klinische Übertragbarkeit");
  await page.locator("#profileSpecificity").fill("80");
  await page.locator("#profileSensitivity").fill("110");
  await page.locator("#saveProfileButton").click();
  await expect(page.locator("#profileMessage")).toContainText("Sensitivität");
  expect((await session(page)).customTests).toHaveLength(0);
  await page.locator("#profileSensitivity").fill("90");
  await page.locator("#saveProfileButton").click();
  await expect(page.locator("#profileMessage")).toHaveText("Evidenzprofil gespeichert.");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeFocused();
  const saved = await session(page);
  expect(saved.customEvidenceProfiles[0]).toMatchObject({ isDefault: true, testId: saved.customTests[0].id });
  await expect(page.locator("#testSelect")).toHaveValue(saved.customTests[0].id);
  await page.locator("#resetButton").click();
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  await page.reload();
  await drawer.click();
  page.once("dialog", dialog => dialog.dismiss());
  await page.locator("#clearCustomButton").click();
  expect((await session(page)).customEvidenceProfiles).toEqual(saved.customEvidenceProfiles);
  expect((await session(page)).customTests).toEqual(saved.customTests);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#clearCustomButton").click();
  await expect(page.locator("#actionMessage")).toContainText("Eigene Daten gelöscht");
  expect((await session(page)).customTests).toHaveLength(0);
});

test("Alte, noch profillose Tests blockieren den Rechner nicht", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
    selectedTestId: "entwurf", selectedConditionId: "lokal",
    manualPretestPercent: 77, pretestInputSource: "manual",
    customTests: [{ id: "entwurf", name: "Entwurf", conditionId: "lokal", condition: "Lokal",
      description: "Noch ohne Profil", category: "Eigene Tests", evidenceProfiles: [], custom: true }],
  })), STORAGE_KEY);
  await page.goto("/rechner/");
  await expect(page.locator("#testSelect")).toHaveValue("dst-1mg");
  await expect(page.locator("#pretestNumber")).not.toHaveValue("77");
  await page.locator("#drawerOpenButton").click();
  await page.locator('[data-admin-mode="profile"]').click();
  await expect(page.locator("#profileTestSelect")).toContainText("Entwurf");
});

test("Öffentliche Seiten: Kontrast, Beschriftungen und Seitengröße", async ({ page }, info) => {
  test.skip(!["mobile-390", "desktop-1440"].includes(info.project.name), "Zwei Referenzgrößen");
  test.setTimeout(120_000);
  for (const route of ["/", "/rechner/", "/rechner/#beispiel=cushing", "/simulation/",
    "/info/ckd-risiko/", "/info/vierfeldertafel/", "/ueber/", "/tests/dexamethason-hemmtest/",
    "/tests/trak-morbus-basedow/", "/tests/zoeliakie-ttg-iga/", "/befunde/dritter-herzton/",
    "/wissen/fagan-nomogramm/", "/wissen/nachtestwahrscheinlichkeit/", "/rechner/hypothyreose/", "/simulation/informationsgewinn/"]) {
    await page.goto(route);
    if (route === "/rechner/") await expect(page.locator("#physicalSearch")).toBeVisible();
    if (route.includes("beispiel")) await expect(page.locator("#resultEvidenceLabel")).toBeVisible();
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const audit = await page.evaluate(async () => {
      const { axe } = window as Window & { axe?: typeof import("axe-core") };
      if (!axe) throw new Error("Barrierefreiheitsprüfung nicht geladen");
      const { violations } = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
        resultTypes: ["violations"],
      });
      return {
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        issues: violations.map(v => [v.id, v.nodes.map(n => n.target)]),
      };
    });
    expect(audit, route).toEqual({ overflow: 0, issues: [] });
  }
});
