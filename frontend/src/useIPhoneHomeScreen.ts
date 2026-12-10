import { useSyncExternalStore } from 'react';

function subscribe(changed: () => void) {
  window.addEventListener('iphone-home-screen-change', changed);
  return () => window.removeEventListener('iphone-home-screen-change', changed);
}
function installedIPhone() {
  return document.documentElement.hasAttribute('data-iphone-home-screen');
}
/** The early boot script owns this flag; browsers and tablets never enable it. */
export function useIPhoneHomeScreen() {
  return useSyncExternalStore(subscribe, installedIPhone, () => false);
}
