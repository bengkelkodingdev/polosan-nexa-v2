// Potret isi admin-fleet.html sebelum redesign. Dijalankan sekali; hasilnya acuan uji kesamaan isi.
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, ROOT } from './browser.mjs';

const OUT = 'tests/fixtures/admin-fleet-lama.json';
const browser = await launch();
try {
  const page = await browser.open('admin-fleet.html');
  const data = await page.eval(() => {
    /* global VEHICLES, openDetailModal, closeDetailModal, showDetailTab */
    const clean = (s) => s.replace(/\s+/g, ' ').trim();
    const options = (id) => [...document.getElementById(id).options].map((o) => [o.value, clean(o.textContent)]);
    const TABS = ['docs', 'usage', 'service', 'plotting'];

    const menu = [...document.querySelectorAll('#sidebar p')].map((p) => [
      clean(p.textContent),
      [...p.parentElement.querySelectorAll('a')].map((a) => [clean(a.querySelector('span').textContent), a.getAttribute('href')]),
    ]);
    const filters = { status: options('filter-status'), cat: options('filter-cat'), type: options('filter-type'), unit: options('filter-unit') };
    const wizardLabels = [...document.querySelectorAll('#form-modal form label')].map((l) => clean(l.textContent));

    const vehicles = {};
    const heads = {};
    for (const { plate } of VEHICLES) {
      openDetailModal(plate);
      const text = (id) => clean(document.getElementById(id).innerText);
      const fields = {};
      document.querySelectorAll('#detail-view [id^=detail-]').forEach((value) => {
        const label = value.previousElementSibling;
        if (value.tagName === 'P' && label?.tagName === 'P' && value.id !== 'detail-reason') fields[clean(label.innerText)] = clean(value.innerText);
      });
      const tabs = {};
      for (const tab of TABS) {
        showDetailTab(tab);
        heads[tab] = [...document.querySelectorAll(`#dpanel-${tab} th`)].map((th) => clean(th.innerText));
        tabs[tab] = [...document.querySelectorAll(`#detail-${tab} tr`)].map((tr) => clean(tr.innerText));
      }
      vehicles[plate] = {
        sub: text('detail-subtitle'),
        maintenance: /Maintenance/.test(text('detail-badge')),
        fields,
        drivers: text('detail-drivers') === 'Belum ada driver terplot' ? [] : text('detail-drivers').split('·').map(clean),
        reason: text('detail-reason'),
        counts: TABS.map((tab) => text(`dcount-${tab}`)),
        tabs,
      };
      closeDetailModal();
    }
    return { menu, filters, wizardLabels, heads, vehicles };
  });
  if (page.errors.length) throw new Error(page.errors.join('\n'));
  await fs.mkdir(path.join(ROOT, 'tests/fixtures'), { recursive: true });
  await fs.writeFile(path.join(ROOT, OUT), JSON.stringify(data, null, 2) + '\n');
  console.log(`${Object.keys(data.vehicles).length} kendaraan ditulis ke ${OUT}`);
} finally {
  await browser.close();
}
