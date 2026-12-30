// Pembantu bersama untuk uji halaman Data Mobil Dinas.
import fs from 'node:fs';
import { text } from './page-helpers.mjs';

export { text, count, box, noSideScroll, lowContrast } from './page-helpers.mjs';
export const PAGE = 'admin-fleet.html';
export const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/admin-fleet-lama.json', import.meta.url), 'utf8'));

export const plates = (p) => text(p, '#fleet-rows .row-name');
export const row = (plate) => `#fleet-rows [data-row="${plate}"]`;
export const pick = async (p, id, label) => { await p.click(`#${id} .dropdown-button`); await p.click(`#${id} [role=option]`, label); };
export const search = async (p, value) => { await p.eval(() => { const i = document.querySelector('#fleet-search'); i.focus(); i.select(); }); if (value) await p.type(value); else await p.eval(() => { const i = document.querySelector('#fleet-search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); }); };
