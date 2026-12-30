import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
import { PAGE, fixture, text, count, box, noSideScroll, plates, row, pick, lowContrast } from './fleet-helpers.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const DETAIL = `${PAGE}#B-7720-SDA`;
const TABS = [['docs', 'Dokumen'], ['usage', 'Riwayat Pemakaian'], ['service', 'Riwayat Perawatan'], ['plotting', 'Plotting Driver']];
const squash = (s) => s.replace(/[\s/—]/g, '');
const isDetail = (p) => p.until(() => document.querySelector('#fleet-detail')?.getClientRects().length > 0);
const isList = (p) => p.until(() => document.querySelector('#fleet-list').getClientRects().length > 0);
const openTab = (p, label) => p.eval((name) => [...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim().startsWith(name)).click(), label);

test('isi detail ke-16 kendaraan sama persis dengan halaman lama', async () => {
  const p = await b.open(PAGE);
  for (const [plate, old] of Object.entries(fixture.vehicles)) {
    await p.eval((x) => FleetPage.show(x), plate);
    await p.until((x) => document.querySelector('#fleet-detail h1')?.textContent === x, plate);
    const now = await p.eval(() => {
      const t = (n) => n.innerText.replace(/\s+/g, ' ').trim();
      const q = (s) => document.querySelector(`#fleet-detail ${s}`);
      return {
        sub: t(q('.status-card h2')),
        maintenance: /Maintenance/.test(t(q('.status-card header'))),
        fields: Object.fromEntries([...document.querySelectorAll('#fleet-detail dt')].map((dt) => [t(dt), t(dt.nextElementSibling)])),
        drivers: [...document.querySelectorAll('#fleet-detail .driver-card li span')].map(t),
        reason: q('.reason p') ? t(q('.reason p')) : '',
        counts: [...document.querySelectorAll('[role=tab] b')].map(t),
      };
    });
    const { tabs, ...rest } = old;
    assert.deepEqual(now, rest, plate);
    for (const [key, label] of TABS) {
      await openTab(p, label);
      assert.deepEqual((await text(p, '#fleet-detail tbody tr')).map(squash), tabs[key].map(squash), `${plate} ${label}`);
      assert.deepEqual(await p.eval(() => [...document.querySelectorAll('#fleet-detail thead th')].map((n) => n.textContent.trim())), fixture.heads[key]);
    }
  }
  assert.deepEqual(p.errors, []);
});

test('baris, plat, dan ikon panah membuka detail yang sama', async () => {
  const p = await b.open(PAGE);
  for (const target of [`${row('B 1190 HJK')} td:nth-child(6)`, `${row('B 1190 HJK')} .row-name`, `${row('B 1190 HJK')} .icon-btn`]) {
    await p.click(target);
    await isDetail(p);
    assert.deepEqual(await text(p, 'h1'), ['B 1190 HJK']);
    assert.equal(await p.eval(() => location.hash), '#B-1190-HJK');
    assert.deepEqual(await text(p, '#ui-crumbs'), ['Admin / Mobil Dinas / B 1190 HJK']);
    await p.click('#fleet-detail [aria-label="Kembali ke daftar"]');
    await isList(p);
    assert.equal(await p.eval(() => location.hash), '');
    assert.deepEqual(await text(p, '#ui-crumbs'), ['Admin / Mobil Dinas']);
  }
});

test('kembali ke daftar dalam keadaan terakhir', async () => {
  const back = {
    'Back browser': (p) => p.eval(() => history.back()),
    breadcrumb: (p) => p.click('#ui-crumbs a', 'Mobil Dinas'),
    panah: (p) => p.click('#fleet-detail [aria-label="Kembali ke daftar"]'),
  };
  for (const [name, go] of Object.entries(back)) {
    const p = await b.open(PAGE, { height: 500 });
    await pick(p, 'filter-cat', 'Pool');
    await p.click('.pager button', '2');
    await p.click(`${row('B 5108 GTA')} .checkbox`);
    await p.click(`${row('B 6614 RRA')} .row-name`);
    await isDetail(p);
    assert.equal(await p.eval(() => scrollY), 0);
    await go(p);
    await isList(p);
    assert.deepEqual(await text(p, '[data-range]'), ['11–14 dari 14 kendaraan'], name);
    assert.deepEqual(await text(p, '[data-selected]'), ['1 dipilih'], name);
    assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'B 6614 RRA', name);
    await p.close();
  }
  const p = await b.open(PAGE, { height: 500 });
  await p.eval(() => scrollTo(0, 300));
  await p.click(`${row('B 9014 PQR')} .row-name`);
  await isDetail(p);
  await p.eval(() => history.back());
  await isList(p);
  await p.until(() => scrollY >= 300);
});

test('alamat tidak dikenal menampilkan daftar, alamat langsung menampilkan detail', async () => {
  const salah = await b.open(`${PAGE}#B-0000-XX`);
  assert.equal((await plates(salah)).length, 10);
  assert.equal(await salah.eval(() => location.hash), '');
  assert.deepEqual(salah.errors, []);
  const p = await b.open(DETAIL);
  assert.deepEqual(await text(p, 'h1'), ['B 7720 SDA']);
  assert.equal(await count(p, '#fleet-list'), 0);
  await p.click('#fleet-detail [aria-label="Kembali ke daftar"]');
  await isList(p);
  assert.equal((await plates(p)).length, 10);
  await p.eval(() => { location.hash = '#%E0%A4%A'; });
  await p.until(() => location.hash === '');
  assert.equal((await plates(p)).length, 10);
  assert.deepEqual(p.errors, []);
});

test('hapus dari detail', async () => {
  const p = await b.open(DETAIL);
  await p.click('#fleet-detail button', 'Hapus');
  assert.match((await text(p, 'dialog[open]'))[0], /^Hapus B 7720 SDA\? Riwayatnya tetap tersimpan untuk audit\./);
  await p.click('dialog[open] button', 'Hapus');
  await isList(p);
  assert.deepEqual(await text(p, '[data-range]'), ['1–10 dari 15 kendaraan']);
  assert.deepEqual((await plates(p)).includes('B 7720 SDA'), false);
  assert.equal(await p.eval(() => location.hash), '');
});

test('Plot Driver, Atur Plotting, dan Edit memanggil formulirnya', async () => {
  const p = await b.open(DETAIL);
  await p.eval(() => { window.log = []; FleetPage.start({ onAdd() {}, onEdit: (x) => window.log.push(`edit ${x}`), onPlot: (x) => window.log.push(`plot ${x}`) }); });
  await p.click('#fleet-detail .page-head button', 'Plot Driver');
  await p.click('#fleet-detail .page-head button', 'Edit');
  await p.click('#fleet-detail button', 'Atur Plotting Driver');
  await openTab(p, 'Plotting Driver');
  await p.click('#fleet-detail button', 'Atur Plotting');
  assert.deepEqual(await p.eval(() => window.log), ['plot B 7720 SDA', 'edit B 7720 SDA', 'plot B 7720 SDA', 'plot B 7720 SDA']);
});

test('status singkat, alasan kosong, dan teks dari input', async () => {
  const p = await b.open(DETAIL);
  assert.deepEqual(await text(p, '.status-card header'), ['Status Maintenance Tidak siap']);
  await p.eval(() => { FleetData.update('B 7720 SDA', { reason: '', holder: '<img src=x>', model: 'X<b>' }); FleetPage.refresh(); });
  assert.equal(await count(p, '.reason'), 0);
  assert.equal(await count(p, '.status-card dt'), 4);
  assert.equal(await count(p, '#fleet-detail img'), 0);
  assert.deepEqual(await text(p, '.status-card h2'), ['Mercedes-Benz X<b>']);
  await p.eval(() => { FleetData.update('B 7720 SDA', { reason: '<i onclick=1>a</i>' }); FleetPage.refresh(); });
  assert.deepEqual(await text(p, '.reason p'), ['<i onclick=1>a</i>']);
});

test('keterangan tab dan riwayat 10 baris per halaman', async () => {
  const p = await b.open(DETAIL);
  assert.deepEqual(await text(p, '[role=tab]'), ['Dokumen 4', 'Riwayat Pemakaian 3', 'Riwayat Perawatan 2', 'Plotting Driver 2']);
  const notes = {
    Dokumen: 'Batas peringatan 60 hari sebelum kedaluwarsa.',
    'Riwayat Pemakaian': 'Dari checklist pra/pasca-trip driver · read-only',
    'Riwayat Perawatan': 'Verifikasi perawatan dikelola di menu Perbaikan, Servis Berkala & Riwayat. Buka Riwayat Perawatan',
    'Plotting Driver': 'Daftar driver yang di-plot ke armada ini beserta kesesuaian SIM & kesehatan Pra-Trip. Atur Plotting',
  };
  for (const [label, note] of Object.entries(notes)) {
    await openTab(p, label);
    assert.deepEqual(await text(p, '.tab-note'), [note]);
  }
  await openTab(p, 'Riwayat Perawatan');
  assert.equal(await p.eval(() => document.querySelector('.tab-note a').getAttribute('href')), 'admin-maintenance-history.html');
  await p.eval(() => {
    const [one] = FleetData.usage('B 7720 SDA');
    FleetData.usage = () => Array.from({ length: 12 }, (_, i) => ({ ...one, dest: `Tujuan ${i + 1}` }));
    FleetPage.refresh();
  });
  await openTab(p, 'Riwayat Pemakaian');
  assert.equal(await count(p, '#fleet-detail tbody tr'), 10);
  await p.click('#fleet-detail .pager button', 'Berikutnya');
  assert.equal(await count(p, '#fleet-detail tbody tr'), 2);
  assert.match((await text(p, '#fleet-detail .pager'))[0], /11–12 dari 12/);
  // Tab yang sedang dibuka tidak kembali ke awal saat datanya digambar ulang.
  await p.eval(() => FleetPage.refresh());
  assert.deepEqual(await text(p, '[role=tab][aria-selected=true]'), ['Riwayat Pemakaian 12']);
});

test('tata letak detail', async () => {
  const p = await b.open(DETAIL);
  const near = (a, c, name) => assert.ok(Math.abs(a - c) <= 1, `${name}: ${a} dan ${c}`);
  const tiles = () => p.eval(() => [...document.querySelectorAll('.tile')].map((n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right }; }));
  let t = await tiles();
  let [status, driver] = [await box(p, '.status-card'), await box(p, '.driver-card')];
  near(status.x, t[0].x, 'kiri Status'); near(status.right, t[2].right, 'kanan Status');
  near(driver.x, t[3].x, 'kiri Driver'); near(driver.right, t[3].right, 'kanan Driver');
  near((await box(p, '.tab-card')).right, t[3].right, 'kanan tab');
  await p.resize(1280, 900);
  t = await tiles();
  [status, driver] = [await box(p, '.status-card'), await box(p, '.driver-card')];
  near(status.right, t[1].right, 'Status dua kolom'); near(driver.x, t[2].x, 'Driver dua kolom');
  assert.equal(await noSideScroll(p), true);
  await p.resize(1024, 900);
  t = await tiles();
  assert.equal(new Set(t.map((r) => r.y)).size, 2);
  assert.equal(await noSideScroll(p), true);
  await p.resize(375, 812);
  assert.equal(await noSideScroll(p), true);
  for (const [, label] of TABS) { await openTab(p, label); assert.equal(await noSideScroll(p), true, label); assert.equal(await p.eval(() => { const n = document.querySelector('#fleet-detail [role=tabpanel]'); return n.scrollWidth <= n.clientWidth; }), true, label); }
  t = await tiles();
  assert.equal(new Set(t.map((r) => r.y)).size, 2);
  assert.deepEqual(await text(p, '#ui-crumbs'), ['‹ Mobil Dinas']);
  assert.equal(await count(p, '#fleet-detail [aria-label="Kembali ke daftar"]'), 0);
});

test('kontras detail', async () => {
  for (const scheme of ['light', 'dark']) {
    for (const plate of ['B-7720-SDA', 'B-1234-XY', 'B-3381-OPA', 'B-2290-PLM']) {
      const p = await b.open(`${PAGE}#${plate}`, { scheme });
      assert.equal(await count(p, '#fleet-detail h1'), 1);
      assert.deepEqual(await lowContrast(p, 'body *'), [], `${plate} ${scheme}`);
      await p.close();
    }
  }
});

test('kepala kartu driver tidak memecah tulisan dan tepinya tetap segaris', async () => {
  for (const plate of ['B-7720-SDA', 'B-6602-TRE']) {
    const p = await b.open(`${PAGE}#${plate}`);
    for (const width of [1321, 1360, 1440, 1024]) {
      await p.resize(width, 900);
      const r = await p.eval(() => {
        const lines = (n) => { const range = document.createRange(); range.selectNodeContents(n); return new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size; };
        const head = document.querySelector('.driver-card header');
        const [title, link] = head.children;
        const [h, t, l] = [head, title, link].map((n) => n.getBoundingClientRect());
        const fits = t.width + l.width + 12 <= h.width - 32;
        return { lines: [lines(title), lines(link)], sameRow: Math.abs(t.top + t.height / 2 - l.top - l.height / 2) < 3, fits, inside: l.right <= h.right && t.right <= h.right,
          card: document.querySelector('.driver-card').getBoundingClientRect().right, tile: [...document.querySelectorAll('.tile')].at(-1).getBoundingClientRect().right };
      });
      assert.deepEqual(r.lines, [1, 1], `${plate} ${width}`);
      assert.equal(r.sameRow, r.fits, `${plate} ${width}`);
      assert.equal(r.inside, true);
      assert.ok(Math.abs(r.card - r.tile) <= 1, `${plate} ${width}`);
    }
    await p.close();
  }
});

test('fokus pindah ke baris pengganti sesudah menghapus dari detail', async () => {
  const active = (p) => p.eval(() => document.activeElement.textContent.trim());
  const remove = async (p) => { await p.click('#fleet-detail button', 'Hapus'); await p.click('dialog[open] button', 'Hapus'); await isList(p); await p.until(() => !document.querySelector('dialog')); };
  const p = await b.open(PAGE);
  await p.click(`${row('B 1190 HJK')} .row-name`);
  await isDetail(p);
  await remove(p);
  assert.equal(await active(p), 'B 6602 TRE');
  // Tidak ada baris yang tersisa: fokus ke judul halaman.
  await p.eval(() => { FleetData.remove(FleetData.vehicles().map((v) => v.plate).filter((x) => x !== 'B 6602 TRE')); FleetPage.refresh(); FleetPage.show('B 6602 TRE'); });
  await remove(p);
  assert.equal(await active(p), 'Mobil Dinas');
});

test('tanggal tetap sama di zona waktu lain', async () => {
  for (const timezone of ['America/New_York', 'Asia/Jayapura']) {
    const p = await b.open(DETAIL, { timezone });
    assert.match((await text(p, '#fleet-detail tbody tr'))[0], /10 Mei 2027/, timezone);
    await openTab(p, 'Riwayat Pemakaian');
    assert.match((await text(p, '#fleet-detail tbody tr'))[0], /^25 Nov 2026/, timezone);
    await p.close();
  }
});
