import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { PAGE, fixture, text, count, noSideScroll, plates, row, search, lowContrast } from './fleet-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const D = 'dialog[open]';
const fill = async (p, values) => {
  for (const [name, value] of Object.entries(values)) {
    await p.eval((n) => { const i = document.querySelector(`dialog[open] [name=${n}]`); i.focus(); if (i.select) i.select(); }, name);
    await p.type(value);
  }
};
const choose = async (p, field, label) => { await p.click(`${D} #form-${field} .dropdown-button`); await p.click(`${D} #form-${field} [role=option] span`, label); };
const error = async (p) => (await text(p, `${D} .form-error`)).filter(Boolean);
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const identity = { plate: 'b 9 new', brand: 'Hino', model: 'RK8' };
const next = (p) => p.click(`${D} button`, 'Lanjut');

test('label dan nilai awal formulir Tambah', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('dialog[open] .form-label')].map((n) => n.textContent.replace(/\s+/g, ' ').trim())), fixture.wizardLabels);
  assert.match((await text(p, `${D} .form-head`))[0], /^Tambah Mobil Dinas Wizard pendaftaran armada baru \(3 langkah\)/);
  assert.deepEqual(await text(p, `${D} .steps`), ['1 Identitas Plat & Model 2 Penempatan Unit & Teknis 3 Dokumen & Plot Legal & Driver']);
  assert.equal(await p.eval(() => document.activeElement.name), 'plate');
  const values = await p.eval(() => Object.fromEntries([...document.querySelectorAll('dialog[open] input[name], dialog[open] textarea')].filter((i) => i.type !== 'checkbox').map((i) => [i.name, i.value])));
  assert.deepEqual(values, { plate: '', brand: '', model: '', year: '2024', odo: '0', holder: '', vin: '', engine: '', note: '', kir: '2027-06-30', stnk: '2027-09-01', pajak: '2027-03-20', asuransi: '2027-07-15' });
  assert.deepEqual(await p.eval(() => ['type', 'cat', 'unit', 'fuel'].map((k) => document.querySelector(`#form-${k} .dropdown-button`).textContent.trim())), ['Bus', 'Pool (dilacak GPS, bergantian)', 'Pool Kantor Pusat', 'Solar']);
  assert.equal(await count(p, 'select'), 0);
});

test('langkah wajib diisi, lalu kendaraan bertambah', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  await next(p);
  assert.deepEqual(await error(p), ['Lengkapi Plat Nomor, Tipe Mobil Dinas, Brand, Model, dan Tahun Kendaraan terlebih dahulu.']);
  await p.click(`${D} .steps li:last-child button`);
  assert.equal((await error(p)).length, 1);
  await fill(p, identity);
  await p.key('Enter');
  assert.deepEqual(await error(p), []);
  await choose(p, 'cat', 'Melekat (ditugaskan tetap ke pejabat)');
  assert.match((await text(p, `${D} [for=form-holder]`))[0], /\(wajib untuk Melekat\)/);
  await next(p);
  assert.deepEqual(await error(p), ['Untuk kategori Melekat, isi nama Pemegang jabatan terlebih dahulu.']);
  await fill(p, { holder: 'Kepala <b>Biro</b>', note: '<img src=x onerror=alert(1)>' });
  assert.deepEqual(await text(p, `${D} .form-hint`), ['Status kesiapan (Siap / Ada catatan / Tidak siap / Maintenance) dihitung otomatis dari dokumen, checklist, dan perawatan.']);
  await next(p);
  await p.click(`${D} [value="Gita Rahayu"]`);
  await p.click(`${D} button`, 'Simpan Data');
  await closed(p);
  assert.deepEqual(await toast(p), ['Mobil dinas "B 9 NEW" berhasil ditambahkan.']);
  assert.deepEqual(await text(p, '[data-range]'), ['1–10 dari 17 kendaraan']);
  assert.equal(await p.eval(() => document.activeElement.id), 'fleet-add');
  await search(p, 'b 9 new');
  assert.match((await text(p, row('B 9 NEW')))[0], /B 9 NEW Hino RK8 Belum dinilai (GR )?Gita Rahayu Melekat Kantor Pusat 0 km/);
  await p.click(`${row('B 9 NEW')} .row-name`);
  await p.until(() => document.querySelector('#fleet-detail h1'));
  assert.deepEqual(await text(p, '.reason p'), ['<img src=x onerror=alert(1)>']);
  assert.equal(await count(p, '#fleet-detail img'), 0);
  assert.deepEqual(p.errors, []);
});

test('plat ganda ditolak dan formulir kembali ke langkah 1', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  await fill(p, { ...identity, plate: 'b 7720 sda' });
  await next(p);
  await next(p);
  await p.click(`${D} button`, 'Simpan Data');
  assert.deepEqual(await error(p), ['Plat nomor sudah terdaftar.']);
  assert.equal(await p.eval(() => document.activeElement.name), 'plate');
  assert.equal(await p.eval(() => FleetData.vehicles().length), 16);
});

test('angka di luar batas tidak bisa dilanjutkan', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  await fill(p, { ...identity, year: '1800' });
  await next(p);
  assert.equal(await p.eval(() => document.activeElement.name), 'year');
  await fill(p, { year: '2022', odo: '-5' });
  await next(p);
  assert.equal(await p.eval(() => document.activeElement.name), 'odo');
});

test('edit dari detail: judul dan alamat mengikuti plat baru', async () => {
  const p = await b.open(`${PAGE}#B-7720-SDA`);
  await p.click('#fleet-detail button', 'Edit');
  assert.match((await text(p, `${D} .form-head`))[0], /^Edit Data Mobil Dinas Perbarui identitas, teknis, dokumen, dan plotting armada B 7720 SDA/);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=vin]').value), 'MHFAB8GS1203456P0');
  await fill(p, { plate: 'b 1 baru' });
  await next(p);
  await next(p);
  await p.click(`${D} button`, 'Simpan Data');
  await closed(p);
  assert.deepEqual(await text(p, 'h1'), ['B 1 BARU']);
  assert.equal(await p.eval(() => location.hash), '#B-1-BARU');
  assert.deepEqual(await toast(p), ['Data mobil dinas "B 1 BARU" berhasil diperbarui.']);
  assert.deepEqual(await text(p, '[role=tab]'), ['Dokumen 4', 'Riwayat Pemakaian 3', 'Riwayat Perawatan 2', 'Plotting Driver 2']);
  assert.deepEqual(await text(p, '.status-card header'), ['Status Maintenance Tidak siap']);
  assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Edit');
  await p.eval(() => FleetPage.show(null));
  assert.equal((await plates(p))[0], 'B 1 BARU');
});

test('tipe kendaraan: tambah, pakai yang ada, dan hapus', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  const open = () => p.click(`${D} #form-type .dropdown-button`);
  const types = () => p.eval(() => [...document.querySelectorAll('dialog[open] #form-type [role=option]')].map((n) => n.innerText.replace(/\s+/g, ' ').trim()));
  const filter = () => p.eval(() => [...document.querySelectorAll('#filter-type [role=option]')].map((n) => n.textContent.trim()));
  const add = async (name) => { await p.click(`${D} .dropdown-footer button`, 'Tambah Tipe'); if (name) await p.type(name); await p.key('Enter'); };
  await open();
  assert.deepEqual(await types(), ['Bus 5 unit', 'Hiace 5 unit', 'Mobil Dinas 6 unit']);
  assert.equal(await count(p, `${D} [data-remove-option]`), 0);
  await add('');
  assert.deepEqual(await text(p, `${D} .type-error`), ['Nama tipe tidak boleh kosong.']);
  await p.key('Escape');
  assert.deepEqual(await text(p, `${D} .dropdown-footer`), ['Tambah Tipe']);
  await add('Sedan VIP');
  assert.deepEqual(await toast(p), ['Tipe "Sedan VIP" berhasil ditambahkan.']);
  assert.equal(await p.eval(() => document.querySelector('#form-type .dropdown-button').textContent.trim()), 'Sedan VIP');
  assert.deepEqual(await filter(), ['Semua Tipe', 'Bus', 'Hiace', 'Mobil Dinas', 'Sedan VIP']);
  await open();
  await add('hiace');
  assert.deepEqual(await toast(p), ['Tipe "Hiace" sudah tersedia dan dipilih.']);
  assert.equal(await p.eval(() => document.querySelector('#form-type .dropdown-button').textContent.trim()), 'Hiace');
  await open();
  await p.click(`${D} [aria-label="Hapus tipe Sedan VIP"]`);
  assert.deepEqual(await toast(p), ['Tipe "Sedan VIP" dihapus.']);
  assert.deepEqual(await filter(), ['Semua Tipe', 'Bus', 'Hiace', 'Mobil Dinas']);
  // Esc menutup daftarnya dulu, baru formulirnya.
  await p.key('Escape');
  assert.equal(await count(p, D), 1);
  await p.key('Escape');
  await closed(p);
  assert.equal(await p.eval(() => document.activeElement.id), 'fleet-add');
  assert.deepEqual(p.errors, []);
});

test('plot driver dari daftar dan detail', async () => {
  const p = await b.open(PAGE);
  await p.click(`${row('B 6602 TRE')} button`, 'Plot Driver');
  const [dialog] = await text(p, D);
  assert.match(dialog, /^Plotting Driver ke Armada B 6602 TRE · Toyota Innova Zenix \(Melekat · Pool Transportasi VIP\) Tipe Mobil Dinas disarankan menggunakan SIM A\. Kategori Melekat disarankan 1 driver tetap\./);
  assert.match(dialog, /Dedi Wahyu SIM B2 · Pool Bus Antar-Jemput Kedaluwarsa/);
  await p.click(`${D} [value="Gita Rahayu"]`);
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  assert.deepEqual(await p.eval(() => FleetData.get('B 6602 TRE').drivers), []);
  assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Plot Driver');
  await p.key('Enter');
  await p.click(`${D} [value="Gita Rahayu"]`);
  await p.click(`${D} button`, 'Simpan Plotting');
  await closed(p);
  assert.deepEqual(await toast(p), ['Plotting driver untuk B 6602 TRE disimpan (1 driver).']);
  assert.match((await text(p, row('B 6602 TRE')))[0], /Gita Rahayu/);
  await p.eval(() => FleetPage.show('B 6602 TRE'));
  await p.click('#fleet-detail button', 'Atur Plotting Driver');
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [value="Gita Rahayu"]').checked), true);
  await p.click(`${D} [value="Dedi Wahyu"]`);
  await p.click(`${D} button`, 'Simpan Plotting');
  await closed(p);
  assert.deepEqual(await text(p, '.driver-card li span'), ['Gita Rahayu', 'Dedi Wahyu']);
});

test('batal tidak menyimpan; ponsel tanpa geser samping; kontras', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await b.open(`${PAGE}#B-7720-SDA`, { width: 375, height: 700, scheme });
    await p.click('#fleet-detail button', 'Edit');
    await fill(p, { brand: 'Lain' });
    for (let step = 1; step <= 3; step++) {
      assert.equal(await noSideScroll(p), true);
      assert.equal(await p.eval(() => [...document.querySelectorAll('dialog[open], dialog[open] .form-body')].every((n) => n.scrollWidth <= n.clientWidth)), true, `langkah ${step}`);
      assert.deepEqual(await lowContrast(p, 'dialog[open] *'), []);
      if (step < 3) await next(p);
    }
    await p.click(`${D} button`, 'Batal');
    await closed(p);
    assert.equal(await p.eval(() => FleetData.get('B 7720 SDA').brand), 'Mercedes-Benz');
    assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Edit');
    await p.close();
  }
});

test('klik di luar saat dropdown terbuka hanya menutup dropdown', async () => {
  const p = await b.open(PAGE);
  await p.click('#fleet-add');
  await fill(p, { plate: 'b 5 abc' });
  await p.click(`${D} #form-type .dropdown-button`);
  await p.clickAt(20, 880);
  assert.equal(await count(p, `${D} [role=listbox]`), 0);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=plate]').value), 'b 5 abc');
  await p.clickAt(20, 880);
  await closed(p);
});

test('menyimpan tanpa mengubah driver tidak menukar driver utama', async () => {
  const p = await b.open(`${PAGE}#B-7720-SDA`);
  await p.click('#fleet-detail button', 'Edit');
  await next(p);
  await next(p);
  await p.click(`${D} button`, 'Simpan Data');
  await closed(p);
  assert.deepEqual(await p.eval(() => FleetData.get('B 7720 SDA').drivers), ['Dedi Wahyu', 'Supardi Ardiansyah']);
  await p.click('#fleet-detail button', 'Atur Plotting Driver');
  await p.click(`${D} [value="Ahmad Fauzi"]`);
  await p.click(`${D} button`, 'Simpan Plotting');
  await closed(p);
  assert.deepEqual(await p.eval(() => FleetData.get('B 7720 SDA').drivers), ['Dedi Wahyu', 'Supardi Ardiansyah', 'Ahmad Fauzi']);
});

test('Back dengan formulir terbuka: yang belum diubah tertutup, yang sudah diubah tetap utuh', async () => {
  const hash = (p) => p.eval(() => location.hash);
  const back = async (p) => { await p.eval(() => new Promise((r) => { addEventListener('hashchange', () => setTimeout(r, 50), { once: true }); history.back(); })); };
  for (const label of ['Edit', 'Plot Driver']) {
    const p = await b.open(PAGE);
    await p.click(`${row('B 7720 SDA')} .row-name`);
    await p.until(() => document.querySelector('#fleet-detail h1'));
    await p.click('#fleet-detail button', label);
    if (label === 'Edit') await fill(p, { brand: 'Belum disimpan' }); else await p.click(`${D} [value="Gita Rahayu"]`);
    await back(p);
    assert.equal(await count(p, D), 1, label);
    assert.deepEqual(await text(p, 'h1'), ['B 7720 SDA']);
    assert.equal(await hash(p), '#B-7720-SDA');
    if (label === 'Edit') assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=brand]').value), 'Belum disimpan');
    await p.click(`${D} button`, 'Batal');
    await closed(p);
    await p.click('#fleet-detail button', label);
    await back(p);
    await closed(p);
    assert.deepEqual(await text(p, 'h1'), ['Mobil Dinas'], label);
    assert.equal(await hash(p), '');
    assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'B 7720 SDA');
    await p.close();
  }
  // Konfirmasi hapus ikut tertutup tanpa menghapus.
  const p = await b.open(PAGE);
  await p.click(`${row('B 7720 SDA')} .row-name`);
  await p.until(() => document.querySelector('#fleet-detail h1'));
  await p.click('#fleet-detail button', 'Hapus');
  await back(p);
  await closed(p);
  assert.equal(await p.eval(() => FleetData.vehicles().length), 16);
  assert.deepEqual(await text(p, 'h1'), ['Mobil Dinas']);
});
