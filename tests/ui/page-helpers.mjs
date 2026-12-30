// Pembantu uji untuk semua halaman data yang memakai NexaDataPage.
import fs from 'node:fs';

export const text = (p, sel) => p.eval((s) => [...document.querySelectorAll(s)].filter((n) => n.getClientRects().length).map((n) => n.innerText.replace(/\s+/g, ' ').trim()), sel);
export const count = (p, sel) => p.eval((s) => [...document.querySelectorAll(s)].filter((n) => n.getClientRects().length).length, sel);
export const box = (p, sel) => p.eval((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; }, sel);
export const noSideScroll = (p) => p.eval(() => document.documentElement.scrollWidth === document.documentElement.clientWidth);
// Kotak yang isinya lebih lebar dari kotaknya, jadi terpotong walaupun halamannya tidak bergeser.
export const cutOff = (p) => p.eval(() => [...document.querySelectorAll('.panel, .card, .form-body')].filter((n) => n.getClientRects().length && n.scrollWidth > n.clientWidth).map((n) => n.innerText.slice(0, 60)));

// Teks yang kontrasnya terhadap latar terdekat di bawah 4,5:1.
export const lowContrast = (p, sel) => p.eval((s) => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (color) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
  const lum = (c) => c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const back = (n) => { for (; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] === 255) return c; } return [255, 255, 255, 255]; };
  const bad = [];
  document.querySelectorAll(s).forEach((n) => {
    if (!n.getClientRects().length || ![...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) return;
    const [hi, lo] = [lum(rgb(getComputedStyle(n).color)), lum(back(n))].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < 4.5) bad.push(`${n.textContent.trim().slice(0, 40)}: ${ratio.toFixed(2)}`);
  });
  return bad;
}, sel);

// Semua tulisan di dalam sel, termasuk pilihan dropdown yang sedang tertutup, satu potongan per baris.
export const allText = (p, sel) => p.eval((s) => {
  const found = [];
  const walk = (n) => { if (n.nodeType === 3) found.push(n.textContent); else if (n.tagName === 'OPTION') found.push(n.value); else n.childNodes.forEach(walk); };
  document.querySelectorAll(s).forEach(walk);
  return found.map((t) => t.trim()).filter(Boolean).join('\n');
}, sel);
// Isian formulir yang sedang terbuka.
export const fill = async (p, values) => {
  for (const [name, value] of Object.entries(values)) {
    // Tanggal tidak bisa diketik sebagai teks biasa, jadi nilainya langsung dipasang.
    const date = await p.eval((n, v) => { const i = document.querySelector(`dialog[open] [name="${n}"]`); i.focus(); if (i.type === 'date') { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return true; } if (i.select) i.select(); return false; }, name, value);
    if (date) continue;
    if (value) await p.type(value); else await p.eval(() => { document.activeElement.value = ''; document.activeElement.dispatchEvent(new Event('input', { bubbles: true })); });
  }
};
export const choose = async (p, name, label) => { await p.click(`dialog[open] #form-${name} .dropdown-button`); await p.click(`dialog[open] #form-${name} [role=option]`, label); };

// Potret isi halaman lama, diambil sebelum halamannya diganti.
export const old = (name) => JSON.parse(fs.readFileSync(new URL(`../fixtures/admin-lama/${name}.json`, import.meta.url), 'utf8'));

const plain = (value) => value.replace(/\s+/g, ' ').trim().toLowerCase().replace(/\b0(\d [a-z]{3} \d{4})/g, '$1');
// Tulisan lama yang tidak ada di tulisan baru. map berisi tulisan lama yang memang diganti: { lama: baru }.
export function missing(oldTexts, newText, map = {}) {
  const now = plain(newText);
  return oldTexts.filter((item) => {
    const words = plain(map[item] ?? item).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return !new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, 'u').test(now);
  });
}

// Pembantu untuk satu halaman; key sama dengan key di NexaDataPage.start().
export function page(key) {
  const row = (id) => `#${key}-rows [data-row="${id}"]`;
  const shown = (p, sel) => p.until((s) => document.querySelector(s)?.getClientRects().length > 0, sel);
  // Membuka detail lewat nama barisnya. Alamat baru berganti sesudah klik, jadi ditunggu.
  const open = async (p, id) => { await p.click(`${row(id)} .row-name`); await shown(p, `#${key}-detail h1`); };
  return {
    row,
    open,
    names: (p) => text(p, `#${key}-rows .row-name`),
    heads: (p) => p.eval((k) => [...document.querySelectorAll(`#${k}-rows thead th`)].map((n) => n.textContent.trim()).filter(Boolean), key),
    async search(p, value) {
      await p.eval((k) => { const i = document.querySelector(`#${k}-search`); i.focus(); i.select(); }, key);
      if (value) await p.type(value);
      else await p.eval((k) => { const i = document.querySelector(`#${k}-search`); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }, key);
    },
    async pick(p, filter, label) {
      await p.click(`#filter-${filter} .dropdown-button`);
      await p.click(`#filter-${filter} [role=option]`, label);
    },
    stats: (p) => p.eval((k) => [...document.querySelectorAll(`#${k}-list .stat`)].map((n) => [...n.children].map((c) => c.innerText.trim())), key),
    // Semua tulisan satu baris: di daftar, di detail, dan di tiap tab detailnya. Berangkat dari dan kembali ke daftar.
    async all(p, id) {
      const found = await text(p, row(id));
      await open(p, id);
      found.push(...await text(p, `#${key}-detail`));
      for (const label of await text(p, `#${key}-detail [role=tab]`)) {
        await p.click(`#${key}-detail [role=tab]`, label);
        found.push(...await text(p, `#${key}-detail [role=tabpanel]`));
      }
      await p.eval((k) => document.querySelector(`#${k}-detail [data-back]`).click(), key);
      await shown(p, `#${key}-list`);
      return found.join('\n');
    },
  };
}
