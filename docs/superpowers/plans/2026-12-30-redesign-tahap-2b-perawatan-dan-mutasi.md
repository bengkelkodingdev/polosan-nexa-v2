# Redesign Tahap 2B: Perbaikan, Servis, Riwayat, dan Mutasi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Empat halaman persetujuan Admin tampil dengan gaya baru, dan alur Accept, Reject, serta pengajuan ke Executive tetap bekerja sama persis.

**Architecture:** Data dan perpindahan status perawatan dipisah dari `assets/maintenance-shared.js` ke satu berkas tanpa DOM; Perbaikan, Servis, dan Riwayat memakai satu halaman detail yang sama. Mutasi memakai `SaleFlow` apa adanya. Semua daftar, detail, dan dialog memakai komponen dari rencana 2A.

**Tech Stack:** HTML, CSS variables, JavaScript tanpa build, Lucide lokal, Node 22 (`node --test`), Edge atau Chrome headless.

**Spec:** `docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md`. Prasyarat: [rencana 2A](2026-12-30-redesign-tahap-2a-komponen-daftar-dan-master-data.md) selesai.

## Global Constraints

Semua butir "Global Constraints" di rencana 2A berlaku di sini. Tambahan:

- `assets/sale-flow.js` **tidak diubah**, karena dipakai Auditor dan Executive.
- Kunci dan bentuk data tersimpan tetap: `sessionStorage['nexa_maint_items_v4']` dan `localStorage['nexa_sale_flow_v1']`.
- Label kesiapan disingkat lewat `NexaStatus` (`Tidak siap`, `Ada catatan`, `Siap`). Status alur kerja tidak berganti istilah: `Menunggu Approval`, `Menunggu Verifikasi`, `Ditolak`, `Menunggu`, `Disetujui`.
- Tulisan tombol Accept, Reject, Approve, dan pemberitahuannya sama dengan halaman lama.

## Keputusan

**Dari user (30/12/2026):** kartu angka di atas tabel tetap ada.

**Akibat dari aturan yang sudah final, mohon disadari:** tombol Accept, Reject, dan Selesai Eksekusi sekarang ada di setiap baris. Karena tiap baris hanya punya satu panah, ketiganya pindah ke halaman detail. Menyetujui jadi butuh satu klik lebih banyak, tetapi selalu sesudah melihat bukti.

**Usulanku, mohon dicek saat meninjau:**

1. **Judul detail memakai kode** (PRB-031, MUT-007, SAR-005), karena satu kendaraan bisa punya beberapa pengajuan. Plat dan model tampil di kotak pertama.
2. **Masalah di tabel disingkat lima kata;** kalimat lengkapnya di detail dan tetap bisa dicari.
3. **Alasan saran di tabel** menampilkan yang pertama ditambah jumlah sisanya, misalnya "Kilometer tinggi +2", seperti driver "+1" di Data Mobil Dinas.
4. **Dua isian tujuan di formulir pengajuan** berganti di tempat yang sama saat Jenis diubah, jadi dialognya tidak melompat.

## Ke mana isi lama berpindah

**Perbaikan** (`admin-repair.html`) dan **Servis Berkala** (`admin-service.html`)

| Sekarang | Nanti |
|---|---|
| Kartu Menunggu Approval, Tidak Siap Jalan, Siap Dengan Catatan, Menunggu Verifikasi | Empat kartu angka; dua yang tengah berlabel "Tidak siap" dan "Ada catatan" |
| Cari, filter Status; Servis juga filter Jenis Servis | Baris alat |
| Nama Armada | Kolom **Kendaraan**: plat, merek dan model di bawahnya |
| Status | Kolom **Status** |
| Masalah / Jenis Servis dan bengkel | Kolom **Masalah** (lima kata) / **Jenis Servis**, bengkel di bawahnya |
| Pengaju (di bawah Masalah) / Tanggal Servis | Kolom **Sumber Pengajuan** / **Tanggal Servis** |
| Biaya / Servis Berikutnya (Km) | Kolom paling kanan |
| Kode, Tipe Armada, tanda "Check Service" | Halaman detail |
| Accept, Reject, Selesai Eksekusi | Halaman detail |
| Jendela Detail: judul, alur 4 langkah, catatan penolakan, 7 data, hasil Check Service, nota, foto, Unduh | Halaman detail |
| Jendela Tolak: kesiapan dan alasan | Dialog |
| Jendela perbesar foto dan Unduh | Dialog |

**Riwayat Perawatan** (`admin-maintenance-history.html`)

| Sekarang | Nanti |
|---|---|
| Kartu Riwayat Perbaikan, Riwayat Servis, Total Biaya Selesai | Tiga kartu angka |
| Tab Riwayat Perbaikan (2), Riwayat Servis (2) | Tab bergaris bawah; Servis beralamat `#servis` |
| Satu pencarian untuk kedua tab | Sama |
| Perbaikan: Nama Armada, Masalah dan bengkel, Tanggal, Bukti, Biaya | Kendaraan, Masalah, Tanggal, Bukti, Biaya |
| Servis: Nama Armada, Jenis Servis dan bengkel, Tanggal, Servis Berikutnya, Biaya | Lima kolom yang sama |
| Servis: Bukti | Halaman detail |
| Tombol Detail | Panah |

**Mutasi & Penghapusan** (`admin-mutation.html`)

| Sekarang | Nanti |
|---|---|
| Kartu Saran perlu ditinjau, Menunggu Executive, Mutasi Unit, Penarikan & Pelepasan | Empat kartu angka |
| Tab Pengajuan 7, Saran Auditor 1 | Tab bergaris bawah; `#saran` tetap berlaku |
| Pengajuan: Mobil Dinas, Status, Jenis dan tanda Saran Auditor, Dari → Ke, Tanggal | Lima kolom dalam urutan itu |
| Pengajuan: Alasan | Halaman detail; tetap bisa dicari |
| Filter Jenis, Status, Sumber | Tiga dropdown |
| Menu baris Detail, Batalkan | Panah; Batalkan di detail selama masih Menunggu |
| Saran: Kendaraan, Status, Alasan, Auditor dan tanggal, Dasar | Lima kolom dalam urutan itu |
| Tombol Tinjau / Lihat | Panah |
| Jendela Detail pengajuan dan saran | Dua halaman detail |
| Tolak Saran, Buat Pengajuan | Kepala halaman detail saran |
| Formulir pengajuan, juga versi dari saran | Dialog yang sama |
| "Saran yang sudah diajukan pindah ke tab Pengajuan.", Setel ulang contoh | Di bawah tabel Saran |

## Review Focus

1. **Data dari halaman lama masih tersimpan di browser** saat halaman baru dibuka: terbaca apa adanya, tidak kembali ke data contoh. → Task 2
2. **Accept terakhir dari halaman detail:** pekerjaannya pindah ke Riwayat, jadi halaman kembali ke daftar dengan pemberitahuan, bukan detail kosong. → Task 3
3. **Saran yang sedang dibuka diproses dari tab browser lain:** detail kembali ke daftar, dan formulir yang telanjur terbuka menampilkan "Saran ini sudah diproses." → Task 7
4. **Alasan penolakan hanya berisi spasi:** ditolak, dan tidak ada status yang berubah. → Task 2 dan 7
5. **Pencarian atau filter tanpa hasil di satu tab** tidak mengubah kartu angka atau tab lainnya. → Task 5 dan 6

## Struktur berkas

| Berkas | Tanggung jawab |
|---|---|
| `assets/admin/maint-data.js` | Data perawatan, status, langkah, accept, reject, simulasi selesai |
| `assets/admin/maint-detail.js`, `maint.css` | Halaman detail, dialog tolak, dan dialog foto untuk ketiga halaman |
| `assets/admin/repair-page.js`, `service-page.js`, `history-page.js` | Kolom, filter, dan kartu angka tiap halaman |
| `assets/admin/mutation-page.js`, `mutation-form.js` | Pengajuan, saran, formulir, dan penolakan |
| `assets/maintenance-shared.js` | Dihapus di Task 5, setelah tidak ada pemakainya |

---

### Task 1: Potret empat halaman lama

**Files:**
- Modify: `tests/capture-admin.mjs`
- Create: `tests/fixtures/admin-lama/{repair,service,history,mutation,suggestions}.json`

- [ ] **Step 1: Tambahkan keempat halaman ke alat potret.** Selain bentuk dari 2A: `forms` memuat jendela tolak perawatan, formulir pengajuan untuk **keempat** jenis, formulir dari saran, dan jendela tolak saran. `rows` memakai kode sebagai kunci (`PRB-031`, `MUT-007`, `SAR-005`).

Run: `node tests/capture-admin.mjs repair service history mutation suggestions` → `repair 3, service 3, history 4, mutation 7, suggestions 2 baris ditulis`

- [ ] **Step 2: Commit** — `test: potret halaman perawatan dan mutasi lama`

---

### Task 2: Data perawatan

**Files:**
- Create: `assets/admin/maint-data.js`
- Modify: `assets/ui/status.js`
- Test: `tests/unit/maint-data.test.js`, `tests/unit/status.test.js`

**Interfaces:**
- Produces `MaintData`: `all()`, `get(id)`, `active(kind)`, `done(kind)`, `model(item)`, `status(item): string`, `steps(item): [{ label, state: 'done' | 'now' | 'todo' }]`, `checks(item): [{ label, value }] | null`, `accept(id)`, `finish(id)`, `reject(id, { readiness, reason })` — ketiganya `→ { ok, message | error }`. `SERVICE_TYPES`, `STATUSES`, `READINESS`. `kind` adalah `'repair' | 'service'`.
- Produces: `NexaStatus.flow(value)` — `Menunggu Approval`, `Menunggu Verifikasi`, `Menunggu` warn; `Ditolak` bad; `Disetujui` ok; nilai kesiapan kendaraan diteruskan ke `NexaStatus.vehicle`. `NexaStatus.check` mengenal `Lulus` (none) dan `Tidak Lulus` (bad).

- [ ] **Step 1: Tulis uji** (tiap uji memuat ulang modulnya lewat `require.cache`)

```js
assert.deepEqual(M.active('repair').map((i) => [i.id, M.status(i)]),
  [['PRB-031', 'Menunggu Verifikasi'], ['PRB-030', 'Menunggu Approval'], ['PRB-029', 'Siap Dengan Catatan']]);
assert.equal(M.accept('PRB-030').message, 'PRB-030 di-Approve Admin · Diteruskan ke Eksekusi Manager.');
assert.equal(M.status(M.get('PRB-030')), 'Tidak Siap Jalan');
assert.deepEqual(M.steps(M.get('PRB-030')).map((s) => s.state), ['done', 'done', 'now', 'todo']);
M.finish('PRB-030'); M.accept('PRB-030');
assert.deepEqual([M.status(M.get('PRB-030')), M.done('repair').length], ['Siap Jalan', 3]);
M.reject('PRB-031', { readiness: 'Siap Dengan Catatan', reason: 'Nota belum sesuai' });
assert.deepEqual([M.get('PRB-031').stage, M.status(M.get('PRB-031')), M.get('PRB-031').rejectNote], ['executing', 'Siap Dengan Catatan', 'Nota belum sesuai']);
M.reject('SRV-040', { readiness: 'Tidak Siap Jalan', reason: 'Tunda' }); assert.equal(M.status(M.get('SRV-040')), 'Ditolak');
assert.equal(M.reject('SRV-041', { readiness: 'Tidak Siap Jalan', reason: '   ' }).ok, false);
assert.equal(M.get('SRV-041').stage, 'verify');
```

Ditambah: isi `sessionStorage['nexa_maint_items_v4']` yang ditulis halaman lama terbaca apa adanya, dan setiap perubahan ditulis kembali dengan bentuk yang sama; isi rusak atau penyimpanan diblokir memakai data contoh tanpa error; `NexaStatus.flow('Tidak Siap Jalan').label === 'Tidak siap'`.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/unit/maint-data.test.js tests/unit/status.test.js`
- [ ] **Step 3: Implementasikan** — data, aturan perpindahan, dan tulisan pemberitahuan disalin dari `assets/maintenance-shared.js`, yang belum dihapus
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: pisahkan data dan alur perawatan`

---

### Task 3: Halaman detail perawatan dan halaman Perbaikan

**Files:**
- Create: `assets/admin/maint-detail.js`, `assets/admin/maint.css`, `assets/admin/repair-page.js`
- Modify: `admin-repair.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/ui/repair.test.mjs`

**Interfaces:**
- Produces: `MaintDetail.detail(item)` untuk `config.detail`, dan `MaintDetail.onAct(act, id, page)` untuk `config.onAct`. `RepairPage = { start, show }`.

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.stats(p), [['Menunggu Approval', '1'], ['Tidak siap', '0'], ['Ada catatan', '1'], ['Menunggu Verifikasi', '1']]);
assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Masalah', 'Sumber Pengajuan', 'Biaya', 'Detail']);
assert.match((await text(p, P.row('PRB-031')))[0], /^B 7720 SDA Mercedes-Benz OH 1626 Menunggu Verifikasi Rem utama gagal uji pra-trip…/);
assert.equal(await count(p, '#repair-rows .checkbox'), 0);                       // tidak ada yang bisa dihapus di sini
for (const [id, texts] of Object.entries(old('repair').rows)) assert.deepEqual(missing(texts, await P.all(p, id), MAP), []);
```

`MAP` hanya berisi `{ 'Tidak Siap Jalan': 'Tidak siap', 'Siap Dengan Catatan': 'Ada catatan', 'Siap Jalan': 'Siap' }`.

Ditambah, lewat tetikus sungguhan: di `#PRB-030` "Approve → Eksekusi Manager" mengubah status menjadi "Tidak siap" dan langkah ketiga menjadi yang aktif, tetap di halaman detail; "Simulasi Manager Selesai" menjadikannya Menunggu Verifikasi; "Accept → Selesai & Siap Jalan" kembali ke daftar, barisnya hilang, dan pemberitahuannya sama dengan halaman lama; tombol yang tampil di tiap tahap sama dengan halaman lama; Reject tanpa alasan tidak menutup dialog; Reject dengan alasan menampilkan "Catatan Penolakan / Revisi Admin"; foto dan nota terbuka di dialog dengan tautan Unduh bernama `nota-PRB-031.svg`; kode yang sudah selesai (`#PRB-028`) menampilkan daftar.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/repair.test.mjs`
- [ ] **Step 3: Implementasikan di `admin-repair-baru.html`**
  - Judul "Perbaikan", subjudul "Permintaan dari Manager yang menunggu tindak lanjut". Pesan kosong: "Tidak ada permintaan perbaikan aktif."
  - Kepala detail: kode, lalu tombol menurut tahapnya dengan tulisan dari jendela lama. Accept atau Approve menjadi tombol utama, Reject memakai `btn-danger-quiet`.
  - Kisi empat kolom. Baris pertama: kotak **Status** (tiga kolom) berisi status, masalah lengkap, "Kesiapan: …", catatan penolakan, dan ketujuh data; kotak **Pelacakan Alur Perawatan** (satu kolom) berisi empat langkah menurun, ditambah keterangan "Sedang Dieksekusi Manager Operasional" saat tahap itu. Baris kedua: **Foto Nota / Invoice Bengkel** (satu kolom), **Foto Pengerjaan / Bukti Kondisi** (dua atau tiga kolom), dan **Hasil Check Service (Dari Manager)** (satu kolom, hanya untuk servis yang memilikinya).
  - Langkah yang selesai bertanda centang, yang aktif memakai `aria-current="step"`.
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Ganti halaman lama,** tambahkan ke `NEW_PAGES`, dan pastikan pengalih `admin-maintenance.html` sampai di `admin-repair.html`
- [ ] **Step 6: Commit** — `feat: pakai gaya baru di halaman perbaikan`

---

### Task 4: Halaman Servis Berkala

**Files:**
- Create: `assets/admin/service-page.js`
- Modify: `admin-service.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/ui/service.test.mjs`

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.stats(p), [['Menunggu Approval', '1'], ['Tidak siap', '1'], ['Ada catatan', '0'], ['Menunggu Verifikasi', '1']]);
assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Jenis Servis', 'Tanggal Servis', 'Servis Berikutnya (Km)', 'Detail']);
await P.pick(p, 'type', 'Ganti Ban'); assert.deepEqual(await P.names(p), ['B 6602 TRE']);
```

Ditambah: isi ketiga servis tidak ada yang hilang dari fixture; detail SRV-040 menampilkan "4/5 Lulus" dan "Kondisi Ban Tidak Lulus" berwarna merah; Jenis dan Status menyaring bersamaan; tanpa hasil tampil "Tidak ada jadwal atau pengajuan servis aktif." dan kartu angkanya tetap.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/service.test.mjs`
- [ ] **Step 3: Implementasikan** — judul "Servis Berkala", subjudul "Jadwal dan pengajuan perawatan dari Manager". Detailnya memakai `MaintDetail`; data ketujuh adalah "Servis Berikutnya" (km dan tanggal).
- [ ] **Step 4: Jalankan, pastikan lulus,** lalu ganti halaman lama dan tambahkan ke `NEW_PAGES`
- [ ] **Step 5: Commit** — `feat: pakai gaya baru di halaman servis berkala`

---

### Task 5: Halaman Riwayat Perawatan

**Files:**
- Create: `assets/admin/history-page.js`
- Modify: `admin-maintenance-history.html` (diganti), `tests/other-pages.mjs`
- Delete: `assets/maintenance-shared.js`
- Test: `tests/ui/history.test.mjs`

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.stats(p), [['Riwayat Perbaikan', '2'], ['Riwayat Servis', '2'], ['Total Biaya Selesai', 'Rp 11.780.000']]);
assert.deepEqual(await text(p, '[role=tab]'), ['Riwayat Perbaikan 2', 'Riwayat Servis 2']);
assert.deepEqual(await P.heads(p), ['Kendaraan', 'Masalah', 'Tanggal', 'Bukti', 'Biaya', 'Detail']);
await P.search(p, '9014'); await p.click('[role=tab]', 'Riwayat Servis 2');      // satu pencarian untuk kedua tab
assert.deepEqual([await P.names(p), await p.eval(() => location.hash)], [['B 9014 PQR'], '#servis']);
```

Ditambah: isi keempat riwayat tidak ada yang hilang dari fixture; pekerjaan yang baru di-Accept di halaman Perbaikan muncul di sini pada sesi browser yang sama dan menambah Total Biaya; detail tidak punya tombol Accept atau Reject; kembali dari detail servis menuju tab Servis; tautan "Buka Riwayat Perawatan" dari detail mobil dinas tetap sampai.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/history.test.mjs`
- [ ] **Step 3: Implementasikan** — judul "Riwayat Perawatan", subjudul "Perbaikan dan servis yang sudah selesai"
- [ ] **Step 4: Jalankan, pastikan lulus,** lalu ganti halaman lama dan tambahkan ke `NEW_PAGES`
- [ ] **Step 5: Hapus `assets/maintenance-shared.js`** setelah `grep -rl 'maintenance-shared\|NexaMaint' --include=*.html --include=*.js . --exclude-dir=.claude` tidak menemukan pemakai. Jalankan `tests/ui/other-pages.test.mjs` → lulus
- [ ] **Step 6: Commit** — `feat: pakai gaya baru di riwayat perawatan`

---

### Task 6: Mutasi, tab Pengajuan

**Files:**
- Create: `assets/admin/mutation-page.js`, `assets/admin/mutation-form.js`, `admin-mutation-baru.html`
- Test: `tests/ui/mutation.test.mjs`

**Interfaces:**
- Consumes: `SaleFlow.state/addRequest/cancelRequest/forward/rejectByAdmin/reset/subscribe/counts`, `SaleFlow.REASONS`, `SUG_TYPES`, `reasonText`.
- Produces: `MutationForm.openAdd()`, `openFrom(suggestionId)`, `openReject(suggestionId)`. `MutationPage = { start, show, view }`. Id baris: `MUT-007` dan `SAR-005`.

- [ ] **Step 1: Tulis uji**

```js
assert.deepEqual(await P.stats(p), [['Saran perlu ditinjau', '1'], ['Menunggu Executive', '2'], ['Mutasi Unit', '2'], ['Penarikan & Pelepasan', '5']]);
assert.deepEqual(await text(p, '[role=tab]'), ['Pengajuan 7', 'Saran Auditor 1']);
assert.deepEqual(await P.heads(p), ['Mobil Dinas', 'Status', 'Jenis', 'Dari → Ke', 'Tanggal', 'Detail']);
await P.pick(p, 'source', 'Dari Saran Auditor'); assert.equal((await P.names(p)).length, 3);
await P.pick(p, 'source', 'Semua Sumber'); await P.search(p, 'kilometer tinggi');
assert.deepEqual(await P.names(p), ['B 1234 XY', 'B 5108 GTA']);                 // ada di alasan, yang tidak lagi tampil di tabel
```

Ditambah: isi ketujuh pengajuan tidak ada yang hilang dari fixture; Batalkan hanya ada di detail yang berstatus Menunggu, konfirmasinya "Batalkan Pengajuan?" dengan isi lama, dan membatalkan MUT-007 mengembalikan SAR-004 ke tab Saran; formulir untuk keempat jenis menampilkan label dan pilihan yang sama dengan fixture; mengganti Jenis tidak mengubah tinggi dialog; "Ke Unit Kerja" tidak memuat unit asal; unit asal terisi dari kendaraan; Alasan wajib; mengirim menambah baris di atas dengan status Menunggu dan pemberitahuan "Pengajuan dikirim ke Executive"; saringan tanpa hasil tidak mengubah kartu angka maupun tab Saran.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/mutation.test.mjs`
- [ ] **Step 3: Implementasikan di `admin-mutation-baru.html`**
  - Judul "Mutasi & Penghapusan", subjudul "Perpindahan dan pelepasan aset mobil dinas", tombol utama "Ajukan Mutasi".
  - Detail pengajuan: kotak **Status Persetujuan** (dua kolom kisi; selebar halaman kalau bukan dari saran) berisi status, plat dan model, Jenis Pengajuan, Tanggal Efektif, Perubahan, Approver, Sumber, Alasan Pengajuan, dan Catatan Executive kalau ada. Kotak **Saran Auditor SAR-…** (dua kolom kisi) berisi Dasar saat saran dikirim, Alasan Auditor, Catatan Auditor, dan Catatan Admin.
  - Daftar kendaraan di formulir berasal dari `FleetMaster` dengan kategori dan pemegang lama. Keterangan tentang Executive tetap ada di bawah isian.
- [ ] **Step 4: Jalankan, pastikan lulus**
- [ ] **Step 5: Commit** — `feat: tambah daftar pengajuan mutasi dengan gaya baru`

---

### Task 7: Mutasi, tab Saran Auditor

**Files:**
- Modify: `assets/admin/mutation-page.js`, `mutation-form.js`, `admin-mutation.html` (diganti), `tests/other-pages.mjs`
- Test: `tests/ui/suggestions.test.mjs`

- [ ] **Step 1: Tulis uji** (dibuka lewat `#saran`)

```js
assert.deepEqual(await P.heads(p), ['Kendaraan', 'Status', 'Alasan', 'Auditor', 'Dasar', 'Detail']);
assert.match((await text(p, P.row('SAR-005')))[0], /^B 4470 UVW Hino RK8 Menunggu Kilometer tinggi \+2 Auditor Internal 28 Nov 2026 132\.400 km · 7 th · 6× servis/);
assert.deepEqual(await P.names(p), ['B 4470 UVW', 'B 5521 NNO']);
```

Ditambah: isi kedua saran tidak ada yang hilang dari fixture; "Buat Pengajuan" membuka formulir berjudul "Ajukan dari Saran Auditor" dengan kendaraan terkunci, hanya dua jenis, tujuan "Lelang aset", alasan terisi, dan Catatan Admin; mengirimnya berpindah ke tab Pengajuan dengan pemberitahuan "Diajukan ke Executive sebagai MUT-008", dan lencana menu hilang; "Tolak Saran" dengan alasan kosong atau spasi menampilkan "Alasan penolakan wajib diisi."; saran yang sudah ditolak tidak punya tombol; saat `localStorage` diubah tab lain, detail yang terbuka kembali ke daftar dan formulir yang terbuka menampilkan "Saran ini sudah diproses." saat dikirim; "Setel ulang contoh" mengembalikan data; hitungan tab hilang kalau 0; `admin-sale-suggestions.html` sampai di `#saran`.

- [ ] **Step 2: Jalankan, pastikan gagal** — `node --test tests/ui/suggestions.test.mjs`
- [ ] **Step 3: Implementasikan.** Detail saran: kepala berisi kode, "Tolak Saran", dan "Buat Pengajuan"; dua kotak selebar dua kolom dengan isi `sugBlocks` lama. Kalau baris yang terbuka sudah bukan saran aktif, `NexaDataPage.refresh()` membawanya ke daftar.
- [ ] **Step 4: Jalankan, pastikan lulus,** lalu ganti halaman lama, tambahkan ke `NEW_PAGES`, dan arahkan kedua uji mutasi ke `admin-mutation.html`
- [ ] **Step 5: Coba alurnya lintas peran** — kirim saran di `auditor-vehicle.html`, ajukan di Mutasi, setujui di `executive-approval.html`, lalu lihat statusnya kembali di Mutasi
- [ ] **Step 6: Commit** — `feat: pakai gaya baru di mutasi dan penghapusan`

---

### Task 8: Periksa dan perbarui panduan

**Files:**
- Create: `tests/ui/matrix-perawatan.test.mjs`
- Modify: `DESIGN.md`

- [ ] **Step 1: Tulis dan jalankan uji matriks** untuk daftar, detail di tiap tahap (Menunggu Approval, eksekusi, verifikasi, ditolak, selesai), dialog tolak, dialog foto, formulir pengajuan, dan formulir dari saran — aturan sama dengan 2A Task 8. `noRawColors` untuk berkas baru; gambar nota dan foto contoh di `maint-data.js` dikecualikan.
- [ ] **Step 2: Lihat gambarnya** dan bandingkan dengan halaman 2A
- [ ] **Step 3: Perbarui `DESIGN.md`** — daftar halaman bergaya baru dan `NexaStatus.flow`
- [ ] **Step 4: Pastikan peran lain tidak tersentuh** — perintah `git diff --name-only` yang sama dengan 2A Task 8 Step 4 → kosong
- [ ] **Step 5: Jalankan perintah uji lengkap** → semua lulus
- [ ] **Step 6: Commit** — `docs: catat halaman perawatan dan mutasi di panduan`
