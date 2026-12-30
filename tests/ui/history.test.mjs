import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, noSideScroll, cutOff, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-maintenance-history.html';
const P = page('history');
const hash = (p) => p.eval(() => location.hash);
// Jumlah bukti servis tidak lagi di tabel; notanya dan tiap fotonya ada di detail.
const MAP = { 'Siap Jalan': 'Siap' };
const SERVICE_MAP = { ...MAP, '3 bukti': 'Foto Pengerjaan / Bukti Kondisi' };

test('kartu angka, tab, dan kolom', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Riwayat Perawatan'], ['Perbaikan dan servis yang sudah selesai']]);
  assert.deepEqual(await P.stats(p), [['Riwayat Perbaikan', '2'], ['Riwayat Servis', '2'], ['Total Biaya Selesai', 'Rp 11.780.000']]);
  assert.deepEqual(await text(p, '[role=tab]'), ['Riwayat Perbaikan 2', 'Riwayat Servis 2']);
  assert.deepEqual(await P.heads(p), ['Kendaraan', 'Masalah', 'Tanggal', 'Bukti', 'Biaya', 'Detail']);
  assert.match((await text(p, P.row('PRB-028')))[0], /^B 5521 NNO Toyota Hiace Commuter Penggantian kampas rem depan… Bengkel Resmi Hiace 12 Nov 2026 4 bukti Rp 1\.780\.000$/);
  await p.click('[role=tab]', 'Riwayat Servis 2');
  assert.equal(await hash(p), '#servis');
  assert.deepEqual(await P.heads(p), ['Kendaraan', 'Jenis Servis', 'Tanggal', 'Servis Berikutnya (Km / Tanggal)', 'Biaya', 'Detail']);
  assert.match((await text(p, P.row('SRV-038')))[0], /^B 5521 NNO Toyota Hiace Commuter Servis Rutin Auto2000 Cempaka Putih 10 Nov 2026 92\.700 km \/ 10 Mei 2027 Rp 2\.150\.000$/);
  assert.equal(await count(p, '.checkbox, #history-list .page-actions .btn, .toolbar .dropdown'), 0);
  assert.deepEqual(p.errors, []);
});

test('satu pencarian untuk kedua tab', async () => {
  const p = await b.open(PAGE);
  await P.search(p, '9014');
  assert.deepEqual(await text(p, '#history-rows'), ['Belum ada riwayat perbaikan selesai.']);
  await p.click('[role=tab]', 'Riwayat Servis 2');
  assert.deepEqual([await P.names(p), await hash(p)], [['B 9014 PQR'], '#servis']);
  // Hasil pencarian tidak mengubah kartu angka dan jumlah di tab.
  assert.deepEqual([(await P.stats(p)).map((s) => s[1]), await text(p, '[role=tab]')], [['2', '2', 'Rp 11.780.000'], ['Riwayat Perbaikan 2', 'Riwayat Servis 2']]);
  await P.search(p, 'tidak ada');
  assert.deepEqual(await text(p, '#history-rows'), ['Belum ada riwayat servis selesai.']);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  const rows = Object.entries(old('history').rows);
  for (const [id, texts] of rows.filter(([key]) => key.startsWith('PRB'))) assert.deepEqual(missing(texts, await P.all(p, id), MAP), [], id);
  await p.click('[role=tab]', 'Riwayat Servis 2');
  for (const [id, texts] of rows.filter(([key]) => key.startsWith('SRV'))) assert.deepEqual(missing(texts, await P.all(p, id), SERVICE_MAP), [], id);
});

test('detail hanya bisa dibaca dan kembali ke tab asalnya', async () => {
  const p = await b.open(`${PAGE}#SRV-037`);
  assert.deepEqual([await text(p, 'h1'), await count(p, '#history-detail .page-actions .btn'), await text(p, '.status-card > header .status')], [['SRV-037'], 0, ['Siap']]);
  assert.equal(await p.eval(() => document.querySelectorAll('.track svg').length), 4);
  await p.click('.photos button');
  assert.equal(await count(p, 'dialog[open]'), 1);
  await p.key('Escape');
  await p.until(() => !document.querySelector('dialog'));
  await p.click('#history-detail [data-back]');
  assert.deepEqual([await hash(p), await P.names(p)], ['#servis', ['B 5521 NNO', 'B 9014 PQR']]);
  assert.deepEqual(p.errors, []);
});

test('pekerjaan yang baru diterima muncul di riwayat', async () => {
  const p = await b.open('admin-repair.html#PRB-031');
  await p.click('#repair-detail button', 'Accept → Selesai & Siap Jalan');
  // Lewat menu, jadi masih di sesi browser yang sama.
  await p.click('#ui-sidebar a', 'Riwayat Perawatan');
  await p.until(() => document.querySelector('#history-rows tr'));
  assert.deepEqual(await P.stats(p), [['Riwayat Perbaikan', '3'], ['Riwayat Servis', '2'], ['Total Biaya Selesai', 'Rp 15.030.000']]);
  assert.deepEqual(await P.names(p), ['B 7720 SDA', 'B 5521 NNO', 'B 3381 OPA']);
  assert.deepEqual(await text(p, '[role=tab]'), ['Riwayat Perbaikan 3', 'Riwayat Servis 2']);
});

test('tautan dari detail mobil dinas tetap sampai', async () => {
  const p = await b.open('admin-fleet.html#B-7720-SDA');
  await p.eval(() => [...document.querySelectorAll('#detail-tabs [role=tab]')].find((n) => n.textContent.startsWith('Riwayat Perawatan')).click());
  await p.click('.tab-note a', 'Buka Riwayat Perawatan');
  await p.until(() => document.querySelector('#history-rows tr'));
  assert.deepEqual([await text(p, 'h1'), p.errors], [['Riwayat Perawatan'], []]);
});

test('daftar dan detail muat di tiap lebar', async () => {
  const p = await b.open(`${PAGE}#servis`);
  for (const width of [1440, 1024, 375]) {
    await p.resize(width, 900);
    assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], String(width));
  }
});
