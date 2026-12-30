# Redesign Tahap 2C: Driver, Dashboard, dan Template — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Data Driver dan Dashboard Admin tampil dengan gaya baru, dan angka dashboard dihitung dari data halaman lain sehingga cocok saat diklik.

**Architecture:** Data Driver memakai komponen dari 2A ditambah tampilan kartu seperti Data Mobil Dinas. Dashboard terdiri dari satu fungsi hitung tanpa DOM yang membaca `FleetData`, `DriverData`, `MaintData`, dan `SaleFlow`, lalu satu berkas tampilan. Grafik donat digambar dengan SVG supaya mengikuti tema tanpa memuat ApexCharts.

**Tech Stack:** HTML, CSS variables, JavaScript tanpa build, Lucide lokal, Node 22 (`node --test`), Edge atau Chrome headless.

**Spec:** `docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md`. Prasyarat: rencana [2A](2026-12-30-redesign-tahap-2a-komponen-daftar-dan-master-data.md) dan [2B](2026-12-30-redesign-tahap-2b-perawatan-dan-mutasi.md) selesai.

## Global Constraints

Semua butir "Global Constraints" di rencana 2A berlaku di sini. Tambahan:

- "Hari ini" di data demo adalah 25/11/2026 (WIB), sama dengan `fleet-data.js`.
- Kotak ikon di kartu angka dashboard melengkung di satu sudut. Bentuk ini tidak dipakai di halaman lain.
- Titik warna hanya boleh di keterangan grafik.

## Keputusan

**Dari user (30/12/2026):**

- Dashboard memakai susunan "Fokus dengan tab": judul berupa keadaan terpenting, empat kartu angka, tiga tindak lanjut teratas dengan "Lihat 4 lainnya", grafik kesiapan, lalu satu kotak bertab Jatuh Tempo dan Pengemudi.
- Angka dashboard dihitung dari halaman data, bukan 42 dan 48 yang ditulis tetap.
- Servis jatuh tempo ditulis 2 jadwal, sesuai yang punya data.
- Kolom Driver: Driver, Kesehatan Pra-Trip, Masa Berlaku SIM, Armada Terplot, Status Akun. Tidak ada kolom kesiapan baru, jadi label Siap, Dipantau, Tidak siap, dan Belum deklarasi tidak muncul di halaman ini.
- Template Checklist Admin dialihkan ke `manager-template.html`.

**Usulanku, mohon dicek saat meninjau:**

1. **Bug nomor halaman Driver dibetulkan.** Tombol 2 dan Selanjutnya sekarang hanya pajangan.
2. **Nomor driver baru tidak lagi kembar.** Sekarang nomornya jumlah driver ditambah satu, jadi bisa sama setelah ada yang dihapus, padahal alamat detail memakainya.
3. **Keputusan Verifikasi Dokumen diingat** selama halaman terbuka, dan angka di tombolnya berkurang. Sekarang kembali ke awal setiap jendelanya dibuka.
4. **Tautan "Lihat foto" di Verifikasi Dokumen dihapus,** karena tidak membuka apa pun, sama seperti "Lihat Semua" di log aktivitas.
5. **Tombol Suspend menjadi "Aktifkan"** untuk driver yang sedang ditangguhkan, sama seperti di Manajemen Pengguna.
6. **Pencarian driver mencakup ID,** sesuai tulisan di kolomnya. Sekarang mencari `DRV-001` tidak menemukan apa pun.
7. **Foto driver diganti inisial,** seperti daftar driver di Data Mobil Dinas. Foto lama hanya gambar contoh yang sama untuk semua orang.

## Ke mana isi lama berpindah

**Data Driver** (`admin-driver.html`)

| Sekarang | Nanti |
|---|---|
| Nama Lengkap, Nomor HP | Kolom **Driver**: nama, nomor HP di bawahnya |
| Kesehatan Pra-Trip | Kolom **Kesehatan Pra-Trip**; jamnya di detail |
| Masa Berlaku SIM, tanggal, "+1 SIM" | Kolom **Masa Berlaku SIM**: status, tanggal dan "+1 SIM" di bawahnya |
| Armada Terplot, tipe penugasan, atau Plot Armada | Kolom **Armada Terplot** |
| Status Akun | Kolom **Status Akun** |
| SIM Dimiliki, MCU | Halaman detail; jenis SIM juga di kartu, dan keduanya tetap bisa dicari |
| Filter Tipe SIM dan Masa SIM | Dua dropdown |
| Verifikasi Dokumen 3 | Kepala halaman, di kiri Hapus; membuka dialog |
| Menu baris Detail, Plot Armada, Edit, Suspend, Hapus | Panah; empat lainnya di detail |
| Detail: Armada Terplot, Kesehatan, Insiden, Tanggal Bergabung, MCU | Satu kotak dan empat ubin |
| Detail: Kontak & Domisili, Kepegawaian & Penugasan | Kotak Status Akun |
| Detail: Informasi SIM, Dokumen, Riwayat Mobil yang Dipakai, Performa & Keamanan | Empat tab |
| Formulir tiga langkah dengan beberapa SIM | Dialog tiga langkah |
| Jendela Plotting dengan kecocokan SIM | Dialog |

**Dashboard** (`admin.html`)

| Sekarang | Nanti |
|---|---|
| Judul "Dashboard Aset" dan keterangannya | Judul keadaan, "3 kendaraan tidak siap", dan subjudul |
| Empat kartu angka dengan tautannya | Sama, dengan angka hitungan |
| Donat, empat baris status, persentase, keterangan | Kotak Kondisi & Administrasi Armada |
| Tujuh Tindak Lanjut Admin | Tiga teratas, sisanya lewat "Lihat 4 lainnya" |
| Jatuh Tempo Dokumen & Servis, Lihat Armada, catatan pengingat | Tab pertama |
| Kondisi & Administrasi Pengemudi, Lihat Driver, ringkasan driver | Tab kedua |
| "14 perjalanan bulan ini" | Tab Riwayat Mobil yang Dipakai di detail driver |
| "pemegang: Kepala Biro Umum", "kendaraan otomatis tidak siap jalan" | Pemegang, alasan, dan status di detail mobil dinas |

**Template Checklist** (`admin-templates.html`): seluruh isinya sudah ada di `manager-template.html` (pilih dan cari tipe, tambah, hapus, kritis atau minor, salin, simpan). Alamat lama menjadi pengalih.

## Review Focus

1. **Tidak ada kendaraan bermasalah atau tidak ada data sama sekali:** judul dan grafik tetap masuk akal, tanpa `NaN%`. → Task 6
2. **Driver tanpa SIM berlaku, tanpa MCU, atau tanpa perjalanan:** tampil "Belum ada" dan "Belum ada perjalanan.", bukan `-` atau `undefined`. → Task 3
3. **Nama driver diubah:** kesehatan pra-trip dan antrean dokumennya tetap miliknya, karena keduanya sekarang dicocokkan lewat nama. → Task 2
4. **SIM kedua dihapus saat mengisi formulir,** lalu kembali ke langkah sebelumnya: isian SIM lain tidak tertukar. → Task 4
5. **Pekerjaan diubah di halaman lain lalu dashboard dibuka lagi:** Perbaikan, Servis, Saran, dan Mutasi ikut berubah, sedangkan mobil dan driver kembali ke data awal seperti sekarang. → Task 7

## Struktur berkas

| Berkas | Tanggung jawab |
|---|---|
| `assets/admin/driver-data.js` | Driver, SIM, dokumen, kesehatan, plotting, antrean verifikasi |
| `assets/admin/driver-page.js`, `driver.css` | Tabel, kartu, dan halaman detail |
| `assets/admin/driver-form.js` | Formulir tiga langkah, plotting, dan verifikasi dokumen |
| `assets/admin/dashboard-data.js` | Menghitung isi dashboard, tanpa DOM |
| `assets/admin/dashboard-page.js`, `dashboard.css` | Tampilan dashboard dan donat |
| `admin-templates.html` | Pengalih |

---

### Task 1: Potret dua halaman lama

**Files:**
- Modify: `tests/capture-admin.mjs`
- Create: `tests/fixtures/admin-lama/{driver,dashboard}.json`

- [ ] **Step 1: Tambahkan Driver dan Dashboard ke alat potret.** Driver memakai bentuk dari 2A dengan ID sebagai kunci; `forms` memuat ketiga langkah formulir, plotting (termasuk kalimat kecocokan untuk setiap armada), dan verifikasi. Dashboard hanya menyimpan label, tautan, dan urutan tindak lanjut, karena angkanya sengaja berubah.

Run: `node tests/capture-admin.mjs driver dashboard` → `driver 5 baris, dashboard 7 tindak lanjut ditulis`

- [ ] **Step 2: Commit** — `test: potret halaman driver dan dashboard lama`

---

### Task 2: Data driver

**Files:**
- Create: `assets/admin/driver-data.js`
- Modify: `assets/ui/status.js`
- Test: `tests/unit/driver-data.test.js`, `tests/unit/status.test.js`

**Interfaces:**
- Produces `DriverData`: `drivers()`, `get(id)`, `add(payload): driver`, `update(id, payload)`, `remove(ids)`, `toggleSuspend(id): status`, `plot(id, { assign, vehicle })`, `firstSim(driver)` (yang paling cepat habis), `simState(iso)`, `docState(iso)`, `health(driver): { value, time }`, `docs(driver): [{ name, until, source, state }]`, `fits(driver, vehicle): { ok, need, have } | null`, `queue(): [{ id, driver, doc, sent, decision }]`, `decide(id, approved)`, `TODAY`, `FLEET`, `UNITS`, `ASSIGN`, `SIM_TYPES`, `ACCOUNTS`.
- Produces: `NexaStatus.check` mengenal `Belum Pra-Trip` dan `Belum ada` (idle), `Menunggu verifikasi` (warn), `Disetujui` (ok), `Ditolak` (bad).

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(D.drivers().map((d) => D.simState(D.firstSim(d).exp)), ['BERLAKU', 'KEDALUWARSA', '≤60 HARI', 'KEDALUWARSA', 'BERLAKU']);
assert.deepEqual(D.health(D.get('DRV-003')), { value: 'IZIN', time: '25 Nov 2026 05:30' });
assert.deepEqual(D.docs(D.get('DRV-002')).map((d) => [d.name, d.source, d.state]),
  [['KTP', 'Admin', 'LENGKAP'], ['SIM B1 (SIM-B1-441290)', 'Mobile', 'MENUNGGU VERIFIKASI'], ['Sertifikat Defensive Driving', 'Admin', '≤60 HARI']]);
assert.equal(D.fits(D.get('DRV-001'), 'B 5521 NNO - Hiace Commuter').ok, true);  // SIM B2 mencukupi untuk SIM B1
assert.equal(D.fits(D.get('DRV-005'), 'B 7720 SDA - Bus').ok, false);
D.remove(['DRV-002']); assert.equal(D.add(baru).id, 'DRV-006');                  // tidak kembar dengan DRV-005
D.update('DRV-001', { ...D.get('DRV-001'), name: 'Supardi A.' }); assert.equal(D.health(D.get('DRV-001')).value, 'SEHAT');
D.decide(D.queue()[0].id, true); assert.equal(D.queue().filter((q) => !q.decision).length, 2);
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/unit/driver-data.test.js tests/unit/status.test.js`
- [ ] **Step 3: Implementasikan** — data disalin dari `admin-driver.html`; `PRETRIP` dan `QUEUE` diberi kunci ID driver
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: pisahkan data driver`

---

### Task 3: Daftar, kartu, dan detail driver

**Files:**
- Create: `assets/admin/driver-page.js`, `assets/admin/driver.css`, `admin-driver-baru.html`
- Test: `tests/ui/driver.test.mjs`

**Interfaces:**
- Consumes: `card` dan `viewKey` dari `NexaDataPage` (kunci `nexa-driver-view`).
- Produces: `DriverPage = { start, refresh, show }`. Aksi `data-act`: `plot`, `edit`, `suspend`, `remove`, `verify`.

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.heads(p), ['Driver', 'Kesehatan Pra-Trip', 'Masa Berlaku SIM', 'Armada Terplot', 'Status Akun', 'Detail']);
assert.match((await text(p, P.row('DRV-002')))[0], /^Budi Setiadi 081299887766 Tidak sehat Kedaluwarsa 4 Sep 2026 B 5521 NNO - Hiace Commuter Pool \(bergantian\) Active/);
await P.search(p, 'drv-004'); assert.deepEqual(await P.names(p), ['Dedi Wahyu']);
await P.search(p, ''); await P.pick(p, 'expiry', 'Kedaluwarsa'); assert.deepEqual(await P.names(p), ['Budi Setiadi', 'Dedi Wahyu']);
await P.pick(p, 'license', 'SIM B1'); assert.deepEqual(await P.names(p), ['Budi Setiadi']);
for (const [id, texts] of Object.entries(old('driver').rows)) assert.deepEqual(missing(texts, await P.all(p, id)), []);
```

Ditambah: tampilan kartu berisi kelima data yang sama ditambah jenis SIM, dan pilihannya diingat; "Plot Armada" di baris tanpa armada tidak membuka detail; urutan tab detail "Informasi SIM 2", "Dokumen 4", "Riwayat Mobil yang Dipakai 3", "Performa & Keamanan" dengan judul kolom lama; DRV-004 menampilkan MCU "Belum ada" dan "3 incidents"; driver baru menampilkan "Belum Pra-Trip" dan "Belum ada perjalanan."; hapus dua lewat centang menyisakan persis tiga; Suspend mengubah status dan tombolnya; di 375px tombol Verifikasi dan Hapus tinggal ikon dengan `aria-label`.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/driver.test.mjs`
- [ ] **Step 3: Implementasikan**
  - Judul "Driver", subjudul "SIM, kesehatan, dan armada setiap pengemudi". Tombol: "Verifikasi Dokumen 3", Hapus, "Tambah". Pilihan Masa SIM: Berlaku, Hampir Kedaluwarsa (≤60 hari), Kedaluwarsa.
  - Kartu: kepala berisi centang, "Driver", dan Status Akun; inisial, nama, nomor HP; keping jenis SIM; baris Masa SIM; baris armada; baris kesehatan.
  - Detail: judul nama, breadcrumb Admin / Driver / DRV-001; tombol Suspend atau Aktifkan, Edit, Hapus. Kotak **Status Akun** (tiga kolom kisi): status, inisial, ID, No. Pegawai, Unit Kerja, Tipe Penugasan, Nomor Telepon, Email, Alamat Domisili. Kotak **Armada Terplot** (satu kolom) dengan "Atur Plotting". Empat ubin: Kesehatan Pra-Trip dan jamnya, Jumlah Insiden, Status MCU, Tanggal Bergabung. Lalu keempat tab.
  - Tab Performa & Keamanan tanpa jumlah, berisi "Belum ada data performa untuk driver ini."
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah daftar dan detail driver dengan gaya baru`

---

### Task 4: Formulir, plotting, dan verifikasi dokumen

**Files:**
- Create: `assets/admin/driver-form.js`
- Modify: `admin-driver.html` (diganti), `assets/admin/driver-page.js`, `tests/other-pages.mjs`
- Test: `tests/ui/driver-form.test.mjs`

**Interfaces:**
- Produces: `DriverForm.openAdd()`, `openEdit(id)`, `openPlot(id)`, `openQueue()`, `onSaved(fn)`.

- [ ] **Step 1: Tulis uji**

```js
await next(p); assert.deepEqual(await error(p), ['Lengkapi Nama Lengkap, Username, Password (min. 8 karakter), dan Tanggal Bergabung.']);
await fill(p, { name: 'Rudi & <b>', username: 'rudi', password: 'rahasia-uji', join: '2026-11-01' }); await next(p);
await next(p); assert.deepEqual(await error(p), ['Nomor Telepon wajib diisi.']);
await fill(p, { phone: '0811' }); await next(p);
await p.click(`${D} button`, 'Simpan Driver');
assert.deepEqual(await error(p), ['Lengkapi Nomor SIM dan Masa Berlaku pada seluruh entri SIM.']);
```

Ditambah: label, pilihan, keterangan, dan nilai awal ketiga langkah sama dengan fixture; tiga SIM ditambah lalu yang tengah dihapus, dan dua sisanya tetap berisi nilainya sendiri setelah pindah langkah; SIM terakhir tidak bisa dihapus; mengedit tidak meminta password dan menampilkan hasilnya di detail yang sama; kalimat kecocokan plotting sama dengan fixture untuk setiap armada dan berganti tanpa mengubah tinggi dialog; plotting tersimpan di daftar dan detail; Setujui dan Tolak menampilkan "Disetujui" dan "Ditolak", bertahan saat dialog dibuka lagi, dan angka tombolnya berkurang; Esc dengan isian yang sudah diubah mengikuti perilaku formulir mobil dinas.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/driver-form.test.mjs`
- [ ] **Step 3: Implementasikan** dengan `NexaForm.steps`. Setiap SIM satu baris berisi Tipe, Nomor, Masa Berlaku, dan ikon hapus. Teks dan pemberitahuan disalin dari halaman lama. "Upload" foto tetap mengisi foto contoh.
- [ ] **Step 4: Jalankan, pastikan lulus,** lalu ganti halaman lama, tambahkan ke `NEW_PAGES`, dan arahkan kedua uji driver ke `admin-driver.html`
- [ ] **Step 5: Commit** — `feat: pakai gaya baru di data driver`

---

### Task 5: Alihkan Template Checklist ke Manager

**Files:**
- Modify: `admin-templates.html`
- Test: `tests/ui/redirects.test.mjs`

- [ ] **Step 1: Tulis uji pengalih**

```js
const REDIRECTS = { 'admin-fleet-type.html': 'admin-fleet.html', 'admin-maintenance.html': 'admin-repair.html',
  'admin-sale-suggestions.html': 'admin-mutation.html#saran', 'admin-templates.html': 'manager-template.html' };
for (const [from, to] of Object.entries(REDIRECTS)) {
  const p = await b.open(from);
  await p.until((end) => location.href.endsWith('/' + end), to);
}
```

- [ ] **Step 2: Jalankan, pastikan hanya baris keempat gagal** — `node --test tests/ui/redirects.test.mjs`
- [ ] **Step 3: Ganti isi `admin-templates.html`** dengan bentuk yang sama seperti `admin-sale-suggestions.html`. Tulisannya: "Template Checklist sekarang ada di [Manager](manager-template.html)."
- [ ] **Step 4: Jalankan, pastikan lulus.** Coba juga di `manager-template.html`: tambah item, ubah kritis, hapus, salin ke Motor, simpan. Berkasnya tidak diubah.
- [ ] **Step 5: Commit** — `feat: alihkan template checklist admin ke manager`

---

### Task 6: Hitungan dashboard

**Files:**
- Create: `assets/admin/dashboard-data.js`
- Test: `tests/unit/dashboard-data.test.js`

**Interfaces:**
- Consumes: `FleetData.vehicles/docs`, `DriverData`, `MaintData.active/status`, `SaleFlow.state`.
- Produces: `DashboardData.read(sources = {}): { title, stats, readiness, actions, due, drivers, driverNote }`. `sources` boleh mengganti `{ fleet, driver, maint, sale }` untuk uji.
  - `stats: [{ label, value, unit, note, icon, href }]`, `readiness: [{ key, count, percent, note }]`, `actions: [{ label, sub, count, icon, tone, href }]`, `due: [{ plate, model, status, tone, note, date }]`, `drivers: [{ id, name, status, tone, sim, mcu }]`.

- [ ] **Step 1: Tulis uji**

```js
const d = DashboardData.read();
assert.equal(d.title, '3 kendaraan tidak siap');
assert.deepEqual(d.stats.map((s) => [s.label, s.value, s.unit, s.note]), [
  ['Total mobil dinas', 16, 'unit aktif', '14 Pool (GPS) · 2 Melekat'],
  ['Armada tidak siap jalan', 3, 'unit diblokir', '+ 2 belum dinilai hari ini'],
  ['Dokumen perlu perhatian', 4, 'dokumen', '1 kedaluwarsa · 3 habis ≤60 hari'],
  ['Servis jatuh tempo', 2, 'jadwal', '1 terlambat · 1 dalam ≤30 hari']]);
assert.deepEqual(d.readiness.map((r) => [r.count, r.percent]), [[5, 31], [6, 38], [3, 19], [2, 13]]);  // Siap, Ada catatan, Tidak siap, Belum dinilai
assert.deepEqual(d.actions.map((a) => a.count), [3, 1, 2, 3, 2, 1, 2]);
assert.equal(d.actions[1].sub, 'KIR B 1190 HJK habis 18 Nov 2026');
assert.deepEqual(d.due.map((x) => [x.plate, x.status]), [['B 6602 TRE', 'Terlambat'], ['B 1190 HJK', 'Kedaluwarsa'], ['B 8812 FAD', '9 hari'],
  ['B 4470 UVW', '21 hari'], ['B 3307 KLM', '38 hari'], ['B 1234 XY', '45 hari']]);
assert.deepEqual(d.drivers.map((x) => [x.id, x.status]), [['DRV-004', 'Tidak siap'], ['DRV-002', 'Verifikasi'], ['DRV-003', '20 hari'], ['DRV-001', 'Lengkap'], ['DRV-005', 'Lengkap']]);
assert.equal(d.driverNote, '3 driver aktif · 2 siap bertugas');
```

Ditambah, dengan `sources` pengganti: tanpa yang tidak siap, judulnya berturut-turut "2 kendaraan belum dinilai", "6 kendaraan ada catatan", lalu "Semua kendaraan siap"; tanpa kendaraan sama sekali judulnya "Belum ada kendaraan" dan semua persentase 0; tindak lanjut berjumlah 0 turun ke bawah tanpa mengubah urutan lainnya.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/unit/dashboard-data.test.js`
- [ ] **Step 3: Implementasikan** dengan aturan berikut:

| Isi | Aturan |
|---|---|
| Urutan tindak lanjut | Kendaraan Diblokir, Dokumen Kedaluwarsa, Perbaikan Menunggu Approval Admin, Verifikasi Dokumen Driver, Servis Berkala Menunggu Accept Admin, Saran Auditor Menunggu Diajukan, Mutasi Menunggu Persetujuan Executive |
| Keterangan tindak lanjut | Dua plat pertama lalu "dan N lainnya", memakai pola `list()` di halaman lama; kata tetapnya disalin dari sana |
| Perbaikan dan servis | Yang berstatus Menunggu Approval atau Menunggu Verifikasi |
| Jatuh tempo | Dokumen yang bukan `LENGKAP`, ditambah dua jadwal servis tetap dari halaman lama: B 6602 TRE (3 Nov 2026, terlambat 23 hari) dan B 8812 FAD (4 Des 2026, 62.000 km). Urut tanggal |
| Status driver | SIM atau MCU habis: "Tidak siap", atau "Verifikasi" kalau perpanjangannya sudah diunggah. Paling dekat ≤60 hari: "N hari". Selain itu "Lengkap" |
| Ringkasan driver | Aktif: Status Akun `Active`. Siap bertugas: berstatus "Lengkap" |

- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: hitung isi dashboard admin dari data halaman`

---

### Task 7: Halaman dashboard

**Files:**
- Create: `assets/admin/dashboard-page.js`, `assets/admin/dashboard.css`
- Modify: `admin.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/ui/dashboard.test.mjs`

```
3 kendaraan tidak siap
Kondisi armada dan pekerjaan yang menunggu

[16 mobil dinas] [3 tidak siap] [4 dokumen] [2 servis]

┌ Tindak Lanjut Admin ───────────┐ ┌ Kondisi & Administrasi Armada ┐
│ Kendaraan Diblokir           3 │ │  donat 16   Siap            5 │
│ Dokumen Kedaluwarsa          1 │ │             Ada catatan     6 │
│ Perbaikan Menunggu Approval  2 │ │             Tidak siap      3 │
│ Lihat 4 lainnya                │ │             Belum dinilai   2 │
└────────────────────────────────┘ └───────────────────────────────┘
┌ Jatuh Tempo Dokumen & Servis 6 │ Kondisi & Administrasi Pengemudi 5 ┐
│ tabel                                                               │
└─────────────────────────────────────────────────────────────────────┘
```

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await text(p, 'h1'), ['3 kendaraan tidak siap']);
assert.deepEqual(await text(p, '#ui-crumbs'), ['Admin / Dashboard']);
assert.equal(await count(p, '#dash-actions li'), 3);
await p.click('#dash-more', 'Lihat 4 lainnya');
assert.deepEqual([await count(p, '#dash-actions li'), await text(p, '#dash-more')], [7, ['Tampilkan lebih sedikit']]);
assert.deepEqual(await text(p, '[role=tab]'), ['Jatuh Tempo Dokumen & Servis 6', 'Kondisi & Administrasi Pengemudi 5']);
```

Ditambah: label dan tautan kartu serta ketujuh tindak lanjut sama dengan fixture; tepi kotak segaris (selisih ≤1px) pada 1440px dan 1024px; "Lihat Armada" dan "Lihat Driver" tampil di tabnya masing-masing, begitu juga catatan pengingat dan ringkasan driver; menyorot satu bagian donat atau barisnya menampilkan jumlah dan labelnya di tengah tanpa menggeser apa pun; warna donat berganti mengikuti tema tanpa memuat ulang; Accept di halaman Perbaikan mengurangi angkanya saat dashboard dibuka lagi pada sesi yang sama; saran baru lewat `SaleFlow` langsung mengubah tindak lanjut; ApexCharts tidak dimuat.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/dashboard.test.mjs`
- [ ] **Step 3: Implementasikan di `admin-baru.html`**
  - Kisi empat kolom: tiap kartu angka satu kolom, dua kotak tengah masing-masing dua kolom, kotak bertab selebar halaman. Di 900px ke bawah kartu dua kolom dan sisanya bertumpuk.
  - Donat: empat busur `<circle>` dengan `stroke-dasharray`, warnanya `var(--ok)`, `var(--warn)`, `var(--bad)`, `var(--muted)`; punya `role="img"` dan `aria-label` berisi keempat angka. Tiap baris keterangannya bertitik warna, jumlah, persentase, dan keterangan lama.
  - Tab pertama: Kendaraan, Status, Keterangan, Jatuh Tempo. Tab kedua: Driver, Status, SIM, MCU. Barisnya tidak bisa diklik, sama seperti sekarang.
- [ ] **Step 4: Jalankan, pastikan lulus,** lalu ganti halaman lama, tambahkan `admin.html` ke `NEW_PAGES`, dan hapus `admin-baru.html`
- [ ] **Step 5: Commit** — `feat: pakai gaya baru di dashboard admin`

---

### Task 8: Periksa seluruh tahap 2

**Files:**
- Create: `tests/ui/matrix-driver.test.mjs`
- Modify: `DESIGN.md`
- Delete: `tests/capture-admin.mjs`

- [ ] **Step 1: Tulis dan jalankan uji matriks** untuk dashboard (tertutup dan terbuka), daftar, kartu, detail, ketiga langkah formulir, plotting, dan verifikasi — aturan sama dengan 2A Task 8
- [ ] **Step 2: Lihat gambarnya** dan bandingkan seluruh halaman Admin berdampingan: judul, baris alat, tinggi baris, dan jarak harus sama
- [ ] **Step 3: Telusuri setiap menu Admin** dari sidebar dalam dua tema, dalam keadaan sidebar terbuka dan ciut: menu aktif benar dan tidak ada halaman yang kembali ke gaya lama
- [ ] **Step 4: Hapus alat potret,** karena halaman lama yang dipotretnya sudah tidak ada. Fixture tetap disimpan.
- [ ] **Step 5: Perbarui `DESIGN.md`** — seluruh peran Admin sudah bergaya baru; tambahkan susunan dashboard dan donat
- [ ] **Step 6: Pastikan peran lain tidak tersentuh** — perintah `git diff --name-only` yang sama dengan 2A Task 8 Step 4 → kosong
- [ ] **Step 7: Jalankan perintah uji lengkap** → semua lulus
- [ ] **Step 8: Commit** — `docs: catat tahap 2 di panduan`

## Yang tidak ikut dikerjakan

- **Unit Kerja tetap 42 armada dan 48 driver,** karena angkanya diisi lewat formulir halaman itu. Dashboard menampilkan 16 mobil, jadi keduanya tidak sama.
- **Tanggal servis B 6602 TRE** di data demo tidak cocok dengan keterangannya: 3 Nov 2026 berjarak 22 hari, tetapi ditulis 23. Dibiarkan apa adanya.
- **Bagian 6 `DESIGN.md`** melarang label "Sehat" dan tombol persetujuan di Admin, padahal halaman yang sekarang memakai keduanya. Aturannya perlu diputuskan user, bukan diubah diam-diam.
