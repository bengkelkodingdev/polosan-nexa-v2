import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, noSideScroll, cutOff, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-service.html';
const P = page('service');
const MAP = { 'Tidak Siap Jalan': 'Tidak siap', 'Siap Dengan Catatan': 'Ada catatan', 'Siap Jalan': 'Siap' };

test('kartu angka, kolom, dan kedua filter', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Servis Berkala'], ['Jadwal dan pengajuan perawatan dari Manager']]);
  assert.deepEqual(await P.stats(p), [['Menunggu Approval', '1'], ['Tidak siap', '1'], ['Ada catatan', '0'], ['Menunggu Verifikasi', '1']]);
  assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Jenis Servis', 'Tanggal Servis', 'Servis Berikutnya (Km)', 'Detail']);
  assert.match((await text(p, P.row('SRV-040')))[0], /^B 6602 TRE Toyota Innova Zenix Menunggu Approval Ganti Ban Bridgestone Tomang \(Usulan\) 28 Nov 2026 65\.000 km$/);
  const options = (key) => p.eval((k) => [...document.querySelectorAll(`#filter-${k} [role=option]`)].map((n) => n.textContent.trim()), key);
  for (const key of ['type', 'status']) assert.deepEqual(await options(key), old('service').filters[key].map((label) => MAP[label] ?? label));
  await P.pick(p, 'type', 'Ganti Ban');
  assert.deepEqual(await P.names(p), ['B 6602 TRE']);
  // Jenis dan Status menyaring bersamaan; kartu angkanya tetap.
  await P.pick(p, 'status', 'Menunggu Verifikasi');
  assert.deepEqual(await text(p, '#service-rows'), ['Tidak ada jadwal atau pengajuan servis aktif.']);
  assert.deepEqual((await P.stats(p)).map((s) => s[1]), ['1', '1', '0', '1']);
  await P.pick(p, 'type', 'Semua Jenis Servis');
  assert.deepEqual(await P.names(p), ['B 8812 FAD']);
  await P.pick(p, 'status', 'Semua Status');
  await P.search(p, 'ganti aki');
  assert.deepEqual(await P.names(p), ['B 7720 SDA']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  for (const [id, texts] of Object.entries(old('service').rows)) assert.deepEqual(missing(texts, await P.all(p, id), MAP), [], id);
});

test('hasil Check Service: yang tidak lulus berwarna merah', async () => {
  const p = await b.open(`${PAGE}#SRV-040`);
  assert.deepEqual(await text(p, '.check-panel h2'), ['4/5 Lulus']);
  const [bad, heading] = await p.eval(() => { const probe = document.createElement('i'); probe.style.color = 'var(--bad)'; document.body.append(probe); const color = (n) => getComputedStyle(n).color; return [[...document.querySelectorAll('.check-panel .props > div')].filter((n) => color(n.querySelector('.status')) === color(probe)).map((n) => n.innerText.replace(/\s+/g, ' ')), color(document.querySelector('.check-panel h2')) === color(probe)]; });
  assert.deepEqual([bad, heading], [['Kondisi Ban Tidak Lulus'], true]);
  await p.click('#service-detail [data-back]');
  await P.open(p, 'SRV-041');
  assert.deepEqual([await text(p, '.check-panel h2'), await count(p, '.check-panel .status-bad')], [['5/5 Lulus'], 0]);
});

test('Accept memindahkan servis ke riwayat', async () => {
  const p = await b.open(`${PAGE}#SRV-041`);
  await p.click('#service-detail button', 'Accept → Selesai & Siap Jalan');
  assert.deepEqual([await text(p, '[role=status]'), await P.names(p)], [['SRV-041 diterima (Accept Admin) · Kendaraan Siap Jalan & masuk Riwayat Perawatan.'], ['B 6602 TRE', 'B 7720 SDA']]);
  assert.equal(await p.eval(() => MaintData.done('service').length), 3);
  assert.deepEqual(p.errors, []);
});

test('tepi kotak detail segaris di tiap lebar', async () => {
  const p = await b.open(`${PAGE}#SRV-040`);
  await p.eval(() => document.fonts.ready.then(() => {}));
  for (const [width, count] of [[1440, 2], [1024, 3], [375, 5]]) {
    await p.resize(width, 900);
    const rows = await p.eval(() => { const r = [...document.querySelectorAll('.detail-grid > .panel')].map((n) => n.getBoundingClientRect()); return Object.values(Object.groupBy(r, (x) => Math.round(x.top))).map((row) => [Math.min(...row.map((x) => x.left)), Math.max(...row.map((x) => x.right)), new Set(row.map((x) => Math.round(x.bottom))).size]); });
    assert.equal(rows.length, count, `${width}: ${JSON.stringify(rows)}`);
    for (const row of rows) assert.deepEqual(row, [rows[0][0], rows[0][1], 1], String(width));
    assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], String(width));
  }
});
