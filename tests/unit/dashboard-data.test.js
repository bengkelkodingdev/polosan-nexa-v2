const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-lama/dashboard.json');

// Pekerjaan perawatan dan saran disimpan di browser; di sini keduanya selalu data awal.
Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
test.after(() => { delete globalThis.sessionStorage; });
const DashboardData = require('../../assets/admin/dashboard-data.js');
const FleetData = require('../../assets/admin/fleet-data.js');
const DriverData = require('../../assets/admin/driver-data.js');

const fleet = (keep) => ({ ...FleetData, vehicles: () => FleetData.vehicles().filter(keep) });
const quiet = { ...DriverData, queue: () => [] };
const noMaint = { active: () => [], status: () => '' };
const noSale = { state: () => ({ suggestions: [], requests: [] }) };

test('isi dashboard dari data halaman lain', () => {
  const d = DashboardData.read();
  assert.equal(d.title, '3 kendaraan tidak siap');
  assert.deepEqual(d.stats.map((s) => [s.label, s.value, s.unit, s.note]), [
    ['Total mobil dinas', 16, 'unit aktif', '14 Pool (GPS) · 2 Melekat'],
    ['Armada tidak siap jalan', 3, 'unit diblokir', '+ 2 belum dinilai hari ini'],
    ['Dokumen perlu perhatian', 4, 'dokumen', '1 kedaluwarsa · 3 habis ≤60 hari'],
    ['Servis jatuh tempo', 2, 'jadwal', '1 terlambat · 1 dalam ≤30 hari']]);
  assert.deepEqual(d.readiness.map((r) => [r.count, r.percent]), [[5, 31], [6, 38], [3, 19], [2, 13]]);  // Siap, Ada catatan, Tidak siap, Belum dinilai
  assert.deepEqual(d.actions.map((a) => a.count), [3, 1, 2, 3, 2, 1, 2]);
  assert.equal(d.actions[1].sub, 'KIR B 1190 HJK habis 18 Nov 2026');
  assert.deepEqual(d.due.map((x) => [x.plate, x.status]), [['B 6602 TRE', 'Terlambat'], ['B 1190 HJK', 'Kedaluwarsa'], ['B 8812 FAD', '9 hari'],
    ['B 4470 UVW', '21 hari'], ['B 3307 KLM', '38 hari'], ['B 1234 XY', '45 hari']]);
  assert.deepEqual(d.drivers.map((x) => [x.id, x.status]), [['DRV-004', 'Tidak siap'], ['DRV-002', 'Verifikasi'], ['DRV-003', '20 hari'], ['DRV-001', 'Lengkap'], ['DRV-005', 'Lengkap']]);
  assert.equal(d.driverNote, '3 driver aktif · 2 siap bertugas');
});

test('label, satuan, tautan, dan urutan sama dengan halaman lama', () => {
  const d = DashboardData.read();
  assert.deepEqual(d.stats.map(({ label, unit, href }) => ({ label, unit, href })), lama.stats);
  assert.deepEqual(d.actions.map(({ label, href }) => ({ label, href })), lama.actions.rows);
  // Keterangan pertama berisi hitungan, tiga lainnya kalimat tetap.
  assert.equal(d.readiness[0].note, '5 Pool · 0 Melekat');
  assert.deepEqual(d.readiness.slice(1).map((r) => r.note), lama.readiness.rows.slice(1).map((r) => r.note));
});

test('keterangan tindak lanjut menyebut dua plat pertama', () => {
  assert.deepEqual(DashboardData.read().actions.map((a) => a.sub), [
    'B 7720 SDA & B 1190 HJK dan 1 lainnya', 'KIR B 1190 HJK habis 18 Nov 2026', 'Diajukan Manager · B 7720 SDA & B 1234 XY', 'Unggahan dari aplikasi mobile',
    'B 8812 FAD & B 6602 TRE · nota & Check Service Manager', 'B 4470 UVW · usulan penjualan', 'B 1234 XY · penjualan & B 1190 HJK · penghapusan']);
});

test('keterangan jatuh tempo dan pengemudi', () => {
  const d = DashboardData.read();
  assert.deepEqual(d.due.map((x) => [x.model, x.note, x.date]), [
    ['Toyota Innova Zenix', 'Servis berkala terlambat 23 hari', '2026-11-03'], ['Toyota Hiace Commuter', 'KIR sudah kedaluwarsa', '2026-11-18'],
    ['Toyota Hiace Premio', 'Servis berkala 62.000 km', '2026-12-04'], ['Hino RK8', 'Pajak tahunan', '2026-12-16'], ['Toyota Camry', 'Asuransi kendaraan', '2027-01-02'], ['Mercedes-Benz OH 1626', 'KIR', '2027-01-09']]);
  assert.deepEqual(d.drivers.map((x) => [x.name, x.sim, x.mcu]), [
    ['Dedi Wahyu', 'SIM B2 kedaluwarsa sejak 14 Mar 2026', 'Belum ada'], ['Budi Setiadi', 'SIM B1 kedaluwarsa sejak 4 Sep 2026', 'Berlaku'],
    ['Ahmad Fauzi', 'SIM B2 berakhir 20 Jan 2027', 'Berakhir 15 Des 2026'], ['Supardi Ardiansyah', 'Berlaku', 'Berlaku'], ['Gita Rahayu', 'Berlaku', 'Berlaku']]);
});

test('judul menyebut keadaan terpenting yang masih ada', () => {
  const title = (...gone) => DashboardData.read({ fleet: fleet((v) => !gone.includes(v.status)) }).title;
  assert.equal(title('TIDAK SIAP JALAN'), '2 kendaraan belum dinilai');
  assert.equal(title('TIDAK SIAP JALAN', 'BELUM DINILAI'), '6 kendaraan ada catatan');
  assert.equal(title('TIDAK SIAP JALAN', 'BELUM DINILAI', 'SIAP DENGAN CATATAN'), 'Semua kendaraan siap');
});

test('tanpa kendaraan sama sekali', () => {
  const d = DashboardData.read({ fleet: fleet(() => false), driver: { ...quiet, drivers: () => [] }, maint: noMaint, sale: noSale });
  assert.equal(d.title, 'Belum ada kendaraan');
  assert.deepEqual(d.readiness.map((r) => [r.count, r.percent]), [[0, 0], [0, 0], [0, 0], [0, 0]]);
  assert.deepEqual(d.stats.map((s) => s.value), [0, 0, 0, 0]);
  assert.deepEqual([d.due, d.drivers, d.actions.map((a) => a.count)], [[], [], [0, 0, 0, 0, 0, 0, 0]]);
  assert.doesNotMatch(JSON.stringify(d), /NaN|undefined|null/);
});

test('tindak lanjut berjumlah 0 turun tanpa mengubah urutan lainnya', () => {
  const label = (d) => d.actions.map((a) => a.label);
  const all = label(DashboardData.read());
  const d = DashboardData.read({ driver: quiet, maint: noMaint });
  assert.deepEqual(label(d), [all[0], all[1], all[5], all[6], all[2], all[3], all[4]]);
  assert.deepEqual(d.actions.map((a) => a.count), [3, 1, 1, 2, 0, 0, 0]);
  const empty = DashboardData.read({ sale: noSale }).actions.slice(-2);
  assert.deepEqual(empty.map((a) => a.sub), ['Tidak ada saran baru', 'Tidak ada pengajuan menunggu']);
});

test('driver dengan MCU habis tidak siap walaupun SIM-nya sedang diverifikasi', () => {
  const one = (change) => DashboardData.read({ driver: { ...DriverData, drivers: () => [{ ...DriverData.get('DRV-002'), ...change }] } }).drivers[0];
  assert.equal(one({ mcu: '2026-11-01' }).status, 'Tidak siap');
  assert.equal(one({ pending: false }).status, 'Tidak siap');
  assert.equal(one({ sims: [], mcu: '' }).sim, 'Belum ada');
});
