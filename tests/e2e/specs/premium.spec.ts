import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { login, mockCatalog } from '../fixtures/api';

const checkoutUrl = 'https://checkout.stripe.com/c/pay/cs_test_skillcheckfixture';
const checkoutApi = '**/api/v1/billing/checkout-session';
const openCheckout = (page: Page) => page.getByRole('button', { name: 'Abrir Checkout de prueba' });

async function capture(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(`${name}.png`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}

async function mockPlan(page: Page, entitlement: () => 'FREE' | 'DEMO_PREMIUM') {
  await page.route('**/api/v1/me', route => route.fulfill({ json: {
    id: 'demo-learner', email: 'learner@example.test', displayName: 'Demo', roles: ['USER'],
    entitlement: entitlement(),
    preferences: { preferredLanguage: 'ES', audioRetentionDays: 7, weeklyReportOptIn: false },
  } }));
}

async function openPremiumFromProfile(page: Page) {
  await page.goto('/#/perfil');
  await page.getByRole('link', { name: 'Ver Premium de prueba' }).click();
  await expect(page).toHaveURL(/#\/premium$/);
  await expect(openCheckout(page)).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
  // Unmatched Stripe navigations are blocked before any external request.
  await page.route('https://checkout.stripe.com/**', route => route.abort());
});

test('guards Premium and opens it from the authenticated profile', async ({ page }) => {
  await page.goto('/#/premium');
  await expect(page).toHaveURL(/#\/login(?:\?.*)?$/);
  await mockCatalog(page);
  await login(page);
  await openPremiumFromProfile(page);
  await expect(page.getByRole('heading', { name: 'Premium de prueba' })).toBeVisible();
  await expect(page.getByText('Tu plan actual es Gratis.')).toBeVisible();
});

test('renders Premium in both themes with no accessibility violations or horizontal overflow', async ({ page }, info) => {
  const width = info.project.name === 'mobile-chrome' ? 360 : 1280;
  await page.setViewportSize({ width, height: 900 });
  await mockCatalog(page);
  await login(page);
  await openPremiumFromProfile(page);
  for (const theme of ['light', 'dark']) {
    await page.getByRole('combobox', { name: 'Tema' }).selectOption(theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect((await new AxeBuilder({ page }).include('#contenido').analyze()).violations).toEqual([]);
    await capture(page, info, `premium-inactive-${width}-${theme}`);
  }
});

test('survives web navigation and reauthentication and confirms only the API plan', async ({ page }, info) => {
  await mockCatalog(page);
  await login(page);
  let plan: 'FREE' | 'DEMO_PREMIUM' = 'FREE';
  await mockPlan(page, () => plan);
  await openPremiumFromProfile(page);
  const origin = new URL(page.url()).origin;
  let creations = 0;
  let navigations = 0;
  await page.route(checkoutApi, route => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers().authorization).toBe('Bearer demo-learner');
    creations++;
    return route.fulfill({ json: { checkoutUrl, sessionId: 'cs_test_skillcheckfixture' } });
  });
  await page.route(checkoutUrl, route => {
    navigations++;
    return route.fulfill({ status: 302, headers: {
      location: `${origin}/?return=fixture#/premium?checkout=success&sessionId=cs_test_untrusted`,
    } });
  });
  await openCheckout(page).click();
  await expect(page).toHaveURL(/return=fixture#\/login/);
  await page.getByLabel('Correo electrónico').fill('learner@example.test');
  await page.getByLabel('Contraseña').fill('synthetic-test');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByText('Esperando confirmación del plan.')).toBeVisible();
  await expect(page.getByText('Premium de prueba activo.')).toHaveCount(0);
  await capture(page, info, 'premium-pending');
  plan = 'DEMO_PREMIUM';
  await expect(page.getByText('Premium de prueba activo.')).toBeVisible({ timeout: 8_000 });
  await capture(page, info, 'premium-success');
  expect(creations).toBe(1);
  expect(navigations).toBe(1);
});

test('handles an unavailable endpoint and blocks an unexpected checkout destination', async ({ page }, info) => {
  await mockCatalog(page);
  await login(page);
  await openPremiumFromProfile(page);
  const alert = page.getByRole('main').getByRole('alert');
  await page.route(checkoutApi, route => route.fulfill({ status: 404, json: { message: 'Unavailable' } }), { times: 1 });
  await openCheckout(page).click();
  await expect(alert).toContainText('Checkout de prueba no está disponible');
  await capture(page, info, 'premium-unavailable');
  await page.getByRole('button', { name: 'Volver a consultar mi plan' }).click();
  const unexpectedUrl = 'https://checkout.stripe.com.evidence.test/c/pay/cs_test_fixture';
  let unsafeNavigations = 0;
  await page.route(unexpectedUrl, route => { unsafeNavigations++; return route.abort(); });
  await page.route(checkoutApi, route => route.fulfill({ json: { checkoutUrl: unexpectedUrl, sessionId: 'cs_test_fixture' } }));
  await openCheckout(page).click();
  await expect(alert).toContainText('El destino recibido no corresponde');
  expect(unsafeNavigations).toBe(0);
  await expect(page).toHaveURL(/#\/premium$/);
});
