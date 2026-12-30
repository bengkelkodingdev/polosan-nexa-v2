/* Nama warna dan huruf Tailwind yang menunjuk ke variabel di tokens.css.
   Muat sesudah CDN Tailwind. Halaman ber-CSS hasil kompilasi memakainya lewat require(). */
(function (root) {
  var NAMES = ['sidebar', 'page', 'card', 'head', 'selected', 'line', 'ink', 'body', 'muted', 'nav',
    'ok', 'warn', 'bad', 'primary', 'primary-hover', 'on-primary', 'link', 'danger', 'marker'];
  var colors = {};
  NAMES.forEach(function (name) { colors[name] = 'var(--' + name + ')'; });

  var config = {
    theme: {
      extend: {
        colors: colors,
        fontFamily: { sans: ['"Plus Jakarta Sans"', 'sans-serif'], display: ['Poppins', '"Plus Jakarta Sans"', 'sans-serif'] },
      },
    },
  };

  if (root.tailwind) root.tailwind.config = config;
  if (typeof module !== 'undefined') module.exports = config;
})(typeof window !== 'undefined' ? window : globalThis);
