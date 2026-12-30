import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, cutOff, allText, fill, choose, old, missing, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'admin-driver.html';
const P = page('driver');
const D = 'dialog[open]';
const lama = old('driver').forms;
const next = (p) => p.click(`${D} button`, 'Lanjut');
const error = async (p) => (await text(p, `${D} .form-error`)).filter(Boolean);
const toast = (p) => text(p, '[role=status]');
const closed = (p) => p.until(() => !document.querySelector('dialog'));
const open = async (p, id, act) => { await P.open(p, id); await p.click(`#driver-detail [data-act=${act}]`); };
const step = (p, n) => p.click(`${D} [data-step="${n}"]`);
// Isi semua baris SIM yang sekarang ada: [tipe, nomor, masa berlaku].
const sims = (p) => p.eval(() => [...document.querySelectorAll('dialog[open] [data-sim]')].map((n) => [n.querySelector('.dropdown-button').textContent.trim(), ...[...n.querySelectorAll('input')].map((i) => i.value)]));
const simNames = (p) => p.eval(() => [...document.querySelectorAll('dialog[open] [data-sim]')].map((n) => [...n.querySelectorAll('input')].map((i) => i.name)));
const fillSim = async (p, at, num, exp) => { const [n, e] = (await simNames(p))[at]; await fill(p, { [n]: num, [e]: exp }); };
const removeSim = (p, at) => p.eval((i) => document.querySelectorAll('dialog[open] [data-sim]')[i].querySelector('[data-remove-sim]').click(), at);
const values = (p) => p.eval(() => {
  const one = (name) => document.querySelector(`dialog[open] [name="${name}"]`).value;
  const pick = (name) => document.querySelector(`dialog[open] #form-${name} .dropdown-button`).textContent.trim();
  return {
    ...Object.fromEntries(['name', 'username', 'password', 'join', 'phone', 'email', 'address', 'nip'].map((n) => [n, one(n)])),
    ...Object.fromEntries(['status', 'unit', 'assign', 'vehicle'].map((n) => [n, pick(n)])),
  };
});
// Nilai armada di potret adalah nilai datanya; di layar yang tampil labelnya.
const expected = ({ sims: list, vehicle, ...rest }) => ({ ...rest, vehicle: vehicle === '-' ? 'Belum di-plot' : lama.tambah.langkah[2].find((t) => t.startsWith(vehicle.split(' - ')[0])) });

test('label, pilihan, keterangan, dan nilai awal sama dengan halaman lama', async () => {
  const p = await b.open(PAGE);
  // Nomor urut dan "Hapus" SIM kini menjadi label ikon.
  const labels = async (texts) => {
    const now = await allText(p, D) + '\n' + (await p.eval(() => [...document.querySelectorAll('dialog[open] [aria-label]')].map((n) => n.getAttribute('aria-label')))).join('\n');
    assert.deepEqual(missing(texts, now), []);
  };
  await p.click('#driver-add');
  await labels([...lama.tambah.judul, ...lama.tahap, ...lama.tambah.langkah.flat()]);
  assert.equal(await p.eval(() => document.activeElement.name), 'name');
  assert.deepEqual([await values(p), await sims(p)], [expected(lama.tambah.nilai), lama.tambah.nilai.sims]);
  await p.key('Escape');
  await closed(p);
  await open(p, 'DRV-001', 'edit');
  await labels([...lama.edit.judul, ...lama.edit.langkah.flat()]);
  assert.deepEqual([await values(p), await sims(p)], [expected(lama.edit.nilai), lama.edit.nilai.sims]);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [for=form-password]').textContent.trim()), 'Password');
  assert.equal(await count(p, 'select'), 0);
  assert.deepEqual(p.errors, []);
});

test('langkah wajib diisi, lalu driver bertambah', async () => {
  const p = await b.open(PAGE);
  await p.click('#driver-add');
  await next(p); assert.deepEqual(await error(p), ['Lengkapi Nama Lengkap, Username, Password (min. 8 karakter), dan Tanggal Bergabung.']);
  await fill(p, { name: 'Rudi & <b>', username: 'rudi', password: 'pendek', join: '2026-11-01' });
  await next(p); assert.equal((await error(p)).length, 1);
  await fill(p, { password: 'rahasia-uji' }); await next(p);
  await next(p); assert.deepEqual(await error(p), ['Nomor Telepon wajib diisi.']);
  await fill(p, { phone: '0811' }); await next(p);
  await p.click(`${D} button`, 'Simpan Driver');
  assert.deepEqual(await error(p), ['Lengkapi Nomor SIM dan Masa Berlaku pada seluruh entri SIM.']);
  await fillSim(p, 0, 'SIM-A-<i>1</i>', '2028-01-01');
  await choose(p, 'vehicle', 'B 9014 PQR · Honda CR-V (Mobil Dinas · Pool)');
  await p.click(`${D} button`, 'Simpan Driver');
  await closed(p);
  assert.deepEqual(await toast(p), ['Driver "Rudi & <b>" berhasil ditambahkan!']);
  assert.equal(await p.eval(() => document.activeElement.id), 'driver-add');
  assert.match((await text(p, P.row('DRV-006')))[0], /^Rudi & <b> 0811 Belum Pra-Trip Berlaku 1 Jan 2028 B 9014 PQR - CR-V Pool \(bergantian\) Active/);
  await P.open(p, 'DRV-006');
  assert.deepEqual(await text(p, '#driver-detail tbody tr'), ['SIM A SIM-A-<i>1</i> 1 Jan 2028 Lengkap']);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('.props dd')].map((n) => n.textContent)), ['—', 'Pool Kantor Pusat', 'Pool (bergantian)', '0811', '—', '—']);
  assert.equal(await count(p, '#content i i, .detail-table i'), 0);
  assert.deepEqual(p.errors, []);
});

test('SIM tengah dihapus tanpa menukar isian yang lain', async () => {
  const p = await b.open(PAGE);
  await open(p, 'DRV-003', 'edit');
  await step(p, 3);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [data-remove-sim]').disabled), true);
  for (const n of [1, 2]) { await p.click(`${D} button`, 'Tambah SIM'); await fillSim(p, n, `BARU-${n}`, `203${n}-05-05`); }
  const names = await simNames(p);
  await choose(p, names[2][0].replace('num', 'type'), 'SIM C');
  await removeSim(p, 1);
  const left = [['SIM B2', 'SIM-B2-881231', '2027-01-20'], ['SIM C', 'BARU-2', '2032-05-05']];
  assert.deepEqual(await sims(p), left);
  await step(p, 1);
  await step(p, 3);
  assert.deepEqual(await sims(p), left);
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('dialog[open] [data-remove-sim]')].map((n) => n.getAttribute('aria-label'))), ['Hapus SIM #1', 'Hapus SIM #2']);
  await p.click(`${D} button`, 'Simpan Driver');
  await closed(p);
  assert.deepEqual(await text(p, '#driver-detail tbody tr'), ['SIM B2 SIM-B2-881231 20 Jan 2027 ≤60 hari', 'SIM C BARU-2 5 Mei 2032 Lengkap']);
  await p.click('#driver-detail [data-act=edit]');
  await step(p, 3);
  await removeSim(p, 0);
  await removeSim(p, 0);
  assert.equal((await sims(p)).length, 1);
});

test('mengedit tanpa password memperbarui detail yang sama', async () => {
  const p = await b.open(PAGE);
  await open(p, 'DRV-002', 'edit');
  await fill(p, { name: 'Budi S.', password: 'pendek' });
  await next(p);
  assert.deepEqual(await error(p), ['Password minimal 8 karakter.']);
  await fill(p, { password: '' });
  await choose(p, 'status', 'On Leave');
  await next(p);
  await fill(p, { phone: '0899' });
  await next(p);
  await p.click(`${D} button`, 'Simpan Driver');
  await closed(p);
  assert.deepEqual([await toast(p), await text(p, 'h1'), await p.eval(() => location.hash)], [['Data driver "Budi S." berhasil diperbarui!'], ['Budi S.'], '#DRV-002']);
  const now = (await text(p, '#driver-detail'))[0];
  for (const part of ['On Leave', '0899', 'Tidak sehat', '1 incidents']) assert.ok(now.includes(part), part);
  assert.equal(await p.eval(() => document.activeElement.dataset.act), 'edit');
});

test('foto diisi foto contoh, dan inisial tampil saat mengedit', async () => {
  const p = await b.open(PAGE);
  await p.click('#driver-add');
  assert.deepEqual(await text(p, `${D} .photo`), ['Upload']);
  await p.click(`${D} .photo`);
  assert.equal(await count(p, `${D} .photo svg.photo-sample`), 1);
  await p.key('Escape');
  await closed(p);
  await open(p, 'DRV-001', 'edit');
  assert.deepEqual(await text(p, `${D} .photo`), ['SA']);
});

test('plotting: kalimat kecocokan sama untuk setiap armada tanpa mengubah tinggi dialog', async () => {
  const p = await b.open(PAGE);
  for (const width of [1440, 375]) {
    await p.resize(width, 900);
    for (const id of ['DRV-005', 'DRV-002']) {
      await p.eval((x) => DriverForm.openPlot(x), id);
      const { h } = await box(p, D);
      for (const [label, note] of Object.entries(lama.kecocokan[id])) {
        await choose(p, 'vehicle', label);
        assert.deepEqual(await text(p, `${D} .plot-note`), [note], `${id} ${label}`);
        assert.equal((await box(p, D)).h, h, `${id} ${label}`);
      }
      await p.click(`${D} button`, 'Batal');
      await closed(p);
    }
  }
  assert.deepEqual(p.errors, []);
});

test('plotting tersimpan di daftar dan detail', async () => {
  const p = await b.open(PAGE);
  await p.click(`${P.row('DRV-003')} button`, 'Plot Armada');
  assert.deepEqual(await p.eval(() => location.hash), '');
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  await open(p, 'DRV-001', 'plot');
  assert.deepEqual(missing(lama.plot, await allText(p, D)), []);
  await p.click(`${D} button`, 'Batal');
  await closed(p);
  await p.eval(() => DriverPage.show('DRV-003'));
  await p.click('#driver-detail button', 'Atur Plotting');
  await choose(p, 'assign', 'Tetap (pejabat)');
  await choose(p, 'vehicle', 'B 6614 RRA · Mitsubishi Pajero Sport (Mobil Dinas · Pool)');
  await p.click(`${D} button`, 'Simpan Plotting');
  await closed(p);
  assert.deepEqual([await toast(p), await text(p, '.driver-vehicle p')], [['Plotting armada untuk Ahmad Fauzi diperbarui.'], ['B 6614 RRA - Pajero Sport']]);
  assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Atur Plotting');
  await p.click('#driver-detail [data-back]');
  assert.match((await text(p, P.row('DRV-003')))[0], /B 6614 RRA - Pajero Sport Tetap \(pejabat\)/);
});

test('verifikasi dokumen: keputusan diingat dan angka tombolnya berkurang', async () => {
  const p = await b.open(PAGE);
  const button = () => text(p, '#driver-list [data-act=verify]');
  const rows = () => text(p, `${D} tbody tr`);
  await p.click('#driver-list [data-act=verify]');
  // "Lihat foto" tidak pernah membuka apa pun, jadi dihapus.
  assert.deepEqual(missing(lama.verifikasi.filter((t) => t !== 'Lihat foto'), await allText(p, D)), []);
  const heights = () => p.eval(() => [...document.querySelectorAll('dialog[open] tbody tr')].map((n) => n.getBoundingClientRect().height));
  const before = await heights();
  await p.click(`${D} tbody tr:nth-child(1) button`, 'Setujui');
  assert.ok(await p.eval(() => document.querySelector('dialog[open]').contains(document.activeElement)));
  await p.click(`${D} tbody tr:nth-child(3) button`, 'Tolak');
  assert.deepEqual([(await rows())[0], (await rows())[2]], ['Budi Setiadi SIM A (perpanjangan) 25 Nov 2026 08:14 Disetujui', 'Gita Rahayu Sertifikat P3K 23 Nov 2026 10:02 Ditolak']);
  assert.deepEqual(await heights(), before);
  assert.deepEqual(await button(), ['Verifikasi Dokumen 1']);
  await p.click(`${D} button`, 'Tutup');
  await closed(p);
  assert.equal(await p.eval(() => document.activeElement.dataset.act), 'verify');
  await p.click('#driver-list [data-act=verify]');
  assert.match((await rows())[0], /Disetujui$/);
  await p.click(`${D} tbody tr:nth-child(2) button`, 'Setujui');
  await p.key('Escape');
  await closed(p);
  assert.deepEqual(await button(), ['Verifikasi Dokumen']);
  assert.deepEqual(p.errors, []);
});

test('Esc dan Back mengikuti formulir mobil dinas', async () => {
  const p = await b.open(PAGE);
  await open(p, 'DRV-001', 'edit');
  await fill(p, { name: 'Diubah' });
  await p.eval(() => history.back());
  await p.until(() => location.hash === '#DRV-001');
  assert.equal(await count(p, D), 1);
  await p.key('Escape');
  await closed(p);
  assert.deepEqual(await text(p, 'h1'), ['Supardi Ardiansyah']);
});

test('ponsel: ketiga langkah, plotting, dan verifikasi tidak terpotong', async () => {
  const p = await b.open(`${PAGE}#DRV-001`, { width: 375, height: 812 });
  const fits = async (label) => assert.deepEqual([await noSideScroll(p), await cutOff(p)], [true, []], label);
  await p.click('#driver-detail [data-act=edit]');
  for (const n of [1, 2, 3]) { await step(p, n); await fits(`langkah ${n}`); }
  await p.key('Escape');
  await closed(p);
  for (const run of ['DriverForm.openPlot("DRV-001")', 'DriverForm.openQueue()']) {
    await p.eval(`() => { ${run}; }`);
    await fits(run);
    await p.key('Escape');
    await closed(p);
  }
});
