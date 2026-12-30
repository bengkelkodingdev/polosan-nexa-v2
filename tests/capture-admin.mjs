// Memotret isi halaman Admin bergaya lama sebelum diganti: `node tests/capture-admin.mjs device units users`.
// Hanya bisa dijalankan selama halaman lamanya masih ada. Dihapus di akhir tahap 2C.
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, ROOT } from './browser.mjs';

// Dijalankan di halaman. Mengumpulkan tulisan per potongan, tidak peduli tampil atau tersembunyi.
function tools() {
  const clean = (value) => value.replace(/\s+/g, ' ').trim();
  window.texts = (node, skip = '') => {
    const found = [];
    const walk = (n) => {
      if (n.nodeType === 3) { if (clean(n.textContent)) found.push(clean(n.textContent)); return; }
      if (n.nodeType !== 1 || (skip && n.matches(skip))) return;
      // Pilihan datalist tidak punya tulisan, hanya nilai.
      if (n.tagName === 'OPTION' && !clean(n.textContent)) { found.push(n.value); return; }
      n.childNodes.forEach(walk);
    };
    walk(node);
    return found;
  };
  window.unique = (list) => [...new Set(list)];
  window.heads = () => [...document.querySelectorAll('main table')][0].querySelectorAll('thead th').values().map((n) => clean(n.textContent)).filter(Boolean).toArray();
  window.filters = () => Object.fromEntries([...document.querySelectorAll('main select[id^=filter-]')].map((n) => [n.id.replace('filter-', ''), [...n.options].map((o) => clean(o.textContent))]));
  // Sel daftar tanpa kotak centang, nomor, dan menu titik tiga (kolom pertama yang disebut dan kolom terakhir).
  window.cells = (index, from) => [...document.querySelectorAll('#table-body tr')[index].cells].slice(from, -1).flatMap((cell) => window.texts(cell, '[title="Salin API Key"]'));
  window.info = (selector, skip) => window.texts(document.querySelector(selector), skip).map((t) => t.replace(/:$/, ''));
}

// Fungsi dan data yang dipanggil di bawah milik halaman lama.
const PAGES = {
  device: { file: 'admin-device.html', read: () => ({
    heads: heads(), stats: [], filters: filters(),
    forms: { tambah: (openAddModal(), texts(document.querySelector('#form-modal'))), edit: (openEditByIdx(1), texts(document.querySelector('#form-modal'))) },
    rows: Object.fromEntries(DEVICES.map((d, i) => { openDetailByIdx(i); return [d.serial, unique([...cells(i, 2), ...info('#detail-modal', 'button')])]; })),
  }) },
  units: { file: 'admin-work-units.html', read: () => ({
    heads: heads(), stats: ['kpi-pool', 'kpi-fleet', 'kpi-driver'].map((id) => { const n = document.getElementById(id); return [n.previousElementSibling.textContent.trim(), n.textContent.trim()]; }), filters: filters(),
    forms: { tambah: (openAddModal(), texts(document.querySelector('#form-modal'))), edit: (openEditModal(1), texts(document.querySelector('#form-modal'))) },
    rows: Object.fromEntries(units.map((u, i) => [u.id, unique(cells(i, 1))])),
  }) },
  users: { file: 'admin-users.html', read: () => ({
    heads: heads(), stats: [], filters: filters(),
    forms: {
      tambah: (openAddModal(), texts(document.querySelector('#modal-form'))), edit: (openEditById(3), texts(document.querySelector('#modal-form'))),
      izin: (openPermModal(3), texts(document.querySelector('#modal-perm'))), rbac: (renderRbacMatrix(), texts(document.querySelector('#panel-rbac'))),
    },
    // Inisial adalah pengganti foto, bukan data. Judul jendelanya diganti nama pengguna.
    rows: Object.fromEntries(USERS.map((u, i) => { openDetailById(u.id); return [u.id, unique([...cells(i, 2), ...info('#modal-detail > div > div:nth-child(2)', 'button, #detail-avatar')]).filter((t) => t !== u.initials)]; })),
  }) },
};

const names = process.argv.slice(2);
const unknown = names.filter((name) => !PAGES[name]);
if (!names.length || unknown.length) throw new Error(`Pilih halaman: ${Object.keys(PAGES).join(', ')}`);
const folder = path.join(ROOT, 'tests/fixtures/admin-lama');
await fs.mkdir(folder, { recursive: true });
const browser = await launch();
try {
  const done = [];
  for (const name of names) {
    const page = await browser.open(PAGES[name].file);
    await page.eval(tools);
    const result = await page.eval(PAGES[name].read);
    await fs.writeFile(path.join(folder, `${name}.json`), JSON.stringify(result, null, 2) + '\n');
    done.push(`${name} ${Object.keys(result.rows).length}`);
  }
  console.log(`${done.join(', ')} baris ditulis`);
} finally { await browser.close(); }
