/* Run before first paint. Never infer an iPhone from viewport size or touch alone. */
(function () {
  var root = document.documentElement;
  var nav = window.navigator;
  var iphone = /\biPhone\b/.test(nav.userAgent) && !/\biPad\b/.test(nav.userAgent);
  if (!iphone) {
    root.removeAttribute('data-iphone-home-screen');
    return;
  }
  var mode = window.matchMedia('(display-mode: standalone)');
  function update() {
    var enabled = nav.standalone === true || mode.matches;
    var previous = root.hasAttribute('data-iphone-home-screen');
    root.toggleAttribute('data-iphone-home-screen', enabled);
    if (enabled !== previous) window.dispatchEvent(new window.Event('iphone-home-screen-change'));
  }
  update();
  if (mode.addEventListener) mode.addEventListener('change', update);
  else mode.addListener(update);
  window.addEventListener('pageshow', update);
})();
