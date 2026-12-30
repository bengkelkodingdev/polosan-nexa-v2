import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launch, ROOT } from '../browser.mjs';
import { PAGE, count, noSideScroll, lowContrast } from './fleet-helpers.mjs';

// Gambar tiap kombinasi untuk dilihat mata. Lokasinya bisa diganti lewat UJI_GAMBAR.
const SHOTS = process.env.UJI_GAMBAR || path.join(os.tmpdir(), 'nexa-uji-gambar');
const VIEWS = {
  daftar: { url: PAGE },
  kartu: { url: PAGE, storage: { 'nexa-fleet-view': 'cards' } },
  detail: { url: `${PAGE}#B-7720-SDA` },
  formulir: { url: PAGE, ready: () => document.querySelector('#fleet-add').click() },
};
let b;
before(async () => { b = await launch(); });
after(() => b.close());

for (const [name, view] of Object.entries(VIEWS)) {
  test(`${name} di dua tema dan tiga lebar`, async () => {
    await Promise.all(['light', 'dark'].map(async (scheme) => {
      const p = await b.open(view.url, { scheme, storage: view.storage, webFonts: true });
      if (view.ready) await p.eval(view.ready);
      for (const width of [1440, 1024, 375]) {
        const label = `${name}-${scheme}-${width}`;
        await p.resize(width, width === 375 ? 812 : 900);
        await p.eval(() => Promise.all([document.fonts.ready, ...document.getAnimations().map((a) => a.finished.catch(() => {}))]).then(() => {}));
        assert.equal(await noSideScroll(p), true, label);
        assert.equal(await count(p, 'select'), 0, label);
        assert.deepEqual(await lowContrast(p, 'body *'), [], label);
        await p.screenshot(path.join(SHOTS, `${label}.png`));
      }
      assert.deepEqual(p.errors, [], `${name} ${scheme}`);
      await p.close();
    }));
  });
}

test('tidak ada kode warna langsung di luar tokens.css dan ilustrasi', async () => {
  const files = ['admin-fleet.html', 'assets/admin/fleet-page.js', 'assets/admin/fleet-form.js', 'assets/admin/fleet.css', 'assets/ui/controls.js', 'assets/ui/controls.css', 'assets/ui/shell.js', 'assets/ui/shell.css'];
  for (const file of files) {
    const source = (await fs.readFile(path.join(ROOT, file), 'utf8')).replace(/const WHEELS = [^]*?\n  \};/, '');
    assert.doesNotMatch(source, /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=[;"'\s])|\brgba?\(/i, file);
    assert.doesNotMatch(source, /<select/i, file);
  }
});
