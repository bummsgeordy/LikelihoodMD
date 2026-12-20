import { expect, test } from "@playwright/test";

const routes = [
  ["Startseite", "/"],
  ["Rechner", "/rechner/"],
  ["Hintergrund", "/info/vierfeldertafel/"],
  ["CKD-Risiko", "/info/ckd-risiko/"],
  ["Simulation / Vortrag", "/simulation/"],
];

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

test("Startseite führt direkt zur körperlichen Untersuchung im Vortrag", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Vergleiche in der Simulation/ }).click();
  await expect(page.locator("#examMode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#physicalCompare")).toBeVisible();
  await expect(page.locator("#physicalSearch")).toHaveValue("");
  await page.locator("#testMode").click();
  await expect(page).toHaveURL("/simulation/");
  await expect(page.locator("#nomogramPositive")).toBeVisible();
  await page.locator("#examMode").click();
  await expect(page).toHaveURL("/simulation/?ansicht=untersuchung");
  await page.locator(".site-back").click();
  await expect(page).toHaveURL("/");
});
