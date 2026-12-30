import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from '../browser.mjs';
import { FIXTURE, NEW_PAGES, otherPages, readErrors } from '../other-pages.mjs';

test('halaman lain belum memuat gaya baru', async () => {
  for (const name of await otherPages()) {
    assert.doesNotMatch(await fs.readFile(path.join(ROOT, name), 'utf8'), /assets\/(ui|admin)\//, name);
  }
});

test('halaman lain tidak punya error baru', async () => {
  const before = JSON.parse(await fs.readFile(FIXTURE, 'utf8'));
  const now = await readErrors();
  // Acuannya tetap memuat halaman yang sejak itu bergaya baru.
  assert.deepEqual(Object.keys(now), Object.keys(before).filter((name) => !NEW_PAGES.includes(name)));
  for (const [name, errors] of Object.entries(now)) assert.deepEqual(errors.filter((e) => !before[name].includes(e)), [], name);
});
