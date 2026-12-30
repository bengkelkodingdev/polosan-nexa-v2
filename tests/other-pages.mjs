// Membuka semua halaman yang belum bergaya baru dan mencatat error konsolnya.
// `node tests/other-pages.mjs` menulis ulang acuannya; jalankan hanya kalau perubahan halaman lain memang disengaja.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, ROOT } from './browser.mjs';

export const FIXTURE = path.join(ROOT, 'tests/fixtures/other-pages-errors.json');

// Halaman yang sudah bergaya baru. Halaman *-baru.html adalah pengganti yang sedang dikerjakan.
export const NEW_PAGES = ['admin-fleet.html', 'admin-device.html', 'admin-work-units.html', 'admin-users.html', 'admin-repair.html', 'admin-service.html',
  'admin-maintenance-history.html', 'admin-mutation.html', 'admin-driver.html', 'admin.html'];

export async function otherPages() {
  return (await fs.readdir(ROOT)).filter((f) => f.endsWith('.html') && !f.endsWith('-baru.html') && !NEW_PAGES.includes(f)).sort();
}

// Alamat dan nomor baris berubah tiap kali dijalankan, jadi dibuang.
const clean = (error) => error.split('\n')[0].replace(/https?:\/\/127\.0\.0\.1:\d+\//g, '').replace(/:\d+:\d+/g, '');

export async function readErrors() {
  const queue = await otherPages();
  const result = Object.fromEntries(queue.map((name) => [name, []]));
  const browser = await launch();
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const page = await browser.open(name);
      await page.eval(() => new Promise((resolve) => setTimeout(resolve, 300)));
      result[name] = [...new Set(page.errors.map(clean))].sort();
      await page.close();
    }
  };
  try { await Promise.all([worker(), worker(), worker(), worker()]); } finally { await browser.close(); }
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = await readErrors();
  await fs.writeFile(FIXTURE, JSON.stringify(errors, null, 2) + '\n');
  console.log(`${Object.keys(errors).length} halaman dicatat`);
}
