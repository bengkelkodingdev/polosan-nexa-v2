import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, noSideScroll, cutOff, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-driver.html';
const P = page('driver');
const tabTo = async (p, label) => { await p.eval((name) => [...document.querySelectorAll('#driver-detail [role=tab]')].find((t) => t.textContent.trim().startsWith(name)).click(), label); return text(p, '#driver-detail tbody tr'); };
const tile = (p, label) => p.eval((name) => [...document.querySelectorAll('.tile')].find((n) => n.querySelector('dt').textContent === name).querySelector('dd').innerText.replace(/\s+/g, ' ').trim(), label);
const BARU = { name: 'Rudi & <b>', user: 'rudi', join: '2026-11-01', status: 'Active', phone: '0811', email: '', addr: '', nip: '', unit: 'Pool Kantor Pusat', assign: 'Pool (bergantian)', vehicle: '-', sims: [{ type: 'SIM A', num: 'SIM-A-1', exp: '2028-01-01' }] };

test('judul, kolom, dan isi baris', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p'), await text(p, '#ui-crumbs')], [['Driver'], ['SIM, kesehatan, dan armada setiap pengemudi'], ['Admin / Driver']]);
  assert.deepEqual(await P.heads(p), ['Driver', 'Kesehatan Pra-Trip', 'Masa Berlaku SIM', 'Armada Terplot', 'Status Akun', 'Detail']);
  assert.match((await text(p, P.row('DRV-002')))[0], /^Budi Setiadi 081299887766 Tidak sehat Kedaluwarsa 4 Sep 2026 B 5521 NNO - Hiace Commuter Pool \(bergantian\) Active/);
  assert.match((await text(p, P.row('DRV-001')))[0], /Berlaku 12 Mar 2027 · \+1 SIM/);
  assert.deepEqual(await text(p, '#driver-list .page-actions button'), ['Verifikasi Dokumen 3', 'Hapus', 'Tambah']);
  assert.deepEqual(p.errors, []);
});

test('pencarian dan filter', async () => {
  const p = await b.open(PAGE);
  await P.search(p, 'drv-004'); assert.deepEqual(await P.names(p), ['Dedi Wahyu']);
  await P.search(p, 'mcu 1 feb'); assert.deepEqual(await P.names(p), ['Budi Setiadi']);
  await P.search(p, 'sim c'); assert.deepEqual(await P.names(p), ['Gita Rahayu']);
  await P.search(p, 'tidak mungkin'); assert.deepEqual(await text(p, '#driver-rows'), ['Tidak ada driver yang cocok. Ubah pencarian atau filter.']);
  await P.search(p, ''); await P.pick(p, 'expiry', 'Kedaluwarsa'); assert.deepEqual(await P.names(p), ['Budi Setiadi', 'Dedi Wahyu']);
  await P.pick(p, 'license', 'SIM B1'); assert.deepEqual(await P.names(p), ['Budi Setiadi']);
  const options = (key) => p.eval((k) => [...document.querySelectorAll(`#filter-${k} [role=option]`)].map((n) => n.textContent.trim()), key);
  assert.deepEqual([await options('license'), await options('expiry')], [old('driver').filters.license, old('driver').filters.status]);
});

// Judul kelompok lama dilebur, dan MCU pindah dari bawah nama ke detail.
const MAP = {
  'Informasi SIM (Multiple Lisensi)': 'Informasi SIM', '1 SIM': 'Informasi SIM 1', '2 SIM': 'Informasi SIM 2',
  'Informasi Kontak & Domisili': 'Status Akun', 'Kepegawaian & Penugasan': 'Status Akun', 'MCU belum ada': 'Status MCU Belum ada',
};
const mapFor = (texts) => ({ ...MAP, ...Object.fromEntries(texts.filter((t) => /^MCU \d/.test(t)).map((t) => [t, t.replace('MCU', 'Berlaku s/d')])) });

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  const rows = old('driver').rows;
  assert.equal(Object.keys(rows).length, 5);
  for (const [id, texts] of Object.entries(rows)) assert.deepEqual(missing(texts, await P.all(p, id), mapFor(texts)), [], id);
  assert.deepEqual(p.errors, []);
});

test('detail: alamat, kotak, ubin, dan urutan tab', async () => {
  const p = await b.open(PAGE);
  await P.open(p, 'DRV-001');
  assert.deepEqual([await text(p, 'h1'), await text(p, '#ui-crumbs'), await p.eval(() => location.hash)], [['Supardi Ardiansyah'], ['Admin / Driver / DRV-001'], '#DRV-001']);
  assert.deepEqual(await text(p, '#driver-detail .page-actions button'), ['Suspend', 'Edit', 'Hapus']);
  assert.deepEqual(await text(p, '#driver-detail .panel h3'), ['Status Akun', 'Armada Terplot']);
  assert.deepEqual(await text(p, '.tile dt'), ['Kesehatan Pra-Trip', 'Jumlah Insiden', 'Status MCU', 'Tanggal Bergabung']);
  assert.equal(await tile(p, 'Kesehatan Pra-Trip'), 'Sehat 25 Nov 2026 05:42');
  assert.deepEqual(await text(p, '[role=tab]'), ['Informasi SIM 2', 'Dokumen 4', 'Riwayat Mobil yang Dipakai 3', 'Performa & Keamanan']);
  const heads = () => p.eval(() => [...document.querySelectorAll('#driver-detail thead th')].map((n) => n.textContent.trim()));
  assert.deepEqual(await tabTo(p, 'Dokumen'), ['KTP Seumur hidup Admin Lengkap', 'SIM B2 (SIM-B2-990123) 12 Mar 2027 Admin Lengkap', 'SIM A (SIM-A-990124) 18 Apr 2028 Admin Lengkap', 'Sertifikat Defensive Driving 1 Sep 2027 Admin Lengkap']);
  assert.deepEqual(await heads(), ['Dokumen', 'Berlaku Sampai', 'Sumber', 'Status']);
  assert.equal((await tabTo(p, 'Riwayat Mobil yang Dipakai')).length, 3);
  assert.deepEqual(await heads(), ['Tanggal', 'Kendaraan', 'Tujuan / Jarak', 'Temuan']);
  assert.deepEqual(await tabTo(p, 'Performa & Keamanan'), ['Belum ada data performa untuk driver ini.']);
});

test('driver tanpa MCU, dan driver baru tanpa pra-trip serta perjalanan', async () => {
  const p = await b.open(`${PAGE}#DRV-004`);
  assert.deepEqual([await tile(p, 'Status MCU'), await tile(p, 'Jumlah Insiden')], ['Belum ada', '3 incidents']);
  await p.eval((payload) => { DriverData.add(payload); DriverPage.show(null); DriverPage.refresh(); }, BARU);
  assert.equal((await P.names(p))[0], 'Rudi & <b>');
  assert.match((await text(p, P.row('DRV-006')))[0], /Belum Pra-Trip .*Plot Armada/);
  await P.open(p, 'DRV-006');
  assert.deepEqual([await tile(p, 'Kesehatan Pra-Trip'), await tile(p, 'Status MCU')], ['Belum Pra-Trip', 'Belum ada']);
  assert.deepEqual(await tabTo(p, 'Riwayat Mobil yang Dipakai'), ['Belum ada perjalanan.']);
  const all = (await text(p, '#driver-detail')).join();
  assert.ok(!/undefined|null|NaN/.test(all) && all.includes('Belum di-plot'), all);
  assert.deepEqual(p.errors, []);
});

test('tampilan kartu berisi data yang sama dan diingat', async () => {
  const p = await b.open(PAGE);
  await p.click('[data-view=cards]');
  assert.deepEqual(await text(p, P.row('DRV-001')), ['Driver Active SA Supardi Ardiansyah 081122334455 SIM B2 SIM A Berlaku 12 Mar 2027 · +1 SIM B 1234 XY - Bus Medium Pool (bergantian) Sehat']);
  assert.match((await text(p, P.row('DRV-003')))[0], /Plot Armada Izin$/);
  assert.equal(await p.eval(() => localStorage.getItem('nexa-driver-view')), 'cards');
  await p.eval(() => DriverPage.start({}));
  assert.equal(await count(p, '#driver-rows .card'), 5);
  await P.open(p, 'DRV-005');
  assert.deepEqual(await text(p, 'h1'), ['Gita Rahayu']);
});

test('Plot Armada di baris tidak membuka detail', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { window.asked = []; DriverPage.start({ onPlot: (id) => asked.push(id) }); });
  await p.click(`${P.row('DRV-003')} button`, 'Plot Armada');
  assert.deepEqual(await p.eval(() => [asked, location.hash]), [['DRV-003'], '']);
  await P.open(p, 'DRV-005');
  await p.click('#driver-detail button', 'Atur Plotting');
  assert.deepEqual(await p.eval(() => asked), ['DRV-003', 'DRV-005']);
});

test('hapus dua lewat centang menyisakan persis tiga', async () => {
  const p = await b.open(PAGE);
  for (const id of ['DRV-002', 'DRV-004']) await p.click(`${P.row(id)} .checkbox`);
  await p.click('#driver-delete');
  assert.deepEqual(await text(p, 'dialog h2'), ['Hapus 2 driver?']);
  await p.click('dialog button', 'Hapus');
  await p.until(() => !document.querySelector('dialog'));
  assert.deepEqual(await P.names(p), ['Supardi Ardiansyah', 'Ahmad Fauzi', 'Gita Rahayu']);
  assert.deepEqual(await text(p, '[role=status]'), ['Data driver berhasil dihapus!']);
});

test('Suspend mengubah status dan tombolnya', async () => {
  const p = await b.open(`${PAGE}#DRV-004`);
  const state = async () => [await text(p, '#driver-detail .panel:first-child header .status'), (await text(p, '#driver-detail .page-actions button'))[0]];
  assert.deepEqual(await state(), [['Suspended'], 'Aktifkan']);
  await p.click('[data-act=suspend]');
  assert.deepEqual(await state(), [['Active'], 'Suspend']);
  assert.deepEqual(await text(p, '[role=status]'), ['Status pengemudi "Dedi Wahyu" diubah menjadi Active.']);
  await p.click('#driver-detail [data-back]');
  assert.match((await text(p, P.row('DRV-004')))[0], /Active$/);
});

test('ponsel: tombol tinggal ikon, tanpa geser samping', async () => {
  const p = await b.open(PAGE, { width: 375, height: 812 });
  assert.deepEqual(await text(p, '#driver-list .page-actions button'), ['3', '', 'Tambah']);
  assert.deepEqual(await p.eval(() => ['[data-act=verify]', '#driver-delete'].map((s) => document.querySelector(s).getAttribute('aria-label'))), ['Verifikasi Dokumen 3', 'Hapus']);
  assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []]);
  // Subjudul punya barisnya sendiri di bawah tombol, bukan terjepit di sampingnya.
  assert.equal(await p.eval(() => { const n = document.querySelector('#driver-list .page-head p'); return Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)); }), 1);
  await P.open(p, 'DRV-002');
  assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []]);
});

test('tepi kotak detail segaris', async () => {
  const p = await b.open(`${PAGE}#DRV-001`);
  for (const width of [1440, 1024]) {
    await p.resize(width, 900);
    const edges = await p.eval(() => [...document.querySelectorAll('#driver-detail .detail-grid > .panel, #driver-detail .tile')].map((n) => { const r = n.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }));
    const [status, plot] = edges;
    const tab = edges.at(-1);
    assert.ok(edges.every(([left, right]) => left >= tab[0] - 1 && right <= tab[1] + 1), JSON.stringify(edges));
    assert.ok(Math.abs(Math.min(...edges.map((e) => e[0])) - tab[0]) <= 1 && Math.abs(Math.max(...edges.map((e) => e[1])) - tab[1]) <= 1, JSON.stringify(edges));
    assert.ok(Math.abs(status[2] - plot[2]) <= 1 && Math.abs(status[3] - plot[3]) <= 1, JSON.stringify([status, plot]));
  }
});
