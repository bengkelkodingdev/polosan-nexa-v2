import { describe, test, before, after } from 'node:test';
import { launch } from '../browser.mjs';
import { checkMatrix, noRawColors } from './matrix.mjs';

const click = (selector) => `() => document.querySelector('${selector}').click()`;
const step = (n) => `async () => { DriverForm.openEdit('DRV-001'); await Promise.resolve(); document.querySelector('[data-step="${n}"]').click(); }`;
const VIEWS = {
  'dashboard-tertutup': { url: 'admin.html' },
  'dashboard-terbuka': { url: 'admin.html', ready: click('#dash-more') },
  'dashboard-pengemudi': { url: 'admin.html', ready: () => document.querySelectorAll('[role=tab]')[1].click() },
  'driver-daftar': { url: 'admin-driver.html' },
  'driver-kartu': { url: 'admin-driver.html', storage: { 'nexa-driver-view': 'cards' } },
  'driver-dipilih': { url: 'admin-driver.html', ready: click('[data-pick-page]') },
  'driver-detail': { url: 'admin-driver.html#DRV-002' },
  'driver-detail-kosong': { url: 'admin-driver.html#DRV-004', ready: () => document.querySelectorAll('[role=tab]')[3].click() },
  'driver-formulir-1': { url: 'admin-driver.html', ready: () => DriverForm.openAdd() },
  'driver-formulir-2': { url: 'admin-driver.html', ready: step(2) },
  'driver-formulir-3': { url: 'admin-driver.html', ready: step(3) },
  'driver-plotting': { url: 'admin-driver.html#DRV-005', ready: click('#driver-detail [data-act="plot"]') },
  'driver-verifikasi': { url: 'admin-driver.html', ready: () => { DriverForm.openQueue(); document.querySelector('[data-decide]').click(); } },
};

// Tampilannya tidak saling bergantung, jadi beberapa diperiksa sekaligus.
describe('dashboard dan driver', { concurrency: 4 }, () => {
  let b;
  before(async () => { b = await launch(); });
  after(() => b.close());
  for (const [name, view] of Object.entries(VIEWS)) test(`${name} di dua tema dan tiga lebar`, () => checkMatrix(b, { [name]: view }));
});

test('tidak ada kode warna langsung di halaman baru', () => noRawColors([
  'admin.html', 'admin-driver.html',
  ...['driver-data.js', 'driver-page.js', 'driver-form.js', 'driver.css', 'dashboard-data.js', 'dashboard-page.js', 'dashboard.css'].map((file) => `assets/admin/${file}`)]));
