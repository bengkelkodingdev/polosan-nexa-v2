const test = require('node:test');
const assert = require('node:assert/strict');
const lama = require('../fixtures/admin-lama/users.json');

// Modulnya menyimpan data di memori, jadi tiap uji memakai salinan baru.
let U;
test.beforeEach(() => {
  delete require.cache[require.resolve('../../assets/admin/user-data.js')];
  U = require('../../assets/admin/user-data.js');
});
const baru = { name: 'Rina', username: 'rina', email: 'rina@nexa.id', role: 'Driver', unit: 'SPI', status: 'Pending', perms: ['mobile.pretrip'] };

test('isi, kelompok izin, dan pilihan sama dengan halaman lama', () => {
  for (const u of U.list()) {
    const now = [u.name, `@${u.username}`, u.email, u.role, u.unit, `${u.perms.length} izin`, u.lastLogin, u.status, U.roleText(u), U.statusText(u)];
    for (const text of now) assert.ok(lama.rows[u.id].includes(text), `${u.name}: ${text}`);
  }
  assert.equal(U.list().length, 8);
  const labels = U.GROUPS.flatMap((g) => [g.title, ...g.perms.map((p) => p.label)]);
  assert.equal(labels.length, 4 + 26);
  for (const text of [...labels, ...U.ROLES, ...U.STATUSES, ...U.UNITS]) assert.ok(lama.forms.tambah.includes(text), text);
  assert.deepEqual([U.ROLES, U.STATUSES], [lama.filters.role.slice(1), lama.filters.status.slice(1)]);
});

test('izin bawaan, tulisan role dan status, suspend, dan matriks', () => {
  assert.deepEqual(U.ROLES.map((r) => U.preset(r).length), [8, 6, 4, 4, 4]);       // Admin, Executive, Manager, Auditor, Driver
  assert.equal(U.roleText(U.get(1)), 'Tenant Administrator (Semua Unit)');
  assert.equal(U.statusText(U.get(6)), 'Akun Ditangguhkan (Suspended)');
  assert.deepEqual([U.toggleSuspend(6), U.toggleSuspend(6)], ['Active', 'Suspended']);
  U.setPreset('Manager', 'audit.cases', true);
  assert.equal(U.get(3).perms.length, 4);                                          // belum berlaku sebelum disimpan
  U.applyPresets();
  assert.equal(U.get(3).perms.length, 5);
  U.setPreset('Manager', 'audit.cases', false);
  U.setPreset('Manager', 'audit.cases', false);
  assert.equal(U.preset('Manager').length, 4);
});

test('mengubah izin seseorang tidak mengubah izin bawaan role', () => {
  U.get(3).perms.push('x');
  U.preset('Manager').push('y');
  assert.equal(U.preset('Manager').length, 4);
  U.applyPresets();
  U.get(3).perms.push('x');
  assert.deepEqual([U.preset('Manager').length, U.get(6).perms.length], [4, 4]);
});

test('tambah, ubah, dan hapus', () => {
  U.remove(['8']);
  U.add(baru);
  const [first] = U.list();
  assert.deepEqual([first.name, first.lastLogin, U.list().filter((u) => u.id === first.id).length], ['Rina', 'Baru dibuat', 1]);
  assert.notEqual(first.id, 8);
  U.update(String(first.id), { ...baru, name: 'Rina S' });
  assert.deepEqual([U.get(first.id).name, U.get(first.id).lastLogin], ['Rina S', 'Baru dibuat']);
  U.remove([String(first.id), '1']);
  assert.deepEqual(U.list().map((u) => u.id), [2, 3, 4, 5, 6, 7]);
});
