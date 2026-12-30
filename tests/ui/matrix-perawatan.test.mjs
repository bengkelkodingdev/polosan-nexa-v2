import { describe, test, before, after } from 'node:test';
import { launch } from '../browser.mjs';
import { checkMatrix, noRawColors } from './matrix.mjs';

const click = (selector) => `() => document.querySelector('${selector}').click()`;
const VIEWS = {
  'perbaikan-daftar': { url: 'admin-repair.html' },
  'perbaikan-approval': { url: 'admin-repair.html#PRB-030' },
  'perbaikan-eksekusi': { url: 'admin-repair.html#PRB-029' },
  'perbaikan-verifikasi': { url: 'admin-repair.html#PRB-031' },
  'perbaikan-ditolak': { url: 'admin-repair.html#PRB-030', ready: () => { MaintData.reject('PRB-030', { readiness: 'Tidak Siap Jalan', reason: 'Nota belum sesuai rincian pengerjaan, mohon perbaikan ulang.' }); RepairPage.start(); } },
  'perbaikan-tolak': { url: 'admin-repair.html#PRB-031', ready: click('[data-act="reject"]') },
  'perbaikan-foto': { url: 'admin-repair.html#PRB-031', ready: click('[data-act="photo-nota"]') },
  'servis-daftar': { url: 'admin-service.html' },
  'servis-detail': { url: 'admin-service.html#SRV-040' },
  'riwayat-perbaikan': { url: 'admin-maintenance-history.html' },
  'riwayat-servis': { url: 'admin-maintenance-history.html#servis' },
  'riwayat-selesai': { url: 'admin-maintenance-history.html#SRV-038' },
  'mutasi-pengajuan': { url: 'admin-mutation.html' },
  'mutasi-detail': { url: 'admin-mutation.html#MUT-006' },
  'mutasi-formulir': { url: 'admin-mutation.html', ready: click('#mutation-add') },
  'mutasi-saran': { url: 'admin-mutation.html#saran' },
  'mutasi-saran-detail': { url: 'admin-mutation.html#SAR-005' },
  'mutasi-dari-saran': { url: 'admin-mutation.html#SAR-005', ready: click('[data-act="forward"]') },
  'mutasi-tolak-saran': { url: 'admin-mutation.html#SAR-005', ready: click('[data-act="reject"]') },
};

// Tampilannya tidak saling bergantung, jadi beberapa diperiksa sekaligus.
describe('perawatan dan mutasi', { concurrency: 4 }, () => {
  let b;
  before(async () => { b = await launch(); });
  after(() => b.close());
  for (const [name, view] of Object.entries(VIEWS)) test(`${name} di dua tema dan tiga lebar`, () => checkMatrix(b, { [name]: view }));
});

test('tidak ada kode warna langsung di halaman baru', () => noRawColors([
  'admin-repair.html', 'admin-service.html', 'admin-maintenance-history.html', 'admin-mutation.html',
  ...['maint-data.js', 'maint-detail.js', 'maint.css', 'repair-page.js', 'service-page.js', 'history-page.js', 'mutation-page.js', 'mutation-form.js', 'mutation.css'].map((file) => `assets/admin/${file}`)]));
