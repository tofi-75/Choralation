import { expect, test } from '@playwright/test';
import ar from '../../src/i18n/ar.json' with { type: 'json' };

test('Settings home, bilingual choir names, Arabic dates and liturgical Mass titles', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const suffix = process.env.E2E_USER_SUFFIX;
  await page.goto('/login');
  await page.getByLabel('Email or username').fill(`e2e-${suffix}-admin`);
  await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Masses', exact: true })).toBeVisible();
  const latin = `Bilingual choir ${suffix}-${info.project.name}`;
  const arabic = `جوقة الرجاء ${info.project.name}`;
  try {
    await page.goto('/choirs/new');
    await page.getByRole('textbox', { name: /Latin name/ }).fill(latin);
    await page.getByRole('textbox', { name: 'Arabic name (optional)' }).fill(arabic);
    const created = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/choirs/') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create choir', exact: true }).click();
    const choir = await (await created).json();
    await page.getByRole('button', { name: 'Close notification', exact: true }).click();
    await expect(page.getByRole('heading', { name: latin, exact: true })).toBeVisible();
    await page.goto('/settings');
    await expect(page.getByRole('navigation', { name: 'Personal', exact: true })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Administration', exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath('english-settings-home.png'), fullPage: true });
    if (info.project.name === 'desktop') {
      const originalViewport = page.viewportSize()!;
      for (const width of [768, 1024]) {
        await page.setViewportSize({ ...originalViewport, width });
        await expect(page.getByRole('link', { name: 'Preferences', exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
        await page.screenshot({
          path: info.outputPath(`english-settings-tablet-${width}.png`),
          fullPage: true,
        });
      }
      await page.setViewportSize(originalViewport);
    }
    await page.getByRole('link', { name: 'Account & security', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Account & security', exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel('Current password', { exact: true })).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath('english-settings-account.png'),
      fullPage: true,
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.getByRole('link', { name: 'Back to Settings' }).click();
    await page.getByRole('link', { name: 'Hymn categories', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Category type' })).toHaveValue('genres');
    const category = page.locator('.settings-row').first();
    await expect(category).toBeVisible();
    const more = category.locator('summary');
    await more.click();
    await category.getByRole('button', { name: 'Details', exact: true }).click();
    const details = page.getByRole('dialog', { name: 'Details', exact: true });
    await expect(details).toBeVisible();
    await details.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(more).toBeFocused();
    await page.screenshot({
      path: info.outputPath('english-settings-categories.png'),
      fullPage: true,
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.getByRole('button', { name: 'Reorder', exact: true }).click();
    await expect(category.getByRole('button', { name: /^Move .* down$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save order', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Discard order changes' }).click();
    await page.getByRole('link', { name: 'Back to Settings' }).click();
    await page.getByRole('link', { name: 'Preferences', exact: true }).click();
    await page.screenshot({
      path: info.outputPath('english-settings-preferences.png'),
      fullPage: true,
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ar');
    await expect(page.getByText(ar['Language saved.'], { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByRole('combobox', { name: ar['Active choir'] }).selectOption(String(choir.id));
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/settings?tab=preferences');
    await expect(
      page.getByRole('combobox', { name: ar['Active choir'] }).locator('option:checked'),
    ).toHaveText(arabic);
    await expect(
      page
        .getByRole('combobox', { name: ar['Default choir'] })
        .getByRole('option', { name: arabic, exact: true }),
    ).toHaveCount(1);
    const account = (await page.locator('.account-controls').boundingBox())!;
    if (info.project.name === 'desktop') {
      const sidebar = (await page.locator('.sidebar').boundingBox())!;
      const body = (await page.locator('.app-body').boundingBox())!;
      expect(sidebar.x).toBeGreaterThan(body.x);
      const choirPicker = (await page.locator('.choir-selector').boundingBox())!;
      expect(account.x).toBeLessThan(choirPicker.x);
    } else {
      expect(account.x).toBeLessThan((await page.locator('.mobile-navigation').boundingBox())!.x);
    }
    await page.getByRole('link', { name: ar['Back to Settings'] }).click();
    await page.screenshot({ path: info.outputPath('arabic-settings-home.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    if (info.project.name === 'desktop') {
      const originalViewport = page.viewportSize()!;
      for (const width of [768, 1024]) {
        await page.setViewportSize({ ...originalViewport, width });
        await expect(page.getByRole('link', { name: ar.Preferences, exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
        await page.screenshot({
          path: info.outputPath(`arabic-settings-tablet-${width}.png`),
          fullPage: true,
        });
      }
      await page.setViewportSize(originalViewport);
    }
    await page.getByRole('link', { name: ar['Account & security'], exact: true }).click();
    await expect(page.getByLabel(ar['Current password'], { exact: true })).toHaveCount(0);
    await page.locator('.password-section > summary').click();
    await page.getByLabel(ar['Current password'], { exact: true }).fill('not-submitted');
    await page.getByRole('button', { name: ar.Cancel, exact: true }).click();
    await page.locator('.password-section > summary').click();
    await expect(page.getByLabel(ar['Current password'], { exact: true })).toHaveValue('');
    await page.goto('/masses/new');
    await page.getByLabel(ar.Date, { exact: true }).fill('2027-03-07');
    await expect(page.locator('.liturgical-title-preview strong')).toHaveText('أحد شفاء المخلّع');
    await expect(page.locator('.mass-date-field .tiny')).toContainText('٧ آذار ٢٠٢٧');
    await page.getByRole('button', { name: ar.Next, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('أحد شفاء المخلّع');
    await expect(page.locator('.save-status')).toHaveText(ar.Saved);
    const massPath = new URL(page.url()).pathname;
    await page.getByRole('button', { name: ar['← Back to Mass details'] }).click();
    await page.getByLabel(ar.Date, { exact: true }).fill('2026-03-25');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('عيد بشارة مريم العذراء');
    await expect(page.locator('.save-status')).toHaveText(ar.Saved);
    await page.getByRole('textbox', { name: ar.Title, exact: true }).fill('Our choir anniversary');
    await expect(page.locator('.save-status')).toHaveText(ar.Saved);
    await page.goto('/settings?tab=preferences');
    await page.getByRole('combobox', { name: ar.Language, exact: true }).selectOption('en');
    await expect(page.getByText('Language saved.', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Active choir' }).locator('option:checked'),
    ).toHaveText(latin);
    await page.goto(massPath);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our choir anniversary');
    const faces = await page.evaluate(async () => {
      const loaded = await document.fonts.load('16px "Choralation Serto"', 'ܩܠܐ');
      return loaded.map((face) => ({ family: face.family, status: face.status }));
    });
    expect(faces).toContainEqual({ family: 'Choralation Serto', status: 'loaded' });
  } finally {
    const csrf = (await (await page.request.get('/api/v1/auth/csrf/')).json()).csrf_token;
    await page.request.patch('/api/v1/auth/me/', {
      headers: { 'X-CSRFToken': csrf },
      data: { ui_language: 'en' },
    });
  }
});
