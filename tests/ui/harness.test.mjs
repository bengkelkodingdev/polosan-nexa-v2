import test from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';

test('membuka halaman dan membaca isinya', async (t) => {
  const b = await launch();
  t.after(() => b.close());
  const p = await b.open('admin-fleet.html');
  assert.equal(await p.eval(() => document.querySelectorAll('#fleet-rows tbody tr').length), 10);
  assert.deepEqual(p.errors, []);
});

test('error halaman tercatat', async (t) => {
  const b = await launch();
  t.after(() => b.close());
  const p = await b.open('admin-fleet.html');
  await p.eval(() => {
    setTimeout(() => { throw new Error('uji'); }, 0);
    return new Promise((r) => setTimeout(r, 50));
  });
  assert.match(p.errors.join(), /uji/);
});
