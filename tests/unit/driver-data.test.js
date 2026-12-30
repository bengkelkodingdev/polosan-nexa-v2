const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-lama/driver.json');

// Modulnya menyimpan data di memori, jadi tiap uji memakai salinan baru.
let D;
test.beforeEach(() => {
  delete require.cache[require.resolve('../../assets/admin/driver-data.js')];
  D = require('../../assets/admin/driver-data.js');
});
const baru = { name: 'Rudi', user: 'rudi', join: '2026-11-01', status: 'Active', phone: '0811', email: '', addr: '', nip: '', unit: 'Pool Kantor Pusat', assign: 'Pool (bergantian)', vehicle: '-', sims: [{ type: 'SIM A', num: 'SIM-A-1', exp: '2028-01-01' }] };

test('isi dan pilihan sama dengan halaman lama', () => {
  assert.equal(D.drivers().length, 5);
  for (const d of D.drivers()) {
    const now = [d.id, d.name, d.phone, d.email, d.addr, d.nip, d.unit, d.assign, d.status, `${d.inc} incidents`, D.health(d).time, ...d.sims.map((s) => s.num), ...d.trips.flatMap((t) => [t.plate, t.dest, `${t.km} km`]), ...D.docs(d).map((x) => x.name)];
    for (const text of now) assert.ok(lama.rows[d.id].includes(text), `${d.id}: ${text}`);
    if (d.vehicle !== '-') assert.ok(lama.rows[d.id].includes(d.vehicle), d.vehicle);
  }
  const [akun, kontak, sim] = lama.forms.tambah.langkah;
  for (const text of D.ACCOUNTS) assert.ok(akun.includes(text), text);
  for (const text of D.UNITS) assert.ok(kontak.includes(text), text);
  for (const text of [...D.SIM_TYPES, ...D.ASSIGN, ...D.FLEET.map((f) => f.label)]) assert.ok(sim.includes(text), text);
  assert.deepEqual(D.SIM_TYPES, lama.filters.license.slice(1));
});

test('keadaan SIM dan dokumen', () => {
  assert.deepEqual(D.drivers().map((d) => D.simState(D.firstSim(d).exp)), ['BERLAKU', 'KEDALUWARSA', '≤60 HARI', 'KEDALUWARSA', 'BERLAKU']);
  // Hari terakhir masih berlaku, dan peringatannya mulai tepat 60 hari sebelumnya.
  assert.deepEqual(['2026-11-24', '2026-11-25', '2027-01-24', '2027-01-25', ''].map(D.simState), ['KEDALUWARSA', '≤60 HARI', '≤60 HARI', 'BERLAKU', 'Belum ada']);
  assert.deepEqual(['2027-01-25', ''].map(D.docState), ['LENGKAP', 'Belum ada']);
  assert.equal(D.firstSim(D.get('DRV-005')).type, 'SIM C');       // yang paling cepat habis, bukan yang pertama ditulis
  assert.equal(D.simState(D.firstSim({ sims: [] }).exp), 'Belum ada');
  assert.deepEqual(D.docs(D.get('DRV-002')).map((d) => [d.name, d.source, d.state]),
    [['KTP', 'Admin', 'LENGKAP'], ['SIM B1 (SIM-B1-441290)', 'Mobile', 'MENUNGGU VERIFIKASI'], ['Sertifikat Defensive Driving', 'Admin', '≤60 HARI']]);
  assert.deepEqual(D.docs(D.get('DRV-004')).map((d) => [d.until, d.state]), [['Seumur hidup', 'LENGKAP'], ['14 Mar 2026', 'KEDALUWARSA'], ['—', 'Belum ada']]);
});

test('kesehatan dan antrean dokumen tetap miliknya sesudah namanya diubah', () => {
  assert.deepEqual(D.health(D.get('DRV-003')), { value: 'IZIN', time: '25 Nov 2026 05:30' });
  D.update('DRV-001', { ...D.get('DRV-001'), name: 'Supardi A.' });
  assert.equal(D.health(D.get('DRV-001')).value, 'SEHAT');
  D.update('DRV-002', { name: 'Budi S.' });
  assert.equal(D.queue()[0].driver, 'Budi S.');
});

test('nomor driver tidak pernah dipakai ulang', () => {
  D.remove(['DRV-002']);
  assert.equal(D.add(baru).id, 'DRV-006');                        // tidak kembar dengan DRV-005
  D.remove(['DRV-006']);
  assert.equal(D.add(baru).id, 'DRV-007');
  const driver = D.drivers()[0];
  assert.deepEqual([driver.id, driver.inc, driver.mcu, driver.trips], ['DRV-007', 0, '', []]);
  assert.deepEqual(D.health(driver), { value: 'Belum Pra-Trip', time: '' });
});

test('kecocokan SIM dengan armada', () => {
  assert.equal(D.fits(D.get('DRV-001'), 'B 5521 NNO - Hiace Commuter').ok, true);  // SIM B2 mencukupi untuk SIM B1
  assert.equal(D.fits(D.get('DRV-005'), 'B 7720 SDA - Bus').ok, false);
  assert.deepEqual(D.fits(D.get('DRV-005'), 'B 7720 SDA - Bus'), { ok: false, need: 'SIM B2', have: 'SIM A, SIM C' });
  assert.equal(D.fits(D.get('DRV-005'), '-'), null);
  // Sama dengan kalimat di halaman lama untuk setiap driver dan armada.
  for (const [id, notes] of Object.entries(lama.forms.kecocokan)) {
    for (const f of D.FLEET.filter((x) => x.req)) assert.equal(D.fits(D.get(id), f.value).ok, notes[f.label].startsWith('Sesuai:'), `${id} ${f.label}`);
  }
});

test('suspend dan plotting', () => {
  assert.deepEqual([D.toggleSuspend('DRV-004'), D.toggleSuspend('DRV-004')], ['Active', 'Suspended']);
  D.plot('DRV-003', { assign: 'Tetap (pejabat)', vehicle: 'B 9014 PQR - CR-V' });
  assert.deepEqual([D.get('DRV-003').assign, D.get('DRV-003').vehicle], ['Tetap (pejabat)', 'B 9014 PQR - CR-V']);
});

test('keputusan verifikasi diingat', () => {
  const isi = D.queue().map((q) => [q.driver, q.doc, q.sent]);
  for (const text of isi.flat()) assert.ok(lama.forms.verifikasi.includes(text), text);
  D.decide(D.queue()[0].id, true);
  D.decide(D.queue()[1].id, false);
  assert.deepEqual(D.queue().map((q) => q.decision), ['Disetujui', 'Ditolak', '']);
  assert.equal(D.queue().filter((q) => !q.decision).length, 1);
  // Unggahannya tetap ada walaupun drivernya dihapus.
  D.remove(['DRV-005']);
  assert.equal(D.queue()[2].driver, 'Gita Rahayu');
});
