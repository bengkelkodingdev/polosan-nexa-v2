import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { text, count, box, noSideScroll, lowContrast, page } from './page-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const PAGE = 'tests/ui/pages/data-page.html';
const P = page('contoh');
const D = 'dialog[open]';
const hash = (p) => p.eval(() => location.hash);
const isDetail = (p) => p.until(() => document.querySelector('#contoh-detail h1')?.getClientRects().length > 0);
const isList = (p) => p.until(() => document.querySelector('#contoh-list').getClientRects().length > 0);
const back = (p) => p.eval(() => new Promise((r) => { addEventListener('hashchange', () => setTimeout(r, 50), { once: true }); history.back(); }));
const fill = async (p, name, value) => { await p.eval((n) => { const i = document.querySelector(`dialog[open] [name=${n}]`); i.focus(); i.select(); }, name); await p.type(value); };

test('kartu angka, tab, dan alamat tab', async () => {
  const p = await b.open(PAGE);
  assert.deepEqual(await P.stats(p), [['Total', '12'], ['Aktif', '7']]);
  assert.deepEqual(await text(p, '[role=tab]'), ['Pertama 12', 'Kedua']);
  assert.equal(await count(p, '[role=tab] b'), 1);
  assert.deepEqual(await text(p, '.tab-note'), ['Keterangan tab.']);
  await p.click('[role=tab]', 'Kedua');
  assert.equal(await hash(p), '#kedua');
  assert.deepEqual([await count(p, '#bebas'), await count(p, '#contoh-rows'), await count(p, '#contoh-delete')], [1, 0, 0]);
  assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Kedua');
  await back(p);
  assert.deepEqual([await hash(p), await count(p, '#contoh-rows tbody tr')], ['', 10]);
  assert.deepEqual(await text(p, '[role=tab][aria-selected=true]'), ['Pertama 12']);
  await p.eval(() => page.view('dua'));
  assert.deepEqual([await hash(p), await text(p, '[role=tab][aria-selected=true]')], ['#kedua', ['Kedua']]);
  assert.deepEqual(p.errors, []);
});

test('alamat dicocokkan ke tab dulu, lalu ke baris di semua tab', async () => {
  const tab = await b.open(`${PAGE}#kedua`);
  assert.deepEqual([await count(tab, '#bebas'), await text(tab, '#ui-crumbs')], [1, ['Admin / Uji']]);
  const p2 = await b.open(`${PAGE}#x-3`);
  assert.equal(await count(p2, '#contoh-detail'), 1);
  assert.deepEqual([await text(p2, 'h1'), await text(p2, '#ui-crumbs')], [['Baris 3'], ['Admin / Uji / x 3']]);
  const p3 = await b.open(`${PAGE}#tidak-ada`);
  assert.deepEqual([await count(p3, '#contoh-list'), await hash(p3)], [1, '']);
  assert.deepEqual(p3.errors, []);
  // Baris di tab kedua: kembali menuju tab asalnya.
  await p3.eval(() => contoh({ views: 'daftar' }));
  await p3.eval(() => page.show('x 4'));
  await isDetail(p3);
  await p3.click('#contoh-detail [data-back]');
  await isList(p3);
  assert.deepEqual([await hash(p3), await text(p3, '[role=tab][aria-selected=true]')], ['#genap', ['Genap 6']]);
  assert.equal(await p3.eval(() => document.activeElement.textContent.trim()), 'Baris 4');
});

test('tombol data-act di kepala halaman, tab bebas, dan detail', async () => {
  const p = await b.open(PAGE);
  await p.click('.page-head button', 'Unduh');
  await p.click('.page-head button', 'Tambah');
  await p.click('[role=tab]', 'Kedua');
  await p.click('#bebas button', 'Simpan');
  await p.eval(() => page.show('x 2'));
  await p.click('#contoh-detail button', 'Edit');
  assert.deepEqual(await p.eval(() => log), [['unduh', null], 'tambah', ['simpan', null], ['edit', 'x 2']]);
});

test('detail tanpa tab, label aksesibel memakai nama', async () => {
  const p = await b.open(PAGE);
  assert.equal(await count(p, '[aria-label="Lihat detail Baris 1"]'), 1);
  assert.equal(await count(p, '[aria-label="Pilih Baris 1"]'), 1);
  await p.click(P.row('x 1'));
  await isDetail(p);
  assert.equal(await count(p, '#contoh-detail [role=tab], #contoh-detail .tab-card'), 0);
  assert.deepEqual(await text(p, '#contoh-detail dt'), ['Status', 'Kelompok']);
  const [head, panel] = [await box(p, '#contoh-detail .page-head'), await box(p, '#contoh-detail .panel')];
  assert.ok(Math.abs(head.x - panel.x) <= 1 && Math.abs(head.right - panel.right) <= 1);
});

test('saringan dan pilihan tiap tab terpisah, pencarian ikut hanya kalau sharedSearch', async () => {
  for (const sharedSearch of [false, true]) {
    const p = await b.open(PAGE);
    await p.eval((shared) => contoh({ views: 'daftar', sharedSearch: shared }), sharedSearch);
    await P.pick(p, 'status', 'Inactive');
    assert.deepEqual(await P.names(p), ['Baris 9', 'Baris 11']);
    await p.click(`${P.row('x 11')} .checkbox`);
    await p.click('[role=tab]', 'Genap 6');
    assert.equal((await P.names(p)).length, 6);
    assert.equal(await count(p, '[data-selected]'), 0);
    await p.click('[role=tab]', 'Ganjil 6');
    assert.deepEqual([await P.names(p), await text(p, '[data-selected]')], [['Baris 9', 'Baris 11'], ['1 dipilih']]);
    await P.pick(p, 'status', 'Semua Status');
    await P.search(p, 'baris 1');
    assert.deepEqual(await P.names(p), ['Baris 1', 'Baris 11']);
    await p.click('[role=tab]', 'Genap 6');
    assert.deepEqual(await P.names(p), sharedSearch ? ['Baris 10', 'Baris 12'] : ['Baris 2', 'Baris 4', 'Baris 6', 'Baris 8', 'Baris 10', 'Baris 12']);
    assert.equal(await p.eval(() => document.querySelector('#contoh-search').value), sharedSearch ? 'baris 1' : '');
    await p.close();
  }
});

test('baris yang keluar dari saringan saat detailnya terbuka', async () => {
  const p = await b.open(PAGE);
  await P.pick(p, 'status', 'Active');
  await p.click(`${P.row('x 2')} .checkbox`);
  await p.click(`${P.row('x 3')} .checkbox`);
  await p.click(`${P.row('x 2')} .row-name`);
  await isDetail(p);
  await p.click('#contoh-detail button', 'Edit');
  await fill(p, 'status', 'Inactive');
  await p.click(`${D} button`, 'Simpan');
  assert.deepEqual(await text(p, 'h1'), ['Baris 2']);
  assert.deepEqual(await text(p, '#contoh-detail dd'), ['Inactive', 'genap']);
  await p.click('#contoh-detail [data-back]');
  await isList(p);
  assert.deepEqual(await P.names(p), ['Baris 1', 'Baris 3', 'Baris 4', 'Baris 5', 'Baris 6', 'Baris 7']);
  assert.deepEqual([await text(p, '#contoh-delete'), await P.stats(p)], [['Hapus 1'], [['Total', '12'], ['Aktif', '6']]]);
});

test('baris yang pindah tab saat detailnya terbuka tetap tampil dan kembali ke tab barunya', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => contoh({ views: 'daftar' }));
  await p.click(`${P.row('x 1')} .row-name`);
  await isDetail(p);
  await p.click('#contoh-detail button', 'Edit');
  await fill(p, 'group', 'genap');
  await p.click(`${D} button`, 'Simpan');
  assert.deepEqual([await text(p, 'h1'), await hash(p)], [['Baris 1'], '#x-1']);
  await p.click('#contoh-detail [data-back]');
  await isList(p);
  assert.deepEqual([await hash(p), await text(p, '[role=tab]')], ['#genap', ['Ganjil 5', 'Genap 7']]);
});

test('hapus dari detail memperbarui kartu angka dan jumlah tab', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => contoh({ views: 'daftar' }));
  await p.eval(() => page.show('x 4'));
  await p.click('#contoh-detail button', 'Hapus');
  await p.click(`${D} button`, 'Hapus');
  await isList(p);
  assert.deepEqual([await hash(p), await text(p, '[role=tab]'), await P.stats(p)], ['#genap', ['Ganjil 6', 'Genap 5'], [['Total', '11'], ['Aktif', '6']]]);
});

test('isian wajib berisi spasi ditolak', async () => {
  const p = await b.open(PAGE);
  await p.eval(() => page.show('x 1'));
  await p.click('#contoh-detail button', 'Edit');
  assert.equal(await p.eval(() => document.activeElement.name), 'title');
  assert.equal(await count(p, `${D} .form-head p`), 0);
  await fill(p, 'title', '   ');
  await p.click(`${D} button`, 'Simpan');
  assert.deepEqual([await count(p, D), await p.eval(() => document.activeElement.name)], [1, 'title']);
  assert.equal(await p.eval(() => data[0].title), 'Baris 1');
});

test('Back dengan formulir yang sudah diubah tidak menutupnya', async () => {
  const p = await b.open(PAGE);
  await p.click(`${P.row('x 1')} .row-name`);
  await isDetail(p);
  await p.click('#contoh-detail button', 'Edit');
  await fill(p, 'title', 'Belum disimpan');
  await back(p);
  assert.deepEqual([await count(p, D), await hash(p)], [1, '#x-1']);
  assert.equal(await p.eval(() => document.querySelector('dialog[open] [name=title]').value), 'Belum disimpan');
  await p.click(`${D} button`, 'Batal');
  await p.click('#contoh-detail button', 'Edit');
  await back(p);
  assert.deepEqual([await count(p, D), await hash(p), await count(p, '#contoh-list')], [0, '', 1]);
});

test('formulir yang dibuka tepat sesudah yang lain ditutup tetap dijaga', async () => {
  const p = await b.open(PAGE);
  await p.click(`${P.row('x 1')} .row-name`);
  await isDetail(p);
  await p.click('#contoh-detail button', 'Edit');
  // Kejadian "close" milik dialog pertama baru datang sesudah dialog kedua terbuka.
  await p.eval(() => { document.querySelector('dialog[open] .form-foot [data-close]').click(); document.querySelector('#contoh-detail [data-act=edit]').click(); });
  await p.until(() => document.querySelectorAll('dialog').length === 1);
  await fill(p, 'title', 'Belum disimpan');
  await back(p);
  assert.deepEqual([await count(p, D), await hash(p)], [1, '#x-1']);
});

test('tata letak kartu angka, baris alat, dan tabel', async () => {
  const p = await b.open(PAGE);
  const near = (a, c, label) => assert.ok(Math.abs(a - c) <= 1, `${label}: ${a} dan ${c}`);
  const cards = () => p.eval(() => [...document.querySelectorAll('.stat')].map((n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, right: r.right }; }));
  for (const views of ['bawaan', null]) {
    for (const stats of [2, 3]) {
      await p.eval((v, s) => contoh({ views: v, stats: s }), views, stats);
      const s = await cards();
      for (const sel of ['.toolbar', '#contoh-rows .table']) {
        const area = await box(p, sel);
        near(s[0].x, area.x, `kiri ${sel}`);
        near(s.at(-1).right, area.right, `kanan ${sel}`);
      }
      near(s[1].x - s[0].right, 16, 'jarak kartu');
      assert.equal(new Set(s.map((r) => Math.round(r.w))).size, 1);
    }
  }
  const type = await p.eval(() => { const [label, value] = document.querySelector('.stat').children; return [label, value].map((n) => getComputedStyle(n).fontSize).concat(label.getBoundingClientRect().bottom <= value.getBoundingClientRect().top); });
  assert.deepEqual(type, ['12px', '24px', true]);
  await p.resize(375, 812);
  await p.until(() => getComputedStyle(document.querySelector('#ui-sidebar')).visibility === 'hidden');
  const s = await cards();
  assert.equal(s[0].y, s[1].y);
  assert.ok(s[2].y > s[0].y);
  near(s[2].x, s[0].x, 'kartu ketiga kiri');
  near(s[2].right, s[1].right, 'kartu ketiga kanan');
  for (const views of ['bawaan', null]) {
    await p.eval((v) => contoh({ views: v, stats: 3 }), views);
    assert.equal(await noSideScroll(p), true);
  }
});

test('kontras halaman bertab', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await b.open(PAGE, { scheme });
    await p.click(`${P.row('x 1')} .checkbox`);
    assert.deepEqual(await lowContrast(p, 'body *'), [], scheme);
  }
});
