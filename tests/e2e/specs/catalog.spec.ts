import { test, expect } from '@playwright/test';
import { catalog, mockCatalog } from '../fixtures/api';
test('catalog lists three accessible challenges and fits the viewport', async ({page}) => {
  await mockCatalog(page);
  await page.goto('/');
  await expect(page.getByRole('region', {name: 'Retos disponibles'}).getByRole('status')).toHaveText('3 retos disponibles');
  await expect(page.getByRole('article')).toHaveCount(3);
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({width, height: 900});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
test('keyboard skip link reveals its focus indicator and moves focus to main', async ({page}) => {
  await mockCatalog(page);
  await page.goto('/');
  const skipLink = page.getByRole('link', {name: 'Saltar al contenido'});
  await expect(skipLink).not.toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await expect(skipLink).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});
test('catalog recovers after a 503', async ({page}) => {
  let available = false;
  await page.route('**/api/v1/challenges', route => available
    ? route.fulfill({json: catalog}) : route.fulfill({status: 503}));
  await page.goto('/');
  await expect(page.getByRole('region', {name: 'Retos disponibles'}).getByRole('alert')).toContainText('No pudimos cargar los retos');
  available = true;
  await page.getByRole('button', {name: 'Reintentar'}).click();
  await expect(page.getByRole('article')).toHaveCount(3);
});
