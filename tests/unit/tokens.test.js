const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');

// Nama baris di tabel Warna pada rancangan -> variabel. Dua nama berarti selnya berisi dua warna.
const ROWS = {
  'Sidebar': ['sidebar'], 'Latar halaman': ['page'], 'Kartu': ['card'], 'Kepala kartu, keping info': ['head'],
  'Terpilih, hover': ['selected'], 'Garis': ['line'], 'Teks utama': ['ink'], 'Teks isi': ['body'], 'Teks redup': ['muted'],
  'Menu tidak aktif': ['nav'], 'Status siap': ['ok'], 'Status ada catatan': ['warn'], 'Status tidak siap': ['bad'],
  'Tombol utama, saat disorot': ['primary', 'primary-hover'], 'Tautan': ['link'], 'Tombol hapus': ['danger'], 'Penanda menu aktif': ['marker'],
};

function specColors() {
  const spec = read('docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md');
  const table = spec.split('### Warna')[1].split('### ')[0].split('\n').filter((l) => l.includes('`#'));
  const themes = { light: {}, dark: {} };
  for (const line of table) {
    const [, name, light, dark] = line.split('|').map((c) => c.trim());
    assert.ok(ROWS[name], `Baris warna "${name}" belum dipetakan`);
    ROWS[name].forEach((variable, i) => {
      themes.light[variable] = light.match(/#\w{6}/g)[i];
      themes.dark[variable] = dark.match(/#\w{6}/g)[i];
    });
  }
  assert.equal(table.length, Object.keys(ROWS).length);
  return themes;
}

function cssColors() {
  const css = read('assets/ui/tokens.css');
  const block = (selector) => {
    const start = css.indexOf(selector);
    assert.ok(start >= 0, `${selector} tidak ada di tokens.css`);
    const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
    return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#\w{6})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));
  };
  const light = block(':root');
  return { light, dark: { ...light, ...block('[data-theme="dark"]') } };
}

const luminance = (hex) => [1, 3, 5]
  .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('warna sama dengan tabel di rancangan', () => {
  const spec = specColors();
  const css = cssColors();
  for (const theme of ['light', 'dark']) {
    for (const [name, value] of Object.entries(spec[theme])) assert.equal(css[theme][name], value, `--${name} tema ${theme}`);
  }
});

test('kontras teks minimal 4,5:1', () => {
  const css = cssColors();
  for (const theme of ['light', 'dark']) {
    const c = css[theme];
    const pairs = ['ink', 'body', 'muted', 'ok', 'warn', 'bad', 'link'].flatMap((fg) => ['page', 'card', 'head'].map((bg) => [fg, bg]));
    pairs.push(['nav', 'sidebar'], ['ink', 'selected'], ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['on-primary', 'danger']);
    for (const [fg, bg] of pairs) {
      const ratio = contrast(c[fg], c[bg]);
      assert.ok(ratio >= 4.5, `${fg} di atas ${bg} tema ${theme}: ${ratio.toFixed(2)}`);
    }
  }
});

test('nama warna Tailwind menunjuk ke variabel yang ada', () => {
  const T = require('../../assets/ui/tailwind-tokens.js');
  const names = Object.keys(cssColors().light);
  for (const name of Object.values(ROWS).flat()) {
    assert.ok(names.includes(name));
    assert.equal(T.theme.extend.colors[name], `var(--${name})`);
  }
  assert.match(T.theme.extend.fontFamily.sans[0], /Plus Jakarta Sans/);
  assert.match(T.theme.extend.fontFamily.display[0], /Poppins/);
});
