import test, { before, after } from 'node:test';
import { launch } from '../browser.mjs';
import { checkMatrix, noRawColors } from './matrix.mjs';

const VIEWS = {
  'device-daftar': { url: 'admin-device.html' },
  'device-detail': { url: 'admin-device.html#TELTONIKA-FMB920-882190' },
  'device-formulir': { url: 'admin-device.html', ready: () => document.querySelector('#device-add').click() },
  'unit-daftar': { url: 'admin-work-units.html' },
  'unit-detail': { url: 'admin-work-units.html#1' },
  'unit-formulir': { url: 'admin-work-units.html', ready: () => document.querySelector('#unit-add').click() },
  'pengguna-daftar': { url: 'admin-users.html' },
  'pengguna-detail': { url: 'admin-users.html#1' },
  'pengguna-rbac': { url: 'admin-users.html#rbac' },
  'pengguna-formulir': { url: 'admin-users.html', ready: () => document.querySelector('#user-add').click() },
  'pengguna-izin': { url: 'admin-users.html#3', ready: () => document.querySelector('#user-detail [data-act="perms"]').click() },
};
let b;
before(async () => { b = await launch(); });
after(() => b.close());

for (const [name, view] of Object.entries(VIEWS)) test(`${name} di dua tema dan tiga lebar`, () => checkMatrix(b, { [name]: view }));

test('tidak ada kode warna langsung di halaman dan komponen baru', () => noRawColors([
  'admin-device.html', 'admin-work-units.html', 'admin-users.html',
  ...['device-data.js', 'device-page.js', 'unit-data.js', 'unit-page.js', 'user-data.js', 'user-page.js', 'user-form.js', 'user.css'].map((file) => `assets/admin/${file}`),
  ...['list.js', 'form.js', 'form.css', 'data-page.js', 'data-page.css'].map((file) => `assets/ui/${file}`)]));
