# Redesign Tahap 2A: Komponen Daftar Bersama, Device, Unit Kerja, dan Pengguna — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiga halaman data Admin tampil dengan gaya baru, di atas komponen daftar, detail, dan formulir yang dipakai ulang oleh rencana 2B dan 2C.

**Architecture:** Bagian umum di `assets/admin/fleet-page.js` dan `fleet-form.js` (daftar, pilih, hapus, alamat detail, dialog) diangkat ke `assets/ui/`, dengan Data Mobil Dinas sebagai pemakai pertamanya. Setiap halaman lalu hanya berisi satu berkas data tanpa DOM dan satu berkas halaman yang menyebut kolom, filter, dan isi detailnya. Halaman baru dibangun di `admin-<nama>-baru.html` dan menggantikan yang lama di langkah terakhir tugasnya.

**Tech Stack:** HTML, CSS variables, JavaScript tanpa build, Lucide lokal, Node 22 (`node --test`), Edge atau Chrome headless.

**Spec:** `docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md`. Halaman acuan: `admin-fleet.html`.

## Pembagian tahap 2

| Urutan | Rencana | Halaman |
|---|---|---|
| 1 | **2A (dokumen ini)** | Device, Unit Kerja, Manajemen Pengguna |
| 2 | [2B](2026-12-30-redesign-tahap-2b-perawatan-dan-mutasi.md) | Perbaikan, Servis Berkala, Riwayat Perawatan, Mutasi & Penghapusan |
| 3 | [2C](2026-12-30-redesign-tahap-2c-driver-dan-dashboard.md) | Data Driver, Dashboard, pengalih Template Checklist |

2A lebih dulu karena membuat komponennya. Dashboard terakhir karena angkanya dihitung dari data Driver (2C), perawatan (2B), dan mutasi (2B). Setiap rencana bisa dinilai sebelum lanjut.

## Global Constraints

- Informasi tidak ditambah dan tidak diganti: data, label, tombol, dan jumlah sama dengan halaman lama, kecuali yang tercatat di "Keputusan".
- Tidak ada dependensi baru, bundler, atau `package.json`. Halaman baru **tidak memuat Tailwind**.
- Tidak ada kode warna langsung di luar `assets/ui/tokens.css`. Tidak ada `<select>` bawaan browser. Kolom tanggal tetap `<input type="date">`.
- Ikon lewat `NexaUI.icon()`. Label status lewat `NexaStatus`: tebal, berwarna, tanpa titik, latar, atau garis tepi.
- Tabel paling banyak lima kolom, di luar kotak centang dan panah. Urutan: identitas, status, orang, tempat, angka. Tanpa gambar dan tanpa kolom "No".
- Satu panah per baris menuju halaman detail; klik di bagian baris mana pun menuju tempat yang sama. Tidak ada menu titik tiga.
- Catatan di tabel dan kartu paling panjang lima kata; kalimat lengkap di detail.
- Poppins hanya untuk judul halaman dan nama di kartu. Plus Jakarta Sans dengan `tabular-nums` untuk sisanya. Tanpa monospace.
- Tidak ada elemen yang muncul atau berpindah tanpa diminta. Tepi semua kotak segaris dalam satu kisi berjarak 16px.
- Batas lebar 1320px, 1180px, 900px. Diperiksa pada 1440px, 1024px, dan 375px tanpa geser samping. Kontras teks minimal 4,5:1.
- Semua teks dari input user lewat `NexaUI.esc()` sebelum masuk HTML.
- Tidak boleh berubah: halaman dan berkas Manager, Auditor, Executive, Super Admin, `driver-mobile.html`, `index.html`, `assets/sale-flow.js`, `assets/fleet-master.js`, `assets/sidebar.*`.
- Uji tidak memuat Google Fonts kecuali uji yang menyimpan gambar (`webFonts: true`).
- Kerja di checkout utama, branch `feat/redesign-tampilan`. Pesan commit berbahasa Indonesia dengan awalan `feat:`, `test:`, `refactor:`, atau `docs:`, **tanpa baris Co-Authored-By**.
- Perintah uji lengkap: `node --test 'tests/unit/*.test.js' 'tests/ui/*.test.mjs'`. Patokan awal: 88 lulus.

## Keputusan

**Dari user (30/12/2026):**

- Kartu angka di atas tabel **tetap ada**, dengan gaya baru.
- Unit Kerja punya halaman detail kecil, supaya sama dengan halaman lain.
- Log Aktivitas Pengguna **dihapus**, termasuk tautan "Lihat Semua" yang tidak membuka apa pun.

**Usulanku, mohon dicek saat meninjau:**

1. **Bug filter Status Device dibetulkan.** Sekarang memilih "Active" ikut menampilkan "Inactive", karena pencocokannya memakai potongan tulisan.
2. **Serial number yang sama ditolak** dengan "Serial number sudah terdaftar.", karena alamat detail dan hapus memakai serial. Sama seperti plat di tahap 1.
3. **Tombol Reset di Pengguna tidak dibawa,** karena muncul tiba-tiba saat filter dipakai. Penggantinya pilihan "Semua Role" dan "Semua Status".
4. **Unit Kerja mendapat kotak centang dan tombol Hapus** seperti halaman data lain, menggantikan Hapus di menu titik tiga.
5. **Tombol "Pilih Semua / Kosongkan" pada izin mengikuti keadaan centangnya.** Sekarang tulisannya tidak berubah setelah ditekan.
6. **Matriks izin tetap enam kolom** (izin dan lima peran). Batas lima kolom berlaku untuk tabel data, sedangkan ini formulir.

## Ke mana isi lama berpindah

**Device** (`admin-device.html`)

| Sekarang | Nanti |
|---|---|
| Serial Number, Model | Kolom **Device**: serial, model di bawahnya |
| Status | Kolom **Status** |
| Armada Terpasang | Kolom **Armada Terpasang** |
| Provider | Kolom **Provider** |
| Terakhir Aktif | Kolom **Terakhir Aktif** |
| Tgl Pasang, API Key dan tombol salin | Halaman detail; tetap bisa dicari dari daftar |
| Jendela Detail (6 data) | Halaman detail, label sama |
| Menu baris Detail, Edit, Hapus | Panah; Edit dan Hapus di detail |
| Cari, filter Status, Hapus, Tambah Device | Baris alat dan kepala halaman |
| Formulir 7 isian, "Generate Ulang", dua keterangan | Dialog satu halaman, urutan dan teks sama |

**Unit Kerja** (`admin-work-units.html`)

| Sekarang | Nanti |
|---|---|
| Kartu Total Unit Kerja, Total Unit Armada, Total Driver | Tiga kartu angka |
| Nama Pool, Kode | Kolom **Nama Pool**: nama, kode di bawahnya |
| Penanggung Jawab, Jumlah Unit Armada, Jumlah Driver | Tiga kolom |
| Menu baris Edit, Hapus | Halaman detail; Hapus juga lewat centang |
| Cari, Tambah Unit Kerja, formulir 5 isian | Baris alat, kepala halaman, dialog |

**Manajemen Pengguna** (`admin-users.html`)

| Sekarang | Nanti |
|---|---|
| Tab Daftar Pengguna, Pengaturan Izin (RBAC) | Tab bergaris bawah, menempel di kotak isinya. Izin punya alamat `#rbac` |
| Pengguna (inisial, nama, @username) | Kolom **Pengguna**: nama, @username di bawahnya |
| Status, Role, Unit Kerja, Terakhir Login | Empat kolom |
| Email, Izin "8 izin" | Halaman detail; email tetap bisa dicari |
| Menu baris Detail, Atur Izin, Edit, Suspend/Aktifkan, Hapus | Panah; empat lainnya di detail |
| Jendela Detail Profil Pengguna | Halaman detail, label sama |
| Filter Role dan Status | Dua dropdown |
| Formulir: foto, 7 isian, daftar izin, Reset ke Preset Role | Dialog satu halaman |
| Jendela Pengaturan Izin Pengguna | Dialog dari tombol Atur Izin |
| Matriks 26 izin × 5 peran, Simpan Pengaturan Izin | Tab Pengaturan Izin (RBAC) |
| Log Aktivitas Pengguna | Dihapus (keputusan user) |

## Review Focus

1. **Alamat detail yang tidak dikenal** (`#99`, atau baris yang baru dihapus): tampil daftar, bukan halaman kosong. → Task 4
2. **Baris diubah sehingga keluar dari saringan** saat detailnya terbuka: detail tetap tampil, pilihannya dilepas, daftar benar saat kembali. → Task 4
3. **Nama berisi `<`, `&`, atau tanda kutip** di unit, pengguna, atau model device: tampil sebagai tulisan biasa di tabel, detail, breadcrumb, dan konfirmasi. → Task 5, 6, 7
4. **Password kosong atau kurang dari 8 karakter:** ditolak saat menambah, boleh kosong saat mengedit. → Task 7
5. **Unit terakhir dihapus** sehingga daftarnya kosong: pesan kosong tampil dan kartu angkanya 0. → Task 6

## Struktur berkas

| Berkas | Tanggung jawab |
|---|---|
| `assets/ui/list.js` | `NexaList`: potong halaman, cocokkan pencarian, singkat catatan, tanggal |
| `assets/ui/data-page.js`, `data-page.css` | `NexaDataPage`: daftar, tab, pilih, hapus, alamat, dan kerangka halaman detail |
| `assets/ui/form.js`, `form.css` | `NexaForm`: dialog, isian, langkah, dan penjaga isian yang belum disimpan |
| `assets/ui/controls.js`, `status.js` | Diubah: jumlah di tab boleh kosong; `NexaStatus.account` |
| `assets/admin/fleet-page.js`, `fleet-form.js`, `fleet-list.js`, `fleet.css` | Diubah: tinggal bagian khusus mobil dinas |
| `assets/admin/device-data.js`, `device-page.js` | Data dan halaman Device |
| `assets/admin/unit-data.js`, `unit-page.js` | Data dan halaman Unit Kerja |
| `assets/admin/user-data.js`, `user-page.js`, `user-form.js`, `user.css` | Data, halaman, serta formulir dan izin Pengguna |
| `tests/capture-admin.mjs`, `tests/fixtures/admin-lama/` | Potret halaman lama; alatnya dihapus di akhir 2C |
| `tests/ui/page-helpers.mjs`, `tests/ui/matrix.mjs` | Pembantu uji untuk semua halaman data |

---

### Task 1: Alat uji dan potret tiga halaman lama

**Files:**
- Create: `tests/capture-admin.mjs`, `tests/fixtures/admin-lama/{device,units,users}.json`, `tests/ui/page-helpers.mjs`, `tests/ui/matrix.mjs`
- Modify: `tests/other-pages.mjs`, `tests/ui/other-pages.test.mjs`, `tests/ui/fleet-helpers.mjs`, `tests/ui/fleet-matrix.test.mjs`
- Test: `tests/ui/page-helpers.test.mjs`

**Interfaces:**
- Produces: fixture `{ heads: string[], stats: [label, value][], filters: { [id]: string[] }, forms: { [nama]: string[] }, rows: { [id]: string[] } }`. `rows[id]` berisi semua tulisan baris itu di daftar **dan** di detail lamanya, tanpa nomor urut dan tombol. `forms` berisi label, pilihan, keterangan, dan tombol tiap jendela.
- Produces di `page-helpers.mjs`: `text`, `count`, `box`, `noSideScroll`, `lowContrast` (dipindah dari `fleet-helpers.mjs`, yang mengekspor ulang), `old(nama)` (membaca fixture), `missing(oldTexts, newText, map = {}): string[]`, dan `page(key)` → `{ names(p), heads(p), row(id), search(p, q), pick(p, filter, label), stats(p), all(p, id) }`. `all` menggabungkan tulisan baris di daftar dengan tulisan detail beserta semua tabnya. Di contoh uji ketiga rencana, `P` adalah hasil `page(key)` halaman itu.
- Produces di `matrix.mjs`: `checkMatrix(b, { nama: { url, storage?, ready? } })` dan `noRawColors(files)`, dari isi `fleet-matrix.test.mjs`.
- Produces: `NEW_PAGES: string[]` di `tests/other-pages.mjs`.

- [ ] **Step 1: Tulis uji `missing`**

```js
test('missing mengabaikan spasi, kapital, dan nol di depan tanggal', () => {
  assert.deepEqual(missing(['04 Mar 2025', 'Telkomsel'], 'telkomsel  4 Mar 2025'), []);
  assert.deepEqual(missing(['Provider XL'], 'Provider Indosat'), ['Provider XL']);
  assert.deepEqual(missing(['Tidak Siap Jalan'], 'Tidak siap', { 'Tidak Siap Jalan': 'Tidak siap' }), []);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/page-helpers.test.mjs` → FAIL modul tidak ditemukan
- [ ] **Step 3: Implementasikan pembantu uji.**
- [ ] **Step 4: Ubah `other-pages`** — `NEW_PAGES = ['admin-fleet.html']`; `otherPages()` mengembalikan semua `*.html` yang tidak ada di sana; uji error membandingkan hanya halaman hasil `otherPages()` dengan fixture lama, tanpa menulis ulang fixture. Halaman `*-baru.html` dilewati.
- [ ] **Step 5: Tulis `capture-admin.mjs` dan potret** — memanggil fungsi halaman lama (`DEVICES` dan `openDetailByIdx`, `units`, `USERS` dan `openDetailById`, `openAddModal`, `openPermModal`, `renderRbacMatrix`).

Run: `node tests/capture-admin.mjs device units users` → `device 4, units 5, users 8 baris ditulis`

- [ ] **Step 6: Jalankan seluruh uji** → semua lulus, termasuk 88 yang lama
- [ ] **Step 7: Commit** — `test: potret halaman device, unit kerja, dan pengguna lama`

---

### Task 2: Angkat daftar dan detail menjadi komponen bersama

**Files:**
- Create: `assets/ui/list.js`, `assets/ui/data-page.js`, `assets/ui/data-page.css`
- Modify: `assets/admin/fleet-page.js`, `assets/admin/fleet-list.js`, `assets/admin/fleet.css`, `admin-fleet.html`
- Test: `tests/unit/list.test.js`; seluruh `tests/ui/fleet-*.test.mjs` sebagai pengaman

**Interfaces:**
- Produces `NexaList` (juga `module.exports`): `paginate(list, page, size)` (dipindah dari `FleetList`, yang tetap mengekspornya), `matches(texts: string[], q: string): boolean`, `brief(text, words = 5): string`, `date(iso): string` (`'2025-03-04'` → `4 Mar 2025`, kosong → `—`, zona Asia/Jakarta).
- Produces `NexaDataPage.start(config): Page` dengan `Page = { refresh(), show(id | null), view(key), current(): row | null }`:

```js
config = {
  key,                       // awalan id: #device-list, #device-rows, #device-search, #device-delete, #device-add, #device-detail
  title, subtitle, crumb,    // crumb bawaan = title
  stats: () => [{ label, value }],          // opsional
  add: { label, run() },                    // opsional
  actions: () => html,                      // opsional, di kiri Hapus; tombolnya memakai data-act
  views: [View], sharedSearch: false,       // tanpa views, isi View ditulis langsung di config
  detail: (row) => ({ title, crumb, actions, body, tabs: [Tab] }),   // tabs opsional
  onAct: (act, id) => {},                   // klik [data-act]; id baris terdekat atau detail yang terbuka
}
View   = { key, label, count: () => number | '', hash, noun, empty, rows(), id(row), texts(row), filters, columns, card, viewKey, remove, note }
       | { key, label, hash, render(host) }
Filter = { key, label, options: () => [{ value, label }], test(row, value) }
Column = { head, html(row), num, wide }     // wide: 1 hilang di ≤900px, 2 hilang lebih dulu di ≤1180px
Tab    = { key, label, count, heads, rows: html[][], empty, note }
remove = { hint, title(ids), body(ids), run(ids), done(ids) }
```

- Produces `NexaDataPage.parts`: `name(id, main, sub)`, `props([[label, html]])`, `tile(icon, label, html)`, `panel({ title, side, body, span })` dengan `span` 1–4 kolom kisi.

- [ ] **Step 1: Simpan gambar pembanding** — `UJI_GAMBAR=<folder sementara di luar repo>/sebelum node --test tests/ui/fleet-matrix.test.mjs`
- [ ] **Step 2: Tulis uji `NexaList`**

```js
assert.equal(L.brief('Rem utama gagal uji pra-trip & kebocoran seal'), 'Rem utama gagal uji pra-trip…');
assert.equal(L.brief('Ganti Ban'), 'Ganti Ban');
assert.equal(L.date('2025-03-04'), '4 Mar 2025');
assert.equal(L.date(''), '—');
assert.equal(L.matches(['B 7720 SDA', 'Bus'], ' bus '), true);
assert.deepEqual(L.paginate([1, 2, 3], 9, 2), { rows: [3], page: 2, pages: 2, from: 3, to: 3, total: 3 });
```

- [ ] **Step 3: Jalankan, pastikan gagal** — `node --test tests/unit/list.test.js`
- [ ] **Step 4: Pindahkan kodenya.** Semua yang tidak menyebut mobil dinas di `fleet-page.js` pindah ke `data-page.js`: pilihan, hapus, fokus sesudah hapus, nomor halaman, alamat `#…`, posisi gulir, kembali ke keadaan terakhir, tab detail, dan penjaga Back. `fleet-page.js` tinggal menyebut kolom, filter, kartu, dan isi detail lewat `NexaDataPage.start`. `window.FleetPage = { start, refresh, show }` tetap. Atribut `data-plate` menjadi `data-row`, `data-plot` menjadi `data-act="plot"`. Kelas umum di `fleet.css` (tabel, kisi detail, kotak, tab) pindah ke `data-page.css`.
- [ ] **Step 5: Jalankan uji mobil dinas** — `node --test 'tests/unit/*.test.js' 'tests/ui/fleet-*.test.mjs'` → semua lulus. Di berkas uji hanya nama atribut pada pemilih yang boleh berubah, bukan nilai yang diperiksa.
- [ ] **Step 6: Bandingkan gambar** — ulangi Step 1 ke folder `sesudah`, lalu cocokkan sidik ke-24 berkas. Yang berbeda dibuka berdampingan dan dijelaskan; perbedaan yang terlihat mata berarti gagal.
- [ ] **Step 7: Commit** — `refactor: angkat daftar dan detail mobil dinas menjadi komponen bersama`

---

### Task 3: Angkat dialog formulir menjadi komponen bersama

**Files:**
- Create: `assets/ui/form.js`, `assets/ui/form.css`
- Modify: `assets/admin/fleet-form.js`, `assets/admin/fleet.css`, `admin-fleet.html`
- Test: `tests/ui/fleet-form.test.mjs` sebagai pengaman

**Interfaces:**
- Produces `NexaForm`:
  - `dialog({ title, sub = '', body, submit, wide = false, onSubmit(dialog) }): HTMLDialogElement` — kepala, isi, pesan salah, Batal, dan tombol kirim. `sub` kosong tidak menyisakan baris.
  - `field({ name, label, value = '', type = 'text', attrs = '', hint = '', full = false }): html`, `area(...)` dengan bentuk sama, `selectHtml(name, label): html`
  - `select(dialog, name, options): Dropdown` — mengisi tempat dari `selectHtml`, opsi diteruskan ke `NexaUI.dropdown`
  - `value(dialog, name): string` (tanpa spasi tepi), `fail(dialog, message, name?): false`
  - `steps(dialog, { steps: [[judul, sub]], saveLabel, valid(at): boolean, onSave() }): { goTo(n) }`
  - `leave(): boolean` — `false` kalau ada isian yang belum disimpan. `NexaDataPage` memakainya sendiri.

- [ ] **Step 1: Pindahkan** `openDialog`, `reveal`, `leave`, `head`, dan logika tiga langkah dari `fleet-form.js`. Fokus kembali ke tombol asal lewat `id`, atau tombol dengan `data-act` yang sama di baris yang sama, lalu judul halaman.
- [ ] **Step 2: Jalankan** — `node --test 'tests/ui/fleet-*.test.mjs'` → semua lulus tanpa mengubah nilai yang diperiksa
- [ ] **Step 3: Commit** — `refactor: angkat dialog formulir menjadi komponen bersama`

---

### Task 4: Kemampuan yang belum ada di Data Mobil Dinas

**Files:**
- Create: `tests/ui/pages/data-page.html` (halaman contoh kecil: 12 baris, dua tab, kartu angka, satu tab `render`)
- Modify: `assets/ui/data-page.js`, `data-page.css`, `controls.js`, `status.js`
- Test: `tests/ui/data-page.test.mjs`, `tests/unit/status.test.js`

**Interfaces:**
- Produces: `views`, `stats`, `sharedSearch`, dan detail tanpa tab benar-benar berjalan. Alamat dicocokkan ke `hash` tab dulu, lalu ke id baris di semua tab; kembali dari detail menuju tab asal barisnya.
- Produces: `NexaUI.tabs` tidak menggambar `<b>` kalau `count` kosong. `NexaStatus.account(value)`: `Active` ok, `Under Review` dan `Pending` warn, `Suspended` bad, `On Leave` dan `Inactive` idle; tulisannya tetap.

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.stats(p), [['Total', '12'], ['Aktif', '7']]);
assert.deepEqual(await text(p, '[role=tab]'), ['Pertama 12', 'Kedua']);        // tanpa jumlah kalau kosong
await p.click('[role=tab]', 'Kedua');
assert.equal(await p.eval(() => location.hash), '#kedua');
const p2 = await b.open('tests/ui/pages/data-page.html#x-3');                   // id di tab pertama
assert.equal(await count(p2, '#contoh-detail'), 1);
const p3 = await b.open('tests/ui/pages/data-page.html#tidak-ada');
assert.deepEqual([await count(p3, '#contoh-list'), await p3.eval(() => location.hash)], [1, '']);
```

Ditambah: tepi kiri dan kanan kartu angka, baris alat, dan tabel sama (selisih ≤1px) pada 1440px; di 375px kartu angka dua kolom dan kartu ketiga dari tiga selebar layar; saringan dan pilihan tiap tab terpisah, sedangkan pencarian ikut berpindah hanya kalau `sharedSearch`; baris yang keluar dari saringan saat detailnya terbuka tetap tampil dan tidak lagi terpilih; Back dengan formulir yang sudah diubah tidak menutupnya.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/data-page.test.mjs tests/unit/status.test.js`
- [ ] **Step 3: Implementasikan.** Halaman bertab: `panel` berisi tab, lalu baris alat, lalu tabel. Halaman tanpa tab: baris alat di luar kotak seperti Data Mobil Dinas. Kartu angka: label 12px di atas angka 24px, tanpa ikon dan tanpa warna status.
- [ ] **Step 4: Jalankan, pastikan lulus**, termasuk seluruh uji mobil dinas
- [ ] **Step 5: Commit** — `feat: tambah tab, kartu angka, dan detail sederhana untuk halaman data`

---

### Task 5: Halaman Device

**Files:**
- Create: `assets/admin/device-data.js`, `assets/admin/device-page.js`
- Modify: `admin-device.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/unit/device-data.test.js`, `tests/ui/device.test.mjs`

**Interfaces:**
- Produces: `DeviceData.list()`, `get(serial)`, `add(payload)` dan `update(serial, payload)` → `{ ok, error? }`, `remove(serials)`, `serial(model, angka)`, `apiKey()`, `VEHICLES`, `PROVIDERS`. `DevicePage = { start, show }`.

- [ ] **Step 1: Tulis uji data**

```js
assert.equal(D.serial('Teltonika FMB920', 123456), 'TELTONIKA-FMB920-123456');
assert.equal(D.serial('', 1), 'DEVICE-1');
assert.deepEqual(D.add({ ...baru, serial: 'concox-wetrack2-441203' }), { ok: false, error: 'Serial number sudah terdaftar.' });
D.add({ ...baru, serial: 'A-1', fleet: 'Belum dipasang' }); assert.equal(D.get('A-1').active, 'Belum pernah aktif');
D.update('A-1', { ...baru, serial: 'A-1', fleet: 'Toyota Hiace (B 5521 NNO)' }); assert.equal(D.get('A-1').active, 'Baru saja');
assert.equal(D.list()[0].serial, 'A-1');                                         // yang baru di atas
```

- [ ] **Step 2: Tulis uji halaman**

```js
assert.deepEqual(await P.heads(p), ['Device', 'Status', 'Armada Terpasang', 'Provider', 'Terakhir Aktif', 'Detail']);
await P.pick(p, 'status', 'Active');
assert.deepEqual(await P.names(p), ['TELTONIKA-FMB920-882190', 'CONCOX-WETRACK2-441203']);
await P.pick(p, 'status', 'Semua Status'); await P.search(p, '1c3389bb77');      // API Key tetap bisa dicari
assert.deepEqual(await P.names(p), ['QUECLINK-GV300-992381']);
for (const [serial, texts] of Object.entries(old('device').rows)) assert.deepEqual(missing(texts, await P.all(p, serial)), []);
```

Ditambah: label dan pilihan formulir sama dengan `forms` di fixture; mengetik model mengubah serial hanya saat menambah; "Generate Ulang" mengganti angkanya; tombol salin menaruh API Key di clipboard dan ikonnya menjadi centang 1,5 detik; hapus dua sekaligus menyisakan persis dua lainnya; model `<b>x</b>` tampil sebagai tulisan.

- [ ] **Step 3: Jalankan, pastikan gagal** — `node --test tests/unit/device-data.test.js tests/ui/device.test.mjs`
- [ ] **Step 4: Implementasikan di `admin-device-baru.html`**
  - Judul "Device", subjudul "Perangkat GPS dan telemetri di setiap armada", tombol "Tambah".
  - Detail: judul serial; satu kotak selebar halaman berkepala "Status Device" dan statusnya; nama model; lalu Provider SIM, Tanggal Pasang, API Key Telemetri dengan tombol salin (`aria-label="Salin API Key"`), Armada Terpasang, Terakhir Aktif. Tombol Edit dan Hapus.
  - Isian, keterangan, dan nilai awal formulir disalin dari `form-modal`; API Key hanya bisa dibaca. Pemberitahuan sama dengan halaman lama.
  - Konfirmasi: judul `Hapus <serial>?` atau `Hapus 2 device?` dengan daftar serial, isi "Apakah Anda yakin ingin menghapus perangkat ini dari database sistem?".
- [ ] **Step 5: Jalankan, pastikan lulus**
- [ ] **Step 6: Ganti halaman lama** — isi `admin-device-baru.html` pindah ke `admin-device.html`, uji diarahkan ke sana, dan namanya masuk `NEW_PAGES`. Jalankan `node --test tests/ui/device.test.mjs tests/ui/other-pages.test.mjs` → lulus
- [ ] **Step 7: Commit** — `feat: pakai gaya baru di halaman device`

---

### Task 6: Halaman Unit Kerja

**Files:**
- Create: `assets/admin/unit-data.js`, `assets/admin/unit-page.js`
- Modify: `admin-work-units.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/unit/unit-data.test.js`, `tests/ui/units.test.mjs`

**Interfaces:**
- Produces: `UnitData.list()`, `get(id)`, `add(payload)`, `update(id, payload)`, `remove(ids)`, `totals(): { units, fleet, driver }`. Kode disimpan dengan huruf besar. `UnitPage = { start, show }`.

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(U.totals(), { units: 5, fleet: 42, driver: 48 });
assert.deepEqual(await P.stats(p), [['Total Unit Kerja', '5'], ['Total Unit Armada', '42'], ['Total Driver', '48']]);
assert.deepEqual(await P.heads(p), ['Nama Pool', 'Penanggung Jawab', 'Jumlah Unit Armada', 'Jumlah Driver', 'Detail']);
await P.search(p, 'por-0'); assert.deepEqual(await P.names(p), ['Pool Operasional Regional 1', 'Pool Operasional Regional 2']);
```

Ditambah: isi tiap unit tidak ada yang hilang dari fixture; tambah unit dengan kode `abc-1` tersimpan `ABC-1` dan kartu angkanya ikut berubah; Nama, Kode, dan Penanggung Jawab wajib; menghapus semua unit menampilkan "Tidak ada unit kerja yang cocok." dan ketiga kartu 0; nama `A & <b>` tampil sebagai tulisan di breadcrumb dan konfirmasi.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/unit/unit-data.test.js tests/ui/units.test.mjs`
- [ ] **Step 3: Implementasikan di `admin-work-units-baru.html`** — judul "Unit Kerja", subjudul "Pool mobil dinas beserta penanggung jawabnya", tombol "Tambah". Detail: judul nama pool, satu kotak berisi Kode, Penanggung Jawab, Jumlah Unit Armada, Jumlah Driver, dengan Edit dan Hapus. Alamat memakai id. Konfirmasi: `Hapus Unit Kerja?` dengan `Unit kerja "<nama>" akan dihapus. Tindakan ini tidak dapat dibatalkan.`
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Ganti halaman lama** seperti Task 5 Step 6
- [ ] **Step 6: Commit** — `feat: pakai gaya baru di halaman unit kerja`

---

### Task 7: Halaman Manajemen Pengguna

**Files:**
- Create: `assets/admin/user-data.js`, `assets/admin/user-page.js`, `assets/admin/user-form.js`, `assets/admin/user.css`
- Modify: `admin-users.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/unit/user-data.test.js`, `tests/ui/users.test.mjs`

**Interfaces:**
- Produces: `UserData.list()`, `get(id)`, `add(payload)`, `update(id, payload)`, `remove(ids)`, `toggleSuspend(id): status`, `GROUPS: [{ id, title, perms: [{ key, label }] }]`, `ROLES`, `STATUSES`, `UNITS`, `preset(role): string[]`, `setPreset(role, key, on)`, `applyPresets()`, `roleText(user)`, `statusText(user)`.
- Produces: `UserForm.openAdd()`, `openEdit(id)`, `openPerms(id)`, `onSaved(fn)`. `UserPage = { start, show }`.

- [ ] **Step 1: Tulis uji data**

```js
assert.deepEqual(U.ROLES.map((r) => U.preset(r).length), [8, 6, 4, 4, 4]);       // Admin, Executive, Manager, Auditor, Driver
assert.equal(U.roleText(U.get(1)), 'Tenant Administrator (Semua Unit)');
assert.equal(U.statusText(U.get(6)), 'Akun Ditangguhkan (Suspended)');
assert.deepEqual([U.toggleSuspend(6), U.toggleSuspend(6)], ['Active', 'Suspended']);
U.setPreset('Manager', 'audit.cases', true); U.applyPresets(); assert.equal(U.get(3).perms.length, 5);
```

- [ ] **Step 2: Tulis uji halaman**

```js
assert.deepEqual(await text(p, '[role=tab]'), ['Daftar Pengguna', 'Pengaturan Izin (RBAC)']);
assert.deepEqual(await P.heads(p), ['Pengguna', 'Status', 'Role', 'Unit Kerja', 'Terakhir Login', 'Detail']);
await P.pick(p, 'status', 'Active'); assert.equal((await P.names(p)).length, 5); // Inactive tidak ikut
await P.search(p, 'anita.r@nexa.id'); assert.deepEqual(await P.names(p), ['Anita Rahmawati']);
assert.equal((await text(p, 'body')).join().includes('Log Aktivitas'), false);
```

Ditambah: isi kedelapan pengguna tidak ada yang hilang dari fixture; label dan pilihan ketiga jendela sama; mengganti Role di formulir mengisi ulang izinnya; "Pilih Semua" berubah menjadi "Kosongkan" sesudah ditekan; "Reset ke Preset Role" mengembalikan izin; password kosong atau 7 karakter ditolak saat menambah dan boleh kosong saat mengedit; tombol mata menampilkan password; Suspend mengubah status dan tombolnya menjadi "Aktifkan"; matriks berisi 26 izin × 5 kotak centang, `#rbac` membukanya langsung, dan Simpan menerapkan izin ke semua pengguna; di 375px tiap izin ditumpuk dengan nama peran di samping kotaknya tanpa geser samping.

- [ ] **Step 3: Jalankan, pastikan gagal** — `node --test tests/unit/user-data.test.js tests/ui/users.test.mjs`
- [ ] **Step 4: Implementasikan di `admin-users-baru.html`**
  - Judul "Manajemen Pengguna", subjudul "Akun, peran, dan izin akses setiap orang", tombol "Tambah".
  - Detail: judul nama; tombol Suspend atau Aktifkan, Edit, Hapus. Kotak "Status Akses" (dua kolom kisi): status, keterangan status, @username, Email Akun, Role Sistem, Unit Kerja, Terakhir Login. Kotak "Hak Akses Modul (RBAC)" (dua kolom kisi): jumlah izin, tautan "Atur Izin", izin per kelompok. Kalau kosong: "Belum ada izin yang diberikan."
  - Teks, urutan, keterangan password, dan pemberitahuan disalin dari halaman lama. "Unggah Foto" tetap mengisi foto contoh.
  - Alamat memakai id. Baris judul matriks tetap terlihat saat bergulir.
- [ ] **Step 5: Jalankan, pastikan lulus**
- [ ] **Step 6: Ganti halaman lama** seperti Task 5 Step 6
- [ ] **Step 7: Commit** — `feat: pakai gaya baru di manajemen pengguna`

---

### Task 8: Periksa dan perbarui panduan

**Files:**
- Create: `tests/ui/matrix-master.test.mjs`
- Modify: `DESIGN.md`

- [ ] **Step 1: Tulis dan jalankan uji matriks** — daftar, detail, dan formulir Device, Unit Kerja, dan Pengguna, ditambah `#rbac` dan dialog Atur Izin, pada dua tema × 1440, 1024, 375: tanpa error konsol, tanpa geser samping, tanpa `<select>`, kontras cukup. `noRawColors` untuk semua berkas baru.

Run: `node --test tests/ui/matrix-master.test.mjs` → lulus

- [ ] **Step 2: Lihat gambarnya** satu per satu dan bandingkan dengan `daftar-*` dan `detail-*` milik mobil dinas. Tepi kotak, tinggi baris, dan jarak harus sama.
- [ ] **Step 3: Perbarui `DESIGN.md`** — bagian 2: daftar halaman bergaya baru dan berkas `list`, `data-page`, `form`. Bagian 5: cara memakai `NexaDataPage`, `NexaForm`, dan kartu angka.
- [ ] **Step 4: Pastikan peran lain tidak tersentuh** — `git diff --name-only 740d372 -- 'manager*' 'auditor*' 'executive*' superadmin.html driver-mobile.html index.html assets/manager.js assets/executive.js assets/auditor assets/sale-flow.js assets/fleet-master.js assets/sidebar.css assets/sidebar.js` → kosong
- [ ] **Step 5: Jalankan perintah uji lengkap** → semua lulus
- [ ] **Step 6: Commit** — `docs: catat komponen halaman data di panduan`
