// Pembantu bersama untuk uji halaman Data Mobil Dinas.
import fs from 'node:fs';

export const PAGE = 'admin-fleet-baru.html';
export const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/admin-fleet-lama.json', import.meta.url), 'utf8'));

export const text = (p, sel) => p.eval((s) => [...document.querySelectorAll(s)].filter((n) => n.getClientRects().length).map((n) => n.innerText.replace(/\s+/g, ' ').trim()), sel);
export const count = (p, sel) => p.eval((s) => [...document.querySelectorAll(s)].filter((n) => n.getClientRects().length).length, sel);
export const box = (p, sel) => p.eval((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; }, sel);
export const noSideScroll = (p) => p.eval(() => document.documentElement.scrollWidth === document.documentElement.clientWidth);
export const plates = (p) => text(p, '#fleet-rows .plate');
export const row = (plate) => `#fleet-rows [data-plate="${plate}"]`;
export const pick = async (p, id, label) => { await p.click(`#${id} .dropdown-button`); await p.click(`#${id} [role=option]`, label); };
export const search = async (p, value) => { await p.eval(() => { const i = document.querySelector('#fleet-search'); i.focus(); i.select(); }); if (value) await p.type(value); else await p.eval(() => { const i = document.querySelector('#fleet-search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }); };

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
