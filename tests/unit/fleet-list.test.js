const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../assets/admin/fleet-data.js');
const L = require('../../assets/admin/fleet-list.js');
const semua = D.vehicles();

test('urutan', () => {
  assert.deepEqual(L.sort(semua).slice(0, 4).map((v) => v.plate), ['B 7720 SDA', 'B 1190 HJK', 'B 6602 TRE', 'B 1234 XY']);
  const acak = [{ status: 'SIAP JALAN' }, { status: 'ASING' }, { status: 'BELUM DINILAI' }, { status: 'TIDAK SIAP JALAN' }];
  assert.deepEqual(L.sort(acak).map((v) => v.status), ['TIDAK SIAP JALAN', 'BELUM DINILAI', 'SIAP JALAN', 'ASING']);
  assert.equal(acak[0].status, 'SIAP JALAN');
});

test('saring', () => {
  const n = (o) => L.filter(semua, o).length;
  assert.equal(n({}), 16);
  assert.deepEqual(['TIDAK SIAP JALAN', 'SIAP DENGAN CATATAN', 'BELUM DINILAI', 'SIAP JALAN', 'MAINTENANCE'].map((s) => n({ status: s })), [3, 6, 2, 5, 3]);
  assert.equal(n({ type: 'Hiace', unit: 'Pool Operasional Regional 1' }), 3);
  assert.equal(n({ cat: 'Melekat' }), 2);
  assert.equal(n({ q: 'melekat' }), 2);
  assert.equal(n({ q: '  GITA ' }), 3);
  assert.equal(n({ q: 'toyota hiace' }), 5);
  assert.equal(n({ q: 'gita', status: 'SIAP JALAN' }), 1);
});

test('halaman dijepit', () => {
  const r = L.paginate(semua, 9, 10);
  assert.deepEqual([r.page, r.pages, r.from, r.to, r.total, r.rows.length], [2, 2, 11, 16, 16, 6]);
  const kosong = L.paginate([], 3, 10);
  assert.deepEqual([kosong.page, kosong.pages, kosong.from, kosong.to, kosong.total], [1, 1, 0, 0, 0]);
});

test('pool dan driver', () => {
  assert.deepEqual(L.pool({ cat: 'Pool', unit: 'Pool Kantor Pusat' }), { cat: 'Pool', place: 'Kantor Pusat' });
  assert.deepEqual(L.pool({ cat: 'Melekat', unit: 'Pool Transportasi VIP' }), { cat: 'Melekat', place: 'Transportasi VIP' });
  assert.deepEqual(L.driver({ drivers: ['Dedi Wahyu', 'Supardi Ardiansyah'] }), { name: 'Dedi Wahyu', more: 1 });
  assert.equal(L.driver({ drivers: [] }), null);
});
