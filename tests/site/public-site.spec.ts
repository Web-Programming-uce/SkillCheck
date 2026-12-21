import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { href: "/", name: "Inicio", heading: "Practica tu comunicación oral." },
  { href: "/como-funciona/", name: "Cómo funciona", heading: "Cómo funciona SkillCheck" },
  { href: "/planes/", name: "Planes", heading: "Planes Free y Premium" },
  { href: "/documentacion/", name: "Documentación", heading: "Documentación pública" },
];

for (const width of [360, 390, 768, 1024, 1280, 1920]) {
  test(`navigation, two themes and accessibility at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "Navegación principal" });
    for (const theme of ["light", "dark"]) {
      await page.getByLabel("Tema").selectOption(theme);
      for (const entry of pages) {
        const link = navigation.getByRole("link", { name: entry.name, exact: true });
        await link.click();
        await expect(page).toHaveURL(new URL(entry.href, info.project.use.baseURL).href);
        await expect(link).toHaveAttribute("aria-current", "page");
        await expect(page.getByRole("heading", { level: 1, name: entry.heading })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        if (entry.href === "/" || width === 1280) {
          await page.screenshot({ path: info.outputPath(`${theme}-${entry.href.replaceAll("/", "") || "home"}.png`), fullPage: true });
        }
      }
    }
  });
}

test("keyboard skip link and live system theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
