# Redesign Tahap 1: Fondasi dan Data Mobil Dinas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman Data Mobil Dinas tampil dengan gaya baru, di atas fondasi (warna, tema, kerangka, komponen) yang dipakai ulang peran lain di tahap berikutnya.

**Architecture:** Fondasi berupa berkas biasa di `assets/ui/` tanpa bundler; tiap berkas JS menaruh satu objek global dan juga `module.exports` seperti `assets/fleet-master.js`. Data dan logika mobil dinas dipisah dari tampilannya supaya bisa diuji di Node. Halaman baru dibangun di `admin-fleet-baru.html`, dan baru menggantikan `admin-fleet.html` di tugas terakhir, jadi halaman lama tetap berfungsi selama pengerjaan.

**Tech Stack:** HTML, CSS variables, JavaScript tanpa build, Tailwind CDN, Lucide lokal (`assets/auditor/lucide.min.js`), Node 22 (`node --test`), Edge atau Chrome headless untuk uji tampilan.

**Spec:** `docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md`. Contoh visual: `docs/superpowers/specs/2026-12-30-redesign-contoh/data-mobil-dinas.html`.

## Global Constraints

- Informasi tidak ditambah dan tidak diganti: data, label, tombol, dan jumlah sama dengan `admin-fleet.html` yang sekarang, kecuali yang diputuskan di spec.
- Tidak ada dependensi baru, bundler, atau `package.json`. Uji memakai modul bawaan Node saja.
- Halaman baru tidak menulis kode warna langsung; semua lewat variabel di `assets/ui/tokens.css`.
- Tidak ada `<select>` bawaan browser. Kolom tanggal tetap `<input type="date">`.
- Label status: `Tidak siap`, `Ada catatan`, `Belum dinilai`, `Siap`. Tanpa titik, latar, atau garis tepi. Nilai di data tidak berubah.
- Poppins 600/700 hanya untuk judul halaman dan nama di kartu. Plus Jakarta Sans untuk sisanya, dengan `tabular-nums`. Tanpa monospace.
- Batas lebar: 1320px, 1180px, 900px (di bawahnya dianggap ponsel). Diperiksa pada 1440px, 1024px, dan 375px, tanpa geser samping.
- Kontras teks minimal 4,5:1. Fokus terlihat. Tombol ikon punya `aria-label`. Gerak dimatikan saat `prefers-reduced-motion: reduce`.
- Halaman lain tidak boleh berubah perilaku maupun tampilannya.
- Semua teks dari input user di-escape sebelum masuk HTML.
- Pesan commit berbahasa Indonesia dengan awalan `feat:`, `test:`, `docs:`, dan diakhiri baris `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **Plat yang sama ditambahkan dua kali** (atau diubah menjadi plat yang sudah ada): ditolak dengan "Plat nomor sudah terdaftar.", karena alamat halaman detail dan hapus memakai plat. → Tugas 5 dan 8
2. **Plat diubah dari halaman detail:** halaman tetap terbuka di plat baru dan alamatnya ikut berubah. → Tugas 8
3. **Alamat detail yang tidak dikenal** (`#B-0000-XX`, misalnya kendaraan sudah dihapus): tampilkan daftar, bukan halaman kosong. → Tugas 7
4. **Nama berisi `<`, `&`, atau tanda kutip** di merek, model, pemegang, catatan, atau tipe baru: tampil sebagai tulisan biasa. → Tugas 6 dan 8
5. **Penyimpanan browser kosong, rusak, atau diblokir:** tema, sidebar, dan pilihan tampilan kembali ke bawaan tanpa error. → Tugas 2, 3, dan 6

## Yang tidak masuk tahap ini

Peta dan grafik bertema gelap, kartu angka bersudut khas UDINUS, menu peran selain Admin, dan perubahan pada `assets/maintenance-shared.js` serta berkas Auditor. Semuanya dikerjakan di tahap perannya masing-masing. Sampai saat itu tema gelap hanya berlaku di halaman yang sudah diubah.

## Struktur berkas

| Berkas | Tanggung jawab |
|---|---|
| `assets/ui/tokens.css` | Variabel warna kedua tema, huruf, gaya dasar |
| `assets/ui/theme.js` | Memilih dan mengingat tema; dimuat di `<head>` |
| `assets/ui/tailwind-tokens.js` | Nama warna Tailwind yang menunjuk ke variabel |
| `assets/ui/status.js` | Label dan nada warna status kendaraan, Driver, dan cek |
| `assets/ui/shell.js`, `assets/ui/shell.css` | Sidebar, baris atas, breadcrumb, menu profil |
| `assets/ui/controls.js`, `assets/ui/controls.css` | Tombol, dropdown, tab, tabel, pemberitahuan, konfirmasi |
| `assets/admin/fleet-data.js` | Data demo mobil dinas dan perubahannya |
| `assets/admin/fleet-list.js` | Saring, urut, halaman, label pool dan driver |
| `assets/admin/fleet-page.js`, `assets/admin/fleet.css` | Daftar, kartu, hapus, halaman detail |
| `assets/admin/fleet-form.js` | Formulir tiga langkah dan plot driver |
| `admin-fleet.html` | Kerangka tipis yang memuat berkas di atas |
| `tests/browser.mjs`, `tests/unit/`, `tests/ui/`, `tests/fixtures/` | Uji |

Nilai CSS yang tidak disebut di rencana ini diambil dari hasil akhir berkas contoh (computed style pada kelas `.v5.mix`), bukan dari lapisan lamanya.

---

### Task 1: Alat uji dan potret halaman lama

**Files:**
- Create: `tests/browser.mjs`, `tests/capture-fleet.mjs`, `tests/fixtures/admin-fleet-lama.json`
- Test: `tests/ui/harness.test.mjs`

**Interfaces:**
- Produces: `launch(): Promise<Browser>`; `browser.open(path, { width = 1440, height = 900, scheme = 'light', storage = {}, blockStorage = false }): Promise<Page>`; `page.eval(fn, ...args): Promise<any>` (menunggu Promise); `page.key(name): Promise<void>`; `page.errors: string[]` (exception dan `console.error`); `page.reload()`, `page.close()`, `browser.close()`.
- Produces: `admin-fleet-lama.json` berbentuk `{ menu: [[judul, [[nama, href]]]], filters: { status, cat, type, unit }, wizardLabels: string[], vehicles: { [plate]: { sub, maintenance, fields, drivers, reason, counts, tabs: { docs, usage, service, plotting } } } }`. `fields` memakai label tampil sebagai kunci (`"Unit Kerja"`, `"Odometer"`, `"Tipe / Tahun"`, `"Sensor GPS"`, `"Kategori"`, `"Pemegang"`, `"No. Rangka"`, `"Mesin / BBM"`). Isi tab berupa teks tiap baris dengan spasi dirapatkan.

- [ ] **Step 1: Tulis uji alat**

```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { launch } from '../browser.mjs';
test('membuka halaman lama dan membaca isinya', async () => {
  const b = await launch(); const p = await b.open('admin-fleet.html');
  assert.equal(await p.eval(() => document.querySelectorAll('#table-body tr').length), 16);
  assert.deepEqual(p.errors, []);
  await b.close();
});
test('error halaman tercatat', async () => {
  const b = await launch(); const p = await b.open('admin-fleet.html');
  await p.eval(() => { setTimeout(() => { throw new Error('uji') }, 0); return new Promise(r => setTimeout(r, 50)); });
  assert.match(p.errors.join(), /uji/);
  await b.close();
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/harness.test.mjs` → FAIL `Cannot find module '../browser.mjs'`

- [ ] **Step 3: Implementasikan `tests/browser.mjs`**

Server `node:http` di port acak melayani akar proyek. Browser dijalankan dengan `--headless=new --remote-debugging-port=0` dan profil sementara dari `fs.mkdtemp`, dikendalikan lewat CDP memakai `WebSocket` bawaan Node. Lokasi: `process.env.BROWSER_BIN`, lalu Edge di `Program Files (x86)`, lalu Chrome di `Program Files`. `scheme` memakai `Emulation.setEmulatedMedia`; `storage` dan `blockStorage` memakai `Page.addScriptToEvaluateOnNewDocument` (`blockStorage` membuat getter `localStorage` melempar error). `open` selesai setelah event `load`. `browser.close()` menghentikan hanya proses dan profil yang dibuatnya sendiri.

- [ ] **Step 4: Jalankan, pastikan lulus** — perintah yang sama → 2 pass

- [ ] **Step 5: Buat potret halaman lama**

`tests/capture-fleet.mjs` membuka `admin-fleet.html`, memanggil `openDetailModal(plate)` dan `showDetailTab(...)` untuk setiap isi `VEHICLES`, lalu menulis JSON di atas. Dijalankan sekali saja, karena halaman lama hilang di Tugas 9.

Run: `node tests/capture-fleet.mjs` → `16 kendaraan ditulis ke tests/fixtures/admin-fleet-lama.json`

- [ ] **Step 6: Commit** — `git add tests && git commit -m "test: tambah alat uji browser dan potret halaman mobil dinas lama"`

---

### Task 2: Warna, tema, dan label status

**Files:**
- Create: `assets/ui/tokens.css`, `assets/ui/theme.js`, `assets/ui/tailwind-tokens.js`, `assets/ui/status.js`
- Test: `tests/unit/status.test.js`, `tests/unit/tokens.test.js`, `tests/ui/theme.test.mjs`, `tests/ui/pages/theme.html`

**Interfaces:**
- Produces: `NexaTheme.get(): 'light'|'dark'`, `NexaTheme.set(mode)`, `NexaTheme.toggle(): mode`, `NexaTheme.onChange(fn)`. Kunci penyimpanan `nexa-theme`. Tema dipasang sebagai `data-theme` pada `<html>`.
- Produces: `NexaStatus.vehicle(value)`, `NexaStatus.driver(value)`, `NexaStatus.check(value)` → `{ key, label, tone }` dengan `tone` salah satu `bad|warn|ok|idle|none`; `NexaStatus.html(status): string`; `NexaStatus.VEHICLE_ORDER: string[]`.
- Produces: variabel CSS `--sidebar --page --card --head --selected --line --ink --body --muted --nav --ok --warn --bad --primary --primary-hover --link --danger --marker`, dan nama warna Tailwind yang sama tanpa `--`.

- [ ] **Step 1: Tulis uji status**

```js
const S = require('../../assets/ui/status.js');
test('label kendaraan, tidak peduli kapital', () => {
  assert.deepEqual(S.vehicle('TIDAK SIAP JALAN'), { key: 'TIDAK SIAP JALAN', label: 'Tidak siap', tone: 'bad' });
  assert.equal(S.vehicle('Siap Dengan Catatan').label, 'Ada catatan');   // maintenance-shared.js
  assert.equal(S.vehicle('Siap Jalan').label, 'Siap');                   // vehicle-data.js
  assert.equal(S.vehicle('BELUM DINILAI').tone, 'idle');
});
test('label Driver', () => assert.deepEqual(
  ['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'TIDAK SIAP BERTUGAS', 'BELUM DEKLARASI'].map(v => S.driver(v).label),
  ['Siap', 'Dipantau', 'Tidak siap', 'Belum deklarasi']));
test('label cek dan dokumen', () => assert.deepEqual(
  ['LOLOS', 'CATATAN', 'GAGAL', 'LENGKAP', '≤60 HARI', 'KEDALUWARSA', 'TIDAK SEHAT', '-'].map(v => [S.check(v).label, S.check(v).tone]),
  [['Lolos','none'],['Catatan','warn'],['Gagal','bad'],['Lengkap','none'],['≤60 hari','warn'],['Kedaluwarsa','bad'],['Tidak sehat','bad'],['—','none']]));
test('nilai asing tampil apa adanya dan aman', () => {
  assert.equal(S.vehicle('RUSAK <b>').label, 'RUSAK <b>');
  assert.ok(!S.html(S.vehicle('RUSAK <b>')).includes('<b>'));
});
test('urutan', () => assert.deepEqual(S.VEHICLE_ORDER, ['TIDAK SIAP JALAN','SIAP DENGAN CATATAN','BELUM DINILAI','SIAP JALAN']));
```

- [ ] **Step 2: Tulis uji warna** — `tokens.test.js` membaca `tokens.css`, mencocokkan setiap baris tabel **Warna** di spec dengan nilai variabelnya untuk kedua tema, lalu menghitung kontras: `ink`, `body`, `muted`, `ok`, `warn`, `bad` di atas `page`, `card`, dan `head` semuanya `>= 4.5`; `nav` di atas `sidebar` `>= 4.5`; putih di atas `primary` dan `danger` `>= 4.5`.

- [ ] **Step 3: Tulis uji tema** di `theme.test.mjs`, memakai `tests/ui/pages/theme.html` yang hanya memuat `theme.js`:

```js
// tanpa pilihan tersimpan: mengikuti perangkat
assert.equal(await attr({ scheme: 'dark' }), 'dark');
assert.equal(await attr({ scheme: 'light' }), 'light');
// pilihan tersimpan menang; nilai rusak diabaikan
assert.equal(await attr({ scheme: 'dark', storage: { 'nexa-theme': 'light' } }), 'light');
assert.equal(await attr({ scheme: 'dark', storage: { 'nexa-theme': '{rusak' } }), 'dark');
// penyimpanan diblokir: tetap jalan, toggle tetap mengganti tema
const p = await b.open('tests/ui/pages/theme.html', { scheme: 'light', blockStorage: true });
assert.equal(await p.eval(() => NexaTheme.toggle()), 'dark'); assert.deepEqual(p.errors, []);
```

- [ ] **Step 4: Jalankan ketiganya, pastikan gagal** — `node --test tests/unit tests/ui/theme.test.mjs` → FAIL modul tidak ditemukan
- [ ] **Step 5: Implementasikan `status.js`, `tokens.css`, `theme.js`, `tailwind-tokens.js`**

Warna disalin dari tabel **Warna** di spec. Plus Jakarta Sans memakai `assets/auditor/plus-jakarta-sans.woff2`; Poppins lewat tautan Google Fonts, seperti huruf di halaman sekarang. `--link` tema gelap `#86bbff`. `theme.js` memasang atribut secara sinkron supaya halaman tidak berkedip, dan mengikuti perubahan tema perangkat selama belum ada pilihan tersimpan. `tailwind-tokens.js` mengekspor `theme.extend.colors` dan `fontFamily`, serta mengisi `tailwind.config` bila `window.tailwind` ada; `assets/auditor/tailwind.config.cjs` belum diubah di tahap ini.

- [ ] **Step 6: Jalankan, pastikan lulus** — perintah Step 4 → semua pass
- [ ] **Step 7: Commit** — `feat: tambah warna, tema, dan label status bersama`

---

### Task 3: Kerangka halaman

**Files:**
- Create: `assets/ui/shell.js`, `assets/ui/shell.css`
- Test: `tests/ui/shell.test.mjs`, `tests/ui/pages/shell.html`

**Interfaces:**
- Consumes: `NexaTheme`
- Produces: `NexaShell.mount({ role: 'admin', page: 'admin-fleet' })`, dipanggil sinkron sesudah `<main id="content">`; `NexaShell.setCrumbs([{ label, href?, onClick? }])`, entri terakhir tidak ditautkan.
- Produces: elemen `#ui-sidebar`, `#ui-nav-toggle`, `#ui-crumbs`, `#ui-theme-toggle`, `#ui-bell`, `#ui-profile`, `#ui-profile-menu`; kelas `sidebar-collapsed` pada `<html>`.

- [ ] **Step 1: Tulis uji kerangka** dengan pernyataan berikut:

```js
// isi menu sama dengan admin-fleet.html yang sekarang: judul kelompok, nama, href, urutan
assert.deepEqual(await menu(p), fixture.menu);   // [["Ringkasan",[["Dashboard","admin.html"]]],["Master Data",[…]],["Safety & Perawatan",[…]]]
assert.equal(await p.eval(() => document.querySelector('#ui-sidebar [aria-current=page]').textContent.trim()), 'Data Mobil Dinas');
// lencana Mutasi & Penghapusan tetap terisi sale-flow.js
assert.equal(await p.eval(() => document.querySelector('[data-sale-badge=admin]').textContent), '1');
// ciut: hanya lebar yang berubah
const a = await posisiIkon(p); await klik(p, '#ui-nav-toggle'); const c = await posisiIkon(p);
assert.deepEqual(c, a); assert.equal(await lebar(p, '#ui-sidebar'), 66);
assert.equal(await p.eval(() => localStorage.getItem('nexa-sidebar-collapsed')), '1');
// ponsel 375px: laci 288px, fokus ke tombol tutup, Esc menutup dan mengembalikan fokus
// menu profil: "Masuk sebagai" admin@nexa.id, lima peran dengan Admin bertanda, "Kembali ke Beranda"
// lebar 264px, tinggi menu 41px (45px di ponsel), jarak kelompok 24px, tidak ada tombol Pengaturan
// blockStorage: true → tidak ada error
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/shell.test.mjs`
- [ ] **Step 3: Implementasikan `shell.js` dan `shell.css`**

`NAV.admin` menyalin menu dari `admin-fleet.html` (11 tautan, ikon Lucide sama). Kunci `nexa-sidebar-collapsed` dipakai bersama `assets/sidebar.js` supaya pilihan ikut terbawa ke halaman yang belum diubah. Lencana dirender dengan kelas `hidden`; `shell.css` mendefinisikan `.hidden { display: none }`. Saat ciut: tulisan `opacity: 0`, judul kelompok menjadi garis di tempat yang sama, logo berganti `assets/nexa-icon.png`, dan setiap menu punya `title`. Lonceng tidak melakukan apa-apa, sama seperti sekarang.

- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah kerangka halaman bersama`

---

### Task 4: Dropdown, tab, pemberitahuan, dan konfirmasi

**Files:**
- Create: `assets/ui/controls.js`, `assets/ui/controls.css`
- Test: `tests/ui/controls.test.mjs`, `tests/ui/pages/controls.html`

**Interfaces:**
- Produces: `NexaUI.esc(text): string`
- Produces: `NexaUI.dropdown(host, { label, options: [{ value, label }], value, onChange, variant: 'filter'|'field', footer? })` → `{ value, set(value), setOptions(options), close() }`. `filter` menampilkan `label` saat `value === ''` dan nilainya saat terisi. `footer(host, close)` mengisi bagian bawah daftar.
- Produces: `NexaUI.toast(message)`; `NexaUI.confirm({ title, body, confirmLabel }): Promise<boolean>`; `NexaUI.tabs(host, { tabs: [{ key, label, count }], active, onChange })`
- Produces kelas: `btn`, `btn-primary`, `btn-danger-quiet`, `icon-btn`, `field`, `panel`, `table`, `tabs`, `checkbox`

- [ ] **Step 1: Tulis uji**

```js
// dropdown: panah bawah 2x lalu Enter memilih opsi ketiga dan mengembalikan fokus ke tombol
assert.deepEqual(await p.eval(() => window.dipilih), ['Hiace']);
assert.equal(await p.eval(() => document.activeElement.textContent.trim()), 'Hiace');
// Esc menutup tanpa memilih; klik di luar menutup; huruf "p" melompat ke opsi berawalan P
// hanya satu dropdown terbuka; daftar tidak keluar layar pada 375px; aria-expanded dan aria-selected benar
// opsi "<img src=x onerror=alert(1)>" tampil sebagai tulisan, tidak ada elemen img
// confirm: fokus awal di Batal, Esc → false, tombol konfirmasi → true
// tabs: role=tab, panah kanan pindah tab, garis bawah 3px, tetap satu baris pada 375px
// tidak ada elemen <select>
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/controls.test.mjs`
- [ ] **Step 3: Implementasikan `controls.js` dan `controls.css`** — konfirmasi memakai `<dialog>` dengan `showModal()`; pemberitahuan memakai `role="status"` dan hilang setelah 2600 ms.
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah dropdown, tab, dan konfirmasi bersama`

---

### Task 5: Data dan logika mobil dinas

**Files:**
- Create: `assets/admin/fleet-data.js`, `assets/admin/fleet-list.js`
- Test: `tests/unit/fleet-data.test.js`, `tests/unit/fleet-list.test.js`

**Interfaces:**
- Consumes: `FleetMaster.service(plate)` dari `assets/fleet-master.js`
- Produces: `FleetData` dengan `vehicles()`, `get(plate)`, `drivers`, `UNITS`, `REQUIRED_SIM`, `types()`, `docs(v): [{ name, iso, state }]`, `usage(plate)`, `services(plate)`, `add(payload)`, `update(plate, payload)`, `remove(plates): number`, `setDrivers(plate, names)`, `addType(name)`, `removeType(name)`, `typeCount(name)`. `add`, `update`, `addType`, dan `removeType` mengembalikan `{ ok, error? }`.
- Produces: `FleetList.filter(list, { q, status, cat, type, unit })`, `FleetList.sort(list)`, `FleetList.paginate(list, page, size)` → `{ rows, page, pages, from, to, total }`, `FleetList.pool(v)` → `{ cat, place }`, `FleetList.driver(v)` → `{ name, more } | null`

- [ ] **Step 1: Tulis uji data**

```js
test('isi sama dengan halaman lama', () => {
  const lama = require('../fixtures/admin-fleet-lama.json').vehicles;
  assert.deepEqual(D.vehicles().map(v => v.plate).sort(), Object.keys(lama).sort());
  for (const v of D.vehicles()) { assert.equal(v.reason, lama[v.plate].reason); assert.equal(v.vin, lama[v.plate].fields['No. Rangka']); assert.equal(D.usage(v.plate).length, Number(lama[v.plate].counts[1])); }
});
test('plat ganda ditolak', () => {
  assert.deepEqual(D.add({ ...contoh, plate: 'b 7720 sda' }), { ok: false, error: 'Plat nomor sudah terdaftar.' });
  assert.deepEqual(D.update('B 1190 HJK', { plate: 'B 7720 SDA' }), { ok: false, error: 'Plat nomor sudah terdaftar.' });
  assert.equal(D.update('B 1190 HJK', { plate: 'B 1190 HJK', odo: 1 }).ok, true);
});
test('kendaraan baru', () => { D.add({ ...contoh, plate: 'b 1 new' }); const v = D.get('B 1 NEW'); assert.equal(v.status, 'BELUM DINILAI'); assert.equal(v.maintenance, false); });
test('hapus tepat yang diminta', () => { assert.equal(D.remove(['B 7720 SDA', 'B 3307 KLM']), 2); assert.equal(D.get('B 7720 SDA'), null); assert.equal(D.vehicles().length, 14); });
test('tipe', () => { assert.match(D.removeType('Bus').error, /masih dipakai oleh 5 armada/); assert.equal(D.addType('Sedan VIP').ok, true); assert.equal(D.addType('').error, 'Nama tipe tidak boleh kosong.'); });
```

- [ ] **Step 2: Tulis uji daftar**

```js
test('urutan', () => assert.deepEqual(L.sort(semua).slice(0, 4).map(v => v.plate), ['B 7720 SDA','B 1190 HJK','B 6602 TRE','B 1234 XY']));
test('saring', () => {
  const n = o => L.filter(semua, o).length;
  assert.deepEqual(['TIDAK SIAP JALAN','SIAP DENGAN CATATAN','BELUM DINILAI','SIAP JALAN','MAINTENANCE'].map(s => n({ status: s })), [3, 6, 2, 5, 3]);
  assert.equal(n({ type: 'Hiace', unit: 'Pool Operasional Regional 1' }), 3);
  assert.equal(n({ q: 'melekat' }), 2); assert.equal(n({ q: '  GITA ' }), 3);
});
test('halaman dijepit', () => { const r = L.paginate(semua, 9, 10); assert.deepEqual([r.page, r.pages, r.from, r.to, r.total], [2, 2, 11, 16, 16]); assert.equal(L.paginate([], 3, 10).page, 1); });
test('pool dan driver', () => {
  assert.deepEqual(L.pool({ cat: 'Pool', unit: 'Pool Kantor Pusat' }), { cat: 'Pool', place: 'Kantor Pusat' });
  assert.deepEqual(L.pool({ cat: 'Melekat', unit: 'Pool Transportasi VIP' }), { cat: 'Melekat', place: 'Transportasi VIP' });
  assert.deepEqual(L.driver({ drivers: ['Dedi Wahyu', 'Supardi Ardiansyah'] }), { name: 'Dedi Wahyu', more: 1 });
  assert.equal(L.driver({ drivers: [] }), null);
});
```

- [ ] **Step 3: Jalankan, pastikan gagal** — `node --test tests/unit`
- [ ] **Step 4: Implementasikan** — data (`VEHICLES`, `MELEKAT`, `ENGINE`, `DOC_OVERRIDES`, `DEFAULT_DOCS`, `USAGE`, `DRIVERS_MASTER`, `REQUIRED_SIM`, `TODAY`) dan pesan tipe disalin apa adanya dari `admin-fleet.html`. Plat dibandingkan setelah `trim()`, kapital, dan spasi dirapatkan.
- [ ] **Step 5: Jalankan, pastikan lulus**
- [ ] **Step 6: Commit** — `feat: pisahkan data dan logika mobil dinas`

---

### Task 6: Halaman daftar

**Files:**
- Create: `admin-fleet-baru.html`, `assets/admin/fleet-page.js`, `assets/admin/fleet.css`
- Test: `tests/ui/fleet-list.test.mjs`

**Interfaces:**
- Consumes: semua dari Tugas 2–5
- Produces: `FleetPage.start({ onAdd, onEdit, onPlot })`; `FleetPage.refresh()` menggambar ulang tampilan saat ini; `FleetPage.show(plate | null)` berpindah ke detail atau daftar. Kunci `nexa-fleet-view` bernilai `table` atau `cards`.

- [ ] **Step 1: Tulis uji daftar**

```js
assert.deepEqual(await teks(p, 'thead th'), ['', 'Kendaraan', 'Status', 'Driver', 'Pool', 'Odometer', 'Detail']); // "Detail" hanya untuk pembaca layar
assert.equal(await jumlah(p, 'tbody tr'), 10); assert.equal(await isi(p, '[data-range]'), '1–10 dari 16 kendaraan');
assert.equal(await jumlah(p, 'table svg.vehicle'), 0);                       // tabel tanpa gambar
assert.deepEqual(await opsiFilter(p), sesuaiFixtureDenganLabelSingkat);        // Status, Kategori, Tipe, Unit Kerja
// baris 1: "B 7720 SDA", "Mercedes-Benz OH 1626", "Tidak siap", "Dedi Wahyu +1", "Pool Bus Antar-Jemput", "68.420 km"
// kendaraan tanpa driver menampilkan tautan "Plot Driver" yang memanggil onPlot dan tidak membuka detail
// centang tidak membuka detail; centang judul memilih 10; "Pilih semua 16"; "Kosongkan"; pilihan bertahan antarhalaman, kosong saat filter berubah
// Hapus tanpa pilihan → "Centang kendaraan yang ingin dihapus dulu."; dengan 3 pilihan → konfirmasi memuat ketiga plat dan "Riwayatnya tetap tersimpan untuk audit.", lalu tepat 3 hilang
// hapus semua isi halaman 2 → kembali ke halaman 1
// pencarian tanpa hasil → "Tidak ada kendaraan yang cocok. Ubah pencarian atau filter."
// kartu: 12 per halaman, ada ilustrasi, pilihan bertahan setelah reload; penyimpanan rusak → tabel
// baris terpilih di tema gelap: semua teksnya tetap berkontras >= 4.5
// merek 'A<b>"&' tampil sebagai tulisan; tipe tanpa ilustrasi memakai ilustrasi "Mobil Dinas"
// 1440/1024/375: tanpa geser samping; tepi kiri pencarian = tepi kiri tabel, tepi kanan pilihan tampilan = tepi kanan tabel; baris alat satu baris pada 1024 dan 1440
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/fleet-list.test.mjs`
- [ ] **Step 3: Implementasikan daftar dan kartu** — judul "Mobil Dinas", subjudul "Kesiapan, driver, dan dokumen setiap kendaraan". Pemberitahuan sesudah hapus memakai kalimat lama: "Data mobil dinas berhasil dihapus. Catatan historis tetap tersimpan untuk audit." Ilustrasi kartu disalin dari `VEH_SVG` di `assets/manager.js`. Tombol Hapus memakai `aria-disabled`, bukan `disabled`, supaya bisa memberi petunjuk.
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah daftar mobil dinas dengan gaya baru`

---

### Task 7: Halaman detail

**Files:**
- Modify: `assets/admin/fleet-page.js`, `assets/admin/fleet.css`
- Test: `tests/ui/fleet-detail.test.mjs`

**Interfaces:**
- Consumes: `FleetPage`, `NexaUI.tabs`, `NexaShell.setCrumbs`
- Produces: alamat `#B-7720-SDA`. Pencocokan dilakukan dengan membandingkan bentuk alamat tiap plat, bukan mengubah alamat menjadi plat.

- [ ] **Step 1: Tulis uji kesamaan isi** untuk ke-16 kendaraan terhadap `admin-fleet-lama.json`: `fields`, `reason`, `drivers`, `maintenance`, `counts`, dan isi keempat tab sama persis setelah spasi, `/`, dan `—` dirapatkan.

- [ ] **Step 2: Tulis uji perilaku**

```js
// klik baris, plat, dan ikon panah semuanya membuka detail yang sama; breadcrumb "Admin / Mobil Dinas / B 7720 SDA"
// Back browser, breadcrumb, dan panah "Kembali ke daftar" mengembalikan filter, halaman, pilihan, posisi gulir, dan fokus ke baris asal
// #B-0000-XX → daftar tampil, tanpa error; membuka #B-7720-SDA langsung → detail, panah kembali → daftar
// hapus dari detail → konfirmasi "Hapus B 7720 SDA?" → daftar berisi 15
// alasan kosong → tidak ada kotak alasan, empat data unit tetap ada
// tab: "Dokumen 4", "Riwayat Pemakaian 3", "Riwayat Perawatan 2", "Plotting Driver 2"; keterangan di bawah tiap tabel sama dengan yang lama
// 1440: tepi Status = 3 kotak, tepi Driver Terplot = kotak ke-4 (selisih ≤ 1px); 1280: masing-masing 2 kolom; 1024: kotak 2 baris; 375: tanpa geser samping
// ponsel: breadcrumb hanya "‹ Mobil Dinas", panah di judul tidak tampil
```

- [ ] **Step 3: Jalankan, pastikan gagal** — `node --test tests/ui/fleet-detail.test.mjs`
- [ ] **Step 4: Implementasikan sesuai bagian "Halaman detail" di spec.** Tautan "Buka Riwayat Perawatan" menuju `admin-maintenance-history.html`. Riwayat 10 baris per halaman.
- [ ] **Step 5: Jalankan, pastikan lulus**, termasuk `tests/ui/fleet-list.test.mjs`
- [ ] **Step 6: Commit** — `feat: tambah halaman detail mobil dinas dengan gaya baru`

---

### Task 8: Formulir dan plot driver

**Files:**
- Create: `assets/admin/fleet-form.js`
- Modify: `admin-fleet-baru.html`, `assets/admin/fleet.css`
- Test: `tests/ui/fleet-form.test.mjs`

**Interfaces:**
- Consumes: `FleetData`, `NexaUI`, `FleetPage`
- Produces: `FleetForm.openAdd()`, `FleetForm.openEdit(plate)`, `FleetForm.openPlot(plate)`, `FleetForm.onSaved(fn)`; `fn` menerima `{ kind: 'add'|'edit'|'plot', plate, previousPlate? }`.

- [ ] **Step 1: Tulis uji**

```js
// label ketiga langkah sama dengan wizardLabels di fixture; nilai awal Tambah: tahun 2024, KIR 2027-06-30, BBM Solar, unit Pool Kantor Pusat
// Lanjut tanpa plat → "Lengkapi Plat Nomor, Tipe Mobil Dinas, Brand, Model, dan Tahun Kendaraan terlebih dahulu."
// Melekat tanpa pemegang → "Untuk kategori Melekat, isi nama Pemegang jabatan terlebih dahulu."
// tambah → pemberitahuan 'Mobil dinas "B 9 NEW" berhasil ditambahkan.', daftar 17, status "Belum dinilai"
// plat ganda → tetap di formulir, kembali ke langkah 1, pesan "Plat nomor sudah terdaftar."
// edit dari detail, plat diganti "B 1 BARU" → judul dan alamat menjadi B 1 BARU, 'Data mobil dinas "B 1 BARU" berhasil diperbarui.'
// tipe: tambah "Sedan VIP" → terpilih dan muncul di filter Tipe; tipe terpakai menampilkan jumlah unit dan tidak bisa dihapus; tipe kosong bisa dihapus
// catatan '<img src=x onerror=…>' tampil sebagai tulisan di detail
// plot: kesesuaian SIM tampil; simpan → "Plotting driver untuk B 6602 TRE disimpan (1 driver)."; daftar dan detail ikut berubah
// Esc dan Batal menutup tanpa menyimpan, fokus kembali ke tombol asal; tidak ada <select>; 375px tanpa geser samping
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/fleet-form.test.mjs`
- [ ] **Step 3: Implementasikan** — teks, urutan, dan nilai bawaan disalin dari `form-modal` dan `plot-modal` di `admin-fleet.html`. Dropdown Tipe memakai `NexaUI.dropdown` varian `field` dengan `footer` berisi "Tambah Tipe". Kalimat penjelas status memakai label baru: "Status kesiapan (Siap / Ada catatan / Tidak siap / Maintenance) dihitung otomatis dari dokumen, checklist, dan perawatan."
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah formulir dan plot driver dengan gaya baru`

---

### Task 9: Ganti halaman lama, periksa, dan perbarui panduan

**Files:**
- Modify: `admin-fleet.html` (diganti isi `admin-fleet-baru.html`), `DESIGN.md`
- Delete: `admin-fleet-baru.html`
- Test: `tests/ui/fleet-matrix.test.mjs`, `tests/ui/other-pages.test.mjs`

- [ ] **Step 1: Potret halaman lain sebelum penggantian** — `other-pages.test.mjs` membuka setiap `*.html` lain di akar proyek pada 1440px dan memeriksa: tidak ada error baru dibanding daftar error yang dicatat saat ini di `tests/fixtures/other-pages-errors.json`, dan tidak ada halaman lain yang memuat `assets/ui/`.
- [ ] **Step 2: Ganti `admin-fleet.html`,** hapus `admin-fleet-baru.html`, dan arahkan uji Tugas 6–8 ke `admin-fleet.html`. Uji alat dari Tugas 1 kini memeriksa 10 baris di halaman baru.
- [ ] **Step 3: Tulis dan jalankan uji matriks** — daftar, kartu, detail, dan formulir pada tema terang dan gelap × 1440, 1024, 375: `page.errors` kosong, `scrollWidth === clientWidth`, tidak ada elemen `<select>`, dan tidak ada kode warna `#rrggbb` di `admin-fleet.html`, `fleet-page.js`, dan `fleet-form.js` selain di dalam ilustrasi SVG. Setiap kombinasi disimpan sebagai gambar di folder sementara untuk dilihat.

Run: `node --test tests/unit tests/ui` → semua pass

- [ ] **Step 4: Bandingkan gambar dengan berkas contoh** pada 1440px terang dan gelap untuk daftar, kartu, dan detail. Perbedaan yang bukan keputusan spec diperbaiki.
- [ ] **Step 5: Perbarui `DESIGN.md`** — bagian 2 (kerangka), 3 (warna dan status), 4 (huruf), dan 5 (tabel, tombol, dropdown, tab) menjelaskan `assets/ui/` dan aturan baru, serta mencatat bahwa Manager, Auditor, Executive, Super Admin, dan halaman Admin lain masih memakai gaya lama sampai tahapnya. Contoh kode lama yang masih dipakai halaman tersebut dipindah ke bagian "Gaya lama".
- [ ] **Step 6: Commit** — `feat: pakai gaya baru di halaman data mobil dinas`
