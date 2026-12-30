# FleetTrack Nexa v2 — Design System & UI Guide (HTML Prototype)

> **Versi Prototipe:** Murni **HTML5 + Tailwind CSS (CDN) + Lucide Icons**.  
> **Tanpa TSX / React / Next.js / Bundler.** Siap pakai dan disesuaikan langsung dengan dokumen arsitektur:  
> [Konsep v2 - Monitoring Mobil Dinas & Safety](../../Obsidian%20Vault/FleetTrack/07%20-%20Roadmap%20&%20Planning/Konsep%20v2%20-%20Monitoring%20Mobil%20Dinas%20&%20Safety.md).

---

## 1. Ringkasan & Arsitektur Teknis

* **Domain Produk:** Sistem Monitoring Mobil Dinas & Safety (Bus, Hiace, Mobil Operasional) berbasis kesiapan operasional 4-level dan *three lines of defense*.
* **Tech Stack Prototipe:**
  * **HTML5:** Struktur semantik standar di setiap file `.html`.
  * **Tailwind CSS via CDN:** `<script src="https://cdn.tailwindcss.com"></script>` dengan konfigurasi font `Plus Jakarta Sans` dan `JetBrains Mono`.
  * **Lucide Icons via CDN:** `<script src="https://unpkg.com/lucide@latest"></script>` dengan inisialisasi `lucide.createIcons();` di akhir body.
  * **Font Eksternal:** Google Fonts (`Plus Jakarta Sans` 400-800 dan `JetBrains Mono` 400-700).
* **Gaya baru:** halaman yang sudah ditata ulang memakai `assets/ui/` dan tidak memuat CDN Tailwind maupun Lucide (bagian 2).
* **Target Pengguna:** 5 Peran (Super Admin, Admin, Manager, Auditor, Executive) + Alur Driver Lapangan.

---

## 2. Kerangka Halaman (gaya baru)

Rancangan lengkap: [`docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md`](docs/superpowers/specs/2026-12-30-redesign-tampilan-nexa-design.md).

**Seluruh halaman Admin sudah memakai gaya baru:** `admin.html`, `admin-fleet.html`, `admin-driver.html`, `admin-device.html`, `admin-work-units.html`, `admin-users.html`, `admin-repair.html`, `admin-service.html`, `admin-maintenance-history.html`, `admin-mutation.html`. Manager, Auditor, Executive, dan Super Admin masih memakai gaya lama (bagian 7) sampai tahap perannya dikerjakan. Jangan mencampur keduanya dalam satu halaman.

Empat alamat lama hanya meneruskan: `admin-fleet-type.html`, `admin-maintenance.html`, `admin-sale-suggestions.html`, dan `admin-templates.html` (ke `manager-template.html`).

| Berkas | Isi |
|---|---|
| `assets/ui/tokens.css` | Warna kedua tema, huruf, gaya dasar |
| `assets/ui/theme.js` | `NexaTheme`: tema mengikuti perangkat sampai user memilih |
| `assets/ui/status.js` | `NexaStatus`: label dan warna status |
| `assets/ui/controls.js`, `controls.css` | `NexaUI`: ikon, dropdown, tab, pemberitahuan, konfirmasi, dan kelas komponen |
| `assets/ui/shell.js`, `shell.css` | `NexaShell`: sidebar, baris atas, breadcrumb, menu profil |
| `assets/ui/list.js` | `NexaList`: potong halaman, cocokkan pencarian, singkat catatan, tanggal. Tanpa DOM |
| `assets/ui/form.js`, `form.css` | `NexaForm`: dialog formulir, isian, langkah, dan penjaga isian yang belum disimpan |
| `assets/ui/data-page.js`, `data-page.css` | `NexaDataPage`: daftar, tab, kartu angka, pilih, hapus, alamat, dan kerangka halaman detail |
| `assets/ui/tailwind-tokens.js` | Nama warna Tailwind yang menunjuk ke `tokens.css`, untuk halaman yang masih butuh kelas Tailwind |

```html
<head>
  <script src="assets/ui/theme.js"></script> <!-- paling awal, supaya warna tidak berkedip -->
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/ui/tokens.css">
  <link rel="stylesheet" href="assets/ui/controls.css">
  <link rel="stylesheet" href="assets/ui/shell.css">
  <script src="assets/auditor/lucide.min.js"></script>
  <script src="assets/ui/status.js"></script>
  <script src="assets/ui/controls.js"></script> <!-- sebelum shell.js -->
  <script src="assets/ui/shell.js"></script>
</head>
<body>
  <main id="content"></main>
  <script>NexaShell.mount({ role: 'admin', page: 'admin-fleet' });</script>
</body>
```

Halaman data (daftar dan detail) menambah `form.css` dan `data-page.css`, lalu `list.js`, `form.js`, dan `data-page.js` sesudah `shell.js`. Tiap halaman punya satu berkas data tanpa DOM (`assets/admin/<nama>-data.js`) dan satu berkas halaman (`<nama>-page.js`).

* **Sidebar** 264px berupa kotak membulat, bisa diciutkan menjadi 66px. Menu tiap peran ada di `NAV` dalam `shell.js`; saat ini baru Admin.
* **Isi halaman** langsung di atas latar, tanpa kotak dan tanpa header putih.
* **Batas lebar:** 1320px, 1180px, dan 900px (di bawahnya dianggap ponsel, sidebar menjadi laci).

---

## 3. Warna dan Status (gaya baru)

* Pakai variabel (`var(--ink)`, `var(--card)`, `var(--line)`, dan seterusnya). **Jangan menulis kode warna langsung** di halaman, skrip, atau CSS lain. Daftar nilainya ada di `tokens.css`.
* Biru (`--primary`, `--link`) untuk tindakan. Oranye (`--marker`) hanya untuk penanda menu aktif. Merah, kuning, dan hijau hanya untuk status.
* Teks redup di atas `--selected` kurang terbaca di tema gelap; di sana pakai `--ink`.

Label status selalu lewat `NexaStatus`, tidak ditulis sendiri. Nilai di data tidak berubah. Tulisannya tebal dan berwarna, tanpa titik, latar, atau garis tepi.

| Nilai kendaraan | Tampil | Nilai Driver | Tampil |
|---|---|---|---|
| TIDAK SIAP JALAN | Tidak siap | TIDAK SIAP BERTUGAS | Tidak siap |
| SIAP DENGAN CATATAN | Ada catatan | SIAP DENGAN PEMANTAUAN | Dipantau |
| BELUM DINILAI | Belum dinilai | BELUM DEKLARASI | Belum deklarasi |
| SIAP JALAN | Siap | SIAP BERTUGAS | Siap |

```js
NexaStatus.html(NexaStatus.vehicle('SIAP JALAN')); // <span class="status status-ok">Siap</span>
NexaStatus.html(NexaStatus.check('KEDALUWARSA'));  // hasil cek, dokumen, SIM, kesehatan
NexaStatus.html(NexaStatus.account('Suspended'));  // akun pengguna, driver, dan perangkat; tulisannya tetap
NexaStatus.html(NexaStatus.flow('Menunggu Verifikasi')); // alur persetujuan; kesiapan kendaraan ikut disingkat
```

Status alur persetujuan (`Menunggu Approval`, `Menunggu Verifikasi`, `Menunggu`, `Ditolak`, `Disetujui`) tidak berganti istilah.

---

## 4. Huruf dan Ikon (gaya baru)

* **Poppins** 600/700 hanya untuk judul halaman (24px) dan nama di kartu (15px).
* **Plus Jakarta Sans** untuk teks lain dan semua angka, dengan `tabular-nums`. Isi 13px, keterangan 12px. Tidak ada huruf monospace.
* Judul kecil tidak ditulis dengan huruf kapital semua.
* Ikon Lucide lewat `NexaUI.icon('truck')`, 16px (18px di sidebar). Tombol ikon wajib punya `aria-label`.

---

## 5. Komponen (gaya baru)

| Komponen | Cara pakai |
|---|---|
| Tombol | `btn`, `btn btn-primary` (satu per halaman), `btn btn-danger-quiet`, `icon-btn`, `btn-link` |
| Isian | `field`, `checkbox`. Kolom tanggal tetap `<input type="date">` |
| Dropdown | `NexaUI.dropdown(host, { label, options, value, onChange, variant })`. `filter` di baris alat, `field` di formulir. **Tidak ada `<select>` bawaan browser** |
| Tab | `NexaUI.tabs(host, { tabs, active, panel, onChange })`. Untuk pindah isi, bukan untuk menyaring. Jumlah di tab boleh kosong |
| Tabel | `<div class="panel"><table class="table">…`. Angka memakai `num` (rata kanan) |
| Kepala halaman | `page-head` berisi judul dan `page-actions` |
| Baris alat | `toolbar`: pencarian dan filter di kiri, `view-switch` di kanan |
| Nomor halaman | `pager` di bawah tabel |
| Pemberitahuan | `NexaUI.toast('…')` |
| Konfirmasi | `await NexaUI.confirm({ title, body, confirmLabel })` menjawab `true` atau `false` |

* **Tabel data:** kotak centang di kiri, lalu identitas, status, orang, tempat, dan angka di kanan. Klik baris membuka halaman detail.
* **Hapus** selalu lewat konfirmasi yang menyebut apa yang dihapus.
* **Teks dari input user** wajib lewat `NexaUI.esc()` sebelum masuk HTML.

### Halaman data

`NexaDataPage.start(config)` menggambar seluruh halaman. Daftar lengkap isi `config` ada di kepala `data-page.js`.

```js
const { name, props, panel } = NexaDataPage.parts;
const page = NexaDataPage.start({
  key: 'unit', title: 'Unit Kerja', subtitle: '…',              // key menjadi awalan id: #unit-list, #unit-rows, …
  stats: () => [{ label: 'Total Unit Kerja', value: 5 }],        // kartu angka, opsional
  add: { label: 'Tambah', run: openForm },
  noun: 'unit kerja', empty: 'Tidak ada unit kerja yang cocok.',
  rows: UnitData.list, id: (u) => u.id, name: (u) => u.name, texts: (u) => [u.name, u.code],
  filters: [],
  columns: [{ head: 'Nama Pool', html: (u) => name(u.id, u.name, u.code) }],
  remove: { hint, title, body, run, done },                      // tanpa ini tidak ada kotak centang dan Hapus
  detail: (u) => ({ title: u.name, actions: '…', body: panel({ title: 'Unit Kerja', span: 4, body: props([['Kode', u.code]]) }) }),
  onAct: (act, id) => {},                                        // tombol dengan data-act; id berupa teks
});
page.refresh();                                                  // sesudah data berubah
```

* **Kolom** paling banyak lima. `num` rata kanan. `wide: 1` hilang di ponsel, `wide: 2` hilang lebih dulu di ≤1180px. Tautan pertama di baris adalah namanya.
* **Tab** lewat `views`, masing-masing dengan `hash` untuk alamatnya. Saringan dan pilihan tiap tab terpisah; pencarian ikut berpindah hanya dengan `sharedSearch: true`. Keterangan di bawah tabel ditulis di `note` dan tetap tampil saat daftarnya kosong. Tab yang bukan daftar memakai `render(host)`.
* **Kartu angka** hanya label dan angka, tanpa ikon dan tanpa warna status.
* **Detail** memakai kisi empat kolom: `panel` dengan `span` 1–4, `props` untuk pasangan label dan nilai, `tile` di dalam `<dl class="tiles">`.
* **Persetujuan** (Accept, Reject, Batalkan) ada di kepala halaman detail, bukan di baris tabel. Kalau barisnya hilang dari daftar sesudah disetujui, `page.refresh()` kembali ke daftar dengan sendirinya.
* **Potongan lain** di `NexaDataPage.parts`: `avatar(nama)` untuk inisial pengganti foto, dan `table(heads, rows, empty)` untuk tabel yang hanya dibaca. Tabel itu bertumpuk di ponsel.
* Isi `html`, `body`, dan `actions` ditulis sebagai HTML, jadi teks dari user harus sudah lewat `NexaUI.esc()`. `name`, judul, dan breadcrumb di-escape sendiri.

### Dashboard

Contohnya `admin.html`. Hitungannya di `dashboard-data.js` (tanpa DOM), tampilannya di `dashboard-page.js` dan `dashboard.css`.

* **Angka** selalu dihitung dari data halaman lain, supaya cocok saat diklik. Pengecualiannya dua jadwal servis di `SERVICES`, yang belum punya sumber data.
* **Judul** menyebut keadaan terpenting yang masih ada: tidak siap, belum dinilai, ada catatan, lalu "Semua kendaraan siap".
* **Susunan** dalam kisi empat kolom berjarak 16px: empat kartu angka, kotak tindak lanjut di samping kotak kesiapan, lalu satu kotak bertab selebar halaman. Di ≤900px kartunya dua kolom dan sisanya bertumpuk.
* **Tindak lanjut** hanya tiga teratas; sisanya dibuka lewat tombol. Yang jumlahnya 0 turun ke bawah.
* **Kotak ikon** di kartu angka melengkung di satu sudut (`corner`). Bentuk ini tidak dipakai di halaman lain.
* **Donat** digambar dengan SVG: satu `<circle>` per status memakai `stroke-dasharray`, warnanya dari kelas `tone-ok`, `tone-warn`, `tone-bad`, dan `tone-idle`, jadi mengikuti tema tanpa dimuat ulang. Beri `role="img"` dan `aria-label` berisi semua angkanya. Tidak memakai ApexCharts.
* **Titik warna** hanya boleh di keterangan grafik.

### Formulir

```js
const dialog = NexaForm.dialog({
  title: 'Edit Unit Kerja', submit: 'Simpan',                    // sub dan wide opsional
  body: `<div class="form-grid">${NexaForm.field({ name: 'pic', label: 'Penanggung Jawab *', value: u.pic, attrs: 'required' })}
    ${NexaForm.selectHtml('unit', 'Unit Kerja')}</div>`,
  onSubmit(node) { save(NexaForm.value(node, 'pic'), unit.value); page.refresh(); node.close(); },
});
const unit = NexaForm.select(dialog, 'unit', { label: 'Unit Kerja', value, options });
```

* `required`, `min`, dan `type="email"` diperiksa sebelum `onSubmit`, dengan pesan bawaan browser. Kesalahan lain lewat `NexaForm.fail(dialog, 'pesan', 'nama isian')`.
* Formulir panjang memakai `NexaForm.steps(dialog, { steps, saveLabel, valid, onSave })` dengan isi tiap langkah di `[data-panel="1"]` dan seterusnya.
* Tombol foto memakai kelas `photo`; isinya diganti `NexaForm.samplePhoto()` karena prototipe tidak mengunggah berkas.
* Panggil `page.refresh()` sebelum `node.close()` supaya fokus kembali ke tombol asalnya. Back tidak menutup formulir yang sudah diubah.

### Uji

Memakai modul bawaan Node 22 dan Edge atau Chrome yang terpasang, tanpa `npm install`:

```
node --test "tests/unit/*.test.js" "tests/ui/*.test.mjs"
```

---

## 6. Checklist Kepatuhan Konsep v2

Sebelum menyatakan halaman selesai:
* [ ] **Bukan Biner:** Tidak ada badge bertuliskan "Sehat", "Sakit", atau "Driver Lelah".
* [ ] **Hard Fail Visual:** Kendaraan dengan temuan kritis langsung tampil berstatus merah (`Tidak siap` di gaya baru, badge `TIDAK SIAP JALAN` di gaya lama) dan tombol penugasan dinonaktifkan (`disabled cursor-not-allowed`).
* [ ] **Pemisahan Peran:** Halaman Admin **tidak memiliki tombol verifikasi/approval** servis (hanya input + simpan). Tombol verifikasi hanya ada di halaman Manager.
* [ ] **Bebas TSX/Build:** File berekstensi murni `.html` dan dapat langsung dibuka di browser tanpa menjalankan server Node.js.
* [ ] **Inisialisasi Ikon (gaya lama saja):** Script `<script>lucide.createIcons();</script>` berada tepat sebelum tag penutup `</body>`.

---

## 7. Gaya lama

Berlaku hanya untuk halaman yang belum masuk tahapnya: Manager, Auditor, Executive, Super Admin, beranda, dan simulasi Driver. Jangan dipakai untuk halaman baru.

### 7.2 Struktur Dasar Shell Halaman (HTML Boilerplate)

Setiap halaman di `polosan-nexa-v2` mengikuti pola 3 bagian: **Sidebar Navigasi Tetap (`#222845`)**, **Header Sticky Putih (`h-14`)**, dan **Canvas Konten (`bg-[#f5f7fb]`)**.

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nama Halaman - FleetTrack Nexa v2</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://unpkg.com/lucide@latest"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'monospace'],
          }
        }
      }
    }
  </script>
</head>
<body class="bg-[#f5f7fb] text-[#111827] min-h-screen flex antialiased font-sans">

  <!-- Mobile Backdrop -->
  <div id="sidebar-backdrop" class="fixed inset-0 bg-black/50 z-40 lg:hidden hidden transition-opacity duration-300"></div>

  <!-- Sidebar -->
  <aside id="sidebar" class="fixed inset-y-0 left-0 z-50 w-64 bg-[#222845] text-white/85 flex flex-col transition-all duration-300 -translate-x-full lg:translate-x-0 shrink-0">
    <!-- Logo & Navigation Links -->
  </aside>

  <!-- Main Content Wrapper -->
  <div class="flex-1 flex flex-col min-w-0 lg:pl-64 transition-all duration-300">
    <!-- Top Header Sticky -->
    <header class="h-14 bg-white border-b border-[#e4e8f0] sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between">
      <!-- Breadcrumb, Notifications & User Dropdown -->
    </header>

    <!-- Main Content Area -->
    <main class="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
      <!-- Content here -->
    </main>
  </div>

  <script>
    lucide.createIcons();
  </script>
</body>
</html>
```

### 7.3 Sistem Warna (Palet Resmi & Token Kelas)

#### A. Palet Brand & Netral
| Peruntukan | Kode Hex | Kelas Tailwind |
|---|---|---|
| Canvas Background | `#f5f7fb` | `bg-[#f5f7fb]` |
| Card Background | `#ffffff` | `bg-white` |
| Sidebar Background | `#222845` | `bg-[#222845]` |
| Sidebar Active Item | `#2e3660` / Gradien Biru | `bg-blue-600 text-white` atau `bg-[#2e3660]` |
| Border Standard | `#e4e8f0` | `border-[#e4e8f0]` |
| Border Input / Focused | `#d0d6e8` / `#2563eb` | `border-[#d0d6e8] focus:border-[#2563eb]` |
| Text Primary (Utama) | `#111827` | `text-[#111827]` |
| Text Body (Deskripsi) | `#4b5675` | `text-[#4b5675]` |
| Text Muted / Label | `#9aa3bf` / `#64748b` | `text-[#64748b]` atau `text-[#9aa3bf]` |
| Action Blue (Brand) | `#2563eb` | `bg-[#2563eb] hover:bg-[#1d4ed8] text-white` |

#### B. Palet Status Kesiapan 4-Level (Wajib & Konsisten)

Hindari status biner "sehat/tidak sehat". Gunakan kombinasi badge: **Background Lembut + Teks Pekat + Border Tipis + Indikator Titik (Dot)**.

##### 1. Status Kendaraan
```html
<!-- 1. SIAP JALAN (Hijau) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
  <span class="size-1.5 rounded-full bg-emerald-500"></span>
  SIAP JALAN
</span>

<!-- 2. SIAP DENGAN CATATAN (Kuning / Amber) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
  <span class="size-1.5 rounded-full bg-amber-500"></span>
  SIAP DENGAN CATATAN
</span>

<!-- 3. TIDAK SIAP JALAN (Merah / Hard Fail) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
  <span class="size-1.5 rounded-full bg-rose-500"></span>
  TIDAK SIAP JALAN
</span>

<!-- 4. BELUM DINILAI (Abu-abu) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
  <span class="size-1.5 rounded-full bg-slate-400"></span>
  BELUM DINILAI
</span>
```

##### 2. Status Driver
```html
<!-- 1. SIAP BERTUGAS (Hijau) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
  <span class="size-1.5 rounded-full bg-emerald-500"></span>
  SIAP BERTUGAS
</span>

<!-- 2. SIAP DENGAN PEMANTAUAN (Kuning) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
  <span class="size-1.5 rounded-full bg-amber-500"></span>
  SIAP DENGAN PEMANTAUAN
</span>

<!-- 3. TIDAK SIAP BERTUGAS (Merah) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
  <span class="size-1.5 rounded-full bg-rose-500"></span>
  TIDAK SIAP BERTUGAS
</span>

<!-- 4. BELUM DEKLARASI (Abu-abu) -->
<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
  <span class="size-1.5 rounded-full bg-slate-400"></span>
  BELUM DEKLARASI
</span>
```

##### 3. Status Dokumen & Severity Kasus Auditor
* **Dokumen:**
  * `LENGKAP`: `bg-emerald-50 text-emerald-700 border-emerald-200`
  * `HAMPIR KEDALUWARSA (≤60 hari)`: `bg-amber-50 text-amber-700 border-amber-200`
  * `KEDALUWARSA`: `bg-rose-50 text-rose-700 border-rose-200`
* **Kasus Temuan (`cases`):**
  * `CRITICAL / HARD FAIL`: `bg-rose-100 text-rose-800 border-rose-300 font-extrabold`
  * `HIGH`: `bg-orange-50 text-orange-700 border-orange-200 font-bold`
  * `MEDIUM`: `bg-amber-50 text-amber-700 border-amber-200 font-medium`
  * `LOW / RESOLVED`: `bg-slate-100 text-slate-600 border-slate-200`

### 7.4 Tipografi & Ikonografi

#### A. Hirarki Teks
* **Page Title:** `<h1 class="text-xl sm:text-2xl font-bold text-[#111827]">`
* **Page Subtitle:** `<p class="text-xs text-[#64748b] mt-0.5">`
* **Card Section Header:** `<h2 class="text-sm font-bold text-[#111827]">`
* **KPI Label:** `<div class="text-[11px] font-bold uppercase tracking-wider text-[#9aa3bf]">`
* **KPI Value:** `<div class="text-2xl font-extrabold text-[#111827] tracking-tight font-mono">`
* **Table Header (TH):** `<th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider bg-[#f8f9fc]">`
* **Table Cell (TD):** `<td class="px-4 py-3 text-xs text-[#4b5675]">`

#### B. Ukuran Lucide Icon
* Menu Sidebar & Tombol Standar: `class="size-4"`
* Icon Box pada KPI Card: `class="size-5"` di dalam wadah `size-10 rounded-lg flex items-center justify-center`
* Action Table Icon Button: `class="size-3.5"`

### 7.5 Katalog Komponen HTML Baku

#### 1. Kartu KPI Standar (Kesiapan Operasional)
```html
<div class="bg-white border border-[#e4e8f0] rounded-[10px] p-4 sm:p-5 flex items-center justify-between shadow-xs">
  <div>
    <span class="text-[11px] font-bold uppercase tracking-wider text-[#9aa3bf]">Armada Siap Jalan</span>
    <div class="flex items-baseline gap-2 mt-1.5">
      <span class="text-2xl font-extrabold text-[#111827] font-mono">38</span>
      <span class="text-xs font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">90.4%</span>
    </div>
    <span class="text-[11px] text-[#64748b] mt-1 block">Dari total 42 armada dinas aktif</span>
  </div>
  <div class="size-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
    <i data-lucide="check-circle-2" class="size-5"></i>
  </div>
</div>
```

#### 2. Kartu KPI Peringatan Hard Fail (Merah Kritis)
```html
<div class="bg-rose-50/50 border border-rose-200 rounded-[10px] p-4 sm:p-5 flex items-center justify-between shadow-xs">
  <div>
    <span class="text-[11px] font-bold uppercase tracking-wider text-rose-700">Diblokir (Hard Fail)</span>
    <div class="flex items-baseline gap-2 mt-1.5">
      <span class="text-2xl font-extrabold text-rose-800 font-mono">3</span>
      <span class="text-xs font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">Tindakan Segera</span>
    </div>
    <span class="text-[11px] text-rose-600 mt-1 block font-medium">2 Rem gagal, 1 KIR habis</span>
  </div>
  <div class="size-11 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
    <i data-lucide="alert-octagon" class="size-5"></i>
  </div>
</div>
```

#### 3. Tabel Data Standar
```html
<div class="bg-white border border-[#e4e8f0] rounded-[10px] overflow-hidden shadow-xs">
  <!-- Table Toolbar -->
  <div class="p-4 border-b border-[#e4e8f0] flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#fcfdfe]">
    <div class="relative w-full sm:w-72">
      <i data-lucide="search" class="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa3bf]"></i>
      <input type="text" placeholder="Cari plat nomor, driver, tipe..." class="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-[#d0d6e8] rounded-md focus:outline-none focus:border-[#2563eb]">
    </div>
    <div class="flex items-center gap-2 w-full sm:w-auto">
      <select class="px-3 py-1.5 text-xs bg-white border border-[#d0d6e8] rounded-md text-[#4b5675] focus:outline-none focus:border-[#2563eb]">
        <option>Semua Status</option>
        <option>Siap Jalan</option>
        <option>Siap Dengan Catatan</option>
        <option>Tidak Siap Jalan</option>
        <option>Belum Dinilai</option>
      </select>
      <button class="px-3 py-1.5 text-xs font-semibold bg-[#2563eb] text-white rounded-md hover:bg-[#1d4ed8] flex items-center gap-1.5 shrink-0">
        <i data-lucide="plus" class="size-3.5"></i> Tambah
      </button>
    </div>
  </div>

  <!-- Table Body -->
  <div class="overflow-x-auto">
    <table class="w-full border-collapse">
      <thead>
        <tr class="border-b border-[#e4e8f0] bg-[#f8f9fc]">
          <th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Kendaraan</th>
          <th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Unit Kerja / Pool</th>
          <th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Odometer</th>
          <th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Status Kesiapan</th>
          <th class="px-4 py-3 text-left text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Catatan Masalah</th>
          <th class="px-4 py-3 text-right text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Aksi</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#f1f3f9] text-xs">
        <tr class="hover:bg-[#f8f9fc] transition-colors">
          <td class="px-4 py-3 font-semibold text-[#111827]">
            <div>Bus B 7890 BAA</div>
            <div class="text-[11px] font-normal text-[#64748b]">Mercedes-Benz OH 1626</div>
          </td>
          <td class="px-4 py-3 text-[#4b5675]">Pool Transportasi Pusat</td>
          <td class="px-4 py-3 font-mono text-[#111827]">48.120 km</td>
          <td class="px-4 py-3">
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
              <span class="size-1.5 rounded-full bg-rose-500"></span> TIDAK SIAP JALAN
            </span>
          </td>
          <td class="px-4 py-3 text-rose-600 font-medium">Rem utama bocor angin (Hard Fail)</td>
          <td class="px-4 py-3 text-right">
            <button class="p-1.5 text-[#64748b] hover:text-[#2563eb] rounded hover:bg-white border border-transparent hover:border-[#d0d6e8]">
              <i data-lucide="eye" class="size-3.5"></i>
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Pagination -->
  <div class="p-3 border-t border-[#e4e8f0] flex items-center justify-between text-xs text-[#64748b] bg-white">
    <span>Menampilkan 1-10 dari 42 data</span>
    <div class="flex items-center gap-1">
      <button class="px-2.5 py-1 border border-[#d0d6e8] rounded hover:bg-[#f5f7fb]" disabled>Sebelumnya</button>
      <button class="px-2.5 py-1 border border-[#2563eb] bg-[#2563eb] text-white rounded font-medium">1</button>
      <button class="px-2.5 py-1 border border-[#d0d6e8] rounded hover:bg-[#f5f7fb]">2</button>
      <button class="px-2.5 py-1 border border-[#d0d6e8] rounded hover:bg-[#f5f7fb]">Berikutnya</button>
    </div>
  </div>
</div>
```

#### 4. Tombol Standar (Buttons)
```html
<!-- Primary Action -->
<button class="px-3.5 py-2 text-xs font-semibold bg-[#2563eb] text-white rounded-md hover:bg-[#1d4ed8] transition-colors flex items-center gap-2">
  <i data-lucide="check" class="size-4"></i> Setujui Pengajuan
</button>

<!-- Secondary / Outline -->
<button class="px-3.5 py-2 text-xs font-semibold bg-white border border-[#d0d6e8] text-[#4b5675] rounded-md hover:bg-[#f8f9fc] hover:text-[#111827] transition-colors flex items-center gap-2">
  <i data-lucide="x" class="size-4"></i> Batalkan
</button>

<!-- Danger Action -->
<button class="px-3.5 py-2 text-xs font-semibold bg-rose-600 text-white rounded-md hover:bg-rose-700 transition-colors flex items-center gap-2">
  <i data-lucide="ban" class="size-4"></i> Blokir Kendaraan
</button>
```

#### 5. Formulir & Upload Bukti Fisik (Nota/Bengkel/Dokumen)
```html
<div class="bg-white border border-[#e4e8f0] rounded-[10px] p-5 space-y-4">
  <h3 class="text-sm font-bold text-[#111827]">Catat Perawatan Kendaraan</h3>
  
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div>
      <label class="block text-xs font-bold text-[#4b5675] mb-1">Bengkel Pelaksana</label>
      <input type="text" class="w-full px-3 py-2 text-xs border border-[#d0d6e8] rounded-md focus:outline-none focus:border-[#2563eb]" placeholder="Nama bengkel resmi / rekanan">
    </div>
    <div>
      <label class="block text-xs font-bold text-[#4b5675] mb-1">Odometer Terkini (km)</label>
      <input type="number" class="w-full px-3 py-2 text-xs border border-[#d0d6e8] rounded-md focus:outline-none focus:border-[#2563eb]" placeholder="Contoh: 45000">
    </div>
  </div>

  <!-- Area Upload Bukti Wajib -->
  <div>
    <label class="block text-xs font-bold text-[#4b5675] mb-1">Upload Bukti Nota & Foto Fisik <span class="text-rose-500">*wajib</span></label>
    <div class="border-2 border-dashed border-[#d0d6e8] hover:border-[#2563eb] rounded-lg p-5 text-center bg-[#fcfdfe] transition-colors cursor-pointer">
      <i data-lucide="upload-cloud" class="size-6 text-[#9aa3bf] mx-auto mb-1.5"></i>
      <div class="text-xs font-medium text-[#111827]">Klik untuk upload atau seret file nota servis</div>
      <div class="text-[11px] text-[#64748b] mt-0.5">JPG, PNG atau PDF maks. 5MB</div>
    </div>
  </div>
</div>
```

#### 6. Frame Mobile Simulasi Driver (`driver-mobile.html`)
Khusus simulasi tampilan Driver, gunakan container bingkai smartphone di tengah layar:
```html
<div class="min-h-screen bg-slate-900 flex items-center justify-center p-4">
  <!-- Phone Frame Mockup -->
  <div class="w-full max-w-[390px] h-[780px] bg-[#f5f7fb] rounded-[36px] shadow-2xl border-[8px] border-slate-800 flex flex-col overflow-hidden relative">
    
    <!-- Phone Top Notch -->
    <div class="h-6 bg-slate-800 flex items-center justify-between px-6 text-[10px] text-white">
      <span>09:41</span>
      <div class="flex items-center gap-1.5">
        <i data-lucide="wifi" class="size-3"></i>
        <i data-lucide="battery" class="size-3"></i>
      </div>
    </div>

    <!-- Mobile Screen Content -->
    <div class="flex-1 overflow-y-auto p-4 space-y-4">
      <!-- Fit-to-Drive / Checklist Content -->
    </div>

    <!-- Phone Bottom Navigation Bar -->
    <nav class="h-14 bg-white border-t border-[#e4e8f0] grid grid-cols-4 items-center text-[10px] text-[#64748b]">
      <!-- Tab icons -->
    </nav>
  </div>
</div>
```

---
*FleetTrack Nexa v2 Design System — Pure HTML Edition.*
