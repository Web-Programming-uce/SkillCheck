import { expect, test } from '@playwright/test';
import { login, mockCatalog } from '../fixtures/api';

test('monitoring failure leaves sign-in, navigation and recording available', async ({ page }) => {
  const release = 'a'.repeat(40);
  const dsn = 'https://' + 'b'.repeat(32) + '@ingest.example.test/42';
  const envelopes: string[] = [];
  await page.route('https://ingest.example.test/api/42/envelope/**', async (route) => {
    envelopes.push(route.request().postData() ?? '');
    await route.fulfill({ status: envelopes.length === 1 ? 503 : 200,
      headers: { 'access-control-allow-origin': '*' } });
  });

  await mockCatalog(page);
  await page.goto('/#/login');
  await page.evaluate(async ({ dsn, release }) => {
    const { startMonitoring } = await import('/src/shared/monitoring/sentry.ts' as string);
    startMonitoring(dsn, release, 'test');
    setTimeout(() => { throw new TypeError('CANARY_MONITORING_FAILURE'); }, 0);
  }, { dsn, release });
  await expect.poll(() => envelopes.length).toBe(1);

  await login(page);
  await page.goto('/#/retos/intro/grabar');
  await page.getByRole('checkbox', { name: 'Acepto que mi voz se grabe para recibir retroalimentación' }).check();
  await page.getByRole('button', { name: 'Permitir micrófono' }).click();
  await page.getByRole('button', { name: 'Comenzar a grabar' }).click();
  await expect(page.getByRole('timer', { name: 'Tiempo restante' })).toBeVisible();

  await page.evaluate(() => { setTimeout(() => { throw new TypeError('CANARY_MONITORING_RECOVERY'); }, 0); });
  await expect.poll(() => envelopes.length).toBe(2);
  for (const envelope of envelopes) {
    expect(envelope).not.toContain('CANARY_');
    const [header, item, event] = envelope.split('\n').map((line) => JSON.parse(line));
    expect(item.type).toBe('event');
    expect(event).toMatchObject({ event_id: header.event_id, environment: 'test', release,
      exception: { values: [{ type: 'TypeError' }] } });
  }
});
