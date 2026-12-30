import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';

const PAGE = 'tests/ui/pages/theme.html';
let b;
before(async () => { b = await launch(); });
after(() => b.close());

const attr = async (options) => {
  const p = await b.open(PAGE, options);
  const value = await p.eval(() => window.temaDiHead);
  assert.deepEqual(p.errors, []);
  await p.close();
  return value;
};

test('tanpa pilihan tersimpan mengikuti perangkat', async () => {
  assert.equal(await attr({ scheme: 'dark' }), 'dark');
  assert.equal(await attr({ scheme: 'light' }), 'light');
});

test('pilihan tersimpan menang, nilai rusak diabaikan', async () => {
  assert.equal(await attr({ scheme: 'dark', storage: { 'nexa-theme': 'light' } }), 'light');
  assert.equal(await attr({ scheme: 'dark', storage: { 'nexa-theme': '{rusak' } }), 'dark');
});

test('penyimpanan diblokir: toggle tetap mengganti tema', async () => {
  const p = await b.open(PAGE, { scheme: 'light', blockStorage: true });
  assert.equal(await p.eval(() => NexaTheme.toggle()), 'dark');
  assert.equal(await p.eval(() => document.documentElement.dataset.theme), 'dark');
  assert.deepEqual(p.errors, []);
});

test('perubahan tema perangkat diikuti sampai ada pilihan', async () => {
  const p = await b.open(PAGE, { scheme: 'light' });
  await p.eval(() => { window.catatan = []; NexaTheme.onChange((mode) => window.catatan.push(mode)); });
  await p.scheme('dark');
  await p.until(() => NexaTheme.get() === 'dark');
  await p.eval(() => NexaTheme.set('light'));
  await p.scheme('light');
  await p.until(() => matchMedia('(prefers-color-scheme: light)').matches);
  await p.scheme('dark');
  await p.eval(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.equal(await p.eval(() => NexaTheme.get()), 'light');
  assert.deepEqual(await p.eval(() => window.catatan), ['dark', 'light']);
  await p.reload();
  assert.equal(await p.eval(() => window.temaDiHead), 'light');
});
