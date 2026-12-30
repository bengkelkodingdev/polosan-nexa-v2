import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, noSideScroll, cutOff, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-mutation-baru.html';
const P = page('mutation');
const D = 'dialog[open]';
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const buttons = (p) => text(p, '#mutation-detail .page-actions .btn');
const value = (p, name) => p.eval((n) => document.querySelector(`dialog[open] [name="${n}"]`).value, name);
const picked = (p, name) => p.eval((n) => document.querySelector(`dialog[open] #form-${n} .dropdown-button`).textContent.trim(), name);
const options = (p, sel) => p.eval((s) => [...document.querySelectorAll(`${s} [role=option]`)].map((n) => n.querySelector('span').textContent.trim()), sel);
// Tulisan yang tampil di formulir, termasuk isi dropdown yang tertutup, tanpa isian jenis lain yang disembunyikan.
const visible = (p) => p.eval(() => {
  const found = [];
  const walk = (n) => { if (n.nodeType === 3) found.push(n.textContent.trim()); else if (!n.hidden) n.childNodes.forEach(walk); };
  walk(document.querySelector('dialog[open]'));
  return found.filter(Boolean).join('\n');
});

test('kartu angka, tab, kolom, filter, dan pencarian', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Mutasi & Penghapusan'], ['Perpindahan dan pelepasan aset mobil dinas']]);
  const stats = [['Saran perlu ditinjau', '1'], ['Menunggu Executive', '2'], ['Mutasi Unit', '2'], ['Penarikan & Pelepasan', '5']];
  assert.deepEqual(await P.stats(p), stats);
  assert.deepEqual(await text(p, '[role=tab]'), ['Pengajuan 7', 'Saran Auditor 1']);
  assert.deepEqual(await P.heads(p), ['Mobil Dinas', 'Status', 'Jenis', 'Dari → Ke', 'Tanggal', 'Detail']);
  assert.match((await text(p, P.row('MUT-007')))[0], /^B 1234 XY Mercedes-Benz OH 1626 Menunggu Penjualan Saran Auditor Pool Kantor Pusat → Lelang aset 26 Nov 2026$/);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#mutation-rows [data-row]')].map((n) => n.dataset.row)), Object.keys(old('mutation').rows));
  for (const key of ['type', 'status', 'source']) assert.deepEqual(await options(p, `#filter-${key}`), old('mutation').filters[key]);
  await P.pick(p, 'source', 'Dari Saran Auditor');
  assert.equal((await P.names(p)).length, 3);
  await P.pick(p, 'status', 'Disetujui');
  assert.deepEqual(await P.names(p), ['B 5108 GTA']);
  await P.pick(p, 'type', 'Mutasi Unit');
  assert.deepEqual(await text(p, '#mutation-rows'), ['Tidak ada pengajuan yang cocok.']);
  // Saringan tanpa hasil tidak mengubah kartu angka, jumlah di tab, atau tab lainnya.
  assert.deepEqual([await P.stats(p), await text(p, '[role=tab]')], [stats, ['Pengajuan 7', 'Saran Auditor 1']]);
  await p.click('[role=tab]', 'Saran Auditor 1');
  assert.deepEqual([await P.names(p), await p.eval(() => location.hash)], [['B 4470 UVW', 'B 5521 NNO'], '#saran']);
  await p.click('[role=tab]', 'Pengajuan 7');
  await P.pick(p, 'type', 'Semua Jenis');
  await P.pick(p, 'status', 'Semua Status');
  await P.pick(p, 'source', 'Semua Sumber');
  // Alasannya tidak lagi tampil di tabel, tetapi tetap bisa dicari.
  await P.search(p, 'kilometer tinggi');
  assert.deepEqual(await P.names(p), ['B 1234 XY', 'B 5108 GTA']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  for (const [id, texts] of Object.entries(old('mutation').rows)) assert.deepEqual(missing(texts, await P.all(p, id)), [], id);
  await P.open(p, 'MUT-004');
  assert.deepEqual([await p.eval(() => location.hash), await text(p, '#ui-crumbs'), await count(p, '#mutation-detail .panel')], ['#MUT-004', ['Admin / Mutasi & Penghapusan / MUT-004'], 1]);
});

test('Batalkan hanya untuk yang Menunggu, dan sarannya kembali', async () => {
  const p = await b.open(PAGE);
  const cancellable = [];
  for (const id of Object.keys(old('mutation').rows)) {
    await P.open(p, id);
    if ((await buttons(p)).includes('Batalkan')) cancellable.push(id);
    await p.click('#mutation-detail [data-back]');
  }
  assert.deepEqual(cancellable, ['MUT-007', 'MUT-004']);
  await P.open(p, 'MUT-007');
  await p.click('#mutation-detail button', 'Batalkan');
  assert.deepEqual(missing(old('suggestions').forms.batalkan, await allText(p, D)), []);
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  assert.deepEqual(await text(p, 'h1'), ['MUT-007']);
  await p.click('#mutation-detail button', 'Batalkan');
  await p.click(`${D} button`, 'Batalkan Pengajuan');
  await closed(p);
  assert.deepEqual([await toast(p), await text(p, 'h1'), await text(p, '[role=tab]')], [['Pengajuan dibatalkan'], ['Mutasi & Penghapusan'], ['Pengajuan 6', 'Saran Auditor 2']]);
  await p.click('[role=tab]', 'Saran Auditor 2');
  assert.deepEqual(await P.names(p), ['B 4470 UVW', 'B 1234 XY', 'B 5521 NNO']);
  assert.deepEqual(p.errors, []);
});

test('formulir keempat jenis sama dengan yang lama dan tingginya tetap', async () => {
  const p = await b.open(PAGE);
  await p.click('#mutation-add', 'Ajukan Mutasi');
  const height = () => p.eval(() => Math.round(document.querySelector('dialog[open]').getBoundingClientRect().height));
  const empty = await height();
  assert.match(await value(p, 'date'), /^\d{4}-\d\d-\d\d$/);
  await choose(p, 'vehicle', 'B 7720 SDA · Mercedes-Benz OH 1626 (Pool Bus Antar-Jemput)');
  assert.equal(await height(), empty);
  assert.deepEqual([await picked(p, 'type'), await picked(p, 'from'), await picked(p, 'to')], ['Mutasi Unit', 'Pool Bus Antar-Jemput', 'Pilih unit kerja tujuan...']);
  const hints = {};
  for (const [type, texts] of Object.entries(old('mutation').forms)) {
    await choose(p, 'type', type);
    assert.deepEqual(missing(texts, await visible(p)), [], type);
    assert.equal(await height(), empty, type);
    hints[type] = await p.eval(() => document.querySelector('dialog[open] [name=target]').placeholder);
    if (type !== 'Mutasi Unit') assert.equal(await value(p, 'origin'), 'Pool Bus Antar-Jemput');
  }
  assert.deepEqual([hints.Penarikan, hints.Penghapusan, hints.Penjualan], ['Gudang aset / Pool Pusat', 'Lelang aset / Hapus buku', 'Lelang / Pembeli langsung']);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=reason]').placeholder), 'Jelaskan alasan pengajuan');
  assert.equal((await visible(p)).includes('Catatan Admin'), false);
});

test('unit tujuan tidak memuat unit asal', async () => {
  const p = await b.open(PAGE);
  await p.click('#mutation-add');
  const to = () => options(p, '#form-to');
  assert.deepEqual(await to(), ['Pilih unit kerja tujuan...', 'Pool Operasional Regional 1', 'Pool Operasional Regional 2', 'Pool Transportasi VIP', 'Pool Bus Antar-Jemput']);
  await choose(p, 'vehicle', 'B 1190 HJK · Toyota Hiace Commuter (Pool Operasional Regional 1)');
  assert.equal(await picked(p, 'from'), 'Pool Operasional Regional 1');
  assert.equal((await to()).includes('Pool Operasional Regional 1'), false);
  await choose(p, 'to', 'Pool Transportasi VIP');
  await choose(p, 'from', 'Pool Transportasi VIP');
  assert.deepEqual([await picked(p, 'to'), (await to()).includes('Pool Transportasi VIP')], ['Pilih unit kerja tujuan...', false]);
});

test('isian wajib, lalu kirim ke Executive', async () => {
  const p = await b.open(PAGE);
  const send = () => p.click(`${D} button`, 'Kirim ke Executive');
  await p.click('#mutation-add');
  await fill(p, { reason: '   ' });
  await send();
  assert.equal(await p.eval(() => document.activeElement.name), 'reason');
  await fill(p, { reason: 'Rotasi <b>unit</b>' });
  await send();
  assert.deepEqual([await text(p, `${D} .form-error`), await p.eval(() => document.activeElement.id)], [['Lengkapi kendaraan, jenis, dan alasan.'], 'form-vehicle-button']);
  await choose(p, 'vehicle', 'B 1190 HJK · Toyota Hiace Commuter (Pool Operasional Regional 1)');
  await send();
  assert.deepEqual([await text(p, `${D} .form-error`), await p.eval(() => document.activeElement.id)], [['Isi tujuan atau tindak lanjut.'], 'form-to-button']);
  assert.equal(await p.eval(() => SaleFlow.state().requests.length), 7);
  await choose(p, 'to', 'Pool Transportasi VIP');
  await send();
  await closed(p);
  assert.deepEqual([await toast(p), await text(p, '[role=tab]')], [['Pengajuan dikirim ke Executive'], ['Pengajuan 8', 'Saran Auditor 1']]);
  assert.match((await text(p, '#mutation-rows tbody tr'))[0], /^B 1190 HJK Toyota Hiace Commuter Menunggu Mutasi Unit Pool Operasional Regional 1 → Pool Transportasi VIP /);
  assert.deepEqual((await P.stats(p)).map((s) => s[1]), ['1', '3', '3', '5']);
  await P.open(p, 'MUT-008');
  assert.match((await text(p, '#mutation-detail'))[0], /Rotasi <b>unit<\/b>/);
  await p.click('#mutation-detail [data-back]');
  // Pelepasan: tujuan ditulis sendiri.
  await p.click('#mutation-add');
  await choose(p, 'vehicle', 'B 9014 PQR · Honda CR-V (Pool Kantor Pusat)');
  await choose(p, 'type', 'Penarikan');
  await fill(p, { target: 'Gudang aset', reason: 'Jarang dipakai' });
  await send();
  await closed(p);
  const saved = await p.eval(() => SaleFlow.state().requests.at(-1));
  assert.deepEqual([saved.code, saved.type, saved.from, saved.to, saved.model, saved.status, saved.reason], ['MUT-009', 'Penarikan', 'Pool Kantor Pusat', 'Gudang aset', 'Honda CR-V', 'Menunggu', 'Jarang dipakai']);
  assert.deepEqual(p.errors, []);
});

test('pengajuan yang keburu diputuskan Executive tidak bisa dibatalkan', async () => {
  const p = await b.open(`${PAGE}#MUT-004`);
  await p.click('#mutation-detail button', 'Batalkan');
  // Sama seperti Executive memutuskannya di tab lain.
  await p.eval(() => { const s = SaleFlow.state(); s.requests.find((r) => r.id === 4).status = 'Disetujui'; localStorage.setItem(SaleFlow.KEY, JSON.stringify(s)); dispatchEvent(new StorageEvent('storage', { key: SaleFlow.KEY })); });
  await p.click(`${D} button`, 'Batalkan Pengajuan');
  await closed(p);
  assert.deepEqual([await toast(p), await text(p, 'h1'), await text(p, '#mutation-detail .panel > header .status'), await buttons(p)],
    [['Hanya pengajuan yang menunggu yang bisa dibatalkan.'], ['MUT-004'], ['Disetujui'], []]);
});

test('daftar, detail, dan formulir muat di tiap lebar', async () => {
  const p = await b.open(PAGE);
  const fits = async (label) => { for (const width of [1440, 1024, 375]) { await p.resize(width, 900); assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], `${label} ${width}`); } await p.resize(1440, 900); };
  await fits('daftar');
  await P.open(p, 'MUT-006');
  await fits('detail');
  const tops = await p.eval(() => [...document.querySelectorAll('.detail-grid > .panel')].map((n) => { const r = n.getBoundingClientRect(); return [r.top, r.bottom]; }));
  assert.deepEqual([tops.length, tops[0]], [2, tops[1]]);
  await p.click('#mutation-detail [data-back]');
  await p.click('#mutation-add');
  await fits('formulir');
});
