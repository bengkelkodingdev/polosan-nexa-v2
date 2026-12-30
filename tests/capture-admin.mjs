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
  window.stats = (...ids) => ids.map((id) => { const n = document.getElementById(id); return [n.previousElementSibling.textContent.trim(), n.textContent.trim()]; });
  window.optionsOf = (map) => Object.fromEntries(Object.entries(map).map(([key, selector]) => [key, [...document.querySelector(selector).options].map((o) => clean(o.textContent))]));
  window.headsOf = (selector) => [...document.querySelectorAll(`${selector} thead th`)].map((n) => clean(n.textContent)).filter(Boolean);
  // Satu baris tanpa kolom aksi. Potongan yang hanya tanda baca bukan isi.
  window.rowOf = (body, index, from = 0) => [...document.querySelectorAll(`${body} tr`)[index].cells].slice(from, -1).flatMap((cell) => window.texts(cell));
  window.words = (list) => window.unique(list).filter((t) => /[\p{L}\p{N}]/u.test(t));
  // Perawatan: baris judul jendelanya memuat beberapa keterangan sekaligus, jadi dipecah.
  window.maintRow = (id, cells) => {
    openDetailById(id);
    const joined = [...document.querySelectorAll('#d-code, #d-sub')].flatMap((n) => clean(n.textContent).split(/ · |: /));
    return window.words([...cells.flatMap((t) => (t.startsWith(id) ? t.split(' · ') : [t])), ...joined, ...window.texts(document.querySelector('#detail-modal'), '.hidden, #d-code, #d-sub, #d-actions button:first-child')]);
  };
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
  repair: { file: 'admin-repair.html', read: () => ({
    heads: heads(), stats: stats('repair-req', 'repair-unready', 'repair-exec', 'repair-verify'), filters: optionsOf({ status: '#repair-stage-filter' }),
    forms: {
      tolak: (openRejectById('PRB-030'), texts(document.querySelector('#reject-modal'))), revisi: (openRejectById('PRB-031'), texts(document.querySelector('#reject-modal'))),
      nota: (openDetailById('PRB-031'), zoomImg('nota'), texts(document.querySelector('#zoom-modal'))), foto: (zoomImg('work', 1), texts(document.querySelector('#zoom-modal'))),
    },
    rows: Object.fromEntries(getItems().filter((i) => i.kind === 'repair' && i.stage !== 'done').map((item, i) => [item.id, maintRow(item.id, rowOf('#repair-body', i))])),
  }) },
  service: { file: 'admin-service.html', read: () => ({
    heads: heads(), stats: stats('service-req', 'service-unready', 'service-exec', 'service-verify'), filters: optionsOf({ type: '#service-type-filter', status: '#service-status-filter' }),
    forms: { tolak: (openRejectById('SRV-040'), texts(document.querySelector('#reject-modal'))), revisi: (openRejectById('SRV-041'), texts(document.querySelector('#reject-modal'))) },
    rows: Object.fromEntries(getItems().filter((i) => i.kind === 'service' && i.stage !== 'done').map((item, i) => [item.id, maintRow(item.id, rowOf('#service-body', i))])),
  }) },
  history: { file: 'admin-maintenance-history.html', read: () => ({
    heads: { repair: headsOf('#hist-panel-repair'), service: headsOf('#hist-panel-service') }, stats: stats('hist-repair-kpi', 'hist-service-kpi', 'hist-total-cost'), filters: {}, forms: {},
    rows: Object.fromEntries(['repair', 'service'].flatMap((kind) => getItems().filter((i) => i.kind === kind && i.stage === 'done').map((item, i) => [item.id, maintRow(item.id, rowOf(`#hist-${kind}-body`, i))]))),
  }) },
  mutation: { file: 'admin-mutation.html', read: () => ({
    heads: headsOf('#panel-pengajuan'), stats: stats('kpi-sar', 'kpi-wait', 'kpi-mut', 'kpi-disp'), filters: filters(),
    // Kendaraannya dipilih supaya keterangan unit asalnya ikut terpotret.
    forms: Object.fromEntries(ALL_TYPES.map((type) => {
      openAddModal();
      el('f-vehicle').value = 'B 7720 SDA';
      el('f-type').value = type;
      syncContextualFields();
      return [type, texts(document.querySelector('#form-modal'), '.hidden')];
    })),
    rows: Object.fromEntries(items.map((u, i) => { openDetailModal(u.id); return [u.code, words([...rowOf('#table-body', i, 1), ...texts(document.querySelector('#detail-modal'), 'button, .hidden')])]; })),
  }) },
  suggestions: { file: 'admin-mutation.html#saran', read: () => ({
    heads: headsOf('#panel-saran'), stats: [], filters: optionsOf({ status: '#sar-filter' }),
    forms: {
      ajukan: (openSarModal('SAR-005'), openForwardModal(), texts(document.querySelector('#form-modal'), '.hidden')),
      tolak: (closeFormModal(), openSarModal('SAR-005'), openRejectModal(), texts(document.querySelector('#reject-modal'), '.hidden')),
      batalkan: (openDeleteModal(7), texts(document.querySelector('#delete-modal'))),
    },
    rows: Object.fromEntries([...document.querySelectorAll('#sar-body tr')].map((tr, i) => {
      const id = tr.getAttribute('onclick').match(/SAR-\d+/)[0];
      openSarModal(id);
      return [id, words([...rowOf('#sar-body', i), ...texts(document.querySelector('#sar-modal'), '#s-actions.hidden')])];
    })),
  }) },
  driver: { file: 'admin-driver.html', read: () => {
    // Isian yang dipakai menyimpan, per langkah. SIM disimpan per baris: tipe, nomor, masa berlaku.
    const values = () => ({
      ...Object.fromEntries(['name', 'username', 'password', 'join', 'status', 'phone', 'email', 'address', 'nip', 'unit', 'assign', 'vehicle'].map((name) => [name, document.getElementById(`input-${name}`).value])),
      sims: formSims.map((s) => [s.type, s.num, s.exp]),
    });
    const form = () => ({
      judul: [document.querySelector('#modal-title').textContent, document.querySelector('#modal-sub').textContent],
      langkah: [1, 2, 3].map((n) => texts(document.querySelector(`#driver-step-${n}`))), nilai: values(),
    });
    const note = () => document.querySelector('#plot-compat-note').textContent.replace(/\s+/g, ' ').trim();
    return {
      heads: heads(), stats: [], filters: filters(),
      forms: {
        tahap: texts(document.querySelector('#form-modal ol')).filter((t) => !/^\d$/.test(t)),
        tambah: (openAddModal(), form()), edit: (openEditById('DRV-001'), form()),
        plot: (openPlotModal('DRV-001'), texts(document.querySelector('#plot-modal'))),
        kecocokan: Object.fromEntries(DRIVER_LIST.map((d) => {
          openPlotModal(d.id);
          const select = document.querySelector('#plot-vehicle');
          return [d.id, Object.fromEntries([...select.options].map((o) => { select.value = o.value; select.onchange(); return [o.textContent, note()]; }))];
        })),
        verifikasi: (openQueueModal(), texts(document.querySelector('#queue-modal'))),
      },
      rows: Object.fromEntries(DRIVER_LIST.map((d, i) => { openDetailById(d.id); return [d.id, words([...cells(i, 2), ...texts(document.querySelector('#detail-view > div:nth-child(2)'), 'button')])]; })),
    };
  } },
  // Angkanya sengaja berubah, jadi hanya label, tautan, dan urutannya yang dipotret.
  dashboard: { file: 'admin.html', count: (r) => `${r.actions.rows.length} tindak lanjut`, read: () => {
    const one = (node, selector) => node.querySelector(selector).textContent.replace(/\s+/g, ' ').trim();
    const sections = [...document.querySelectorAll('main section')].slice(1);
    return {
      stats: [...document.querySelectorAll('main > section:first-of-type a')].map((a) => ({ label: one(a, 'p'), unit: one(a, 'p:nth-child(2) span:last-child'), href: a.getAttribute('href') })),
      readiness: { title: one(document.querySelector('#role-donut-chart').closest('div:has(h2)'), 'h2'), center: one(document, '#donut-center-label'), rows: [...document.querySelectorAll('main [data-idx]')].map((n) => ({ label: one(n, 'div > div > span:last-child'), note: one(n, ':scope > div:last-child > span:first-child') })) },
      actions: { title: one(sections[0], 'h2'), rows: [...sections[0].querySelectorAll('a')].map((a) => ({ label: one(a, ':scope > span > span'), href: a.getAttribute('href') })) },
      tabs: sections.slice(1).map((n) => { const link = n.querySelector('a[href]'); return { title: one(n, 'h2'), link: [link.textContent.trim(), link.getAttribute('href')], note: texts(n.lastElementChild).join(' ') }; }),
    };
  } },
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
    done.push(`${name} ${PAGES[name].count ? PAGES[name].count(result) : `${Object.keys(result.rows).length} baris`}`);
  }
  console.log(`${done.join(', ')} ditulis`);
} finally { await browser.close(); }
