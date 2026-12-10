/** Real app layouts with the iPhone stylesheet enabled/disabled; OS blur needs a device. */
import { expect } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { test } from './reader-fixtures';
import { selectInitialChoir } from './choir-context';

type Auth = Awaited<ReturnType<BrowserContext['storageState']>>;
const iphoneUA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const ipadUA =
  'Mozilla/5.0 (iPad; CPU OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const macUA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/27.0 Safari/605.1.15';
const cases = [
  {
    name: 'iPhone Safari',
    userAgent: iphoneUA,
    installed: false,
    width: 390,
    height: 844,
    touch: true,
    pdf: true,
  },
  {
    name: 'iPhone Chrome',
    userAgent: iphoneUA + ' CriOS/150',
    installed: false,
    width: 390,
    height: 844,
    touch: true,
  },
  {
    name: 'Android Chrome',
    userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel) Mobile',
    installed: false,
    width: 412,
    height: 915,
    touch: true,
  },
  {
    name: 'Android installed',
    userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel) Mobile',
    installed: true,
    width: 412,
    height: 915,
    touch: true,
  },
  {
    name: 'PC browser',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    installed: false,
    width: 1280,
    height: 900,
    touch: false,
    pdf: true,
  },
  {
    name: 'PC installed',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    installed: true,
    width: 1280,
    height: 900,
    touch: false,
  },
  {
    name: 'Mac browser',
    userAgent: macUA,
    installed: false,
    width: 1280,
    height: 900,
    touch: false,
  },
  {
    name: 'Mac installed',
    userAgent: macUA,
    installed: true,
    width: 1280,
    height: 900,
    touch: false,
  },
  {
    name: 'iPad browser',
    userAgent: ipadUA,
    installed: false,
    width: 820,
    height: 1180,
    touch: true,
  },
  {
    name: 'iPad installed',
    userAgent: ipadUA,
    installed: true,
    width: 820,
    height: 1180,
    touch: true,
    pdf: true,
  },
  {
    name: 'iPad desktop mode installed',
    userAgent: macUA + ' Mobile/15E148',
    installed: true,
    width: 1024,
    height: 1366,
    touch: true,
  },
  {
    name: 'Android tablet installed',
    userAgent: 'Mozilla/5.0 (Linux; Android 16; Tablet)',
    installed: true,
    width: 800,
    height: 1280,
    touch: true,
  },
];
async function contextFor(browser: Browser, storageState: Auth, device: (typeof cases)[number]) {
  const context = await browser.newContext({
    storageState,
    userAgent: device.userAgent,
    viewport: { width: device.width, height: device.height },
    hasTouch: device.touch,
    isMobile: device.touch,
  });
  await context.addInitScript((installed) => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => installed });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      original(query === '(display-mode: standalone)' ? (installed ? 'all' : 'not all') : query);
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: () => Promise.reject(new Error('Use dialog fallback in this layout test')),
    });
  }, device.installed);
  return context;
}
async function setSheet(page: Page, disabled: boolean) {
  await page.locator('link[href="/assets/iphone-home-screen.css"]').evaluate((element, off) => {
    (element as HTMLLinkElement).disabled = off;
  }, disabled);
  await page.evaluate(() => new Promise(requestAnimationFrame));
}
async function geometry(page: Page) {
  return page
    .locator('.topbar, #main-content, .sidebar, .mobile-navigation, .account-controls')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const r = element.getBoundingClientRect();
        const s = getComputedStyle(element);
        return {
          name: element.className,
          x: r.x,
          y: r.y,
          width: r.width,
          position: s.position,
          padding: s.padding,
          display: s.display,
          background: s.backgroundColor,
        };
      }),
    );
}

test('iPhone fix leaves browser PC and tablet rendering unchanged', async ({
  browser,
  readerState,
  materials,
}, info) => {
  test.setTimeout(120000);
  for (const device of cases)
    await test.step(device.name, async () => {
      const context = await contextFor(browser, readerState, device);
      try {
        const page = await context.newPage();
        await page.goto('/dashboard');
        await selectInitialChoir(page);
        await expect(page.getByRole('heading', { name: 'Masses', exact: true })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).not.toHaveAttribute('data-iphone-home-screen');
        await expect(page.locator('.ios-status-bar-surface')).toBeHidden();
        // Every override must be guarded, including declarations inside media rules.
        const scoped = await page.evaluate(() => {
          const sheet = (
            document.querySelector('link[href="/assets/iphone-home-screen.css"]') as HTMLLinkElement
          ).sheet!;
          const check = (rules: CSSRuleList): boolean =>
            Array.from(rules).every((rule) => {
              if (rule instanceof CSSStyleRule)
                return rule.selectorText
                  .split(',')
                  .every((selector) => selector.trim().startsWith('html[data-iphone-home-screen]'));
              return 'cssRules' in rule && check((rule as CSSGroupingRule).cssRules);
            });
          return check(sheet.cssRules);
        });
        expect(scoped).toBe(true);
        const before = await geometry(page);
        await setSheet(page, true);
        expect(await geometry(page)).toEqual(before);
        await setSheet(page, false);
        if (device.pdf) {
          await page.goto('/hymns/' + materials.pdf.id);
          await expect(page.locator('.pdf-viewport')).toHaveAttribute('aria-busy', 'false');
          await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
          const dialog = page.getByRole('dialog', {
            name: materials.pdf.title + ' · PDF',
            exact: true,
          });
          await expect(dialog.locator('.pdf-viewport')).toHaveAttribute('aria-busy', 'false');
          await expect(dialog.locator('.iphone-pdf-header')).toHaveCount(0);
          // Keep the auto-hiding toolbar visible through both screenshots.
          await dialog.getByRole('button', { name: 'Zoom in', exact: true }).focus();
          await page.keyboard.press('Tab');
          const box = await dialog.locator('.pdf-viewport').boundingBox();
          const screenshot = await page.screenshot({ animations: 'disabled', caret: 'hide' });
          await setSheet(page, true);
          expect(await dialog.locator('.pdf-viewport').boundingBox()).toEqual(box);
          expect(
            (await page.screenshot({ animations: 'disabled', caret: 'hide' })).equals(screenshot),
          ).toBe(true);
          await page.screenshot({
            path: info.outputPath(device.name.replaceAll(' ', '-') + '.png'),
          });
        }
      } finally {
        await context.close();
      }
    });
});

test('installed iPhone paints a solid header and reserves safe areas once in pages and readers', async ({
  browser,
  readerState,
  materials,
}, info) => {
  test.setTimeout(90000);
  const context = await contextFor(browser, readerState, { ...cases[0], installed: true });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 59, bottom: 34, left: 0, right: 0 },
    });
    await page.goto('/dashboard');
    await selectInitialChoir(page);
    await page.goto('/hymns/' + materials.pdf.id);
    await expect(page.locator('html')).toHaveAttribute('data-iphone-home-screen');
    const header = page.locator('.topbar');
    await expect(header).toHaveCSS('position', 'sticky');
    await expect(header).toHaveCSS('background-color', 'rgb(255, 253, 249)');
    await expect(page.locator('#root')).toHaveCSS('padding-top', '0px');
    await expect(header).toHaveCSS('padding-top', '67px');
    expect((await header.boundingBox())!.y).toBe(0);
    expect((await page.locator('#main-content').boundingBox())!.y).toBeCloseTo(
      (await header.boundingBox())!.height,
      1,
    );
    await page.evaluate(() => window.scrollTo(0, 200));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    expect((await header.boundingBox())!.y).toBe(0);
    await page.screenshot({ path: info.outputPath('installed-iPhone-header.png') });
    const response = await page.request.post('/api/v1/masses/', {
      headers: materials.headers,
      data: {
        date: '2099-10-12',
        title: 'iPhone safe area ' + info.project.name,
        liturgical_season_id: materials.payload.season_ids[0],
        notes: null,
      },
    });
    expect(response.status()).toBe(201);
    const mass = await response.json();
    const program = await page.request.put('/api/v1/masses/' + mass.id + '/program/', {
      headers: { ...materials.headers, 'X-Expected-Mass-Revision': String(mass.revision) },
      data: {
        selections: [
          {
            hymn_id: materials.pdf.id,
            placement_id: materials.payload.placement_ids[0],
            position: 0,
            notes: null,
          },
        ],
      },
    });
    expect(program.status()).toBe(200);
    const finalized = await page.request.post('/api/v1/masses/' + mass.id + '/finalize/', {
      headers: {
        ...materials.headers,
        'X-Expected-Mass-Revision': String((await program.json()).revision),
      },
      data: {},
    });
    expect(finalized.status()).toBe(200);
    await page.goto('/masses/' + mass.id);
    await page.getByRole('button', { name: 'Focus mode', exact: true }).click();
    const focus = page.getByRole('dialog', { name: 'Focus mode', exact: true });
    await expect(focus.locator('.pdf-viewport')).toHaveAttribute('aria-busy', 'false');
    await expect(focus.locator('.focus-header')).toHaveCSS('padding-top', '63px');
    const focusHeader = (await focus.locator('.focus-header').boundingBox())!;
    expect(focusHeader.y).toBe(0);
    expect((await focus.locator('.focus-reading').boundingBox())!.y).toBeCloseTo(
      focusHeader.height,
      1,
    );
    await focus.getByRole('button', { name: 'Fullscreen', exact: true }).click();
    const pdf = page.getByRole('dialog', { name: materials.pdf.title + ' · PDF', exact: true });
    await expect(pdf.locator('.pdf-viewport')).toHaveAttribute('aria-busy', 'false');
    await expect(pdf.locator('.iphone-pdf-header')).toHaveCSS('height', '103px');
    expect((await pdf.locator('.pdf-viewport').boundingBox())!.y).toBe(103);
    await page.screenshot({ path: info.outputPath('installed-iPhone-PDF.png') });
    await page.setViewportSize({ width: 844, height: 390 });
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, bottom: 21, left: 59, right: 59 },
    });
    await expect(pdf.locator('.iphone-pdf-header')).toHaveCSS('height', '44px');
    expect((await pdf.locator('.iphone-pdf-header').boundingBox())!.width).toBe(844);
    expect((await pdf.locator('.pdf-viewport').boundingBox())!.x).toBe(59);
    expect((await pdf.locator('.pdf-viewport').boundingBox())!.y).toBe(44);
    await pdf.getByRole('button', { name: 'Close reader', exact: true }).click();
    await expect(pdf).toHaveCount(0);
    await focus.getByRole('button', { name: 'Exit focus mode', exact: true }).click();
    await expect(focus).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('installed-iPhone-landscape.png') });
    await cdp.detach();
  } finally {
    await context.close();
  }
});
