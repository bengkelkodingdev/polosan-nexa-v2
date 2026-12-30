import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, cutOff, old, missing } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin.html';
const lama = old('dashboard');
const links = (p, sel) => p.eval((s) => [...document.querySelectorAll(s)].map((n) => n.getAttribute('href')), sel);
const tab = (p, name) => p.eval((label) => [...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.startsWith(label)).click(), name);
const action = (p, label) => p.eval((name) => { const n = [...document.querySelectorAll('#dash-actions a')].find((a) => a.querySelector('b').textContent === name); return [n.querySelector('strong').textContent, n.querySelector('small')?.textContent]; }, label);

test('judul, kartu, tindak lanjut, dan tab', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['3 kendaraan tidak siap'], ['Kondisi armada dan pekerjaan yang menunggu']]);
  assert.deepEqual(await text(p, '#ui-crumbs'), ['Admin / Dashboard']);
  assert.equal(await count(p, '#dash-actions li'), 3);
  await p.click('#dash-more', 'Lihat 4 lainnya');
  assert.deepEqual([await count(p, '#dash-actions li'), await text(p, '#dash-more')], [7, ['Tampilkan lebih sedikit']]);
  assert.equal(await p.eval(() => document.activeElement.id), 'dash-more');
  assert.deepEqual([await links(p, '#dash-actions a'), await p.eval(() => [...document.querySelectorAll('#dash-actions b')].map((n) => n.textContent))], [lama.actions.rows.map((a) => a.href), lama.actions.rows.map((a) => a.label)]);
  await p.click('#dash-more');
  assert.equal(await count(p, '#dash-actions li'), 3);
  assert.deepEqual(await text(p, '[role=tab]'), ['Jatuh Tempo Dokumen & Servis 6', 'Kondisi & Administrasi Pengemudi 5']);
  assert.deepEqual(p.errors, []);
});

test('kartu angka: label, satuan, dan tautan sama dengan halaman lama', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual(await links(p, '.dash-stat'), lama.stats.map((s) => s.href));
  const cards = await text(p, '.dash-stat');
  assert.deepEqual(cards, ['Total mobil dinas 16 unit aktif 14 Pool (GPS) · 2 Melekat', 'Armada tidak siap jalan 3 unit diblokir + 2 belum dinilai hari ini',
    'Dokumen perlu perhatian 4 dokumen 1 kedaluwarsa · 3 habis ≤60 hari', 'Servis jatuh tempo 2 jadwal 1 terlambat · 1 dalam ≤30 hari']);
  lama.stats.forEach((s, i) => assert.deepEqual(missing([s.label, s.unit], cards[i]), []));
});

test('kotak kesiapan: keempat status, persentase, dan keterangannya', async () => {
  const p = await b.open(PAGE);
  assert.ok((await text(p, '.panel h3')).includes(lama.readiness.title));
  assert.deepEqual(await text(p, '.ready-list li'), ['Siap 5 Pool · 0 Melekat 5 31%', 'Ada catatan Boleh jalan, perlu tindak lanjut 6 38%', 'Tidak siap Diblokir dari penugasan 3 19%', 'Belum dinilai Belum ada checklist hari ini 2 13%']);
  assert.deepEqual(await p.eval(() => { const n = document.querySelector('.donut svg'); return [n.getAttribute('role'), n.getAttribute('aria-label')]; }), ['img', 'Siap 5, Ada catatan 6, Tidak siap 3, Belum dinilai 2']);
  assert.deepEqual(await text(p, '.donut-center'), [`16 ${lama.readiness.center}`]);
  assert.equal(await count(p, '.donut circle[data-key]'), 4);
});

test('menyorot donat atau barisnya menampilkan jumlahnya di tengah tanpa menggeser apa pun', async () => {
  const p = await b.open(PAGE);
  const places = () => p.eval(() => JSON.stringify([...document.querySelectorAll('.panel, .ready-list li, .donut, .donut-center')].map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })));
  const before = await places();
  const over = (sel) => p.eval((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointerover', { bubbles: true })), sel);
  for (const [sel, center] of [['.donut circle[data-key="SIAP DENGAN CATATAN"]', '6 Ada catatan'], ['.ready-list li[data-key="TIDAK SIAP JALAN"]', '3 Tidak siap'], ['.ready-list li[data-key="BELUM DINILAI"] b', '2 Belum dinilai']]) {
    await over(sel);
    assert.deepEqual(await text(p, '.donut-center'), [center]);
    assert.equal(await places(), before);
  }
  await over('h1');
  await p.eval(() => document.querySelector('.ready').dispatchEvent(new PointerEvent('pointerleave')));
  assert.deepEqual(await text(p, '.donut-center'), ['16 Total Armada']);
});

test('membuka tindak lanjut tidak menggeser donat, dan barisnya mengisi kotak', async () => {
  for (const width of [1440, 1024]) {
    const p = await b.open(PAGE, { width });
    const at = async () => [await box(p, '.donut'), await box(p, '.ready-list')].map((r) => [r.x, r.y]);
    const before = await at();
    assert.ok(Math.abs((await box(p, '#dash-actions li:last-child')).bottom - (await box(p, '#dash-more')).y) <= 1, `celah ${width}`);
    await p.click('#dash-more');
    assert.deepEqual(await at(), before, String(width));
    await p.close();
  }
});

test('warna donat mengikuti tema tanpa memuat ulang, dan tanpa ApexCharts atau Tailwind', async () => {
  const p = await b.open(PAGE);
  const colors = () => p.eval(() => [...document.querySelectorAll('.donut circle[data-key]')].map((n) => getComputedStyle(n).stroke));
  const light = await colors();
  assert.equal(new Set(light).size, 4);
  await p.eval(() => { document.documentElement.dataset.theme = 'dark'; });
  const dark = await colors();
  assert.ok(dark.every((c, i) => c !== light[i]), JSON.stringify([light, dark]));
  assert.deepEqual(await p.eval(() => [typeof ApexCharts, [...document.scripts].filter((s) => /apexcharts|tailwind/.test(s.src)).length]), ['undefined', 0]);
});

test('kedua tab memuat tabel, tautan, dan keterangannya sendiri', async () => {
  const p = await b.open(PAGE);
  const heads = () => p.eval(() => [...document.querySelectorAll('#dash-panel th')].map((n) => n.textContent));
  const [due, drivers] = lama.tabs;
  assert.deepEqual(await heads(), ['Kendaraan', 'Status', 'Keterangan', 'Jatuh Tempo']);
  const rows = await text(p, '#dash-panel tbody tr');
  assert.deepEqual([rows.length, rows[0], rows[5]], [6, 'B 6602 TRE Toyota Innova Zenix Terlambat Servis berkala terlambat 23 hari 3 Nov 2026', 'B 1234 XY Mercedes-Benz OH 1626 45 hari KIR 9 Jan 2027']);
  assert.deepEqual([await text(p, '#dash-panel a'), await links(p, '#dash-panel a')], [[due.link[0]], [due.link[1]]]);
  assert.ok((await text(p, '#dash-panel .tab-note'))[0].includes(due.note));
  await tab(p, drivers.title);
  assert.deepEqual(await heads(), ['Driver', 'Status', 'SIM', 'MCU']);
  assert.deepEqual((await text(p, '#dash-panel tbody tr'))[0], 'Dedi Wahyu DRV-004 Tidak siap SIM B2 kedaluwarsa sejak 14 Mar 2026 Belum ada');
  assert.deepEqual([await text(p, '#dash-panel a'), await links(p, '#dash-panel a')], [[drivers.link[0]], [drivers.link[1]]]);
  assert.ok((await text(p, '#dash-panel .tab-note'))[0].includes('3 driver aktif · 2 siap bertugas'));
  assert.ok(!(await text(p, '#dash-panel'))[0].includes(due.note));
});

test('tepi kotak segaris', async () => {
  for (const width of [1440, 1024]) {
    const p = await b.open(PAGE, { width });
    const edge = (sel) => p.eval((s) => [...document.querySelectorAll(s)].map((n) => { const r = n.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }), sel);
    const stats = await edge('.dash-stat');
    const [todo, ready, tabs] = await edge('.dash-grid > .panel');
    const near = (x, y, label) => assert.ok(Math.abs(x - y) <= 1, `${label} ${width}: ${x} ${y}`);
    near(stats[0][0], todo[0], 'kiri'); near(stats[1][1], todo[1], 'tengah kiri'); near(stats[2][0], ready[0], 'tengah kanan'); near(stats[3][1], ready[1], 'kanan');
    near(todo[0], tabs[0], 'kiri bawah'); near(ready[1], tabs[1], 'kanan bawah'); near(todo[2], ready[2], 'atas'); near(todo[3], ready[3], 'bawah');
    stats.forEach((s) => { near(s[2], stats[0][2], 'atas kartu'); near(s[3], stats[0][3], 'bawah kartu'); });
    // Angka dan labelnya juga sebaris walaupun ada label yang turun baris.
    const values = await edge('.dash-stat .value');
    values.forEach((v) => near(v[2], values[0][2], 'angka'));
    assert.ok(tabs[2] - todo[3] === 16 && todo[2] - stats[0][3] === 16, 'jarak 16px');
    await p.close();
  }
});

test('Accept di Perbaikan mengurangi angkanya saat dashboard dibuka lagi', async () => {
  const p = await b.open('admin-repair.html');
  assert.equal(await p.eval(() => MaintData.accept('PRB-030').ok), true);
  await p.eval((url) => { location.href = url; }, PAGE);
  await p.until(() => document.querySelector('#dash-actions'));
  assert.deepEqual(await action(p, 'Perbaikan Menunggu Approval Admin'), ['1', 'Diajukan Manager · B 7720 SDA']);
  // Kembali lewat Back: halaman yang dihidupkan lagi oleh browser ikut dihitung ulang.
  await p.eval(() => { MaintData.accept('PRB-031'); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  await p.click('#dash-more');
  assert.equal((await action(p, 'Perbaikan Menunggu Approval Admin'))[0], '0');
  assert.deepEqual(p.errors, []);
});

test('saran baru langsung mengubah tindak lanjut', async () => {
  const p = await b.open(PAGE);
  await p.click('#dash-more');
  const before = await action(p, 'Saran Auditor Menunggu Diajukan');
  assert.deepEqual(before, ['1', 'B 4470 UVW · usulan penjualan']);
  assert.equal(await p.eval(() => { const r = SaleFlow.sendSuggestion({ plate: 'B 5521 NNO', reasons: ['km'], note: 'Kilometer sudah tinggi' }); return r.ok; }), true);
  assert.equal((await action(p, 'Saran Auditor Menunggu Diajukan'))[0], '2');
  assert.equal(await count(p, '#dash-actions li'), 7); // tetap terbuka
});

test('ponsel: kartu dua kolom, sisanya bertumpuk', async () => {
  const p = await b.open(PAGE, { width: 375, height: 812 });
  const [one, two, three] = await p.eval(() => [...document.querySelectorAll('.dash-stat')].map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y]; }));
  assert.ok(one[1] === two[1] && one[0] === three[0] && three[1] > one[1]);
  const [todo, ready] = [await box(p, '.dash-grid > .panel:nth-of-type(1)'), await box(p, '.dash-grid > .panel:nth-of-type(2)')];
  assert.ok(ready.y > todo.bottom && ready.x === todo.x && ready.w === todo.w);
  assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []]);
});
