import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NEW_PAGES } from '../other-pages.mjs';
import { launch } from '../browser.mjs';

const PAGE = 'tests/ui/pages/shell.html';
const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/admin-fleet-lama.json', import.meta.url), 'utf8'));
let b;
before(async () => { b = await launch(); });
after(() => b.close());

const box = (p, sel) => p.eval((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel);
const iconSpots = (p) => p.eval(() => [...document.querySelectorAll('#ui-sidebar nav a svg')].map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y]; }));
const focusId = (p) => p.eval(() => document.activeElement.id);
const settled = (p) => p.eval(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))).then(() => {}));

test('menu sama dengan halaman lama', async () => {
  const p = await b.open(PAGE);
  const menu = await p.eval(() => [...document.querySelectorAll('#ui-sidebar nav p')].map((title) => {
    const links = [];
    for (let n = title.nextElementSibling; n && n.tagName !== 'P'; n = n.nextElementSibling) links.push([n.querySelector('span').textContent.trim(), n.getAttribute('href')]);
    return [title.textContent.trim(), links];
  }));
  assert.deepEqual(menu, fixture.menu);
  assert.equal(await p.eval(() => document.querySelector('#ui-sidebar [aria-current=page]').textContent.trim()), 'Data Mobil Dinas');
  assert.equal(await p.eval(() => document.querySelectorAll('#ui-sidebar nav a svg').length), 11);
  assert.equal(await p.eval(() => document.querySelector('[data-sale-badge=admin]').textContent), '1');
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('[data-sale-badge=admin]')).display !== 'none'), true);
  assert.equal(await p.eval(() => /pengaturan/i.test(document.documentElement.innerHTML)), false);
  assert.deepEqual(p.errors, []);
});

test('lencana saran Auditor tampil di semua halaman Admin', async () => {
  const shown = await Promise.all(NEW_PAGES.map(async (name) => {
    const p = await b.open(name);
    const badge = await p.eval(() => [...document.querySelectorAll('#ui-sidebar [data-sale-badge]')].filter((n) => n.getClientRects().length).map((n) => n.textContent.trim()));
    await p.close();
    return [name, badge];
  }));
  assert.deepEqual(shown, NEW_PAGES.map((name) => [name, ['1']]));
});

test('ukuran sidebar di desktop', async () => {
  const p = await b.open(PAGE);
  const side = await box(p, '#ui-sidebar');
  assert.deepEqual([side.x, side.y, side.w, side.h], [12, 12, 264, 876]);
  assert.equal((await box(p, '#ui-sidebar nav a')).h, 41);
  const gap = await p.eval(() => {
    const title = document.querySelectorAll('#ui-sidebar nav p')[1];
    return title.getBoundingClientRect().top - title.previousElementSibling.getBoundingClientRect().bottom;
  });
  assert.equal(gap, 24);
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar nav a')).fontSize), '14px');
  await p.eval(() => window.scrollTo(0, 800));
  assert.equal((await box(p, '#ui-sidebar')).y, 12);
  assert.equal((await box(p, '#ui-nav-toggle')).y >= 0, true);
});

test('ciut: hanya lebar yang berubah, dan pilihannya diingat', async () => {
  const p = await b.open(PAGE);
  const before = await iconSpots(p);
  await p.click('#ui-nav-toggle');
  await settled(p);
  assert.deepEqual(await iconSpots(p), before);
  assert.equal((await box(p, '#ui-sidebar')).w, 66);
  assert.equal(await p.eval(() => localStorage.getItem('nexa-sidebar-collapsed')), '1');
  assert.equal(await p.eval(() => document.querySelector('#ui-sidebar nav a').title), 'Dashboard');
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar nav a span')).opacity), '0');
  assert.match(await p.eval(() => [...document.querySelectorAll('#ui-sidebar img')].filter((n) => n.getClientRects().length).map((n) => n.src).join()), /nexa-icon\.png$/);
  assert.equal(await p.eval(() => document.querySelector('#ui-nav-toggle').getAttribute('aria-expanded')), 'false');
  // Lencana saran tetap terlihat sebagai titik, seperti sidebar lama.
  const dot = await box(p, '[data-sale-badge=admin]');
  assert.deepEqual([dot.w, dot.h, dot.x + dot.w <= 78], [8, 8, true]);
  await p.reload();
  assert.equal((await box(p, '#ui-sidebar')).w, 66);
  await p.click('#ui-nav-toggle');
  await settled(p);
  assert.equal((await box(p, '#ui-sidebar')).w, 264);
  assert.equal(await p.eval(() => localStorage.getItem('nexa-sidebar-collapsed')), '0');
});

test('ponsel: sidebar menjadi laci', async () => {
  const p = await b.open(PAGE, { width: 375, height: 812, storage: { 'nexa-sidebar-collapsed': '1' } });
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility), 'hidden');
  await p.click('#ui-nav-toggle');
  await settled(p);
  const side = await box(p, '#ui-sidebar');
  assert.deepEqual([side.x, side.w], [12, 288]);
  assert.equal((await box(p, '#ui-sidebar nav a')).h, 45);
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar nav a span')).opacity), '1');
  assert.equal(await focusId(p), 'ui-sidebar-close');
  await p.key('Escape');
  await settled(p);
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility), 'hidden');
  assert.equal(await focusId(p), 'ui-nav-toggle');
  // Membuka laci di ponsel tidak mengubah pilihan ciut di desktop.
  assert.equal(await p.eval(() => localStorage.getItem('nexa-sidebar-collapsed')), '1');
  await p.click('#ui-nav-toggle');
  await settled(p);
  await p.clickAt(360, 600);
  await settled(p);
  assert.equal(await p.eval(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility), 'hidden');
  await p.click('#ui-nav-toggle');
  await settled(p);
  await p.resize(1440, 900);
  await p.until(() => !document.querySelector('.ui-main').inert);
  assert.equal(await p.eval(() => document.documentElement.scrollWidth === document.documentElement.clientWidth), true);
  assert.deepEqual(p.errors, []);
});

test('menu profil', async () => {
  const p = await b.open(PAGE);
  assert.equal(await p.eval(() => document.querySelector('#ui-profile-menu').getClientRects().length), 0);
  await p.click('#ui-profile');
  const menu = await p.eval(() => ({
    text: document.querySelector('#ui-profile-menu').innerText.replace(/\s+/g, ' ').trim(),
    links: [...document.querySelectorAll('#ui-profile-menu a')].map((a) => [a.textContent.trim(), a.getAttribute('href')]),
    active: [...document.querySelectorAll('#ui-profile-menu a[aria-current=true]')].map((a) => a.textContent.trim()),
    expanded: document.querySelector('#ui-profile').getAttribute('aria-expanded'),
  }));
  assert.match(menu.text, /^Masuk sebagai admin@nexa\.id Beralih tampilan role/i);
  assert.deepEqual(menu.links, [['Super Admin', 'superadmin.html'], ['Executive', 'executive.html'], ['Admin', 'admin.html'], ['Manager', 'manager.html'], ['Auditor', 'auditor.html'], ['Kembali ke Beranda', 'index.html']]);
  assert.deepEqual(menu.active, ['Admin']);
  assert.equal(menu.expanded, 'true');
  await p.key('Escape');
  assert.equal(await p.eval(() => document.querySelector('#ui-profile-menu').getClientRects().length), 0);
  assert.equal(await focusId(p), 'ui-profile');
  await p.click('#ui-profile');
  await p.clickAt(700, 500);
  assert.equal(await p.eval(() => document.querySelector('#ui-profile-menu').getClientRects().length), 0);
});

test('menu profil menutup saat fokus keluar lewat Tab', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { const n = document.createElement('button'); n.id = 'sesudah'; n.textContent = 'x'; document.querySelector('#content').prepend(n); });
  await p.click('#ui-profile');
  for (let i = 0; i < 6; i++) await p.key('Tab');
  assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Kembali ke Beranda');
  assert.equal(await p.eval(() => document.querySelector('#ui-profile-menu').getClientRects().length), 1);
  await p.key('Tab');
  assert.equal(await focusId(p), 'sesudah');
  assert.equal(await p.eval(() => document.querySelector('#ui-profile-menu').getClientRects().length), 0);
  assert.equal(await p.eval(() => document.querySelector('#ui-profile').getAttribute('aria-expanded')), 'false');
});

test('breadcrumb', async () => {
  const p = await b.open(PAGE);
  const text = () => p.eval(() => document.querySelector('#ui-crumbs').innerText.replace(/\s+/g, ' ').trim());
  assert.equal(await text(), 'Admin / Data Mobil Dinas');
  await p.eval(() => NexaShell.setCrumbs([{ label: 'Admin', href: 'admin.html' }, { label: 'Mobil Dinas', onClick: () => { window.diklik = true; } }, { label: 'B <b>1</b>' }]));
  assert.equal(await text(), 'Admin / Mobil Dinas / B <b>1</b>');
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#ui-crumbs a')].map((a) => a.textContent)), ['Admin', 'Mobil Dinas']);
  await p.click('#ui-crumbs a', 'Mobil Dinas');
  assert.equal(await p.eval(() => window.diklik), true);
  assert.match(await p.eval(() => location.pathname), /shell\.html$/);
  // Di ponsel jalur tiga tingkat hanya menampilkan tautan ke halaman induk.
  await p.resize(375, 812);
  assert.equal(await text(), '‹ Mobil Dinas');
});

test('tombol tema dan penyimpanan diblokir', async () => {
  const p = await b.open(PAGE, { blockStorage: true });
  assert.equal(await p.eval(() => document.querySelector('#ui-theme-toggle').getAttribute('aria-label')), 'Pakai tema gelap');
  await p.click('#ui-theme-toggle');
  assert.equal(await p.eval(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await p.eval(() => document.querySelector('#ui-theme-toggle').getAttribute('aria-label')), 'Pakai tema terang');
  await p.click('#ui-nav-toggle');
  assert.equal(await p.eval(() => document.documentElement.classList.contains('sidebar-collapsed')), true);
  assert.equal(await p.eval(() => [...document.querySelectorAll('.ui-topbar button, #ui-sidebar button')].every((n) => (n.getAttribute('aria-label') || n.innerText).trim())), true);
  assert.deepEqual(p.errors, []);
});
