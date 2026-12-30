import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { PAGE, fixture, text, count, box, noSideScroll, plates, row, pick, search, lowContrast } from './fleet-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());
const rows = '#fleet-rows tbody tr';

test('kepala halaman dan isi tabel', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual(await text(p, 'h1'), ['Mobil Dinas']);
  assert.deepEqual(await text(p, '.page-head p'), ['Kesiapan, driver, dan dokumen setiap kendaraan']);
  assert.deepEqual(await text(p, '#ui-crumbs'), ['Admin / Mobil Dinas']);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('thead th')].map((n) => n.textContent.trim())), ['', 'Kendaraan', 'Status', 'Driver', 'Pool', 'Odometer', 'Detail']);
  assert.equal(await count(p, rows), 10);
  assert.deepEqual(await text(p, '[data-range]'), ['1–10 dari 16 kendaraan']);
  assert.equal(await count(p, 'table svg.vehicle'), 0);
  assert.equal(await count(p, 'select'), 0);
  const first = await p.eval(() => [...document.querySelectorAll('tbody tr:first-child td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim()));
  assert.deepEqual(first.slice(1, 3), ['B 7720 SDA Mercedes-Benz OH 1626', 'Tidak siap']);
  assert.match(first[3], /Dedi Wahyu \+1$/);
  assert.deepEqual(first.slice(4, 6), ['Pool Bus Antar-Jemput', '68.420 km']);
  assert.equal((await box(p, rows)).h >= 64 && (await box(p, rows)).h < 66, true);
  assert.deepEqual(p.errors, []);
});

test('pilihan filter sama dengan halaman lama, dengan label singkat', async () => {
  const p = await b.open(PAGE);
  const options = (id) => p.eval((host) => [...document.querySelectorAll(`#${host} [role=option]`)].map((n) => n.textContent.trim()), id);
  assert.deepEqual(await options('filter-status'), ['Semua Status', 'Tidak siap', 'Ada catatan', 'Belum dinilai', 'Siap', 'Maintenance']);
  for (const key of ['cat', 'type', 'unit']) assert.deepEqual(await options(`filter-${key}`), fixture.filters[key].map(([, label]) => label));
  assert.deepEqual(await text(p, '.toolbar .dropdown-button'), ['Status', 'Kategori', 'Tipe', 'Unit Kerja']);
});

test('pencarian dan filter berlaku bersamaan, mulai lagi dari halaman 1', async () => {
  const p = await b.open(PAGE);
  await p.click('.pager button', '2');
  assert.deepEqual(await text(p, '[data-range]'), ['11–16 dari 16 kendaraan']);
  await pick(p, 'filter-type', 'Hiace');
  assert.deepEqual(await text(p, '[data-range]'), ['1–5 dari 5 kendaraan']);
  assert.equal(await count(p, '.pager nav'), 0);
  await pick(p, 'filter-unit', 'Pool Regional 1');
  assert.equal(await count(p, rows), 3);
  await search(p, 'budi');
  assert.deepEqual(await plates(p), ['B 1190 HJK', 'B 5521 NNO']);
  await search(p, 'tidak ada');
  assert.deepEqual(await text(p, '#fleet-rows'), ['Tidak ada kendaraan yang cocok. Ubah pencarian atau filter.']);
  await search(p, '');
  await pick(p, 'filter-unit', 'Semua Unit Kerja');
  await pick(p, 'filter-type', 'Semua Tipe');
  await pick(p, 'filter-status', 'Maintenance');
  assert.equal(await count(p, rows), 3);
});

test('Plot Driver dan kotak centang tidak membuka detail', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { window.plot = []; FleetPage.start({ onAdd: () => window.plot.push('tambah'), onEdit() {}, onPlot: (plate) => window.plot.push(plate) }); });
  await p.click(`${row('B 6602 TRE')} button`, 'Plot Driver');
  await p.click('.page-head button', 'Tambah');
  assert.deepEqual(await p.eval(() => window.plot), ['B 6602 TRE', 'tambah']);
  await p.click(`${row('B 6602 TRE')} .checkbox`);
  assert.equal(await p.eval(() => location.hash), '');
  assert.deepEqual(await text(p, '[data-selected]'), ['1 dipilih']);
});

test('memilih baris', async () => {
  const p = await b.open(PAGE);
  await p.click('thead .checkbox');
  assert.deepEqual(await text(p, '[data-selected]'), ['10 dipilih']);
  assert.deepEqual(await text(p, '#fleet-delete'), ['Hapus 10']);
  await p.click('.pager button', '2');
  assert.deepEqual(await text(p, '[data-selected]'), ['10 dipilih']);
  assert.equal(await p.eval(() => document.querySelector('thead .checkbox').checked), false);
  await p.click(`${row('B 5108 GTA')} .checkbox`);
  assert.equal(await p.eval(() => document.querySelector('thead .checkbox').indeterminate), true);
  await p.click('.pager button', 'Pilih semua 16');
  assert.deepEqual(await text(p, '[data-selected]'), ['16 dipilih']);
  assert.equal(await count(p, '[data-all]'), 0);
  await p.click('.pager button', 'Kosongkan');
  assert.equal(await count(p, '[data-selected]'), 0);
  assert.equal(await p.eval(() => document.querySelectorAll('.checkbox:checked').length), 0);
  await p.click(`${row('B 5108 GTA')} .checkbox`);
  await search(p, 'hino');
  assert.equal(await count(p, '[data-selected]'), 0);
});

test('hapus beberapa menghapus tepat yang dipilih', async () => {
  const p = await b.open(PAGE);
  assert.equal(await p.eval(() => document.querySelector('#fleet-delete').getAttribute('aria-disabled')), 'true');
  await p.click('#fleet-delete');
  assert.deepEqual(await text(p, '[role=status]'), ['Centang kendaraan yang ingin dihapus dulu.']);
  const target = ['B 7720 SDA', 'B 6602 TRE', 'B 3307 KLM'];
  for (const plate of target) await p.click(`${row(plate)} .checkbox`);
  assert.equal(await p.eval(() => document.querySelector('#fleet-delete').getAttribute('aria-disabled')), 'false');
  await p.click('#fleet-delete');
  const [dialog] = await text(p, 'dialog[open]');
  for (const plate of target) assert.ok(dialog.includes(plate), dialog);
  assert.match(dialog, /Riwayatnya tetap tersimpan untuk audit\./);
  await p.click('dialog[open] button', 'Batal');
  assert.equal(await p.eval(() => FleetData.vehicles().length), 16);
  assert.deepEqual(await text(p, '[data-selected]'), ['3 dipilih']);
  await p.click('#fleet-delete');
  await p.click('dialog[open] button', 'Hapus');
  await p.until(() => FleetData.vehicles().length === 13);
  assert.deepEqual(await p.eval((list) => list.filter((plate) => FleetData.get(plate)), target), []);
  assert.deepEqual(await text(p, '[data-range]'), ['1–10 dari 13 kendaraan']);
  assert.deepEqual(await text(p, '[role=status]'), ['Data mobil dinas berhasil dihapus. Catatan historis tetap tersimpan untuk audit.']);
  await p.click('.pager button', '2');
  await p.click('thead .checkbox');
  await p.click('#fleet-delete');
  await p.click('dialog[open] button', 'Hapus');
  await p.until(() => FleetData.vehicles().length === 10);
  assert.deepEqual(await text(p, '[data-range]'), ['1–10 dari 10 kendaraan']);
  assert.deepEqual(p.errors, []);
});

test('kartu: 12 per halaman, bergambar, pilihan diingat', async () => {
  const p = await b.open(PAGE);
  await p.click('[data-view=cards]');
  assert.equal(await count(p, '.card'), 12);
  assert.equal(await count(p, '.card svg.vehicle'), 12);
  assert.deepEqual(await text(p, '[data-range]'), ['1–12 dari 16 kendaraan']);
  const [first] = await text(p, '.card');
  assert.match(first, /^Bus Tidak siap Mercedes-Benz OH 1626 B 7720 SDA 2022 68\.420 km Pool Bus Antar-Jemput (DW )?Dedi Wahyu \+1$/);
  await p.click(`${row('B 7720 SDA')} .checkbox`);
  assert.equal(await p.eval(() => location.hash), '');
  assert.deepEqual(await text(p, '[data-selected]'), ['1 dipilih']);
  await p.reload();
  assert.equal(await count(p, '.card'), 12);
  await p.click('[data-view=table]');
  await p.reload();
  assert.equal(await count(p, rows), 10);
});

test('penyimpanan rusak atau diblokir kembali ke tabel', async () => {
  const rusak = await b.open(PAGE, { storage: { 'nexa-fleet-view': '{x', 'nexa-theme': '1', 'nexa-sidebar-collapsed': 'ya' } });
  assert.equal(await count(rusak, rows), 10);
  assert.deepEqual(rusak.errors, []);
  const blokir = await b.open(PAGE, { blockStorage: true });
  await blokir.click('[data-view=cards]');
  assert.equal(await count(blokir, '.card'), 12);
  assert.deepEqual(blokir.errors, []);
});

test('teks dari input tampil sebagai tulisan, tipe tanpa ilustrasi memakai gambar mobil', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => {
    FleetData.addType('Sedan "VIP" <i>');
    FleetData.update('B 7720 SDA', { brand: 'A<b>"&', model: '<img src=x onerror=alert(1)>', type: 'Sedan "VIP" <i>', drivers: ['<u>X</u> Y'] });
    FleetPage.refresh();
  });
  assert.ok((await text(p, row('B 7720 SDA')))[0].includes('A<b>"& <img src=x onerror=alert(1)>'));
  assert.equal(await count(p, '#fleet-rows img, #fleet-rows u'), 0);
  await p.click('[data-view=cards]');
  const same = await p.eval(() => document.querySelector('[data-plate="B 7720 SDA"] svg.vehicle').innerHTML === document.querySelector('[data-plate="B 6602 TRE"] svg.vehicle').innerHTML);
  assert.equal(same, true);
  assert.equal(await count(p, '#fleet-rows img, #fleet-rows u'), 0);
  await pick(p, 'filter-type', 'Sedan "VIP" <i>');
  assert.equal(await count(p, '.card'), 1);
});

test('kontras tetap cukup, juga di baris terpilih', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await b.open(PAGE, { scheme });
    await p.click('thead .checkbox');
    assert.deepEqual(await lowContrast(p, 'body *'), [], `tabel ${scheme}`);
    await p.click('[data-view=cards]');
    assert.deepEqual(await lowContrast(p, 'body *'), [], `kartu ${scheme}`);
  }
});

test('tata letak di 1440, 1024, dan 375', async () => {
  const p = await b.open(PAGE);
  for (const width of [1440, 1024]) {
    await p.resize(width, 900);
    assert.equal(await noSideScroll(p), true);
    const [panel, find, views] = [await box(p, '#fleet-rows .panel'), await box(p, '.search'), await box(p, '.view-switch')];
    assert.ok(Math.abs(panel.x - find.x) <= 1, `kiri ${width}`);
    assert.ok(Math.abs(panel.right - views.right) <= 1, `kanan ${width}`);
    assert.ok((await box(p, '.toolbar')).h < 45, `satu baris ${width}`);
  }
  assert.deepEqual(await text(p, 'thead th:not(.sr-only)').then((t) => t.filter(Boolean).slice(0, 4)), ['Kendaraan', 'Status', 'Driver', 'Pool']);
  await p.resize(375, 812);
  await p.until(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility === 'hidden');
  assert.equal(await noSideScroll(p), true);
  assert.deepEqual((await text(p, 'thead th')).filter(Boolean), ['Kendaraan', 'Status']);
  const top = async (sel) => (await box(p, sel)).y;
  assert.ok(Math.abs((await top('.search')) - (await top('.view-switch'))) < 5);
  assert.equal(await top('#fleet-delete'), await top('#fleet-add'));
  assert.ok((await top('#filter-status')) > (await top('.search')) + 30);
  assert.equal(new Set(await p.eval(() => [...document.querySelectorAll('.toolbar .dropdown')].map((n) => n.getBoundingClientRect().top))).size, 1);
  await pick(p, 'filter-status', 'Belum dinilai');
  await pick(p, 'filter-unit', 'Pool Regional 2');
  assert.equal(await noSideScroll(p), true);
  await p.click('[data-view=cards]');
  assert.equal(await noSideScroll(p), true);
});

test('pilihan tidak menyisakan kendaraan yang tidak terlihat', async () => {
  // Plat hanya ditulis ulang: pilihan lama tidak boleh tersisa sebagai "Hapus 1" yang tidak menghapus apa-apa.
  const p = await b.open(PAGE);
  await p.click(`${row('B 7720 SDA')} .checkbox`);
  await p.eval(() => { FleetData.update('B 7720 SDA', { plate: 'B-7720-SDA' }); FleetPage.refresh(); });
  assert.equal(await p.eval(() => document.querySelector('#fleet-delete').getAttribute('aria-disabled')), 'true');
  // Kendaraan keluar dari hasil pencarian sesudah drivernya dilepas.
  await search(p, 'budi');
  await p.click(`${row('B 1190 HJK')} .checkbox`);
  await p.click(`${row('B 5521 NNO')} .checkbox`);
  await p.eval(() => { FleetData.setDrivers('B 1190 HJK', []); FleetPage.refresh(); });
  assert.deepEqual(await text(p, '#fleet-delete'), ['Hapus 1']);
  await p.click('#fleet-delete');
  assert.match((await text(p, 'dialog[open]'))[0], /^Hapus B 5521 NNO\?/);
});
