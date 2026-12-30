/* Ikon Lucide sebagai teks SVG, supaya bisa langsung ditulis di templat tanpa createIcons().
   Butuh assets/auditor/lucide.min.js dimuat lebih dulu. */
(function (root) {
  function NexaIcon(name) {
    var key = name.replace(/(^|-)(\w)/g, function (m, dash, c) { return c.toUpperCase(); });
    var nodes = root.lucide.icons[key];
    if (!nodes) throw new Error('Ikon Lucide tidak ada: ' + name);
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      nodes.map(function (node) {
        return '<' + node[0] + Object.keys(node[1]).map(function (k) { return ' ' + k + '="' + node[1][k] + '"'; }).join('') + '/>';
      }).join('') + '</svg>';
  }
  root.NexaIcon = NexaIcon;
})(window);
