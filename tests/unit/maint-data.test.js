const test = require('node:test');
const assert = require('node:assert/strict');

const KEY = 'nexa_maint_items_v4';
const FILE = '../../assets/admin/maint-data.js';

// Penyimpanan tiruan; tiap uji memakai modul dan penyimpanan baru.
function box(saved) {
  const data = new Map(saved === undefined ? [] : [[KEY, saved]]);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), read: () => JSON.parse(data.get(KEY)) };
}
function load(storage) {
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: typeof storage === 'function' ? storage : () => storage });
  delete require.cache[require.resolve(FILE)];
  return require(FILE);
}
let M;
let store;
test.beforeEach(() => { store = box(); M = load(store); });
test.after(() => { delete globalThis.sessionStorage; });

test('pekerjaan aktif, selesai, dan statusnya', () => {
  assert.deepEqual(M.active('repair').map((i) => [i.id, M.status(i)]),
    [['PRB-031', 'Menunggu Verifikasi'], ['PRB-030', 'Menunggu Approval'], ['PRB-029', 'Siap Dengan Catatan']]);
  assert.deepEqual(M.active('service').map((i) => [i.id, M.status(i)]),
    [['SRV-041', 'Menunggu Verifikasi'], ['SRV-040', 'Menunggu Approval'], ['SRV-039', 'Tidak Siap Jalan']]);
  assert.deepEqual([M.done('repair'), M.done('service')].map((list) => list.map((i) => i.id)), [['PRB-028', 'PRB-027'], ['SRV-038', 'SRV-037']]);
  assert.deepEqual([M.model(M.get('PRB-031')), M.get('PRB-031').vehicle, M.get('PRB-031').fleetType], ['Mercedes-Benz OH 1626', 'B 7720 SDA - Mercedes-Benz OH 1626', 'Bus']);
  assert.equal(M.get('TIDAK-ADA'), undefined);
  assert.equal(M.all().length, 10);
});

test('diterima dua kali sampai selesai', () => {
  assert.equal(M.accept('PRB-030').message, 'PRB-030 di-Approve Admin · Diteruskan ke Eksekusi Manager.');
  assert.equal(M.status(M.get('PRB-030')), 'Tidak Siap Jalan');
  assert.deepEqual(M.steps(M.get('PRB-030')).map((s) => s.state), ['done', 'done', 'now', 'todo']);
  assert.equal(M.finish('PRB-030').message, 'Simulasi: Manager menyelesaikan eksekusi PRB-030 · Menunggu Verifikasi Admin.');
  assert.deepEqual(M.steps(M.get('PRB-030')).map((s) => s.state), ['done', 'done', 'done', 'now']);
  assert.equal(M.accept('PRB-030').message, 'PRB-030 diterima (Accept Admin) · Kendaraan Siap Jalan & masuk Riwayat Perawatan.');
  assert.deepEqual([M.status(M.get('PRB-030')), M.done('repair').length], ['Siap Jalan', 3]);
  assert.deepEqual(M.steps(M.get('PRB-030')), ['1. Diajukan Manager', '2. Approve Admin', '3. Eksekusi Manager', '4. Accept Admin'].map((label) => ({ label, state: 'done' })));
});

test('ditolak dari verifikasi kembali ke Manager, dari pengajuan berhenti', () => {
  assert.equal(M.reject('PRB-031', { readiness: 'Siap Dengan Catatan', reason: ' Nota belum sesuai ' }).message, 'PRB-031 ditolak · Dikembalikan ke Eksekusi Manager (Siap Dengan Catatan).');
  assert.deepEqual([M.get('PRB-031').stage, M.status(M.get('PRB-031')), M.get('PRB-031').rejectNote], ['executing', 'Siap Dengan Catatan', 'Nota belum sesuai']);
  assert.equal(M.reject('SRV-040', { readiness: 'Tidak Siap Jalan', reason: 'Tunda' }).message, 'SRV-040 ditolak Admin.');
  assert.equal(M.status(M.get('SRV-040')), 'Ditolak');
  assert.deepEqual(M.steps(M.get('SRV-040')).map((s) => s.state), ['todo', 'todo', 'todo', 'todo']);
  // Catatan penolakan hilang begitu hasil perbaikannya diterima.
  M.finish('PRB-031');
  M.accept('PRB-031');
  assert.equal(M.get('PRB-031').rejectNote, '');
});

test('alasan berisi spasi ditolak dan tidak ada yang berubah', () => {
  assert.equal(M.reject('SRV-041', { readiness: 'Tidak Siap Jalan', reason: '   ' }).ok, false);
  assert.equal(M.get('SRV-041').stage, 'verify');
  assert.equal(M.get('SRV-041').rejectNote, undefined);
});

test('langkah yang tidak sesuai tahapnya ditolak', () => {
  const before = JSON.stringify(M.all());
  assert.deepEqual([M.accept('PRB-029').ok, M.accept('PRB-028').ok, M.finish('PRB-030').ok, M.reject('PRB-029', { readiness: 'Tidak Siap Jalan', reason: 'x' }).ok, M.accept('TIDAK-ADA').ok], [false, false, false, false, false]);
  assert.equal(JSON.stringify(M.all()), before);
});

test('hasil Check Service', () => {
  assert.equal(M.checks(M.get('PRB-031')), null);
  assert.deepEqual(M.checks(M.get('SRV-040')), [['Oli & Cairan', 'Lulus'], ['Sistem Rem', 'Lulus'], ['Kondisi Ban', 'Tidak Lulus'], ['Aki / Baterai', 'Lulus'], ['Kelistrikan & Lampu', 'Lulus']].map(([label, value]) => ({ label, value })));
});

test('isi dari halaman lama terbaca apa adanya dan ditulis dengan bentuk yang sama', () => {
  // Bentuk satu baris yang ditulis assets/maintenance-shared.js.
  const saved = { id: 'PRB-099', kind: 'repair', stage: 'requested', plate: 'Z 1 A', issue: 'Uji', date: '2026-11-01', odo: 1, cost: 2, shop: 'Bengkel', readiness: 'Tidak Siap Jalan', requester: 'Sari Manager', photos: [], checkService: { enabled: false }, vehicle: 'Z 1 A - Lama X', fleetType: 'Bus' };
  store = box(JSON.stringify([saved]));
  M = load(store);
  assert.deepEqual(M.all(), [saved]);
  assert.equal(M.model(M.get('PRB-099')), 'Lama X');
  M.accept('PRB-099');
  assert.deepEqual(store.read(), [{ ...saved, stage: 'executing', rejectNote: '' }]);
  M.finish('PRB-099');
  assert.deepEqual(store.read(), [{ ...saved, stage: 'verify', rejectNote: '', photos: ['Foto pengerjaan bengkel'] }]);
  // Halaman berikutnya di sesi yang sama membaca perubahan itu.
  assert.equal(load(store).get('PRB-099').stage, 'verify');
});

test('isi rusak atau penyimpanan diblokir memakai data contoh', () => {
  for (const broken of ['{rusak', '{}', '[]', 'null']) assert.equal(load(box(broken)).all().length, 10, broken);
  M = load(() => { throw new Error('diblokir'); });
  assert.equal(M.accept('PRB-030').ok, true);
  assert.equal(M.get('PRB-030').stage, 'executing');
  M = load(undefined);
  assert.equal(M.active('repair').length, 3);
});

test('pilihan', () => {
  assert.deepEqual(M.SERVICE_TYPES, ['Servis Rutin', 'Ganti Ban', 'Ganti Aki']);
  assert.deepEqual(M.STATUSES, ['Menunggu Approval', 'Tidak Siap Jalan', 'Siap Dengan Catatan', 'Menunggu Verifikasi', 'Ditolak']);
  assert.deepEqual(M.READINESS, ['Tidak Siap Jalan', 'Siap Dengan Catatan']);
});
