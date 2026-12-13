import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

test('simple accounts register, email-login and change password without account mail', async ({
  page,
}, info) => {
  test.skip(process.env.E2E_SIMPLE_ACCOUNTS !== 'true', 'Run with simple account capabilities.');
  const suffix = process.env.E2E_USER_SUFFIX;
  const password = process.env.E2E_PASSWORD;
  if (!suffix || !password) throw new Error('Use the isolated browser launcher.');
  const username = `e2e-${suffix}-simple-${info.project.name}`;
  const email = `${username}@example.test`;
  const folder = resolve(process.env.EMAIL_FILE_PATH ?? '../.cache/e2e-emails');
  const before = existsSync(folder) ? readdirSync(folder).length : 0;
  await page.goto('/login');
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
  const switchToCreate = page.getByRole('link', { name: 'Create account', exact: true });
  const primary = (await signIn.boundingBox())!;
  const secondary = (await switchToCreate.boundingBox())!;
  expect(primary.width).toBe(secondary.width);
  expect(primary.height).toBe(secondary.height);
  expect(primary.y).toBeLessThan(secondary.y);
  await switchToCreate.focus();
  await expect(switchToCreate).toBeFocused();
  await expect(switchToCreate).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeFocused();
  const create = page.getByRole('button', { name: 'Create account', exact: true });
  const switchToSignIn = page.getByRole('link', { name: 'Sign in', exact: true });
  await expect(create).toHaveClass(/primary/);
  await expect(switchToSignIn).toHaveClass(/secondary/);
  const registrationPrimary = (await create.boundingBox())!;
  const registrationSecondary = (await switchToSignIn.boundingBox())!;
  expect(registrationPrimary.width).toBe(registrationSecondary.width);
  expect(registrationPrimary.height).toBe(registrationSecondary.height);
  expect(registrationPrimary.y).toBeLessThan(registrationSecondary.y);
  await switchToSignIn.click();
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeFocused();
  await switchToCreate.click();
  if (info.project.name === 'desktop') {
    const originalViewport = page.viewportSize()!;
    await page.setViewportSize({ ...originalViewport, width: 320 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect(create).toBeVisible();
    await expect(switchToSignIn).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('font-size');
    });
    await page.setViewportSize(originalViewport);
  }
  await page.getByLabel('Username', { exact: true }).fill(username);
  await expect(page.getByRole('status')).toContainText('Username is available.');
  const passwordField = page.getByLabel('Password', { exact: true });
  await passwordField.fill('weak');
  await expect(page.getByText('Weak', { exact: true })).toBeVisible();
  expect(
    await passwordField.evaluate((element) => (element as HTMLInputElement).checkValidity()),
  ).toBe(false);
  expect(await passwordField.evaluate((element) => getComputedStyle(element).fontWeight)).toBe(
    '400',
  );

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Masses', exact: true })).toBeVisible();
  await expect((await page.request.get('/api/v1/auth/me/')).json()).resolves.toMatchObject({
    username,
    role: 'User',
    email_verified: false,
    verification_required: false,
    can_create_choirs: false,
  });
  expect((await page.request.get('/api/v1/hymns/')).status()).toBe(200);
  for (const path of [
    '/verify-email#token=old-fictional-link',
    '/reset-password#token=old-fictional-link',
    '/forgot-password',
  ]) {
    await page.goto(path);
    await expect(
      page.getByText('For help accessing your account, contact', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Update password' })).toHaveCount(0);
    await expect((await page.request.get('/api/v1/auth/me/')).json()).resolves.toMatchObject({
      username,
    });
  }
  await page.goto('/dashboard');
  await page.locator('.account-trigger').click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Need help signing in? Contact support' }),
  ).toBeVisible();
  await page.getByLabel('Email or username').fill(email.toUpperCase());
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Masses', exact: true })).toBeVisible();
  await page.goto('/account');
  await page.locator('.password-section > summary').click();
  await page.getByLabel('Current password', { exact: true }).fill(password);
  await page.getByLabel('New password', { exact: true }).fill(password + 'New');
  await page.getByLabel('Confirm new password', { exact: true }).fill(password + 'New');
  let releasePassword!: () => void;
  const passwordGate = new Promise<void>((resolve) => {
    releasePassword = resolve;
  });
  await page.route('**/api/v1/auth/password/', async (route) => {
    await passwordGate;
    await route.continue();
  });
  const passwordRequest = page.waitForRequest(
    (request) => request.url().endsWith('/api/v1/auth/password/') && request.method() === 'POST',
  );
  try {
    await page.getByRole('button', { name: 'Update password' }).click();
    await passwordRequest;
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  } finally {
    releasePassword();
  }
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toContainText('Password updated');
  expect(existsSync(folder) ? readdirSync(folder).length : 0).toBe(before);
  await page.screenshot({ path: info.outputPath('simple-login.png'), fullPage: true });
});
