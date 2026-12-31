# Stepper dan riwayat Audit Kendaraan (role Auditor)

**Tujuan:** satu audit kendaraan menjadi satu kegiatan utuh yang tercatat, bukan tab yang diisi terpisah.

## Keputusan
- Halaman detail kendaraan: info unit beserta masa berlaku dokumen dalam satu card, lalu **Riwayat audit** dengan tombol **Tambah Audit**. Tab dihapus.
- Tambah Audit membuka stepper satu halaman penuh: Dokumen, Pemakaian, Perawatan, Checklist, Kelayakan.
- Temuan sistem yang masih terbuka diputuskan **di dalam stepper**, pada langkah kategorinya (dipilih user, 15/12/2026). Alternatif "tetap di luar juga" ditolak karena halaman luar lebih ramai. Temuan KIR diputuskan di langkah Dokumen.
- Popup tidak dipakai karena tabel perjalanan dan servis lebar.

## Aturan
- Langkah berikutnya terbuka setelah langkah sebelumnya lengkap; langkah yang sudah lengkap bisa dibuka lagi.
- Dokumen: KIR, STNK, Pajak Tahunan, dan Asuransi dicocokkan dengan dokumen fisik; keempatnya wajib, Tidak Sesuai wajib berfoto.
- Pemakaian dan Perawatan: temuan harus diputuskan atau diminta klarifikasi dulu, lalu pilih Sesuai atau Ada catatan. Catatan wajib untuk Ada catatan. Sesuai ditolak jika ada temuan Valid yang belum ditutup.
- Checklist mulai kosong di setiap audit. Odometer dan item kritis wajib; AC, body baret, dan lampu kabut opsional. Tidak Sesuai wajib berfoto.
- Kelayakan: Layak dipakai atau Sarankan dijual (alasan dan catatan wajib). Saran terkirim ke Admin saat audit diselesaikan. Jika saran lain masih berjalan, langkah ini hanya menampilkan statusnya.
- Audit yang belum selesai menjadi draf (satu per kendaraan); tombolnya menjadi Lanjutkan Audit. Draf bisa dihapus.
- Riwayat tidak bisa diubah. Status temuan di riwayat mengikuti tindak lanjut Manager terbaru.

## Bagian
- `assets/auditor/vehicle-log.js`: item checklist, draf, riwayat, dan syarat tiap langkah. Disimpan di localStorage `nexa_vehicle_audit_log_v1`.
- `auditor-vehicle.html`: tampilan detail, Riwayat audit, dan stepper.

## Urutan kerja
1. Modul penyimpanan beserta ujinya.
2. Halaman detail: dokumen di card atas dan Riwayat audit.
3. Stepper lima langkah.
4. Uji alur di browser, desktop dan ponsel, termasuk tautan dari dashboard dan Manager.
