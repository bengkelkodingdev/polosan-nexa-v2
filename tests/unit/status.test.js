const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../assets/ui/status.js');

test('label kendaraan, tidak peduli kapital', () => {
  assert.deepEqual(S.vehicle('TIDAK SIAP JALAN'), { key: 'TIDAK SIAP JALAN', label: 'Tidak siap', tone: 'bad' });
  assert.equal(S.vehicle('Siap Dengan Catatan').label, 'Ada catatan');   // maint-data.js
  assert.equal(S.vehicle('Siap Jalan').label, 'Siap');                   // vehicle-data.js
  assert.equal(S.vehicle('BELUM DINILAI').tone, 'idle');
});

test('label Driver', () => assert.deepEqual(
  ['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'TIDAK SIAP BERTUGAS', 'BELUM DEKLARASI'].map((v) => S.driver(v).label),
  ['Siap', 'Dipantau', 'Tidak siap', 'Belum deklarasi']));

test('label cek dan dokumen', () => assert.deepEqual(
  ['LOLOS', 'CATATAN', 'GAGAL', 'LENGKAP', '≤60 HARI', 'KEDALUWARSA', 'TIDAK SEHAT', '-'].map((v) => [S.check(v).label, S.check(v).tone]),
  [['Lolos', 'none'], ['Catatan', 'warn'], ['Gagal', 'bad'], ['Lengkap', 'none'], ['≤60 hari', 'warn'], ['Kedaluwarsa', 'bad'], ['Tidak sehat', 'bad'], ['—', 'none']]));

test('label SIM dan kesehatan Driver', () => assert.deepEqual(
  ['BERLAKU', 'SEHAT', 'IZIN'].map((v) => [S.check(v).label, S.check(v).tone]),
  [['Berlaku', 'none'], ['Sehat', 'none'], ['Izin', 'warn']]));

test('label dokumen driver', () => assert.deepEqual(
  ['Belum Pra-Trip', 'Belum ada', 'MENUNGGU VERIFIKASI', 'Disetujui', 'Ditolak'].map((v) => [S.check(v).label, S.check(v).tone]),
  [['Belum Pra-Trip', 'idle'], ['Belum ada', 'idle'], ['Menunggu verifikasi', 'warn'], ['Disetujui', 'ok'], ['Ditolak', 'bad']]));

test('label alur persetujuan', () => {
  assert.deepEqual(['Menunggu Approval', 'Menunggu Verifikasi', 'Menunggu', 'Ditolak', 'Disetujui'].map((v) => [S.flow(v).label, S.flow(v).tone]),
    [['Menunggu Approval', 'warn'], ['Menunggu Verifikasi', 'warn'], ['Menunggu', 'warn'], ['Ditolak', 'bad'], ['Disetujui', 'ok']]);
  // Kesiapan kendaraan diteruskan ke label kendaraan.
  assert.deepEqual(['Tidak Siap Jalan', 'Siap Dengan Catatan', 'Siap Jalan'].map((v) => [S.flow(v).label, S.flow(v).tone]), [['Tidak siap', 'bad'], ['Ada catatan', 'warn'], ['Siap', 'ok']]);
  assert.equal(S.flow('constructor').label, 'constructor');
});

test('label Check Service', () => assert.deepEqual(['Lulus', 'Tidak Lulus'].map((v) => [S.check(v).label, S.check(v).tone]), [['Lulus', 'none'], ['Tidak Lulus', 'bad']]));

test('label akun', () => assert.deepEqual(
  ['Active', 'Under Review', 'Pending', 'Suspended', 'On Leave', 'Inactive'].map((v) => [S.account(v).label, S.account(v).tone]),
  [['Active', 'ok'], ['Under Review', 'warn'], ['Pending', 'warn'], ['Suspended', 'bad'], ['On Leave', 'idle'], ['Inactive', 'idle']]));

test('nilai asing tampil apa adanya dan aman', () => {
  assert.equal(S.vehicle('RUSAK <b>').label, 'RUSAK <b>');
  assert.ok(!S.html(S.vehicle('RUSAK <b>')).includes('<b>'));
  assert.equal(S.vehicle(undefined).label, '');
  assert.equal(S.vehicle('constructor').label, 'constructor');
});

test('html memuat label dan nada warna', () => {
  assert.equal(S.html(S.vehicle('SIAP JALAN')), '<span class="status status-ok">Siap</span>');
});

test('urutan', () => assert.deepEqual(S.VEHICLE_ORDER, ['TIDAK SIAP JALAN', 'SIAP DENGAN CATATAN', 'BELUM DINILAI', 'SIAP JALAN']));
