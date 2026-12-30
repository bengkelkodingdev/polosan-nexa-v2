import test from 'node:test';
import assert from 'node:assert/strict';
import { missing, old } from './page-helpers.mjs';

test('missing mengabaikan spasi, kapital, dan nol di depan tanggal', () => {
  assert.deepEqual(missing(['04 Mar 2025', 'Telkomsel'], 'telkomsel  4 Mar 2025'), []);
  assert.deepEqual(missing(['Provider XL'], 'Provider Indosat'), ['Provider XL']);
  assert.deepEqual(missing(['Tidak Siap Jalan'], 'Tidak siap', { 'Tidak Siap Jalan': 'Tidak siap' }), []);
});

test('missing mencocokkan kata utuh, bukan potongannya', () => {
  assert.deepEqual(missing(['Active', '4', 'a.b'], 'Inactive 14 a-b'), ['Active', '4', 'a.b']);
  assert.deepEqual(missing(['—', '@rian', '(B 1 A)'], 'x (B 1 A) @rian —'), []);
});

test('potret halaman lama lengkap', () => {
  const size = (name) => Object.keys(old(name).rows).length;
  assert.deepEqual(['device', 'units', 'users'].map(size), [4, 5, 8]);
  assert.deepEqual(old('device').filters, { status: ['Semua Status', 'Active', 'Inactive'] });
  assert.deepEqual(old('units').stats, [['Total Unit Kerja', '5'], ['Total Unit Armada', '42'], ['Total Driver', '48']]);
  assert.deepEqual(old('units').rows[1], ['Pool Kantor Pusat', 'PLP-01', 'Hendra Wijaya', '14', '12']);
  for (const text of ['TELTONIKA-FMB920-882190', 'API Key Telemetri', 'key_live_9a8f12c841', '12 Feb 2025']) assert.ok(old('device').rows['TELTONIKA-FMB920-882190'].includes(text), text);
  for (const text of ['@rian.pratama', '8 izin', 'Tenant Administrator (Semua Unit)', 'Dashboard Aset']) assert.ok(old('users').rows[1].includes(text), text);
  assert.deepEqual(Object.keys(old('users').forms), ['tambah', 'edit', 'izin', 'rbac']);
});
