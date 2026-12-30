import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';

const PAGE = 'tests/ui/pages/controls.html';
let b;
before(async () => { b = await launch(); });
after(() => b.close());

const openLists = (p) => p.eval(() => [...document.querySelectorAll('[role=listbox]')].filter((n) => n.getClientRects().length).length);
const focused = (p) => p.eval(() => document.activeElement.textContent.trim());

test('dropdown dengan keyboard: panah, Enter, Esc, huruf pertama', async () => {
  const p = await b.open(PAGE);
  await p.click('#tipe button');
  assert.equal(await p.eval(() => document.querySelector('#tipe button').getAttribute('aria-expanded')), 'true');
  await p.key('ArrowDown');
  await p.key('ArrowDown');
  await p.key('Enter');
  assert.deepEqual(await p.eval(() => window.dipilih), ['Hiace']);
  assert.equal(await focused(p), 'Hiace');
  assert.equal(await p.eval(() => window.tipe.value), 'Hiace');
  assert.equal(await openLists(p), 0);
  assert.equal(await p.eval(() => document.querySelector('#tipe button').getAttribute('aria-expanded')), 'false');

  await p.key('ArrowDown');
  assert.equal(await focused(p), 'Hiace');
  await p.key('p');
  assert.equal(await focused(p), 'Pikap');
  await p.key('ArrowUp');
  await p.key('Escape');
  assert.equal(await openLists(p), 0);
  assert.equal(await p.eval(() => document.activeElement === document.querySelector('#tipe button')), true);
  assert.deepEqual(await p.eval(() => window.dipilih), ['Hiace']);

  await p.key('Enter');
  assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#tipe [role=option][aria-selected=true]')].map((n) => n.textContent.trim())), ['Hiace']);
  assert.deepEqual(p.errors, []);
});

test('dropdown dengan tetikus: satu terbuka, klik luar menutup, kembali ke Semua', async () => {
  const p = await b.open(PAGE);
  await p.click('#tipe button');
  await p.click('#unit button');
  assert.equal(await openLists(p), 1);
  await p.clickAt(700, 700);
  assert.equal(await openLists(p), 0);
  await p.click('#tipe button');
  await p.click('#tipe [role=option]', 'Bus');
  assert.equal(await p.eval(() => document.querySelector('#tipe button').textContent.trim()), 'Bus');
  assert.equal(await p.eval(() => document.querySelector('#tipe button').getAttribute('aria-label')), 'Tipe: Bus');
  await p.click('#tipe button');
  await p.click('#tipe button');
  assert.equal(await openLists(p), 0);
  await p.click('#tipe button');
  await p.click('#tipe [role=option]', 'Semua Tipe');
  assert.equal(await p.eval(() => document.querySelector('#tipe button').textContent.trim()), 'Tipe');
  assert.deepEqual(await p.eval(() => window.dipilih), ['Bus', '']);
});

test('daftar tepat di bawah tombol, 40px per pilihan, dan tidak keluar layar di ponsel', async () => {
  const p = await b.open(PAGE, { width: 375, height: 812 });
  for (const id of ['tipe', 'unit']) {
    await p.click(`#${id} button`);
    const r = await p.eval((host) => {
      const list = document.querySelector(`#${host} [role=listbox]`).parentElement.getBoundingClientRect();
      const button = document.querySelector(`#${host} button`).getBoundingClientRect();
      const option = document.querySelector(`#${host} [role=option]`).getBoundingClientRect();
      return { left: list.left, right: list.right, gap: list.top - button.bottom, option: option.height };
    }, id);
    assert.ok(r.left >= 0 && r.right <= 375, JSON.stringify(r));
    assert.ok(r.gap >= 0 && r.gap <= 8, JSON.stringify(r));
    assert.ok(r.option >= 38 && r.option <= 42, JSON.stringify(r));
  }
  assert.equal(await p.eval(() => document.documentElement.scrollWidth), 375);
});

test('opsi berisi HTML tampil sebagai tulisan', async () => {
  const p = await b.open(PAGE);
  await p.click('#tipe button');
  await p.click('#tipe [role=option]', '<img src=x onerror=alert(1)>');
  assert.equal(await p.eval(() => document.querySelectorAll('img').length), 0);
  assert.equal(await p.eval(() => document.querySelector('#tipe button').textContent.trim()), '<img src=x onerror=alert(1)>');
  assert.equal(await p.eval(() => NexaUI.esc(`<a b="c">&'`)), '&lt;a b=&quot;c&quot;&gt;&amp;&#39;');
  assert.equal(await p.eval(() => document.querySelectorAll('select').length), 0);
  assert.deepEqual(p.errors, []);
});

test('dropdown isian: kaki daftar, set, dan setOptions', async () => {
  const p = await b.open(PAGE);
  assert.equal(await p.eval(() => document.querySelector('#isian button').textContent.trim()), 'Bus');
  await p.click('#isian button');
  await p.click('#kaki');
  assert.equal(await openLists(p), 0);
  await p.eval(() => { window.isian.setOptions([{ value: 'Hiace', label: 'Hiace' }, { value: 'Sedan VIP', label: 'Sedan VIP' }]); window.isian.set('Sedan VIP'); });
  assert.equal(await p.eval(() => document.querySelector('#isian button').textContent.trim()), 'Sedan VIP');
  // Nilai yang hilang dari daftar kembali ke pilihan pertama.
  await p.eval(() => window.isian.setOptions([{ value: 'Hiace', label: 'Hiace' }]));
  assert.equal(await p.eval(() => window.isian.value), 'Hiace');
});

test('konfirmasi', async () => {
  const p = await b.open(PAGE);
  const ask = () => p.eval(() => {
    document.getElementById('lain').focus();
    window.jawab = undefined;
    NexaUI.confirm({ title: 'Hapus B 1 <b>?', body: 'Riwayatnya tetap tersimpan untuk audit.', confirmLabel: 'Hapus' }).then((v) => { window.jawab = v; });
  });
  await ask();
  assert.equal(await focused(p), 'Batal');
  assert.match(await p.eval(() => document.querySelector('dialog[open]').innerText), /Hapus B 1 <b>\?\s+Riwayatnya tetap tersimpan untuk audit\./);
  await p.key('Escape');
  await p.until(() => window.jawab !== undefined);
  assert.equal(await p.eval(() => window.jawab), false);
  assert.equal(await p.eval(() => document.activeElement.id), 'lain');
  await ask();
  await p.click('dialog[open] button', 'Hapus');
  await p.until(() => window.jawab !== undefined);
  assert.equal(await p.eval(() => window.jawab), true);
  await ask();
  await p.click('dialog[open] button', 'Batal');
  await p.until(() => window.jawab !== undefined);
  assert.equal(await p.eval(() => window.jawab), false);
  assert.equal(await p.eval(() => document.querySelectorAll('dialog').length), 0);
});

test('pemberitahuan tampil di atas dialog lalu hilang sendiri', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => { NexaUI.confirm({ title: 'A', body: 'B', confirmLabel: 'C' }); NexaUI.toast('Tersimpan <b>'); });
  const seen = await p.eval(() => {
    const n = document.querySelector('[role=status]');
    const r = n.getBoundingClientRect();
    return [n.textContent, r.width > 0, n.matches(':popover-open')];
  });
  assert.deepEqual(seen, ['Tersimpan <b>', true, true]);
  await p.eval(() => new Promise((r) => setTimeout(r, 2800)));
  assert.equal(await p.eval(() => document.querySelector('[role=status]').getClientRects().length), 0);
});

test('tab: panah pindah tab, garis bawah 3px, satu baris di ponsel', async () => {
  const p = await b.open(PAGE);
  const tabs = () => p.eval(() => [...document.querySelectorAll('[role=tab]')].map((n) => [n.textContent.replace(/\s+/g, ' ').trim(), n.getAttribute('aria-selected'), n.tabIndex]));
  assert.deepEqual(await tabs(), [['Dokumen 4', 'true', 0], ['Riwayat Pemakaian 3', 'false', -1], ['Riwayat Perawatan 2', 'false', -1], ['Plotting Driver 2', 'false', -1]]);
  await p.click('[role=tab]', 'Dokumen 4');
  await p.key('ArrowRight');
  assert.equal(await focused(p), await p.eval(() => document.querySelectorAll('[role=tab]')[1].textContent.trim()));
  assert.deepEqual(await p.eval(() => window.pindah), ['usage']);
  await p.key('ArrowLeft');
  await p.key('ArrowLeft');
  assert.deepEqual(await p.eval(() => window.pindah), ['usage', 'docs', 'plotting']);
  const line = await p.eval(() => { const s = getComputedStyle(document.querySelector('[role=tab][aria-selected=true]')); return [s.borderBottomWidth, s.borderBottomStyle]; });
  assert.deepEqual(line, ['3px', 'solid']);
  assert.equal(await p.eval(() => document.querySelector('#isi').getAttribute('role')), 'tabpanel');
  await p.resize(375, 812);
  assert.equal(new Set(await p.eval(() => [...document.querySelectorAll('[role=tab]')].map((n) => n.getBoundingClientRect().top))).size, 1);
  assert.equal(await p.eval(() => document.documentElement.scrollWidth), 375);
});

test('daftar yang lebih tinggi dari layar bisa digulir sampai pilihan terakhir', async () => {
  const p = await b.open(PAGE, { width: 667, height: 375 });
  await p.eval(() => window.tipe.setOptions(Array.from({ length: 14 }, (_, i) => ({ value: `T${i}`, label: `Tipe ${i}` }))));
  await p.click('#tipe button');
  const list = () => p.eval(() => {
    const l = document.querySelector('#tipe [role=listbox]');
    const r = l.parentElement.getBoundingClientRect();
    return { top: l.scrollTop, over: l.scrollHeight > l.clientHeight, inside: r.top >= 0 && r.bottom <= innerHeight };
  });
  const frame = () => p.eval(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await p.eval(() => { document.querySelector('#tipe [role=listbox]').scrollTop = 120; });
  await frame();
  assert.deepEqual(await list(), { top: 120, over: true, inside: true });
  await p.key('End');
  await frame();
  const visible = await p.eval(() => {
    const o = document.activeElement.getBoundingClientRect();
    const l = document.querySelector('#tipe [role=listbox]').getBoundingClientRect();
    return document.activeElement.textContent.trim() === 'Tipe 13' && o.bottom <= l.bottom + 1 && o.top >= l.top - 1;
  });
  assert.equal(visible, true);
  await p.resize(667, 360);
  await frame();
  assert.ok((await list()).top > 120);
});
