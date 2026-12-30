import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, cutOff, lowContrast, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-users.html';
const P = page('user');
const D = 'dialog[open]';
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const checked = (p) => p.eval(() => [...document.querySelectorAll('dialog[open] [name=perm]:checked')].map((n) => n.value));
const group = (id) => `${D} [data-group="${id}"]`;
const active = (p) => p.eval(() => document.activeElement.textContent.trim() || document.activeElement.name);
const person = { name: 'Rina <b>S</b>', username: 'rina.s', email: 'rina@nexa.id' };

test('tab, kolom, filter, dan pencarian', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual([await text(p, 'h1'), await text(p, '.page-head p')], [['Manajemen Pengguna'], ['Akun, peran, dan izin akses setiap orang']]);
  assert.deepEqual(await text(p, '[role=tab]'), ['Daftar Pengguna', 'Pengaturan Izin (RBAC)']);
  assert.deepEqual(await P.heads(p), ['Pengguna', 'Status', 'Role', 'Unit Kerja', 'Terakhir Login', 'Detail']);
  for (const key of ['role', 'status']) assert.deepEqual(await p.eval((k) => [...document.querySelectorAll(`#filter-${k} [role=option]`)].map((n) => n.textContent.trim()), key), old('users').filters[key]);
  await P.pick(p, 'status', 'Active');
  assert.equal((await P.names(p)).length, 5); // Inactive tidak ikut
  await P.pick(p, 'role', 'Manager');
  assert.deepEqual(await P.names(p), ['Bambang Wijaya']);
  await P.pick(p, 'role', 'Semua Role');
  await P.search(p, 'anita.r@nexa.id');
  assert.deepEqual(await P.names(p), ['Anita Rahmawati']);
  assert.equal((await text(p, 'body')).join().includes('Log Aktivitas'), false);
  assert.deepEqual(p.errors, []);
});

test('tidak ada isi lama yang hilang', async () => {
  const p = await b.open(PAGE);
  for (const [id, texts] of Object.entries(old('users').rows)) assert.deepEqual(missing(texts, await P.all(p, id)), [], id);
  await P.open(p, 1);
  assert.deepEqual([await p.eval(() => location.hash), await text(p, '#ui-crumbs')], ['#1', ['Admin / Manajemen Pengguna / Rian Pratama']]);
});

test('label dan pilihan ketiga jendela sama', async () => {
  const p = await b.open(PAGE);
  await p.click('#user-add');
  assert.deepEqual(missing(old('users').forms.tambah, await allText(p, D)), []);
  assert.equal(await p.eval(() => document.activeElement.name), 'name');
  assert.deepEqual(await p.eval(() => ['role', 'unit', 'status'].map((k) => document.querySelector(`#form-${k} .dropdown-button`).textContent.trim())), ['Admin', 'Semua Unit', 'Active']);
  await p.key('Escape');
  await closed(p);
  await P.open(p, 3);
  await p.click('#user-detail button', 'Edit');
  assert.deepEqual(missing(old('users').forms.edit, await allText(p, D)), []);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [for=form-password]').textContent.trim()), 'Password');
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  await p.click('#user-detail button', 'Atur Izin');
  assert.deepEqual(missing(old('users').forms.izin, await allText(p, D)), []);
  assert.deepEqual(p.errors, []);
});

test('izin di formulir mengikuti role, kelompok, dan preset', async () => {
  const p = await b.open(PAGE);
  await p.click('#user-add');
  assert.equal((await checked(p)).length, 8);
  await choose(p, 'role', 'Auditor');
  assert.deepEqual(await checked(p), ['audit.workspace', 'audit.inspection', 'audit.cases', 'audit.risk_rules']);
  assert.deepEqual(await text(p, `${D} [data-group] header button`), ['Pilih Semua', 'Pilih Semua', 'Kosongkan', 'Pilih Semua']);
  await p.click(`${group('exec')} header button`, 'Pilih Semua');
  assert.equal((await checked(p)).length, 10);
  assert.deepEqual(await text(p, `${group('exec')} header button`), ['Kosongkan']);
  await p.click(`${group('exec')} [value="exec.overview"]`);
  assert.deepEqual(await text(p, `${group('exec')} header button`), ['Pilih Semua']);
  await p.click(`${group('audit')} header button`, 'Kosongkan');
  assert.equal((await checked(p)).length, 5);
  await p.click(`${D} button`, 'Reset ke Preset Role');
  assert.deepEqual(await checked(p), ['audit.workspace', 'audit.inspection', 'audit.cases', 'audit.risk_rules']);
});

test('password wajib dan minimal 8 karakter saat menambah, boleh kosong saat mengedit', async () => {
  const p = await b.open(PAGE);
  await p.click('#user-add');
  await fill(p, person);
  for (const password of ['', '1234567']) {
    await fill(p, { password });
    await p.click(`${D} button`, 'Simpan Pengguna');
    assert.deepEqual([await count(p, D), await active(p)], [1, 'password'], password);
  }
  await fill(p, { password: '12345678' });
  const type = () => p.eval(() => document.querySelector('dialog[open] [name=password]').type);
  assert.equal(await type(), 'password');
  await p.click(`${D} [aria-label="Tampilkan password"]`);
  assert.equal(await type(), 'text');
  await p.click(`${D} [aria-label="Sembunyikan password"]`);
  assert.equal(await type(), 'password');
  await choose(p, 'role', 'Driver');
  await p.click(`${D} button`, 'Simpan Pengguna');
  await closed(p);
  assert.deepEqual(await toast(p), ['Pengguna "Rina <b>S</b>" dengan 4 izin berhasil ditambahkan!']);
  assert.match((await text(p, '#user-rows tbody tr'))[0], /^Rina <b>S<\/b> @rina\.s Active Driver Semua Unit Baru dibuat$/);
  await p.click('#user-rows tbody tr .row-name');
  await p.until(() => document.querySelector('#user-detail h1'));
  assert.deepEqual([await text(p, 'h1'), await text(p, '#ui-crumbs')], [['Rina <b>S</b>'], ['Admin / Manajemen Pengguna / Rina <b>S</b>']]);
  await p.click('#user-detail button', 'Edit');
  await fill(p, { password: '1234567' });
  await p.click(`${D} button`, 'Simpan Perubahan');
  assert.deepEqual([await count(p, D), await active(p)], [1, 'password']);
  await fill(p, { password: '', name: 'Rina' });
  await p.click(`${D} button`, 'Simpan Perubahan');
  await closed(p);
  assert.deepEqual([await text(p, 'h1'), await toast(p), await active(p)], [['Rina'], ['Data & izin pengguna "Rina" berhasil diperbarui!'], 'Edit']);
  assert.deepEqual(p.errors, []);
});

test('unit yang tidak ada di pilihan tetap tampil dan tersimpan', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { UserData.update(3, { unit: 'Pool <b>Baru</b>' }); UserPage.start(); });
  await P.open(p, 3);
  await p.click('#user-detail button', 'Edit');
  assert.deepEqual(await text(p, `${D} #form-unit .dropdown-button`), ['Pool <b>Baru</b>']);
  await p.click(`${D} button`, 'Simpan Perubahan');
  await closed(p);
  assert.equal(await p.eval(() => UserData.get(3).unit), 'Pool <b>Baru</b>');
});

test('email yang salah ditolak dan foto contoh terpasang', async () => {
  const p = await b.open(PAGE);
  await p.click('#user-add');
  await fill(p, { ...person, email: 'bukan-email', password: '12345678' });
  await p.click(`${D} button`, 'Simpan Pengguna');
  assert.deepEqual([await count(p, D), await active(p)], [1, 'email']);
  assert.equal(await count(p, `${D} .photo .photo-sample`), 0);
  await p.click(`${D} button`, 'Unggah Foto');
  assert.equal(await count(p, `${D} .photo .photo-sample`), 1);
  assert.equal(await count(p, `${D} [data-photo]:not(.photo)`), 1);
  assert.deepEqual(await text(p, `${D} [data-photo]:not(.photo)`), ['Ganti Foto']);
});

test('Atur Izin', async () => {
  const p = await b.open(`${PAGE}#3`);
  await p.click('#user-detail button', 'Atur Izin');
  assert.equal((await checked(p)).length, 4);
  await p.click(`${group('ops')} header button`, 'Pilih Semua');
  await p.click(`${D} button`, 'Reset ke Preset Role');
  assert.equal((await checked(p)).length, 4);
  for (const value of await checked(p)) await p.click(`${D} [value="${value}"]`);
  await p.click(`${D} button`, 'Simpan Izin');
  await closed(p);
  assert.deepEqual(await toast(p), ['Izin RBAC untuk "Bambang Wijaya" disimpan (0 izin aktif).']);
  const [card] = await text(p, '.perm-card');
  assert.equal(card, 'Hak Akses Modul (RBAC) 0 izin Atur Izin Belum ada izin yang diberikan.');
  assert.equal(await active(p), 'Atur Izin');
});

test('Suspend, Aktifkan, dan hapus', async () => {
  const p = await b.open(`${PAGE}#1`);
  await p.click('#user-detail button', 'Suspend');
  assert.deepEqual(await toast(p), ['Status pengguna "Rian Pratama" diubah menjadi Suspended.']);
  assert.match((await text(p, '#user-detail .panel'))[0], /^Status Akses Suspended Akun Ditangguhkan \(Suspended\)/);
  assert.equal(await active(p), 'Aktifkan');
  await p.click('#user-detail button', 'Aktifkan');
  assert.equal(await active(p), 'Suspend');
  await p.click('#user-detail button', 'Hapus');
  assert.match((await text(p, D))[0], /^Hapus Rian Pratama\? Apakah Anda yakin ingin menghapus akun pengguna "Rian Pratama"\?/);
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual([await toast(p), (await P.names(p)).length], [['Pengguna "Rian Pratama" berhasil dihapus.'], 7]);
  for (const id of [2, 6]) await p.click(`${P.row(id)} .checkbox`);
  await p.click('#user-delete');
  assert.match((await text(p, D))[0], /^Hapus 2 pengguna\? Sarah Jenkins, Denny Hartanto\. Apakah Anda yakin ingin menghapus 2 akun pengguna yang dipilih\?/);
  await p.click(`${D} button`, 'Hapus');
  await closed(p);
  assert.deepEqual([await toast(p), await P.names(p)], [['Pengguna yang dipilih berhasil dihapus.'], ['Bambang Wijaya', 'Anita Rahmawati', 'Supardi Ardiansyah', 'Maya Safitri', 'Hendra Kusuma']]);
  assert.deepEqual(p.errors, []);
});

test('matriks izin', async () => {
  const p = await b.open(`${PAGE}#rbac`);
  assert.deepEqual(await text(p, '[role=tab][aria-selected=true]'), ['Pengaturan Izin (RBAC)']);
  assert.deepEqual(missing(old('users').forms.rbac, await allText(p, '#user-view')), []);
  assert.deepEqual([await count(p, '.matrix [data-perm]'), await count(p, '.matrix .checkbox')], [26, 130]);
  assert.equal(await p.eval(() => document.querySelectorAll('.matrix .checkbox:checked').length), 26);
  await p.click('.matrix [aria-label="Manajemen Kasus & Temuan untuk Manager"]');
  await p.click('#user-view button', 'Simpan Pengaturan Izin');
  assert.deepEqual(await toast(p), ['Matriks izin RBAC berhasil disimpan & diterapkan ke role.']);
  assert.equal(await active(p), 'Simpan Pengaturan Izin');
  assert.deepEqual(await p.eval(() => [3, 6, 4].map((id) => UserData.get(id).perms.length)), [5, 5, 4]);
  // Judul kolom tetap terlihat di bawah baris atas saat bergulir.
  await p.eval(() => scrollTo(0, document.body.scrollHeight));
  const [head, bar] = [await box(p, '.matrix thead th:nth-child(2)'), await box(p, '.ui-topbar')];
  assert.ok(Math.abs(head.y - bar.bottom) <= 1, `judul ${head.y}, baris atas ${bar.bottom}`);
  assert.deepEqual(p.errors, []);
});

test('breadcrumb panjang di ponsel berakhir dengan elipsis, tidak terpotong mentah', async () => {
  const p = await b.open(PAGE, { width: 375, height: 812 });
  const crumb = await p.eval(() => { const n = document.querySelector('#ui-crumbs [aria-current]'); const r = n.getBoundingClientRect(); return { style: getComputedStyle(n).textOverflow, right: r.right, bar: n.parentElement.getBoundingClientRect().right }; });
  assert.equal(crumb.style, 'ellipsis');
  assert.ok(crumb.right <= crumb.bar + 1, JSON.stringify(crumb));
});

test('matriks di ponsel ditumpuk dengan nama peran', async () => {
  const p = await b.open(`${PAGE}#rbac`, { width: 375, height: 812 });
  assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []]);
  assert.deepEqual(await text(p, '.matrix [data-perm="admin.fleet"]'), ['Data & Tipe Mobil Dinas Admin Executive Manager Auditor Driver (Mobile)']);
  assert.equal(await count(p, '.matrix thead th'), 0);
  const rects = await p.eval(() => [...document.querySelector('[data-perm="admin.fleet"]').querySelectorAll('label')].map((n) => { const r = n.getBoundingClientRect(); return { h: r.height, right: r.right }; }));
  assert.ok(rects.every((r) => r.h >= 40 && r.right <= 375), JSON.stringify(rects));
});

test('tepi kotak detail segaris dan kontras cukup', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await b.open(`${PAGE}#1`, { scheme });
    const [left, right, head] = [await box(p, '#user-detail .panel'), await box(p, '.perm-card'), await box(p, '#user-detail .page-head')];
    assert.ok(Math.abs(left.y - right.y) <= 1 && Math.abs(left.bottom - right.bottom) <= 1 && Math.abs(right.x - left.right - 16) <= 1 && Math.abs(right.right - head.right) <= 1);
    assert.deepEqual(await lowContrast(p, 'body *'), [], scheme);
    await p.close();
  }
});
