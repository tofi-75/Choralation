/** Arabic labels, real preferences, tab stability and actual PDF/lyric readers. */
import { expect } from '@playwright/test';
import { test } from './reader-fixtures';
import { selectInitialChoir } from './choir-context';
import { browserOrigin } from '../test-server';
import ar from '../../src/i18n/ar.json' with { type: 'json' };

test.afterEach(async ({ page }) => {
  const csrf = await (await page.request.get('/api/v1/auth/csrf/')).json();
  await page.request.patch('/api/v1/auth/me/', {
    headers: { 'X-CSRFToken': csrf.csrf_token },
    data: { ui_language: 'en' },
  });
});

test('Arabic interface preserves authored material and mirrors Focus and PDF navigation', async ({
  page,
  materials,
  browser,
}, info) => {
  test.setTimeout(90_000);
  await page.goto('/dashboard');
  const publicContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: page.viewportSize()!,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const publicPage = await publicContext.newPage();
    for (const route of ['about', 'privacy', 'terms']) {
      await publicPage.goto(new URL(`/${route}?ui_language=ar`, page.url()).toString());
      await expect(publicPage.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(publicPage.locator('h1')).toBeVisible();
      expect(
        await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBe(true);
    }
  } finally {
    await publicContext.close();
  }
  await selectInitialChoir(page);
  const { headers, pdf, lyric, payload } = materials;
  const created = await page.request.post('/api/v1/masses/', {
    headers,
    data: {
      date: '2099-12-25',
      title: `Translation ${info.project.name}`,
      liturgical_season_id: payload.season_ids[0],
    },
  });
  expect(created.status()).toBe(201);
  const mass = await created.json();
  const program = await page.request.put(`/api/v1/masses/${mass.id}/program/`, {
    headers: { ...headers, 'X-Expected-Mass-Revision': String(mass.revision) },
    data: {
      selections: [pdf, lyric].map((hymn, position) => ({
        hymn_id: hymn.id,
        placement_id: payload.placement_ids[0],
        position,
      })),
    },
  });
  expect(program.status()).toBe(200);
  const finalized = await page.request.post(`/api/v1/masses/${mass.id}/finalize/`, {
    headers: { ...headers, 'X-Expected-Mass-Revision': String((await program.json()).revision) },
    data: {},
  });
  expect(finalized.status()).toBe(200);
  await page.goto('/settings?tab=preferences');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ar');
  await expect(page.getByText(ar['Language saved.'], { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto(`/masses/${mass.id}`);
  await expect(page.getByRole('heading', { name: mass.title })).toBeVisible();
  await page.getByRole('button', { name: pdf.title, exact: true }).click();
  const focus = page.getByRole('dialog', { name: ar['Focus mode'], exact: true });
  await expect(focus).toBeFocused();
  await expect(focus.getByRole('heading', { name: pdf.title, exact: true })).toBeVisible();
  const viewport = focus.locator('.pdf-viewport');
  await expect(viewport).toHaveAttribute('aria-busy', 'false');
  await expect(viewport).toHaveAttribute('dir', 'ltr');
  const next = focus.getByRole('button', { name: ar['Next PDF page'] });
  const previous = focus.getByRole('button', { name: ar['Previous PDF page'] });
  await expect(next.locator('span')).toHaveAttribute('dir', 'ltr');
  expect((await next.boundingBox())!.x).toBeLessThan((await previous.boundingBox())!.x);
  await next.click();
  await expect(focus.locator('.pdf-page-count')).toContainText('2 / 2');
  await expect(viewport).toHaveAttribute('aria-busy', 'false');
  await focus.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(focus.getByRole('heading', { name: lyric.title, exact: true })).toBeVisible();
  const nextHymn = focus.getByRole('button', { name: ar['Next hymn'] });
  const previousHymn = focus.getByRole('button', { name: ar['Previous hymn'] });
  await expect(nextHymn.locator('span')).toHaveAttribute('dir', 'ltr');
  expect((await nextHymn.boundingBox())!.x).toBeLessThan((await previousHymn.boundingBox())!.x);
  await expect(focus.locator('.hymn-lyrics').first()).toContainText('السطر الأول');
  await page.keyboard.press('ArrowRight');
  await expect(focus.locator('.pdf-page-count')).toContainText('2 / 2');
  await page.screenshot({ path: info.outputPath('arabic-focus.png') });
  await page.keyboard.press('Escape');
  await expect(focus).toHaveCount(0);
  await expect(page.getByRole('button', { name: pdf.title, exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Admin category labels translate and clear without changing the original record', async ({
  browser,
  page,
}, info) => {
  const context = await browser.newContext({
    baseURL: browserOrigin,
    viewport: page.viewportSize()!,
    storageState: { cookies: [], origins: [] },
  });
  const admin = await context.newPage();
  try {
    await admin.goto('/login');
    await admin.getByLabel('Email or username').fill(`e2e-${process.env.E2E_USER_SUFFIX}-admin`);
    await admin.getByLabel('Password', { exact: true }).fill(process.env.E2E_PASSWORD!);
    await admin.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(admin.getByRole('heading', { name: 'Masses', exact: true })).toBeVisible();
    await admin.goto('/settings?tab=preferences');
    await admin.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ar');
    await expect(admin.getByText(ar['Language saved.'], { exact: true })).toBeVisible();
    await admin.goto('/settings?tab=classifications');
    await admin.getByRole('button', { name: ar['Add category'], exact: true }).click();
    const original = `Locale label ${info.project.name}`;
    const translated = `تصنيف ${info.project.name}`;
    const dialog = admin.getByRole('dialog');
    await dialog.getByRole('textbox', { name: ar.Name, exact: true }).fill(original);
    await dialog
      .getByRole('textbox', { name: ar['English display name'], exact: true })
      .fill('English display');
    await dialog
      .getByRole('textbox', { name: ar['Arabic display name'], exact: true })
      .fill(translated);
    await dialog.getByRole('button', { name: ar['Save category'], exact: true }).click();
    await admin.getByRole('button', { name: ar['Close notification'], exact: true }).click();
    const row = admin.locator('.settings-row').filter({
      has: admin.getByRole('button', { name: new RegExp(original) }),
    });
    await expect(row.locator('strong')).toHaveText(translated);
    await row.getByRole('button', { name: new RegExp('^' + ar.Edit) }).click();
    await dialog.getByRole('textbox', { name: ar['Arabic display name'], exact: true }).clear();
    await dialog.getByRole('button', { name: ar['Save category'], exact: true }).click();
    await admin.getByRole('button', { name: ar['Close notification'], exact: true }).click();
    await expect(row.locator('strong')).toHaveText(original);
    const response = await admin.request.get('/api/v1/genres/');
    const saved = (await response.json()).find((item: { name: string }) => item.name === original);
    expect(saved.name_en).toBe('English display');
    expect(saved.name_ar).toBeNull();
    expect(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    const csrf = await (await admin.request.get('/api/v1/auth/csrf/')).json();
    await admin.request.patch('/api/v1/auth/me/', {
      headers: { 'X-CSRFToken': csrf.csrf_token },
      data: { ui_language: 'en' },
    });
    await context.close();
  }
});

test('Saved language waits for reload in another tab and preference failures offer retry', async ({
  page,
  context,
}) => {
  await page.goto('/settings?tab=preferences');
  const other = await context.newPage();
  await other.goto('/settings?tab=preferences');
  await expect(other.getByRole('combobox', { name: 'Language', exact: true })).toHaveValue('en');
  await page.route('**/api/v1/auth/me/', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({
          status: 503,
          json: { detail: 'Editing paused', code: 'maintenance_read_only', errors: {} },
        })
      : route.continue(),
  );
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ar');
  const failure = page.getByRole('alert').filter({
    hasText: ar['Language changed in this tab. Your account preference was not saved. Try again.'],
  });
  await expect(failure).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.unroute('**/api/v1/auth/me/');
  await failure.getByRole('button', { name: ar['Try again'] }).click();
  await expect(page.getByText(ar['Language saved.'], { exact: true })).toBeVisible();
  const refreshed = other.waitForResponse((response) =>
    response.url().endsWith('/api/v1/auth/me/'),
  );
  await other.evaluate(() => window.dispatchEvent(new Event('choralation:session-refresh')));
  await refreshed;
  await expect(other.locator('html')).toHaveAttribute('lang', 'en');
  await other.reload();
  await expect(other.getByRole('combobox', { name: ar.Language, exact: true })).toHaveValue('ar');
  await other.getByRole('combobox', { name: ar.Language, exact: true }).selectOption('en');
  await expect(other.getByText('Language saved.', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Language', exact: true })).toHaveValue('en');
  await other.close();
});
