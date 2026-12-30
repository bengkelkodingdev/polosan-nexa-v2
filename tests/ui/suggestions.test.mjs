import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, noSideScroll, cutOff, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-mutation.html';
const P = page('mutation');
const D = 'dialog[open]';
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const buttons = (p) => text(p, '#mutation-detail .page-actions .btn');
const value = (p, name) => p.eval((n) => document.querySelector(`dialog[open] [name="${n}"]`).value, name);
const hash = (p) => p.eval(() => location.hash);
// Perubahan yang datang dari tab browser lain: isi penyimpanan berganti, lalu browser memberi tahu tab ini.
const elsewhere = (p, id, status) => p.eval((sid, next) => {
  const s = SaleFlow.state();
  s.suggestions.find((x) => x.id === sid).status = next;
  localStorage.setItem(SaleFlow.KEY, JSON.stringify(s));
  dispatchEvent(new StorageEvent('storage', { key: SaleFlow.KEY }));
}, id, status);

test('kolom, urutan, filter, dan keterangan', async () => {
  const p = await b.open(`${PAGE}#saran`);
  assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Alasan', 'Auditor', 'Dasar', 'Detail']);
  assert.match((await text(p, P.row('SAR-005')))[0], /^B 4470 UVW Hino RK8 Menunggu Kilometer tinggi \+2 Auditor Internal 28 Nov 2026 132\.400 km · 7 th · 6× servis/);
  assert.match((await text(p, P.row('SAR-003')))[0], /^B 5521 NNO Toyota Hiace Commuter Ditolak Servis terlalu sering Auditor Internal/);
  assert.deepEqual(await P.names(p), ['B 4470 UVW', 'B 5521 NNO']);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#filter-status [role=option]')].map((n) => n.textContent.trim())), old('suggestions').filters.status);
  assert.deepEqual(await text(p, '.tab-note'), ['Saran yang sudah diajukan pindah ke tab Pengajuan. Setel ulang contoh']);
  await P.pick(p, 'status', 'Ditolak');
  assert.deepEqual(await P.names(p), ['B 5521 NNO']);
  await P.search(p, 'hino');
  assert.deepEqual(await text(p, '#mutation-rows .empty'), ['Tidak ada saran yang perlu ditindaklanjuti.']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(`${PAGE}#saran`);
  for (const [id, texts] of Object.entries(old('suggestions').rows)) assert.deepEqual(missing(texts, await P.all(p, id)), [], id);
  await P.open(p, 'SAR-005');
  assert.deepEqual([await buttons(p), await text(p, '#ui-crumbs')], [['Tolak Saran', 'Buat Pengajuan'], ['Admin / Mutasi & Penghapusan / SAR-005']]);
  await p.click('#mutation-detail [data-back]');
  assert.equal(await hash(p), '#saran');
  // Saran yang sudah ditolak tidak punya tombol.
  await P.open(p, 'SAR-003');
  assert.deepEqual(await buttons(p), []);
});

test('Buat Pengajuan: isi formulir, lalu pindah ke tab Pengajuan', async () => {
  const p = await b.open(`${PAGE}#SAR-005`);
  await p.click('#mutation-detail button', 'Buat Pengajuan');
  // Kendaraannya terkunci, jadi daftar kendaraan lain tidak ada lagi.
  const texts = old('suggestions').forms.ajukan.filter((t) => !/^B \d+ |^Pilih mobil dinas/.test(t));
  assert.deepEqual(missing(texts, await allText(p, D)), []);
  assert.deepEqual([await value(p, 'vehicle'), await p.eval(() => document.querySelector('dialog [name=vehicle]').readOnly)], ['B 4470 UVW · Hino RK8 (Pool Bus Antar-Jemput)', true]);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#form-type [role=option]')].map((n) => n.textContent.trim())), ['Penjualan', 'Penghapusan']);
  assert.deepEqual([await value(p, 'origin'), await value(p, 'target')], ['Pool Bus Antar-Jemput', 'Lelang aset']);
  assert.match(await value(p, 'reason'), /^Saran Auditor SAR-005: Kilometer tinggi, Usia kendaraan, Servis terlalu sering\. Bus 2019 sudah 132\.400 km/);
  assert.equal(await p.eval(() => document.querySelector('dialog [name=note]').placeholder), 'Misalnya: masuk rencana peremajaan 2027');
  assert.equal(await count(p, '#ui-sidebar [data-sale-badge]'), 1);
  await choose(p, 'type', 'Penghapusan');
  assert.equal(await value(p, 'target'), 'Lelang aset');
  await fill(p, { target: 'Hapus buku', note: 'Masuk rencana 2027' });
  await p.click(`${D} button`, 'Kirim ke Executive');
  await closed(p);
  assert.deepEqual([await toast(p), await hash(p), await text(p, '[role=tab]')], [['Diajukan ke Executive sebagai MUT-008'], '', ['Pengajuan 8', 'Saran Auditor']]);
  assert.match((await text(p, '#mutation-rows tbody tr'))[0], /^B 4470 UVW Hino RK8 Menunggu Penghapusan Saran Auditor Pool Bus Antar-Jemput → Hapus buku/);
  assert.equal(await count(p, '#ui-sidebar [data-sale-badge]'), 0);
  assert.equal((await P.stats(p))[0][1], '0');
  await P.open(p, 'MUT-008');
  assert.match((await text(p, '#mutation-detail'))[0], /Catatan Admin · .*Masuk rencana 2027/);
  assert.deepEqual(p.errors, []);
});

test('Tolak Saran: alasan wajib dan terlihat sesudahnya', async () => {
  const p = await b.open(`${PAGE}#SAR-005`);
  await p.click('#mutation-detail button', 'Tolak Saran');
  assert.match((await text(p, `${D} h2`))[0], /^Tolak Saran B 4470 UVW\?$/);
  assert.deepEqual(missing(old('suggestions').forms.tolak.filter((t) => t !== '?'), await allText(p, D)), []);
  assert.equal(await p.eval(() => document.querySelector('dialog [name=reason]').placeholder), 'Misalnya: unit masih dibutuhkan sampai pengganti tersedia');
  for (const reason of ['', '   ']) {
    await fill(p, { reason });
    await p.click(`${D} button`, 'Tolak Saran');
    assert.deepEqual([await text(p, `${D} .form-error`), await p.eval(() => SaleFlow.state().suggestions[4].status)], [['Alasan penolakan wajib diisi.'], 'Terkirim'], JSON.stringify(reason));
  }
  await fill(p, { reason: 'Masih <i>dibutuhkan</i>' });
  await p.click(`${D} button`, 'Tolak Saran');
  await closed(p);
  assert.deepEqual(await toast(p), ['Saran ditolak. Alasan tercatat dan terlihat oleh Auditor dan Executive']);
  assert.deepEqual([await text(p, 'h1'), await buttons(p), await text(p, '#mutation-detail .panel > header .status')], [['SAR-005'], [], ['Ditolak']]);
  assert.match((await text(p, '#mutation-detail'))[0], /Alasan penolakan Admin · .*Masih <i>dibutuhkan<\/i>/);
  assert.deepEqual(p.errors, []);
});

test('saran yang diproses dari tab lain', async () => {
  const p = await b.open(`${PAGE}#SAR-005`);
  await elsewhere(p, 'SAR-005', 'Diajukan');
  assert.deepEqual([await text(p, 'h1'), await hash(p), await P.names(p)], [['Mutasi & Penghapusan'], '#saran', ['B 5521 NNO']]);
  await elsewhere(p, 'SAR-005', 'Terkirim');
  for (const [button, send, values] of [['Buat Pengajuan', 'Kirim ke Executive', {}], ['Tolak Saran', 'Tolak Saran', { reason: 'Terlambat' }]]) {
    await P.open(p, 'SAR-005');
    await p.click('#mutation-detail button', button);
    await fill(p, values);
    await elsewhere(p, 'SAR-005', 'Diajukan');
    await p.click(`${D} button`, send);
    assert.deepEqual([await text(p, `${D} .form-error`), await p.eval(() => SaleFlow.state().requests.length)], [['Saran ini sudah diproses.'], 7], button);
    await p.click(`${D} button`, 'Batal');
    await closed(p);
    assert.deepEqual([await text(p, 'h1'), await hash(p)], [['Mutasi & Penghapusan'], '#saran']);
    await elsewhere(p, 'SAR-005', 'Terkirim');
  }
  assert.deepEqual(p.errors, []);
});

test('setel ulang contoh tetap ada walaupun sarannya habis', async () => {
  const p = await b.open(`${PAGE}#saran`);
  await elsewhere(p, 'SAR-005', 'Diajukan');
  await elsewhere(p, 'SAR-003', 'Diajukan');
  assert.deepEqual([await text(p, '#mutation-rows .empty'), await text(p, '[role=tab]')], [['Tidak ada saran yang perlu ditindaklanjuti.'], ['Pengajuan 7', 'Saran Auditor']]);
  await p.click('.tab-note button', 'Setel ulang contoh');
  assert.deepEqual([await toast(p), await P.names(p), await text(p, '[role=tab]')], [['Data contoh dikembalikan'], ['B 4470 UVW', 'B 5521 NNO'], ['Pengajuan 7', 'Saran Auditor 1']]);
});

test('alamat lama admin-sale-suggestions.html tetap sampai', async () => {
  const p = await b.open('admin-sale-suggestions.html');
  await p.until(() => location.pathname.endsWith('/admin-mutation.html') && document.querySelector('#mutation-rows tr'));
  assert.deepEqual([await hash(p), await P.names(p), p.errors], ['#saran', ['B 4470 UVW', 'B 5521 NNO'], []]);
});

test('daftar, detail, dan dialog muat di tiap lebar', async () => {
  const p = await b.open(`${PAGE}#saran`);
  const fits = async (label) => { for (const width of [1440, 1024, 375]) { await p.resize(width, 900); assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], `${label} ${width}`); } await p.resize(1440, 900); };
  await fits('daftar');
  await P.open(p, 'SAR-005');
  await fits('detail');
  await p.click('#mutation-detail button', 'Buat Pengajuan');
  await fits('formulir');
});
