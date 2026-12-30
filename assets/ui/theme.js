/* Tema terang/gelap. Muat di <head> tanpa defer supaya warnanya terpasang sebelum halaman tampil.
   Mengikuti perangkat sampai user memilih sendiri. */
(function (root) {
  var KEY = 'nexa-theme';
  var html = document.documentElement;
  var device = root.matchMedia('(prefers-color-scheme: dark)');
  var listeners = [];
  var chosen = null;

  function valid(mode) { return mode === 'light' || mode === 'dark' ? mode : null; }
  function apply(mode) {
    if (html.dataset.theme === mode) return;
    html.dataset.theme = mode;
    listeners.forEach(function (fn) { fn(mode); });
  }
  function fromDevice() { return device.matches ? 'dark' : 'light'; }

  try { chosen = valid(localStorage.getItem(KEY)); } catch (e) { /* penyimpanan diblokir: ikut perangkat */ }
  apply(chosen || fromDevice());
  device.addEventListener('change', function () { if (!chosen) apply(fromDevice()); });

  root.NexaTheme = {
    get: function () { return html.dataset.theme; },
    set: function (mode) {
      if (!valid(mode)) return;
      chosen = mode;
      try { localStorage.setItem(KEY, mode); } catch (e) { /* berlaku sampai halaman ditutup */ }
      apply(mode);
    },
    toggle: function () {
      root.NexaTheme.set(html.dataset.theme === 'dark' ? 'light' : 'dark');
      return html.dataset.theme;
    },
    onChange: function (fn) { listeners.push(fn); },
  };
})(window);
