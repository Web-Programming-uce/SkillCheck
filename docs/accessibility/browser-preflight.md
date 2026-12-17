# Browser preflight for WP-152

17 December 2026 · `886c181` · Playwright 1.58.2 · desktop Chromium and Pixel 7 browser emulation. The clock advances to the target using a synthetic microphone. These checks inspect accessibility semantics. The history diagnostic checks distinct destinations and keyboard order and passes when it can compare them, even if the names collide.

## Observed output

```text
Duplicate accessible labels: true [
  '- link "intro · 1/12/2026 · Evaluado":',
  '- link "intro · 1/12/2026 · Evaluado":'
]
12 passed (7.0s)
```

Both projects returned the same pair for attempts one second apart.

Both profiles also passed keyboard pagination, returning from unscored details, retry without a score ring and the empty-filter state. Speech and focus after navigation need a separate reader session.

## Reproduce

In a disposable checkout, save the following TypeScript as `tests/e2e/specs/wp152.spec.ts`. Run `pnpm install --frozen-lockfile`, install the matching Chromium build and run `pnpm --dir tests exec playwright test -c e2e/playwright.config.ts wp152.spec.ts --workers=2`. The local run used `E2E_MOCK_PORT=15173`. Use [the manual protocol](screen-reader-test.md) for actual speech.

```ts
import { test, expect } from '@playwright/test';
import { attempt, login, mockCatalog } from '../fixtures/api';

// Browser semantics only. A screen reader session requires a separate record.
test('WP-152 invalid login exposes the error to the focused field', async ({page}) => {
  await page.goto('/#/login');
  await page.getByRole('button',{name:'Iniciar sesión'}).click();
  const email = page.getByLabel('Correo electrónico');
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid','true');
  await expect(email).toHaveAccessibleDescription(/.+/);
});
test('WP-152 consent gates the microphone and a status marks the target', async ({page}) => {
  await mockCatalog(page);
  await login(page);
  await page.goto('/#/retos/intro/grabar');
  const permit = page.getByRole('button',{name:'Permitir micrófono'});
  await expect(permit).toBeDisabled();
  await page.getByRole('checkbox',{name:/Acepto que mi voz/}).check();
  await permit.click();
  await page.clock.install();
  await page.getByRole('button',{name:'Comenzar a grabar'}).click();
  const timer = page.getByRole('timer',{name:'Tiempo restante'});
  await expect(timer).toBeVisible();
  await expect(timer).toHaveAttribute('aria-live','off');
  await page.clock.fastForward(76000);
  await expect(page.getByRole('status').filter({hasText:'Tiempo objetivo alcanzado.'})).toHaveCount(1);
  await page.getByRole('button',{name:'Detener grabación'}).click();
});
test('WP-152 score and rank are exposed together', async ({page}) => {
  await mockCatalog(page);
  await login(page);
  const score = {total:83, rank:'GOLD', duration:{score:98,seconds:71},
    fillers:{score:75,per100Words:0,wordCount:40,confirmed:[]},
    clarity:{score:78,mainIdea:1,example:0.5,closing:1,evidence:[]},
    tip:'',transcript:'',methodology:{stt:'fake',llm:'deterministic',promptVersion:'v1',rubricVersion:'v2'}};
  await page.route('**/attempts/'+attempt.id, route => route.fulfill({json:{...attempt,status:'SCORED',score}}));
  await page.goto('/#/intentos/'+attempt.id);
  const ring = page.getByRole('progressbar',{name:'Puntaje total'});
  await expect(ring).toHaveAttribute('aria-valuenow','83');
  await expect(ring).toHaveAttribute('aria-valuetext','83 de 100');
  await expect(page.getByText('Gold',{exact:true})).toBeVisible();
});
test('WP-152 compare history links for two attempts on the same day', async ({page}) => {
  await mockCatalog(page);
  await login(page);
  const content = [1,2].map(n=>({...attempt,id:attempt.id.slice(0,-1)+n,
    createdAt:'2026-12-01T11:00:0'+n+'Z',status:'SCORED'}));
  await page.route(/\/api\/v1\/attempts\?/, route => route.fulfill({json:{
    content,page:0,size:10,totalElements:2,totalPages:1}}));
  await page.goto('/#/historial');
  const links = page.getByRole('link',{name:/intro.*Evaluado/});
  await expect(links).toHaveCount(2);
  const [a,b] = [links.nth(0),links.nth(1)];
  const names = await Promise.all([a,b].map(async l => (await l.ariaSnapshot()).split('\n')[0]));
  expect(await a.getAttribute('href')).not.toEqual(await b.getAttribute('href'));
  await a.focus();
  await page.keyboard.press('Tab');
  await expect(b).toBeFocused();
  console.log('Duplicate accessible labels:', names[0]===names[1], names);
});

test('WP-152 page two opens unscored details and offers retry', async ({page}) => {
  await mockCatalog(page);
  await login(page);
  const review = {...attempt,status:'REVIEW_REQUIRED'};
  await page.route(/\/api\/v1\/attempts\?/, route => {
    const index = Number(new URL(route.request().url()).searchParams.get('page'));
    return route.fulfill({json:{content:index?[review]:Array.from({length:10},(_,i)=>({
      ...attempt,id:attempt.id.slice(0,-2)+String(i+10),status:'SCORED'})),
      page:index,size:10,totalElements:11,totalPages:2}});
  });
  await page.route('**/attempts/'+attempt.id,route=>route.fulfill({json:review}));
  await page.goto('/#/historial');
  const next=page.getByRole('button',{name:'Siguiente'});
  await next.press('Enter');
  const link=page.getByRole('link',{name:/Requiere revisión/});
  await expect(link).toBeVisible();
  await expect(next).toBeDisabled();
  await link.press('Enter');
  await expect(page.getByRole('link',{name:'Repetir'})).toHaveAttribute('href',/intro\/grabar$/);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await page.goBack();
  await expect(link).toBeVisible();
  await page.getByRole('button',{name:'Anterior'}).press('Enter');
  await expect(page.getByRole('link',{name:/Evaluado/})).toHaveCount(10);
});
test('WP-152 empty filters remain operable', async ({page}) => {
  await mockCatalog(page);
  await login(page);
  await page.route(/\/api\/v1\/attempts\?/,route=>route.fulfill({json:{
    content:[],page:0,size:10,totalElements:0,totalPages:0}}));
  await page.goto('/#/historial');
  await expect(page.getByText('No hay intentos para estos filtros.')).toBeVisible();
  await expect(page.getByRole('combobox',{name:'Estado'})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Siguiente'})).toBeDisabled();
});
```
