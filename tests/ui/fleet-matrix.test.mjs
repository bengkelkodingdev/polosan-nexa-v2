import test, { before, after } from 'node:test';
import { launch } from '../browser.mjs';
import { PAGE } from './fleet-helpers.mjs';
import { checkMatrix, noRawColors } from './matrix.mjs';

const VIEWS = {
  daftar: { url: PAGE },
  kartu: { url: PAGE, storage: { 'nexa-fleet-view': 'cards' } },
  detail: { url: `${PAGE}#B-7720-SDA` },
  formulir: { url: PAGE, ready: () => document.querySelector('#fleet-add').click() },
};
let b;
before(async () => { b = await launch(); });
after(() => b.close());

for (const [name, view] of Object.entries(VIEWS)) test(`${name} di dua tema dan tiga lebar`, () => checkMatrix(b, { [name]: view }));

test('tidak ada kode warna langsung di luar tokens.css dan ilustrasi', () => noRawColors([
  'admin-fleet.html', 'assets/admin/fleet-page.js', 'assets/admin/fleet-form.js', 'assets/admin/fleet.css', 'assets/ui/controls.js', 'assets/ui/controls.css', 'assets/ui/shell.js', 'assets/ui/shell.css']));
