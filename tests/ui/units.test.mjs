import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, cutOff, allText, fill, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-work-units.html';
const P = page('unit');
const D = 'dialog[open]';
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));

test('kartu angka, kolom, dan pencarian', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Unit Kerja'], ['Pool mobil dinas beserta penanggung jawabnya']]);
  assert.deepEqual(await P.stats(p), [['Total Unit Kerja', '5'], ['Total Unit Armada', '42'], ['Total Driver', '48']]);
  assert.deepEqual(await P.stats(p), old('units').stats);
  assert.deepEqual(await P.heads(p), ['Nama Pool', 'Penanggung Jawab', 'Jumlah Unit Armada', 'Jumlah Driver', 'Detail']);
  await P.search(p, 'por-0');
  assert.deepEqual(await P.names(p), ['Pool Operasional Regional 1', 'Pool Operasional Regional 2']);
  await P.search(p, 'dewi');
  assert.deepEqual(await P.names(p), ['Pool Transportasi VIP']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang, detail memakai label kolomnya', async () => {
  const p = await b.open(PAGE);
  for (const [id, texts] of Object.entries(old('units').rows)) assert.deepEqual(missing(texts, await P.all(p, id)), [], id);
  await P.open(p, 1);
  assert.deepEqual([await text(p, 'h1'), await p.eval(() => location.hash), await text(p, '#ui-crumbs')], [['Pool Kantor Pusat'], '#1', ['Admin / Unit Kerja / Pool Kantor Pusat']]);
  assert.deepEqual(await text(p, '#unit-detail .props > div'), ['Kode PLP-01', 'Penanggung Jawab Hendra Wijaya', 'Jumlah Unit Armada 14', 'Jumlah Driver 12']);
});

test('tambah dan edit', async () => {
  const p = await b.open(PAGE);
  await p.click('#unit-add');
  assert.deepEqual(missing(old('units').forms.tambah, await allText(p, D)), []);
  await fill(p, { name: 'Pool Baru', code: 'abc-1' });
  // Penanggung jawab wajib: formulir tetap terbuka dan isian itu yang dituju.
  await p.click(`${D} button`, 'Simpan');
  assert.deepEqual([await count(p, D), await p.eval(() => document.activeElement.name)], [1, 'pic']);
  await fill(p, { pic: 'Rina', fleet: '3', driver: '2' });
  await p.click(`${D} button`, 'Simpan');
  await closed(p);
  assert.deepEqual(await toast(p), ['Unit kerja berhasil ditambahkan']);
  assert.deepEqual(await P.stats(p), [['Total Unit Kerja', '6'], ['Total Unit Armada', '45'], ['Total Driver', '50']]);
  assert.deepEqual(await text(p, '#unit-rows tbody tr:last-child'), ['Pool Baru ABC-1 Rina 3 2']);
  await P.open(p, 1);
  await p.click('#unit-detail button', 'Edit');
  assert.deepEqual(missing(old('units').forms.edit, await allText(p, D)), []);
  await fill(p, { name: 'Pool Pusat', fleet: '-1' });
  await p.click(`${D} button`, 'Simpan');
  assert.deepEqual([await count(p, D), await p.eval(() => document.activeElement.name)], [1, 'fleet']);
  await fill(p, { fleet: '10' });
  await p.click(`${D} button`, 'Simpan');
  await closed(p);
  assert.deepEqual([await text(p, 'h1'), await toast(p)], [['Pool Pusat'], ['Unit kerja berhasil diperbarui']]);
  await p.click('#unit-detail [data-back]');
  assert.deepEqual((await P.stats(p))[1], ['Total Unit Armada', '41']);
  assert.deepEqual(p.errors, []);
});

test('Nama, Kode, dan Penanggung Jawab wajib', async () => {
  const p = await b.open(PAGE);
  for (const name of ['name', 'code', 'pic']) {
    await p.click('#unit-add');
    await fill(p, { name: 'A', code: 'B', pic: 'C', [name]: '  ' });
    await p.click(`${D} button`, 'Simpan');
    assert.deepEqual([await count(p, D), await p.eval(() => document.activeElement.name)], [1, name]);
    await p.click(`${D} button`, 'Batal');
    await closed(p);
  }
  assert.equal(await p.eval(() => UnitData.list().length), 5);
});

test('menghapus semua unit menyisakan pesan kosong dan angka 0', async () => {
  const p = await b.open(PAGE);
  await P.open(p, 3);
  await p.click('#unit-detail button', 'Hapus');
  assert.match((await text(p, D))[0], /^Hapus Unit Kerja\? Unit kerja "Pool Operasional Regional 2" akan dihapus\. Tindakan ini tidak dapat dibatalkan\./);
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual([await toast(p), (await P.names(p)).length], [['Unit kerja dihapus'], 4]);
  await p.click('thead .checkbox');
  await p.click('#unit-delete');
  assert.match((await text(p, D))[0], /^Hapus 4 unit kerja\? Pool Kantor Pusat, Pool Operasional Regional 1, Pool Transportasi VIP, Pool Bus Antar-Jemput\. Tindakan ini tidak dapat dibatalkan\./);
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual(await text(p, '#unit-rows'), ['Tidak ada unit kerja yang cocok.']);
  assert.deepEqual(await P.stats(p), [['Total Unit Kerja', '0'], ['Total Unit Armada', '0'], ['Total Driver', '0']]);
  assert.deepEqual(p.errors, []);
});

test('nama berisi HTML tampil sebagai tulisan', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { UnitData.update(1, { ...UnitData.get(1), name: 'A & <b>', code: '<i>c</i>', pic: '"Rina" <u>' }); UnitPage.start(); });
  assert.deepEqual((await text(p, '#unit-rows tbody tr'))[0], 'A & <b> <I>C</I> "Rina" <u> 14 12');
  await P.open(p, 1);
  assert.deepEqual([await text(p, 'h1'), await text(p, '#ui-crumbs')], [['A & <b>'], ['Admin / Unit Kerja / A & <b>']]);
  await p.click('#unit-detail button', 'Hapus');
  assert.match((await text(p, D))[0], /^Hapus Unit Kerja\? Unit kerja "A & <b>" akan dihapus\./);
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  await p.click('#unit-detail button', 'Edit');
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=pic]').value), '"Rina" <u>');
  assert.equal(await count(p, '#content u, #content i:not(.ui-crumb-sep), dialog u'), 0);
});

test('tata letak', async () => {
  const p = await b.open(PAGE);
  const near = (a, c, label) => assert.ok(Math.abs(a - c) <= 1, `${label}: ${a} dan ${c}`);
  for (const width of [1440, 1024, 375]) {
    await p.resize(width, 900);
    const [stats, table] = [await box(p, '.stats'), await box(p, '#unit-rows .panel')];
    near(stats.x, table.x, `kiri ${width}`);
    near(stats.right, table.right, `kanan ${width}`);
    assert.equal(await noSideScroll(p), true, String(width));
    assert.deepEqual(await cutOff(p), [], String(width));
  }
});
