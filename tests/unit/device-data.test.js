const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-lama/device.json');

// Modulnya menyimpan data di memori, jadi tiap uji memakai salinan baru.
let D;
test.beforeEach(() => {
  delete require.cache[require.resolve('../../assets/admin/device-data.js')];
  D = require('../../assets/admin/device-data.js');
});
const baru = { serial: 'A-1', model: 'Teltonika FMB920', provider: 'XL', installed: '2026-12-01', api: 'key_live_x', fleet: 'Belum dipasang', status: 'Active' };

test('isi dan pilihan sama dengan halaman lama', () => {
  assert.deepEqual(D.list().map((d) => d.serial), Object.keys(lama.rows));
  for (const name of [...D.VEHICLES, ...D.PROVIDERS, ...D.MODELS]) assert.ok(lama.forms.tambah.includes(name), name);
  assert.deepEqual([D.VEHICLES.length, D.PROVIDERS.length, D.MODELS.length], [6, 4, 4]);
});

test('serial dari model dan angka', () => {
  assert.equal(D.serial('Teltonika FMB920', 123456), 'TELTONIKA-FMB920-123456');
  assert.equal(D.serial(' -- ', 1), 'DEVICE-1');
  assert.equal(D.serial('', 1), 'DEVICE-1');
  assert.match(D.apiKey(), /^key_live_[a-z0-9]+$/);
});

test('serial yang sama ditolak, tidak peduli kapital dan spasi', () => {
  const error = { ok: false, error: 'Serial number sudah terdaftar.' };
  assert.deepEqual(D.add({ ...baru, serial: 'concox-wetrack2-441203' }), error);
  // Alamat detail mengubah spasi menjadi tanda hubung, jadi keduanya akan membuka baris yang sama.
  assert.deepEqual(D.add({ ...baru, serial: 'CONCOX WETRACK2 441203' }), error);
  D.add(baru);
  assert.deepEqual(D.update('A-1', { ...baru, serial: 'QUECLINK-GV300-992381' }), error);
  assert.deepEqual(D.update('A-1', { ...baru, serial: 'a-1' }), { ok: true });
  assert.equal(D.list().length, 5);
});

test('waktu aktif mengikuti armada, yang baru di atas', () => {
  D.add(baru);
  assert.equal(D.get('A-1').active, 'Belum pernah aktif');
  D.update('A-1', { ...baru, fleet: 'Toyota Hiace (B 5521 NNO)' });
  assert.equal(D.get('A-1').active, 'Baru saja');
  assert.equal(D.list()[0].serial, 'A-1');
});

test('hapus tepat yang disebut', () => {
  D.remove(['TELTONIKA-FMB920-882190', 'QUECLINK-GV300-992381']);
  assert.deepEqual(D.list().map((d) => d.serial), ['CONCOX-WETRACK2-441203', 'TELTONIKA-FMB920-110294']);
});
