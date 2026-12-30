import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, cutOff, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-repair.html';
const P = page('repair');
const D = 'dialog[open]';
const MAP = { 'Tidak Siap Jalan': 'Tidak siap', 'Siap Dengan Catatan': 'Ada catatan', 'Siap Jalan': 'Siap' };
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const buttons = (p) => text(p, '#repair-detail .page-actions .btn');
const status = (p) => text(p, '#repair-detail .status-card > header .status');
const steps = (p) => p.eval(() => [...document.querySelectorAll('.track li')].map((n) => (n.getAttribute('aria-current') === 'step' ? 'now' : n.querySelector('svg') ? 'done' : 'todo')));

test('kartu angka, kolom, filter, dan pencarian', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Perbaikan'], ['Permintaan dari Manager yang menunggu tindak lanjut']]);
  assert.deepEqual(await P.stats(p), [['Menunggu Approval', '1'], ['Tidak siap', '0'], ['Ada catatan', '1'], ['Menunggu Verifikasi', '1']]);
  assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Masalah', 'Sumber Pengajuan', 'Biaya', 'Detail']);
  assert.match((await text(p, P.row('PRB-031')))[0], /^B 7720 SDA Mercedes-Benz OH 1626 Menunggu Verifikasi Rem utama gagal uji pra-trip… Sari Manager · Pra-Trip Dedi Wahyu Rp 3\.250\.000$/);
  assert.equal(await count(p, '#repair-rows .checkbox'), 0);
  assert.equal(await count(p, '#repair-list .page-actions .btn'), 0);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#filter-status [role=option]')].map((n) => n.textContent.trim())), old('repair').filters.status.map((label) => MAP[label] ?? label));
  await P.pick(p, 'status', 'Ada catatan');
  assert.deepEqual(await P.names(p), ['B 9014 PQR']);
  await P.pick(p, 'status', 'Ditolak');
  assert.deepEqual(await text(p, '#repair-rows'), ['Tidak ada permintaan perbaikan aktif.']);
  assert.deepEqual((await P.stats(p)).map((s) => s[1]), ['1', '0', '1', '1']);
  await P.pick(p, 'status', 'Semua Status');
  // Kalimat lengkapnya tetap bisa dicari walaupun di tabel disingkat.
  await P.search(p, 'kompresor berisik');
  assert.deepEqual(await P.names(p), ['B 1234 XY']);
  await P.search(p, 'prb-029');
  assert.deepEqual(await P.names(p), ['B 9014 PQR']);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  for (const [id, texts] of Object.entries(old('repair').rows)) assert.deepEqual(missing(texts, await P.all(p, id), MAP), [], id);
  await P.open(p, 'PRB-031');
  assert.deepEqual([await p.eval(() => location.hash), await text(p, '#ui-crumbs')], ['#PRB-031', ['Admin / Perbaikan / PRB-031']]);
});

test('Approve, simulasi, lalu Accept sampai masuk riwayat', async () => {
  const p = await b.open(`${PAGE}#PRB-030`);
  assert.deepEqual([await status(p), await buttons(p), await steps(p)], [['Menunggu Approval'], ['Reject', 'Approve → Eksekusi Manager'], ['now', 'todo', 'todo', 'todo']]);
  await p.click('#repair-detail button', 'Approve → Eksekusi Manager');
  assert.deepEqual(await toast(p), ['PRB-030 di-Approve Admin · Diteruskan ke Eksekusi Manager.']);
  assert.deepEqual([await text(p, 'h1'), await status(p), await buttons(p), await steps(p)], [['PRB-030'], ['Tidak siap'], ['Simulasi Manager Selesai'], ['done', 'done', 'now', 'todo']]);
  assert.match((await text(p, '.track-card'))[0], /Sedang Dieksekusi Manager Operasional/);
  // Tombol yang ditekan sudah tidak ada, jadi fokus ke judulnya.
  assert.equal(await p.eval(() => document.activeElement.tagName), 'H1');
  await p.click('#repair-detail button', 'Simulasi Manager Selesai');
  assert.deepEqual(await toast(p), ['Simulasi: Manager menyelesaikan eksekusi PRB-030 · Menunggu Verifikasi Admin.']);
  assert.deepEqual([await status(p), await buttons(p), await steps(p)], [['Menunggu Verifikasi'], ['Reject (Minta Revisi)', 'Accept → Selesai & Siap Jalan'], ['done', 'done', 'done', 'now']]);
  // Tersimpan selama tab terbuka.
  await p.reload();
  assert.deepEqual(await status(p), ['Menunggu Verifikasi']);
  await p.click('#repair-detail button', 'Accept → Selesai & Siap Jalan');
  assert.deepEqual(await toast(p), ['PRB-030 diterima (Accept Admin) · Kendaraan Siap Jalan & masuk Riwayat Perawatan.']);
  assert.deepEqual([await p.eval(() => location.hash), await P.names(p), await text(p, 'h1')], ['', ['B 7720 SDA', 'B 9014 PQR'], ['Perbaikan']]);
  assert.deepEqual((await P.stats(p)).map((s) => s[1]), ['0', '0', '1', '1']);
  assert.equal(await p.eval(() => document.activeElement.textContent), 'Perbaikan');
  assert.deepEqual(p.errors, []);
});

test('Reject: tulisan jendela, alasan wajib, dan akibatnya', async () => {
  const p = await b.open(`${PAGE}#PRB-031`);
  await p.click('#repair-detail button', 'Reject (Minta Revisi)');
  assert.deepEqual(missing(old('repair').forms.revisi, await allText(p, D), MAP), []);
  assert.equal(await p.eval(() => document.querySelector('dialog [name=reason]').placeholder), 'Contoh: Nota belum sesuai rincian pengerjaan, mohon perbaikan ulang...');
  assert.deepEqual(await text(p, `${D} .dropdown-button`), ['Tidak siap']);
  for (const reason of ['', '   ']) {
    await fill(p, { reason });
    await p.click(`${D} button`, 'Konfirmasi Reject');
    assert.deepEqual([await count(p, D), await p.eval(() => MaintData.get('PRB-031').stage)], [1, 'verify'], JSON.stringify(reason));
  }
  await choose(p, 'readiness', 'Ada catatan');
  await fill(p, { reason: 'Nota <b>belum</b> sesuai' });
  await p.click(`${D} button`, 'Konfirmasi Reject');
  await closed(p);
  assert.deepEqual(await toast(p), ['PRB-031 ditolak · Dikembalikan ke Eksekusi Manager (Siap Dengan Catatan).']);
  assert.deepEqual([await status(p), await buttons(p), await text(p, '.reason')], [['Ada catatan'], ['Simulasi Manager Selesai'], ['Catatan Penolakan / Revisi Admin Nota <b>belum</b> sesuai']]);
  await p.click('#repair-detail [data-back]');
  await P.open(p, 'PRB-030');
  await p.click('#repair-detail button', 'Reject');
  assert.deepEqual(missing(old('repair').forms.tolak, await allText(p, D), MAP), []);
  await fill(p, { reason: 'Tunda' });
  await p.click(`${D} button`, 'Konfirmasi Reject');
  await closed(p);
  assert.deepEqual([await toast(p), await status(p), await buttons(p), await steps(p)], [['PRB-030 ditolak Admin.'], ['Ditolak'], [], ['todo', 'todo', 'todo', 'todo']]);
  assert.deepEqual(p.errors, []);
});

test('nota dan foto dibuka di dialog', async () => {
  const p = await b.open(`${PAGE}#PRB-031`);
  assert.equal(await p.eval(() => document.querySelector('.photo-panel a[download]').download), 'nota-PRB-031.svg');
  const link = () => p.eval(() => { const a = document.querySelector('dialog[open] a'); return [a.textContent.trim(), a.download, a.href === document.querySelector('dialog[open] img').src]; });
  await p.click('[aria-label="Foto Nota Bengkel · PRB-031"]');
  assert.deepEqual(missing(old('repair').forms.nota, await allText(p, D)), []);
  assert.deepEqual(await link(), ['Unduh', 'nota-PRB-031.svg', true]);
  await p.click(`${D} button`, 'Tutup');
  await closed(p);
  assert.equal(await p.eval(() => document.activeElement.getAttribute('aria-label')), 'Foto Nota Bengkel · PRB-031');
  await p.click('.photos button:nth-child(2)');
  assert.deepEqual(missing(old('repair').forms.foto, await allText(p, D)), []);
  assert.deepEqual(await link(), ['Unduh', 'pengerjaan-PRB-031.svg', true]);
  await p.key('Escape');
  await closed(p);
  // Back menutup fotonya sekaligus kembali ke daftar.
  await p.click('#repair-detail [data-back]');
  await P.open(p, 'PRB-031');
  await p.click('.photos button');
  await p.eval(() => history.back());
  await closed(p);
  assert.deepEqual(await text(p, 'h1'), ['Perbaikan']);
  assert.deepEqual(p.errors, []);
});

test('alamat pekerjaan yang sudah selesai menampilkan daftar', async () => {
  const p = await b.open(`${PAGE}#PRB-028`);
  assert.deepEqual([await text(p, 'h1'), await p.eval(() => location.hash), await count(p, '#repair-detail')], [['Perbaikan'], '', 0]);
});

test('alamat lama admin-maintenance.html tetap sampai', async () => {
  const p = await b.open('admin-maintenance.html');
  await p.until(() => location.pathname.endsWith('/admin-repair.html') && document.querySelector('#repair-rows tr'));
  assert.deepEqual([await text(p, 'h1'), p.errors], [['Perbaikan'], []]);
});

test('tepi kotak detail segaris di tiap lebar', async () => {
  // Lebar tulisan mengikuti huruf aslinya, jadi huruf halaman ditunggu dulu.
  const p = await b.open(`${PAGE}#PRB-031`);
  await p.eval(() => document.fonts.ready.then(() => {}));
  const edges = () => p.eval(() => { const r = [...document.querySelectorAll('.detail-grid > .panel')].map((n) => n.getBoundingClientRect()); return { left: Math.min(...r.map((x) => x.left)), right: Math.max(...r.map((x) => x.right)), rows: Object.values(Object.groupBy(r, (x) => Math.round(x.top))).map((row) => [Math.min(...row.map((x) => x.left)), Math.max(...row.map((x) => x.right)), new Set(row.map((x) => Math.round(x.bottom))).size]) }; });
  for (const [width, rows] of [[1440, 2], [1024, 2], [375, 4]]) {
    await p.resize(width, 900);
    const found = await edges();
    assert.equal(found.rows.length, rows, `${width}: ${JSON.stringify(found.rows)}`);
    for (const row of found.rows) assert.deepEqual(row, [found.left, found.right, 1], String(width));
    assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], String(width));
    // Kepala kotak sama tinggi dan foto berjajar di garis yang sama.
    assert.equal(await p.eval(() => new Set([...document.querySelectorAll('.detail-grid > .panel > header')].map((n) => Math.round(n.getBoundingClientRect().height))).size), 1, String(width));
    assert.equal(await p.eval(() => new Set([...document.querySelectorAll('.photos:not(.is-single) img')].map((n) => Math.round(n.getBoundingClientRect().top))).size), 1, String(width));
  }
  const [head, panel] = [await box(p, '#repair-detail .page-head'), await box(p, '#repair-detail .panel')];
  assert.ok(Math.abs(head.right - panel.right) <= 1);
});
