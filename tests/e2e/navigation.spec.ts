import { expect, test } from "@playwright/test";

const routes = [
  ["Startseite", "/"],
  ["Rechner", "/rechner/"],
  ["Hintergrund", "/info/vierfeldertafel/"],
  ["CKD-Risiko", "/info/ckd-risiko/"],
  ["Simulation / Vortrag", "/simulation/"],
];

test("Bei doppelter Grundschrift bleiben Navigation und Inhalte in der verfügbaren Breite", async ({ page }, info) => {
  test.skip(!["mobile-390", "webkit-390", "desktop-1440", "webkit-1440"].includes(info.project.name), "Schmale und breite Ansicht je Engine");
  if (page.viewportSize()!.width === 390) await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ["/", "/rechner/#beispiel=cushing", "/simulation/"]) {
    await page.goto(route);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    if (route.includes("/rechner/")) {
      await expect(page.locator("#pretestSuggestionMarker")).toContainText("Vorschlag");
      for (const selector of [".clinical-origin", ".estimate-panel-heading", "#pretestSuggestionMarker"]) {
        const element = page.locator(selector);
        await expect(element).toBeVisible();
        const overflow = await element.evaluate(el =>
          Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight));
        expect(overflow, selector).toBeLessThanOrEqual(1);
      }
    }
    const menu = page.locator(".site-menu");
    await expect(menu).toBeVisible();
    await menu.press("Enter");
    await expect(page.locator("#siteLinks a")).toHaveCount(5);
    expect(await page.evaluate(() => {
      const panel = document.querySelector("#sitePanel")!;
      return Math.max(document.documentElement.scrollWidth - innerWidth, panel.scrollWidth - panel.clientWidth);
    }), route).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
  }
});

test("Infotabellen halten Grenzwerte bei großer Schrift in ihrer Zelle", async ({ page }, info) => {
  test.skip(!["mobile-390", "webkit-390"].includes(info.project.name), "Schmale Ansicht je Engine");
  await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ["/info/ckd-risiko/", "/info/vierfeldertafel/"]) {
    await page.goto(route);
    const pane = page.locator(".table-pan").first();
    await expect(pane).not.toHaveAttribute("tabindex", "0");
    const zoom = await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(pane).toHaveAttribute("tabindex", "0");
    await expect(pane).toHaveAccessibleName(/horizontal verschiebbar/);
    const overflow = await page.locator("th, td").evaluateAll(cells => cells
      .filter(el => el.scrollWidth > el.clientWidth + 1)
      .map(el => el.textContent?.trim()));
    expect(overflow, route).toEqual([]);
    const failures = await page.locator(".table-pan").evaluateAll(panes => {
      const bad: string[] = [];
      for (const w of panes) {
        const headers = w.querySelectorAll<HTMLTableCellElement>("thead th");
        const bounds = w.getBoundingClientRect();
        const sticky = getComputedStyle(headers[0]).position === "sticky";
        if (w.scrollWidth > w.clientWidth + 1 && (w.tabIndex !== 0 || !sticky)) bad.push("Scrollzugang");
        for (const row of w.querySelectorAll<HTMLTableRowElement>("tr")) {
          for (const cell of row.cells) {
            if (!cell.clientWidth) continue;
            const label = cell.textContent!.trim();
            if (cell.tagName === "TD" && (row.cells[0].scope !== "row" || headers[cell.cellIndex]?.scope !== "col")) {
              bad.push("Zuordnung " + label);
            }
            const left = bounds.left + (sticky && cell.cellIndex ? row.cells[0].getBoundingClientRect().width : 0);
            w.scrollLeft += cell.getBoundingClientRect().left - left;
            const rect = cell.getBoundingClientRect();
            if (cell.scrollHeight > cell.clientHeight + 1 || rect.left < left - 1 || rect.right > bounds.right + 1) {
              bad.push("Verdeckt " + label);
            }
          }
        }
        w.scrollLeft = 0;
      }
      return bad;
    });
    expect(failures, route).toEqual([]);
    await pane.focus();
    await expect(pane).toBeFocused();
    const edge = await pane.evaluate(el => {
      el.scrollLeft = el.scrollWidth;
      const cells = [...el.querySelectorAll("tbody tr:first-child > *")].filter(cell => cell.clientWidth);
      const left = cells[0].getBoundingClientRect();
      const right = cells.at(-1)!.getBoundingClientRect();
      return Math.max(document.documentElement.scrollWidth - innerWidth,
        el.getBoundingClientRect().left - left.left, left.right - right.left, right.right - el.getBoundingClientRect().right);
    });
    expect(edge, route).toBeLessThanOrEqual(1);
    await zoom.evaluate(el => el.parentNode!.removeChild(el));
    await expect(pane).not.toHaveAttribute("tabindex", "0");
  }
});

test("Alle Bereiche zeigen dieselben Ziele, den aktuellen Bereich und einen echten Rückweg", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  const menu = nav.locator(".site-menu");
  const back = nav.getByRole("button", { name: "Zurück", exact: true });
  const links = nav.locator("#siteLinks a");
  await expect(back).toBeHidden();
  for (const [i, [name, path]] of routes.entries()) {
    await expect(page).toHaveURL(path);
    await expect(nav).toBeInViewport();
    await expect(nav.locator('[aria-current="page"]')).toHaveText(name);
    const footer = page.getByRole("contentinfo");
    const about = footer.getByRole("link", { name: "Über das Projekt" });
    expect(await about.evaluate(el => (el as HTMLAnchorElement).pathname)).toEqual("/ueber/");
    await expect(footer.getByText("Schreib mir auf GitHub")).toHaveAttribute("href", "https://github.com/bummsgeordy/LikelihoodMD/issues/new");
    await expect(footer.getByText("Open Source auf GitHub")).toHaveAttribute("href", "https://github.com/bummsgeordy/LikelihoodMD");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (await menu.isVisible()) {
      await expect(menu).toHaveText(name);
      await menu.press("Enter");
      await expect(links.first()).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
      await expect(links.first()).toBeHidden();
      await menu.click();
    }
    await expect(links).toHaveText(routes.map(([label]) => label));
    const partner = nav.getByRole("link", { name: "TANTE PIAV" });
    await expect(partner).toBeVisible();
    await expect(partner).toHaveAttribute("href", "https://piav.engert.me/");
    await expect(partner).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(await links.evaluateAll(items => items.map(item => (item as HTMLAnchorElement).pathname)))
      .toEqual(routes.map(([, href]) => href));
    if (i < routes.length - 1) await links.nth(i + 1).click();
  }
  await back.click();
  await expect(page).toHaveURL("/info/ckd-risiko/");
  await back.click();
  await expect(page).toHaveURL("/info/vierfeldertafel/");
  await page.goBack();
  await expect(page).toHaveURL("/rechner/");
});

test("Diagnoseweg unterscheidet Symptom und Verdacht, der Fußbereich führt zum Projekt", async ({ page }) => {
  await page.goto("/");
  const path = page.getByRole("region", { name: "Zwei Werkzeuge, ein Diagnoseweg" });
  await expect(page.locator(".start-intro p").first()).toContainText("Internist, Endokrinologe und Diabetologe");
  await expect(page.getByText("Mehr über das Projekt")).toHaveAttribute("href", "./ueber/");
  await expect(path.locator(".path-step img")).toHaveCount(2);
  await expect(path.locator(".path-stop strong")).toHaveText(["Symptom", "Verdachtsdiagnose", "Diagnose oder Ausschluss"]);
  await expect(path.locator('[aria-current="step"]')).toContainText("LikelihoodMD");
  await expect(path.getByRole("link", { name: "TANTE PIAV" })).toHaveAttribute("referrerpolicy", "no-referrer");
  await page.getByRole("contentinfo").getByText("Über das Projekt").click();
  await expect(page).toHaveURL("/ueber/");
  await expect(page.locator("main")).toContainText("Facharzt für Innere Medizin");
  await expect(page.locator("main")).toContainText("Codex von OpenAI");
  await page.setViewportSize({ width: 1121, height: 800 });
  await expect(page.locator(".site-back")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Der Projektwechsel bleibt auch auf der Startseite ein externer Link", async ({ page }) => {
  await page.route("https://piav.engert.me/", route => route.fulfill({ contentType: "text/html", body: "TANTE PIAV" }));
  await page.goto("/");
  const menu = page.locator(".site-menu");
  if (await menu.isVisible()) await menu.click();
  await page.locator(".site-partner").click();
  await expect(page).toHaveURL("https://piav.engert.me/");
});

test("Startseite führt zur körperlichen Untersuchung im Rechner", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Vergleiche im Rechner/ }).click();
  await expect(page.locator("#physicalModeTab")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#physicalCompare")).toBeVisible();
  await expect(page.locator("#physicalSearch")).toHaveValue("");
  await page.locator(".site-back").click();
  await expect(page).toHaveURL("/");
});

test("Simulation bleibt beim Reiterwechsel im selben Dokument", async ({ page }) => {
  await page.goto("/simulation/");
  await page.locator("#exampleSelect").selectOption("dst-1mg-statpearls");
  await page.locator("#pretestNumber").fill("12,3");
  await page.locator("#lectureToggle").click();
  await expect(page.getByRole("tab")).toHaveCount(2);
  await page.locator("#testMode").press("ArrowRight");
  await expect(page.locator("#willisMode")).toBeFocused();
  await expect(page.locator("#willisMode")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#testWorkbench")).toBeHidden();
  await page.locator("#diagnosisShare").press("End");
  await page.locator("#testMode").click();
  await expect(page.locator("#lectureToggle")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#pretestNumber")).toHaveValue("12,3");
  await expect(page.locator("#exampleSelect")).toHaveValue("dst-1mg-statpearls");
  await expect(page.locator("#resultLine")).toContainText("Prätest 12,3 %");
  await page.goBack();
  await expect(page.locator("#diagnosisShare")).toHaveValue("100");
  await expect(page.locator("#willisWorkbench")).toBeVisible();
  await page.goForward();
  await expect(page.locator("#nomogramPositive")).toBeVisible();
});

test("Infoseiten: Tabellen, Vergleich und Druckansicht bleiben lesbar", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => document.body.setAttribute("data-printed", "true");
  });
  for (const path of ["/info/vierfeldertafel/", "/info/ckd-risiko/"]) {
    await page.goto(path);
    await expect(page.locator("table.matrix")).toBeInViewport();
    const print = page.getByRole("button", { name: "Drucken" });
    await print.click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "true");
    const overflow = await page.locator("table, th, td").evaluateAll(items =>
      items.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1)
        .map(el => el.textContent?.trim().slice(0, 40)),
    );
    expect(overflow).toEqual([]);
    if (path.includes("vierfeldertafel")) {
      await page.getByRole("link", { name: "Zahlenbeispiel" }).click();
      await expect(page.locator("#example h2").first()).toBeInViewport();
      const ratios = await page.locator(".bar > span").evaluateAll(bars =>
        bars.map(bar => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width),
      );
      expect(ratios[0]).toBeCloseTo(9 / 108, 2);
      expect(ratios[1]).toBeCloseTo(450 / 500, 2);
    } else {
      const cells = page.locator("table.matrix td");
      await expect(cells).toHaveCount(18);
      expect(await cells.evaluateAll(items =>
        new Set(items.map(el => getComputedStyle(el).backgroundColor)).size,
      )).toBe(4);
      await page.getByRole("link", { name: "Risiken nach Endpunkt" }).click();
      await expect(page.locator("#verifiedHazards tbody tr")).toHaveCount(10);
      await expect(page.locator("#hazardTitle")).toBeInViewport();
    }
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".print-action")).toBeHidden();
    await expect(page.locator(".matrix")).toBeVisible();
    await page.emulateMedia({ media: "screen" });
  }
});
