# Redesign tampilan FleetTrack Nexa v2

**Status:** disetujui 30/12/2026. Rencana tahap 1: `docs/superpowers/plans/2026-12-30-redesign-tahap-1-fondasi-dan-mobil-dinas.md`.

**Contoh yang disepakati:** [`2026-12-30-redesign-contoh/data-mobil-dinas.html`](2026-12-30-redesign-contoh/data-mobil-dinas.html) (tambahkan `?t=dark` atau `?t=light` untuk memaksa tema). Pencarian, filter, hapus, dan detailnya berfungsi; tombol lain dan menu hanya pajangan. Kalau dokumen ini dan contoh berbeda, dokumen ini yang berlaku.

## Tujuan

Orang yang membuka halaman langsung tahu harus melihat ke mana. Tampilan sekarang, begitu juga dua contoh awal redesign, dinilai terlalu banyak tulisan sampai "bikin sakit mata, orang jadi gatau harus baca darimana dulu".

- **Berhasil jika:** status setiap kendaraan terbaca sekilas, detail hanya muncul saat diminta, dan semua peran terasa satu produk.
- **Gagal jika:** halamannya cantik tetapi ada fungsi lama yang hilang, atau kepadatannya kembali naik.

## Yang diputuskan user

- Gaya mengikuti Fleexa (kartu bergambar) dan Linear (menu redup, garis minim).
- Warna kurang lebih tetap: navy, biru, dan satu aksen hangat.
- Gaya Nexa dan [UDINUS Design System](https://dinus.ac.id/design-system/) digabung menjadi satu.
- Kategori dan tempat pool digabung satu baris.
- Label status singkat: Tidak siap, Ada catatan, Siap.
- Label status tanpa titik kecil.
- Halaman punya breadcrumb, filter, dan hapus.
- Susunan header mengikuti Fleexa: judul di kiri, tombol Hapus dan Tambah di kanan, lalu baris alat. Di baris alat urutannya dibalik dari Fleexa: pencarian dan filter di kiri, pilihan tampilan di kanan, karena pencarian di tengah terasa mengambang.
- Sidebar berjarak longgar dan setiap kelompok menunya berjudul.
- Tampilan awal halaman data adalah tabel. Kartu menjadi pilihan.
- Halaman detail tanpa gambar, dan semua kotaknya segaris dalam satu kisi.
- Tabel tanpa gambar.
- Kotak centang di paling kiri, dan tidak muncul tiba-tiba. Acuannya [tabel Shopify](https://shopify.dev/docs/api/app-home/patterns/compositions/index-table) dan [pilih massal HashiCorp Helios](https://helios.hashicorp.design/patterns/table-multi-select).
- Judul halaman tanpa ikon. Subjudulnya kalimat informatif tanpa angka.
- Hanya sidebar yang berupa kotak membulat. Isi halaman rata, tanpa bingkai.

## Yang aku putuskan, mohon dicek

1. **Tema awal mengikuti pengaturan perangkat,** terang atau gelap. Setelah tombol tema ditekan, pilihan itu diingat dan berlaku di semua peran.
2. **Label Driver ikut disingkat** supaya sejalan dengan kendaraan (lihat tabel label).
3. **Alasan masalah tidak tampil di kartu,** hanya di detail. Contoh: "Rem utama gagal".
4. **Dikerjakan per peran,** dimulai dari Admin. Selama pengerjaan, peran yang belum disentuh masih bertampilan dan berlabel lama.
5. **Status disaring lewat dropdown,** seperti sekarang. Pil status sempat dicoba dan dilepas karena baris alat jadi penuh.
6. **Pencarian global di baris atas Fleexa tidak diambil,** karena halaman sudah punya pencarian sendiri. Tempatnya dipakai breadcrumb.
7. **`preview-manager.html` tidak ikut diubah,** karena tidak ada halaman yang menautkannya.

## Di luar cakupan

- Alur kerja tidak berubah: stepper audit, penugasan, persetujuan, dan formulir bertahap tetap sama.
- Aturan bisnis, isi data demo, dan data yang tersimpan di browser tidak berubah.
- Tidak pindah ke React atau bundler. Prototipe tetap HTML, Tailwind, dan Lucide.
- Foto asli kendaraan belum ada, jadi tampilan kartu memakai ilustrasi per tipe dari halaman Manager. Tabel dan halaman detail tanpa gambar.

## Pendekatan

### Arah tampilan

| Arah | Hasil |
|---|---|
| Papan operasional | Ditolak: terlalu banyak blok yang berebut perhatian |
| Tenang, tabel dirapikan | Tidak dipilih: rapi, tetapi tetap didominasi tulisan |
| Daftar + panel detail tetap | Ditolak: semua detail tampil sekaligus |
| Fokus, satu pesan utama | Prinsipnya dipakai untuk dashboard |
| **Gaya Fleexa + Linear, tabel sebagai tampilan awal dan kartu sebagai pilihan** | **Dipilih** |

### Cara mengerjakannya

| Cara | Kelebihan | Kekurangan |
|---|---|---|
| **Warna dan kerangka bersama, lalu halaman ditata ulang per peran (dipilih)** | Warna diatur di satu tempat, tema gelap bisa diandalkan | Pengerjaan bertahap |
| Lapisan CSS yang menimpa kelas lama | Cepat terlihat di semua halaman | Ribuan warna tetap tertulis langsung di halaman, tema gelap rapuh, tata letak tidak berubah |
| Tulis ulang semua halaman dari nol | Paling bersih | Risiko tinggi kehilangan fungsi yang sudah jadi |

## Aturan tampilan

### Prinsip

0. **Informasi tidak ditambah dan tidak diganti.** Data, label, tombol, dan jumlah yang tampil sama dengan halaman yang sekarang. Pengecualiannya hanya yang diputuskan user di dokumen ini, misalnya label status singkat dan pool yang digabung. Ide tambahan diajukan dulu, bukan langsung dipasang.
1. **Satu titik mulai per halaman.** Judul, lalu satu hal terpenting, lalu sisanya.
2. **Catatan paling panjang lima kata** di tabel dan kartu. Kalimat lengkap ada di detail.
3. **Jangan tulis dua kali.** Info yang sudah ada di satu tempat tidak diulang di halaman yang sama.
4. **Warna punya tugas.** Biru untuk tindakan, oranye hanya untuk penanda menu aktif, merah/kuning/hijau hanya untuk status.
5. **Subjudul menyebut isi halaman,** satu kalimat paling panjang delapan kata, tanpa angka dan tanpa mengulang judul. Contoh di Data Mobil Dinas: "Kesiapan, driver, dan dokumen setiap kendaraan".

### Gabungan Nexa dan UDINUS

| Unsur | Asal | Penerapan |
|---|---|---|
| Navy dan biru | UDINUS | Sidebar memakai `primary-navy`, tombol utama `primary`, dan `primary-light` saat disorot |
| Lengkung satu sudut | UDINUS | Hanya di dashboard, untuk kotak ikon pada kartu angka |
| Poppins | UDINUS | Judul halaman, dan nama di kartu |
| Warna tema gelap | UDINUS | Latar dan permukaan mengikuti tema gelap situs design system |
| Breadcrumb dengan garis miring | UDINUS | Entri terakhir tidak ditautkan |
| Oranye | Nexa | Ikon dan garis penanda menu aktif, senada dengan logo |
| Plus Jakarta Sans | Nexa | Semua teks lain dan semua angka |
| Logo dan ilustrasi kendaraan | Nexa | Tetap |

Yang tidak dipakai:

- **Navy Nexa lama `#222845`.** Agak keunguan, jadi terlihat salah di samping navy UDINUS.
- **Emas UDINUS.** Terlalu dekat dengan oranye Nexa dan warna "Ada catatan". Cakram emas di sudut judul juga tidak dipakai.
- **Huruf serif miring, efek kilau tombol, dan dua bahasa.** Itu untuk halaman promosi, bukan aplikasi kerja.
- **Logo UDINUS dan paket `@udinus/ui`.** Yang dipakai hanya nilai warna dan bentuknya.

### Warna

| Peran | Terang | Gelap |
|---|---|---|
| Sidebar | `#003366` | `#0c1828` |
| Latar halaman | `#f5f7fa` | `#060f1b` |
| Kartu | `#ffffff` | `#0c1828` |
| Kepala kartu, keping info | `#eceff4` | `#13223a` |
| Terpilih, hover | `#e6eef8` | `#2a4163` |
| Garis | `#dde3eb` | `#1a2a40` |
| Teks utama | `#0d1b2e` | `#edf2f8` |
| Teks isi | `#45556b` | `#a9b6c7` |
| Teks redup | `#566376` | `#94a1b4` |
| Menu tidak aktif | `#b9c8da` | `#94a1b4` |
| Status siap | `#11703a` | `#7ce8a6` |
| Status ada catatan | `#a34a06` | `#fcc65c` |
| Status tidak siap | `#b91c1c` | `#ff9292` |
| Tombol utama, saat disorot | `#114d91`, `#0c71c3` | `#1b5eab`, `#2a73c6` |
| Tautan | `#114d91` | `#86bbff` |
| Tombol hapus | `#dc2626` | `#dc2626` |
| Penanda menu aktif | `#ff8a0d` | `#ff8a0d` |

Kontras teks pada pasangan yang dipakai sudah dihitung dan minimal 4,5:1. Pengecualiannya teks redup di atas warna "terpilih" pada tema gelap (3,9:1), jadi di sana pakai teks utama. Oranye hanya ada di sidebar, jadi tidak pernah bersebelahan dengan status "Ada catatan".

### Bentuk dan huruf

- Poppins 600 dan 700 untuk judul. Plus Jakarta Sans untuk teks lain dan semua angka, dengan lebar angka tetap (`tabular-nums`). Angka tidak memakai Poppins karena lebarnya tidak seragam. Tidak ada huruf monospace.
- Judul halaman 24px, nama di kartu 15px, isi 13px, keterangan 12px.
- Sudut: sidebar 16px, kartu 12px, tombol dan kolom isian 7–9px. Isi halaman tidak membulat.
- Sidebar mengikuti pola situs UDINUS Design System (menu 39px, jarak kelompok 22px), dibulatkan ke skala 4px dan sedikit lebih longgar: lebar 264px, tinggi menu 41px, jarak antarmenu 4px, jarak antarkelompok 24px, ikon 18px, teks menu 14px, judul kelompok 12px. Di ponsel tinggi menu 45px.
- Bayangan hanya untuk yang melayang, yaitu dropdown dan menu profil.
- Judul kecil tidak ditulis dengan huruf kapital semua.

### Filter dan tab

| | Filter | Tab |
|---|---|---|
| Fungsi | Menyaring data yang sama | Pindah ke isi yang berbeda |
| Bentuk | Dropdown di baris alat | Garis bawah 3px, menempel di atas isinya dalam satu kotak |
| Dipakai di | Halaman daftar | Halaman detail, dan tab yang sudah ada di halaman lain |

Pil tidak dipakai untuk keduanya. Tab selalu satu baris; di ponsel bisa digeser ke samping. Acuannya [Carbon](https://carbondesignsystem.com/components/tabs/usage/) dan [NN/g](https://www.nngroup.com/articles/tabs-used-right/).

### Dropdown

- Semua dropdown di aplikasi memakai komponen sendiri, bukan bawaan browser, termasuk di formulir.
- Daftarnya melayang tepat di bawah tombol, sudut 12px, tinggi tiap pilihan sekitar 40px, dan pilihan aktif diberi tanda centang di kanan.
- Bisa dijalankan dengan keyboard: panah atas/bawah, Enter, Esc, dan mengetik huruf pertama.
- Acuannya [HashiCorp Helios](https://helios.hashicorp.design/patterns/filter-patterns) dan [PatternFly](https://www.patternfly.org/patterns/filters/design-guidelines): filter yang sedikit ditaruh langsung di baris alat, satu dropdown per filter.

### Label status

Nilai di data tetap, hanya tulisan yang tampil yang berubah.

| Nilai kendaraan | Tampil | Nilai Driver | Tampil (usulan) |
|---|---|---|---|
| TIDAK SIAP JALAN | **Tidak siap** | TIDAK SIAP BERTUGAS | **Tidak siap** |
| SIAP DENGAN CATATAN | **Ada catatan** | SIAP DENGAN PEMANTAUAN | **Dipantau** |
| BELUM DINILAI | **Belum dinilai** | BELUM DEKLARASI | **Belum deklarasi** |
| SIAP JALAN | **Siap** | SIAP BERTUGAS | **Siap** |

- Status ditulis tebal dan berwarna, tanpa titik, tanpa latar, tanpa garis tepi.
- Titik warna tetap dipakai di peta dan keterangan grafik, karena di sana titik itu penunjuk posisi atau seri data.
- Tingkat temuan auditor (Kritis, Tinggi, Sedang, Rendah) dan status alur kerja (Menunggu, Selesai, dan lainnya) tidak berganti istilah. Gayanya saja yang mengikuti aturan di atas.

## Kerangka halaman

```
╭──────────╮  ◧ │ Admin / Mobil Dinas           Tema  Lonceng │ Profil
│ nexa     │
│          │  Mobil Dinas                               [Hapus] [+ Tambah]
│ Menu     │  Kesiapan, driver, dan dokumen setiap kendaraan
│ redup    │  [Cari]  Status  Kategori  Tipe  Unit Kerja     [tabel|kartu]
│          │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
│          │  │ kartu   │ │ kartu   │ │ kartu   │ │ kartu   │
╰──────────╯  └─────────┘ └─────────┘ └─────────┘ └─────────┘
```

- **Sidebar** berupa kotak navy membulat yang berjarak 12px dari tepi layar dan tidak ikut bergulir. Setiap kelompok menu punya judul, misalnya "Master Data". Judulnya memakai kelompok yang sudah ada di tiap peran. Sidebar bisa diciutkan menjadi ikon saja selebar 66px, dan pilihannya diingat. Saat diciutkan hanya lebarnya yang berubah: ikon menu tidak bergeser, tulisan memudar, judul kelompok menjadi garis tipis di tempat yang sama, dan logo menjadi ikon Nexa. Nama menu muncul saat kursor diarahkan ke ikonnya. Logo tetap di tempat; hanya daftar menu yang bergulir jika layarnya pendek.
- **Isi halaman** langsung di atas latar, tanpa kotak dan tanpa header putih.
- **Tombol buka/tutup sidebar** ada di baris atas, di kiri breadcrumb, bukan di dalam sidebar. Letaknya sama saat sidebar terbuka, tertutup, maupun di ponsel.
- **Baris atas** tetap terlihat saat bergulir: tombol sidebar dan breadcrumb di kiri; tema, lonceng, dan profil di kanan. "FleetTrack" tidak ditulis di breadcrumb karena sudah ada logo.
- **Baris judul:** nama halaman dan subjudul di kiri; Hapus dan satu tombol utama di kanan. Hapus hanya ada di halaman yang datanya boleh dihapus. Tidak ada menu titik tiga: aksi halaman selalu terlihat.
- **Baris alat:** pencarian lalu dropdown filter di kiri, segaris dengan tepi kiri tabel; pilihan tampilan di kanan, segaris dengan tepi kanannya. Halaman tanpa kartu tidak menampilkan pilihan tampilan.
- **Profil** berisi pilihan ganti peran dan Kembali ke Beranda.
- **Lonceng** tetap ada dan perilakunya tidak diubah. Sekarang hanya lonceng Manager yang membuka halaman lain.
- **Tombol khusus Manager** (Tindak lanjut audit, Data simulasi, Reset data demo) tetap ada: yang pertama di baris atas, dua lainnya di menu profil.
- **Tombol Pengaturan** di header Admin, Super Admin, dan Laporan Auditor tidak melakukan apa-apa, jadi dihapus.
- **Ponsel:** sidebar menjadi laci yang dibuka dari tombol yang sama, dan punya tombol tutup sendiri di dalamnya.

## Jenis halaman

| Jenis | Pola | Dipakai di |
|---|---|---|
| Data bergambar | Tabel sebagai tampilan awal, kartu sebagai pilihan, detail di halaman sendiri | Data Mobil Dinas, Data Driver, Kesiapan & Safety, Kesiapan Armada, Kesiapan Driver, pilihan unit di Audit Kendaraan dan Audit Driver |
| Data biasa | Tabel saja, paling banyak lima kolom, tidak termasuk kotak centang dan ikon detail | Device, Unit Kerja, Pengguna, Perbaikan, Servis, Riwayat, Mutasi, Saran Auditor, Laporan |
| Dashboard | Judul berupa keadaan terpenting, maksimal tiga hal yang harus ditangani, satu visual utama, sisanya lewat tautan | Dashboard semua peran |
| Kerja mendalam | Satu halaman penuh, satu langkah dalam satu waktu | Stepper audit, detail audit, Penugasan & Jadwal, Aturan Risiko, Template Checklist |

Contoh judul dashboard: "3 kendaraan tidak siap". Kalau tidak ada masalah: "Semua kendaraan siap". Angkanya dihitung dari data, bukan ditulis tetap.

Kolom tabel yang tidak masuk batas lima kolom pindah ke detail, bukan dihapus.

## Data Mobil Dinas (halaman acuan)

### Tabel (tampilan awal)

| Kolom | Isi |
|---|---|
| (centang) | Kotak centang, selalu terlihat |
| Kendaraan | Pelat, merek dan model. Tanpa gambar; gambar hanya di tampilan kartu |
| Status | Label singkat berwarna |
| Driver | Driver pertama, dengan "+1" jika lebih dari satu. Jika kosong, tautan "Plot Driver" |
| Pool | Kategori dan pool digabung, sama seperti di kartu |
| Odometer | Rata kanan |
| (detail) | Satu ikon panah yang selalu terlihat, membuka halaman detail |

- **Urutan kolom** mengikuti urutan pertanyaan: kendaraan yang mana, bisa jalan atau tidak, siapa drivernya, di mana, lalu angka pendukung. Aturan ini berlaku di tabel lain: identitas dulu, lalu status, lalu orangnya, lalu tempatnya, dan angka di paling kanan.
- **Satu ikon per baris,** yaitu panah ke halaman detail. Klik di bagian baris mana pun menuju halaman yang sama, supaya tidak ada dua hasil berbeda. Tidak ada menu titik tiga per baris. Edit dan Plot Driver ada di halaman detail, dan Hapus lewat kotak centang.
- Tabel berada dalam satu kotak dengan baris judul kolom. Tinggi baris 64px, dan seluruh baris bisa diklik untuk membuka detail.
- Di bawahnya ada keterangan "1–10 dari 16 kendaraan" dan tombol Sebelumnya, nomor halaman, Berikutnya. Tombolnya disembunyikan jika hanya ada satu halaman.
- Tabel berisi 10 baris per halaman, kartu 12 per halaman. Mencari atau menyaring selalu kembali ke halaman pertama.
- Di layar sedang odometer disembunyikan lebih dulu. Di ponsel hanya kotak centang, kendaraan, dan status.
- Pilihan tabel atau kartu diingat.

### Kartu (pilihan)

1. Kepala: tipe di kiri, status di kanan.
2. Ilustrasi, nama model, pelat.
3. Tahun dan odometer.
4. Kategori dan pool dalam satu baris: **Pool** Kantor Pusat, atau **Melekat** Transportasi VIP. Kata "Pool" di awal nama unit tidak diulang.
5. Driver pertama, dengan "+1" jika lebih dari satu. Jika kosong: tautan "Plot Driver".

Urutan: Tidak siap, Ada catatan, Belum dinilai, Siap.

### Filter

- **Status, Kategori, Tipe, dan Unit Kerja** masing-masing satu dropdown di baris alat, sama seperti sekarang. Tidak ada pil status, tombol Filter, atau panel.
- Isi Status: Semua Status, Tidak siap, Ada catatan, Belum dinilai, Siap, Maintenance.
- **Dropdown filter tanpa garis tepi** supaya baris alat ringan. Hanya pencarian yang berkotak.
- **Pilihan tampil di tombolnya.** Yang aktif bertulisan nilainya, misalnya "Bus", dengan latar biru muda. Hasil berubah langsung.
- Baris alat selalu satu baris di laptop dan desktop; pencarian yang menyempit jika ruangnya kurang. Di ponsel, pencarian dan pilihan tampilan di baris pertama, dropdown di baris kedua.
- Pencarian mencakup pelat, merek, model, kategori, unit kerja, dan driver.
- Pencarian dan semua filter berlaku bersamaan.
- Jika tidak ada hasil: "Tidak ada kendaraan yang cocok. Ubah pencarian atau filter."

### Hapus

- **Kotak centang selalu ada** di kolom paling kiri. Di kartu, letaknya di kiri atas. Tidak ada mode pilih, jadi tidak ada yang muncul atau bergeser tiba-tiba.
- **Beberapa sekaligus:** centang kendaraan, lalu tekan Hapus di sebelah Tambah. Tombolnya redup selama belum ada yang dicentang, lalu menjadi merah dengan jumlahnya, misalnya "Hapus 2". Jika ditekan saat redup, muncul "Centang kendaraan yang ingin dihapus dulu."
- **Kotak centang di judul kolom** memilih semua baris di halaman yang terlihat. Di bawah tabel tampil "10 dipilih" beserta "Pilih semua 16" dan "Kosongkan".
- **Pilihan tetap tersimpan** saat pindah halaman, tetapi dikosongkan saat pencarian atau filter berubah, supaya tidak ada kendaraan yang terhapus tanpa terlihat.
- **Klik kotak centang tidak membuka detail.** Klik di bagian baris lainnya membuka halaman detail, kecuali tautan Plot Driver.
- **Satu kendaraan:** tombol Hapus di halaman detail. Setelah terhapus, kembali ke daftar.
- **Konfirmasi** menyebut pelat yang akan dihapus dan "Riwayatnya tetap tersimpan untuk audit." Fokus awal ada di Batal.
- **Perbaikan bug lama:** sekarang hapus massal menampilkan "berhasil dihapus" padahal tidak ada data yang terhapus (diuji: 16 kendaraan tetap 16). Setelah redesign, yang terhapus harus persis yang dipilih.

### Halaman detail

Detail adalah halaman sendiri dengan alamat sendiri, tanpa gambar kendaraan. Gayanya mengikuti kartu Fleexa, sedangkan isinya sama dengan halaman detail sekarang.

```
←  B 7720 SDA                                 [Plot Driver] [Edit] [Hapus]
┌ Status ──────────────────── Maintenance  Tidak siap ┐ ┌ Driver Terplot ─┐
│ Mercedes-Benz OH 1626                               │ │ Dedi Wahyu      │
│ Alasan status & catatan                             │ │ Supardi A.      │
│ Unit Kerja        Kategori                          │ │                 │
│ Pemegang          No. Rangka                        │ │                 │
└─────────────────────────────────────────────────────┘ └─────────────────┘
┌ Odometer ───────┐ ┌ Sensor GPS ─────┐ ┌ Mesin / BBM ────┐ ┌ Tipe / Tahun ─┐
└─────────────────┘ └─────────────────┘ └─────────────────┘ └───────────────┘
┌ Dokumen 4 │ Riwayat Pemakaian 3 │ Riwayat Perawatan 2 │ Plotting Driver 2 ┐
│ tabel                                                                    │
└──────────────────────────────────────────────────────────────────────────┘
```

1. **Breadcrumb:** Admin / Mobil Dinas / B 7720 SDA. "Mobil Dinas" kembali ke daftar. Di ponsel hanya "‹ Mobil Dinas".
2. **Judul:** panah "Kembali ke daftar" tanpa bingkai, lalu pelat. Di kanan: Plot Driver, Edit, Hapus.
3. **Kartu Status:** label status dan tanda Maintenance, merek dan model, Alasan status & catatan, lalu Unit Kerja, Kategori, Pemegang, dan No. Rangka.
4. **Kartu Driver Terplot** dengan tautan "Atur Plotting Driver".
5. **Empat kotak:** Odometer, Sensor GPS, Mesin / BBM, Tipe / Tahun.
6. **Tab:** Dokumen, Riwayat Pemakaian, Riwayat Perawatan, Plotting Driver, dalam satu kotak dengan tabelnya. Jumlah, kolom, dan keterangannya sama seperti sekarang.

- **Satu kisi empat kolom** untuk semua kotak, jarak 16px, supaya tepinya segaris. Status memakai tiga kolom dan Driver Terplot satu kolom. Pada lebar 1320px ke bawah keduanya masing-masing dua kolom; pada 1180px ke bawah empat kotak menjadi dua baris; di ponsel semua kartu selebar layar dan empat kotak tetap dua kolom.
- **Kartu mengikuti isinya.** Jika alasan kosong, kotak alasannya hilang dan data di bawahnya naik, tanpa ruang kosong.
- Yang tidak diambil dari Fleexa: gambar, tab Overview, dan data yang tidak ada di halaman sekarang (tekanan ban, isi BBM, servis terakhir, pesanan terakhir, telepon, obrolan).
- **Tombol kembali** ada di semua halaman detail. Di layar lebar berupa panah di kiri judul, di ponsel berupa tautan ke halaman induk. Tujuannya selalu halaman induk dalam keadaan terakhir dilihat: filter, halaman, pilihan, dan posisi gulir tetap. Acuannya [Primer](https://primer.style/product/components/page-header/guidelines/) dan [GOV.UK](https://design-system.service.gov.uk/components/back-link/).
- Riwayat menampilkan 10 baris per halaman, sama seperti sekarang.

### Fungsi lama yang wajib tetap ada

Tambah dan ubah lewat formulir tiga langkah, tambah dan hapus tipe kendaraan, plot driver, hapus, pencarian, semua filter, dokumen, riwayat pemakaian, riwayat servis, dan daftar driver terplot.

## Bagian teknis

- **Warna bersama:** satu file CSS berisi warna kedua tema sebagai variabel, dan satu konfigurasi Tailwind yang membacanya. Halaman yang ditata ulang tidak lagi menulis kode warna langsung.
- **Kerangka bersama:** satu skrip yang menyusun sidebar, baris atas, dan menu profil untuk semua peran. Sekarang bagian itu disalin di hampir setiap halaman.
- **Status bersama:** satu tempat untuk label dan warna status kendaraan dan Driver. Halaman tidak menulis label sendiri. `assets/maintenance-shared.js` dan `assets/auditor/vehicle-data.js` memakai label sebagai nilai data dengan kapital berbeda, jadi perlu dipetakan, bukan sekadar diganti.
- **Tema** mengikuti perangkat sampai user memilih sendiri. Pilihannya disimpan di browser dan dipasang sebelum halaman tampil, supaya tidak berkedip.
- **Tailwind:** halaman Auditor dan `manager.html` memakai CSS hasil kompilasi, halaman lain memakai CDN. Keduanya tetap, tetapi membaca daftar warna yang sama. CSS hasil kompilasi dibuat ulang setiap kelasnya bertambah.
- **Peta dan grafik** (Leaflet, ApexCharts) mengikuti tema.
- **Aksesibilitas:** semua bisa dijalankan dengan keyboard, fokus terlihat, tombol ikon punya nama, dan status selalu berupa tulisan.

Nama file dan pembagian kodenya diserahkan ke pembuat rencana.

## Urutan kerja

Setiap tahap punya rencana sendiri dan bisa dinilai sebelum lanjut.

1. **Fondasi dan Data Mobil Dinas.** Warna, kerangka, label status, tema, lalu halaman acuan. `DESIGN.md` diperbarui supaya tidak bertentangan dengan dokumen ini.
2. **Admin lainnya.**
3. **Manager.**
4. **Auditor.**
5. **Executive.**
6. **Super Admin, halaman beranda, dan simulasi Driver mobile.**

## Pemeriksaan tiap tahap

- Setiap halaman dibuka di tema terang dan gelap, pada lebar 1440px, 1024px, dan 375px, tanpa isi terpotong atau geser samping.
- Semua fungsi lama halaman itu dicoba satu per satu dan dibandingkan dengan versi sebelumnya.
- Tidak ada pesan error di konsol.
- Halaman yang belum masuk tahapnya tetap berfungsi seperti semula.

## Catatan yang tidak ikut dikerjakan

Data kendaraan antarperan belum cocok. Contohnya, B 9014 PQR tercatat Honda CR-V di Admin tetapi Toyota Corolla Altis di Auditor, dan B 6602 TRE berstatus Tidak siap jalan di Admin tetapi Siap Jalan di Auditor. Setelah tampilannya seragam, perbedaan ini akan lebih terlihat.
