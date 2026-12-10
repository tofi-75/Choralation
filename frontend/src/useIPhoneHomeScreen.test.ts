import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

import script from '../public/assets/iphone-home-screen.js?raw';

const iphone =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
function boot(userAgent: string, standalone: boolean | undefined, installed: boolean) {
  const root = document.implementation.createHTMLDocument().documentElement;
  const mode = Object.assign(new EventTarget(), { matches: installed });
  const window = {
    Event,
    navigator: { userAgent, standalone },
    matchMedia: vi.fn(() => mode),
    addEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
  runInNewContext(script, { document: { documentElement: root }, window, Event });
  return { root, mode, window };
}
it.each([
  ['iPhone Safari tab', iphone, false, false],
  ['iPhone Chrome tab', iphone + ' CriOS/150', false, false],
  ['Android installed app', 'Mozilla/5.0 (Linux; Android 16; Pixel) Mobile', undefined, true],
  ['Android tablet installed app', 'Mozilla/5.0 (Linux; Android 16; Tablet)', undefined, true],
  ['iPad installed app', 'Mozilla/5.0 (iPad; CPU OS 27_0 like Mac OS X)', true, true],
  [
    'iPad desktop mode',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/27.0 Mobile/15E148 Safari/604.1',
    true,
    true,
  ],
  ['Mac installed app', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)', undefined, true],
  ['PC installed app', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', undefined, true],
])('leaves %s outside the iPhone fix', (_name, userAgent, standalone, installed) => {
  const { root } = boot(userAgent, standalone, installed);
  expect(root.hasAttribute('data-iphone-home-screen')).toBe(false);
});
it.each([
  [true, false],
  [undefined, true],
])('enables only a positively identified installed iPhone', (standalone, installed) => {
  expect(boot(iphone, standalone, installed).root.hasAttribute('data-iphone-home-screen')).toBe(
    true,
  );
});
it('removes the flag when display mode changes and notifies the PDF header subscriber', () => {
  const { root, mode, window } = boot(iphone, false, true);
  expect(root.hasAttribute('data-iphone-home-screen')).toBe(true);
  mode.matches = false;
  mode.dispatchEvent(new Event('change'));
  expect(root.hasAttribute('data-iphone-home-screen')).toBe(false);
  expect(window.dispatchEvent).toHaveBeenCalledTimes(2);
});
