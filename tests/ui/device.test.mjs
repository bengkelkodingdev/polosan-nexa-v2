import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-device.html';
const P = page('device');
const D = 'dialog[open]';
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const value = (p, name) => p.eval((n) => document.querySelector(`dialog[open] [name="${n}"]`).value, name);

test('kolom, filter, dan pencarian', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Device'], ['Perangkat GPS dan telemetri di setiap armada']]);
  assert.deepEqual(await P.heads(p), ['Device', 'Status', 'Armada Terpasang', 'Provider', 'Terakhir Aktif', 'Detail']);
  assert.deepEqual(await P.names(p), Object.keys(old('device').rows));
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#filter-status [role=option]')].map((n) => n.textContent.trim())), old('device').filters.status);
  await P.pick(p, 'status', 'Active');
  assert.deepEqual(await P.names(p), ['TELTONIKA-FMB920-882190', 'CONCOX-WETRACK2-441203']);
  await P.pick(p, 'status', 'Semua Status');
  await P.search(p, '1c3389bb77');
  assert.deepEqual(await P.names(p), ['QUECLINK-GV300-992381']);
  await P.search(p, 'mar 2025');
  assert.deepEqual(await P.names(p), ['CONCOX-WETRACK2-441203']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  for (const [serial, texts] of Object.entries(old('device').rows)) assert.deepEqual(missing(texts, await P.all(p, serial)), [], serial);
});

test('label, pilihan, dan keterangan formulir sama', async () => {
  const p = await b.open(PAGE);
  await p.click('#device-add');
  assert.deepEqual(missing(old('device').forms.tambah, await allText(p, D)), []);
  assert.equal(await p.eval(() => document.activeElement.name), 'model');
  assert.deepEqual([await value(p, 'model'), await p.eval(() => ['provider', 'fleet', 'status'].map((k) => document.querySelector(`#form-${k} .dropdown-button`).textContent.trim()))],
    ['Teltonika FMB920', ['Telkomsel', 'Belum dipasang (stok)', 'Active']]);
  assert.match(await value(p, 'installed'), /^\d{4}-\d\d-\d\d$/);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=api]').readOnly), true);
  await p.key('Escape');
  await closed(p);
  await P.open(p, 'CONCOX-WETRACK2-441203');
  await p.click('#device-detail button', 'Edit');
  assert.deepEqual(missing(old('device').forms.edit, await allText(p, D)), []);
  assert.deepEqual([await value(p, 'serial'), await value(p, 'installed'), await value(p, 'api')], ['CONCOX-WETRACK2-441203', '2025-03-04', 'key_live_4b7721cc09']);
});

test('serial mengikuti model saat menambah, tidak saat mengedit', async () => {
  const p = await b.open(PAGE);
  await p.click('#device-add');
  const first = await value(p, 'serial');
  assert.match(first, /^TELTONIKA-FMB920-\d{6}$/);
  await fill(p, { model: 'Ruptela Eco4' });
  assert.equal(await value(p, 'serial'), `RUPTELA-ECO4-${first.slice(-6)}`);
  await p.click(`${D} button`, 'Generate Ulang');
  assert.match(await value(p, 'serial'), /^RUPTELA-ECO4-\d{6}$/);
  assert.notEqual((await value(p, 'serial')).slice(-6), first.slice(-6));
  const serial = await value(p, 'serial');
  await choose(p, 'fleet', 'Toyota Hiace (B 5521 NNO)');
  await p.click(`${D} button`, 'Simpan Device');
  await closed(p);
  assert.deepEqual(await toast(p), [`Device "${serial}" berhasil ditambahkan!`]);
  assert.equal((await P.names(p))[0], serial);
  assert.match((await text(p, P.row(serial)))[0], /Ruptela Eco4 Active Toyota Hiace \(B 5521 NNO\) Telkomsel Baru saja$/);
  await P.open(p, serial);
  await p.click('#device-detail button', 'Edit');
  await fill(p, { model: 'Lain' });
  assert.equal(await value(p, 'serial'), serial);
  await p.click(`${D} button`, 'Simpan Device');
  await closed(p);
  assert.deepEqual(await toast(p), [`Device "${serial}" berhasil diperbarui!`]);
  assert.deepEqual(await text(p, '#device-detail .panel h2'), ['Lain']);
  assert.deepEqual(p.errors, []);
});

test('serial ganda ditolak dan formulir tetap terbuka', async () => {
  const p = await b.open(PAGE);
  await p.click('#device-add');
  await fill(p, { serial: 'concox-wetrack2-441203' });
  await p.click(`${D} button`, 'Simpan Device');
  assert.deepEqual(await text(p, `${D} .form-error`), ['Serial number sudah terdaftar.']);
  assert.equal(await p.eval(() => document.activeElement.name), 'serial');
  assert.equal(await p.eval(() => DeviceData.list().length), 4);
});

test('salin API Key', async () => {
  const p = await b.open(`${PAGE}#QUECLINK-GV300-992381`);
  // Papan klip sungguhan milik komputer ini tidak boleh tertimpa oleh uji.
  await p.eval(() => { navigator.clipboard.writeText = async (value) => { window.copied = value; }; });
  const icon = () => p.eval(() => document.querySelector('[aria-label="Salin API Key"]').innerHTML);
  const before = await icon();
  await p.click('[aria-label="Salin API Key"]');
  assert.equal(await p.eval(() => window.copied), 'key_live_1c3389bb77');
  const check = await icon();
  assert.notEqual(check, before);
  assert.equal(check, await p.eval(() => { const n = document.createElement('i'); n.innerHTML = NexaUI.icon('check'); return n.innerHTML; }));
  await p.eval(() => new Promise((r) => setTimeout(r, 1000)));
  assert.equal(await icon(), check);
  await p.eval(() => new Promise((r) => setTimeout(r, 700)));
  assert.equal(await icon(), before);
});

test('hapus dua sekaligus dan dari detail', async () => {
  const p = await b.open(PAGE);
  const target = ['TELTONIKA-FMB920-882190', 'QUECLINK-GV300-992381'];
  for (const serial of target) await p.click(`${P.row(serial)} .checkbox`);
  await p.click('#device-delete');
  assert.match((await text(p, D))[0], new RegExp(`^Hapus 2 device\\? ${target.join(', ')}\\. Apakah Anda yakin ingin menghapus perangkat ini dari database sistem\\?`));
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual(await P.names(p), ['CONCOX-WETRACK2-441203', 'TELTONIKA-FMB920-110294']);
  assert.deepEqual(await toast(p), ['Device berhasil dihapus!']);
  await P.open(p, 'CONCOX-WETRACK2-441203');
  await p.click('#device-detail button', 'Hapus');
  assert.match((await text(p, D))[0], /^Hapus CONCOX-WETRACK2-441203\? Apakah Anda yakin/);
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual(await P.names(p), ['TELTONIKA-FMB920-110294']);
});

test('model berisi HTML tampil sebagai tulisan', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { DeviceData.update('CONCOX-WETRACK2-441203', { ...DeviceData.get('CONCOX-WETRACK2-441203'), serial: 'A&B "1" <i>', model: '<b>x</b>', fleet: '<u>y</u>' }); DevicePage.start(); });
  assert.match((await text(p, '#device-rows tbody tr'))[1], /^A&B "1" <i> <b>x<\/b> Active <u>y<\/u>/);
  await p.click('#device-rows tbody tr:nth-child(2) .row-name');
  await p.until(() => document.querySelector('#device-detail h1'));
  assert.deepEqual([await text(p, 'h1'), await text(p, '#device-detail .panel h2'), await text(p, '#ui-crumbs')], [['A&B "1" <i>'], ['<b>x</b>'], ['Admin / Device / A&B "1" <i>']]);
  await p.click('#device-detail button', 'Hapus');
  assert.match((await text(p, D))[0], /^Hapus A&B "1" <i>\?/);
  assert.equal(await count(p, '#content i:not(.ui-crumb-sep), #content u, dialog i'), 0);
});

test('tata letak detail dan ponsel', async () => {
  const p = await b.open(`${PAGE}#TELTONIKA-FMB920-882190`);
  const columns = () => p.eval(() => new Set([...document.querySelectorAll('.props > div')].map((n) => Math.round(n.getBoundingClientRect().x))).size);
  assert.equal(await columns(), 2);
  const [head, panel] = [await box(p, '#device-detail .page-head'), await box(p, '#device-detail .panel')];
  assert.ok(Math.abs(head.right - panel.right) <= 1);
  // Dua yang pertama tidak bergaris atas, jadi 1px lebih pendek.
  const heights = await p.eval(() => [...document.querySelectorAll('.props > div')].map((n) => Math.round(n.getBoundingClientRect().height)));
  assert.equal(new Set(heights.slice(2)).size, 1, `tinggi baris ${heights}`);
  // Di 1024px armada di kolom sebelahnya dua baris; API Key tetap segaris dengan labelnya.
  await p.resize(1024, 900);
  const key = await p.eval(() => { const [label, data] = document.querySelectorAll('.props > div')[2].children; const top = (n) => { const r = document.createRange(); r.selectNodeContents(n.firstChild); return r.getBoundingClientRect().top; }; return [top(label), top(data)]; });
  assert.ok(Math.abs(key[0] - key[1]) <= 1, `label ${key[0]}, API Key ${key[1]}`);
  await p.resize(375, 812);
  assert.equal(await columns(), 1);
  assert.equal(await noSideScroll(p), true);
  // Sidebar masih bergeser keluar sesaat sesudah lebarnya berubah.
  await p.until(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility === 'hidden');
  await p.click('#ui-crumbs a.ui-crumb-parent');
  assert.equal(await noSideScroll(p), true);
  assert.deepEqual((await text(p, '#device-rows thead th')).filter(Boolean), ['Device', 'Status']);
  // Tanpa pilihan tampilan di kanannya, kotak cari selebar tabel.
  const [find, table] = [await box(p, '.search'), await box(p, '#device-rows .panel')];
  assert.ok(Math.abs(find.x - table.x) <= 1 && Math.abs(find.right - table.right) <= 1, `cari ${find.right}, tabel ${table.right}`);
});
