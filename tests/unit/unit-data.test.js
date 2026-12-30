const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-lama/units.json');

// Modulnya menyimpan data di memori, jadi tiap uji memakai salinan baru.
let U;
test.beforeEach(() => {
  delete require.cache[require.resolve('../../assets/admin/unit-data.js')];
  U = require('../../assets/admin/unit-data.js');
});

test('isi dan jumlah sama dengan halaman lama', () => {
  assert.deepEqual(U.totals(), { units: 5, fleet: 42, driver: 48 });
  assert.deepEqual(Object.fromEntries(U.list().map((u) => [u.id, [u.name, u.code, u.pic, String(u.fleet), String(u.driver)]])), lama.rows);
});

test('tambah: kode menjadi huruf besar, id tidak kembar', () => {
  U.remove([5]);
  const baru = { name: 'Pool Baru', code: 'abc-1', pic: 'Rina', fleet: 3, driver: 2 };
  U.add(baru);
  U.add({ ...baru, name: 'Pool Lain' });
  const ids = U.list().map((u) => u.id);
  assert.equal(new Set(ids).size, 6);
  assert.deepEqual([U.list().at(-1).name, U.list().at(-1).code], ['Pool Lain', 'ABC-1']);
  assert.deepEqual(U.totals(), { units: 6, fleet: 42, driver: 43 });
});

test('ubah dan hapus menerima id berupa teks', () => {
  U.update('2', { name: 'Pool X', code: 'x-1', pic: 'Y', fleet: 0, driver: 0 });
  assert.deepEqual(U.get('2'), { id: 2, name: 'Pool X', code: 'X-1', pic: 'Y', fleet: 0, driver: 0 });
  U.remove(['1', '2', '3', '4', '5']);
  assert.deepEqual([U.list(), U.totals()], [[], { units: 0, fleet: 0, driver: 0 }]);
});
