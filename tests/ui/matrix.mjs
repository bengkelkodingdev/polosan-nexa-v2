// Pemeriksaan yang sama untuk semua halaman bergaya baru: dua tema, tiga lebar.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../browser.mjs';
import { count, noSideScroll, cutOff, lowContrast } from './page-helpers.mjs';

// Gambar tiap kombinasi untuk dilihat mata. Lokasinya bisa diganti lewat UJI_GAMBAR.
const SHOTS = process.env.UJI_GAMBAR || path.join(os.tmpdir(), 'nexa-uji-gambar');

// views: { nama: { url, storage?, ready? } }; ready dijalankan di halaman sebelum diperiksa
export async function checkMatrix(b, views) {
  for (const [name, view] of Object.entries(views)) {
    await Promise.all(['light', 'dark'].map(async (scheme) => {
      const p = await b.open(view.url, { scheme, storage: view.storage, webFonts: true });
      if (view.ready) await p.eval(view.ready);
      for (const width of [1440, 1024, 375]) {
        const label = `${name}-${scheme}-${width}`;
        await p.resize(width, width === 375 ? 812 : 900);
        await p.eval(() => Promise.all([document.fonts.ready, ...document.getAnimations().map((a) => a.finished.catch(() => {}))]).then(() => {}));
        assert.equal(await noSideScroll(p), true, label);
        assert.deepEqual(await cutOff(p), [], label);
        assert.equal(await count(p, 'select'), 0, label);
        assert.deepEqual(await lowContrast(p, 'body *'), [], label);
        await p.screenshot(path.join(SHOTS, `${label}.png`));
      }
      assert.deepEqual(p.errors, [], `${name} ${scheme}`);
      await p.close();
    }));
  }
}

export async function noRawColors(files) {
  for (const file of files) {
    const source = (await fs.readFile(path.join(ROOT, file), 'utf8')).replace(/const (WHEELS|PICTURES) = [^]*?\n  \};/, '');
    assert.doesNotMatch(source, /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=[;"'\s])|\brgba?\(/i, file);
    assert.doesNotMatch(source, /<select/i, file);
  }
}
