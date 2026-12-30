const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../assets/ui/list.js');

test('catatan disingkat menjadi lima kata', () => {
  assert.equal(L.brief('Rem utama gagal uji pra-trip & kebocoran seal'), 'Rem utama gagal uji pra-trip…');
  assert.equal(L.brief('Ganti Ban'), 'Ganti Ban');
  assert.equal(L.brief('  satu dua   tiga empat lima '), 'satu dua tiga empat lima');
  assert.equal(L.brief('satu dua tiga', 2), 'satu dua…');
  assert.equal(L.brief('Penggantian kampas rem depan & belakang aus'), 'Penggantian kampas rem depan…');
  assert.equal(L.brief('satu dua tiga empat (lima) enam'), 'satu dua tiga empat (lima)…');
});

test('tanggal', () => {
  assert.equal(L.date('2025-03-04'), '4 Mar 2025');
  assert.equal(L.date(''), '—');
  assert.equal(L.date(undefined), '—');
});

test('pencarian tidak peduli kapital dan spasi tepi', () => {
  assert.equal(L.matches(['B 7720 SDA', 'Bus'], ' bus '), true);
  assert.equal(L.matches(['B 7720 SDA', 'Bus'], 'hiace'), false);
  assert.equal(L.matches(['B 7720 SDA'], '  '), true);
});

test('halaman dijepit', () => {
  assert.deepEqual(L.paginate([1, 2, 3], 9, 2), { rows: [3], page: 2, pages: 2, from: 3, to: 3, total: 3 });
  assert.deepEqual(L.paginate([], 3, 10), { rows: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
});
