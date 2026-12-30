const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-fleet-lama.json').vehicles;

// Modulnya menyimpan data di memori, jadi tiap uji memakai salinan baru.
let D;
test.beforeEach(() => {
  delete require.cache[require.resolve('../../assets/admin/fleet-data.js')];
  D = require('../../assets/admin/fleet-data.js');
});

const contoh = {
  plate: 'B 9 NEW', type: 'Bus', brand: 'Hino', model: 'RK8', year: 2024, odo: 0, cat: 'Pool', unit: 'Pool Kantor Pusat',
  holder: 'Bergantian (Pool)', vin: 'MHF1', engine: '-', fuel: 'Solar', reason: 'Semua dimensi normal.',
  docs: { KIR: '2027-06-30', STNK: '2027-09-01', 'Pajak Tahunan': '2027-03-20', Asuransi: '2027-07-15' }, drivers: [],
};

test('isi sama dengan halaman lama', () => {
  assert.deepEqual(D.vehicles().map((v) => v.plate).sort(), Object.keys(lama).sort());
  for (const v of D.vehicles()) {
    const old = lama[v.plate];
    assert.equal(v.reason, old.reason);
    assert.equal(v.maintenance, old.maintenance);
    assert.deepEqual(v.drivers, old.drivers);
    assert.equal(`${v.brand} ${v.model}`, old.sub);
    assert.equal(v.vin, old.fields['No. Rangka']);
    assert.equal(`${v.engine} · ${v.fuel}`, old.fields['Mesin / BBM']);
    assert.equal(v.holder, old.fields.Pemegang);
    assert.deepEqual([D.docs(v).length, D.usage(v.plate).length, D.services(v.plate).length, v.drivers.length], old.counts.map(Number));
  }
});

test('status dokumen dihitung dari tanggal', () => {
  const state = (plate, name) => D.docs(D.get(plate)).find((d) => d.name === name).state;
  assert.equal(state('B 1190 HJK', 'KIR'), 'KEDALUWARSA');
  assert.equal(state('B 1234 XY', 'KIR'), '≤60 HARI');
  assert.equal(state('B 7720 SDA', 'KIR'), 'LENGKAP');
  assert.deepEqual(D.docs(D.get('B 7720 SDA')).map((d) => d.name), ['KIR', 'STNK', 'Pajak Tahunan', 'Asuransi']);
});

test('plat ganda ditolak', () => {
  const ganda = { ok: false, error: 'Plat nomor sudah terdaftar.' };
  assert.deepEqual(D.add({ ...contoh, plate: 'b 7720 sda' }), ganda);
  assert.deepEqual(D.add({ ...contoh, plate: ' B  7720-SDA ' }), ganda);
  assert.deepEqual(D.add({ ...contoh, plate: 'B7720SDA' }), ganda);
  assert.equal(D.vehicles().length, 16);
  assert.deepEqual(D.update('B 1190 HJK', { plate: 'B 7720 SDA' }), ganda);
  assert.equal(D.get('B 1190 HJK').plate, 'B 1190 HJK');
  assert.equal(D.update('B 1190 HJK', { plate: 'B 1190 HJK', odo: 1 }).ok, true);
  assert.equal(D.get('B 1190 HJK').odo, 1);
});

test('kendaraan baru', () => {
  assert.equal(D.add({ ...contoh, plate: ' b 1  new ' }).ok, true);
  const v = D.get('B 1 NEW');
  assert.equal(v.plate, 'B 1 NEW');
  assert.equal(v.status, 'BELUM DINILAI');
  assert.equal(v.maintenance, false);
  assert.deepEqual([D.usage('B 1 NEW'), D.services('B 1 NEW')], [[], []]);
});

test('riwayat ikut pindah saat plat diubah', () => {
  D.update('B 7720 SDA', { plate: 'B 1 BARU' });
  assert.equal(D.get('B 7720 SDA'), null);
  assert.deepEqual([D.usage('B 1 BARU').length, D.services('B 1 BARU').length], [3, 2]);
  D.add({ ...contoh, plate: 'B 7720 SDA' });
  assert.deepEqual([D.usage('B 7720 SDA').length, D.services('B 7720 SDA').length], [0, 0]);
  D.update('B 1 BARU', { plate: 'B 2 BARU' });
  assert.equal(D.usage('B 2 BARU').length, 3);
});

test('hapus tepat yang diminta', () => {
  assert.equal(D.remove(['B 7720 SDA', 'B 3307 KLM']), 2);
  assert.equal(D.get('B 7720 SDA'), null);
  assert.equal(D.vehicles().length, 14);
  assert.equal(D.remove(['B 0000 XX']), 0);
  assert.equal(D.vehicles().length, 14);
});

test('plot driver', () => {
  D.setDrivers('B 6602 TRE', ['Gita Rahayu']);
  assert.deepEqual(D.get('B 6602 TRE').drivers, ['Gita Rahayu']);
  assert.equal(D.drivers.length, 5);
  assert.equal(D.REQUIRED_SIM.Bus, 'SIM B2');
});

test('tipe', () => {
  assert.deepEqual(D.types(), ['Bus', 'Hiace', 'Mobil Dinas']);
  assert.equal(D.typeCount('Bus'), 5);
  assert.deepEqual(D.removeType('Bus'), { ok: false, error: 'Tipe "Bus" tidak dapat dihapus karena masih dipakai oleh 5 armada.' });
  assert.equal(D.addType('  Sedan VIP ').ok, true);
  assert.deepEqual(D.types(), ['Bus', 'Hiace', 'Mobil Dinas', 'Sedan VIP']);
  assert.equal(D.addType('').error, 'Nama tipe tidak boleh kosong.');
  assert.deepEqual(D.addType('sedan vip'), { ok: false, error: 'Tipe "Sedan VIP" sudah tersedia dan dipilih.', existing: 'Sedan VIP' });
  assert.equal(D.removeType('Sedan VIP').ok, true);
  D.remove(D.vehicles().map((v) => v.plate));
  D.removeType('Bus');
  D.removeType('Hiace');
  assert.deepEqual(D.removeType('Mobil Dinas'), { ok: false, error: 'Minimal harus tersedia 1 tipe mobil dinas.' });
});
