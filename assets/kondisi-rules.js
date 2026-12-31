/* FleetTrack Nexa v2 · Aturan Kondisi & Jual per Tenant
   Dipakai bersama oleh auditor-rules.html (ubah aturan) dan auditor-sale.html (baca aturan).
   Disimpan di localStorage agar kedua halaman membaca sumber yang sama.
   Exposes: window.NEXA_KONDISI */
(function (root) {
  const KEY = 'nexa-kondisi-rules-v1';

  const DEFAULT = {
    pusat: {
      nama: 'Nexa Pusat',
      versi: 'v3',
      indikasi: { bobotKritis: 2, bobotCatatan: 1, skorKuat: 4, skorPerhatian: 1 },
      aturan: [
        { id: 'kerusakan', label: 'Kerusakan 12 Bulan', tipe: 'hitung', filter: { jenis: 'Kerusakan', bulan: 12 }, waspada: 2, kritis: 3, satuan: 'kejadian' },
        { id: 'rem', label: 'Kerusakan Sistem Rem', hard: true, tipe: 'hitung', filter: { jenis: 'Kerusakan', bulan: 12, komponen: 'Rem' }, kritis: 2, satuan: 'kejadian' },
        { id: 'terbuka', label: 'Kerusakan Belum Selesai', hard: true, tipe: 'hitung', filter: { jenis: 'Kerusakan', status: 'Terbuka' }, kritis: 1, satuan: 'kejadian' },
        { id: 'servis', label: 'Frekuensi Servis', tipe: 'hitung', filter: { bulan: 12 }, waspada: 7, kritis: 11, satuan: 'servis' },
        { id: 'usia', label: 'Usia Kendaraan', hard: true, tipe: 'nilai', field: 'umur', batas: 10, waspadaSelisih: 2, satuan: 'thn' },
        { id: 'odometer', label: 'Odometer', hard: true, tipe: 'nilai', field: 'km', batasTipe: { 'Bus Besar': 300000, 'Van Operasional': 200000, 'MPV / Mobil Dinas VIP': 150000, 'SUV Operasional': 150000 }, waspadaPersen: 0.9, satuan: 'km' },
        { id: 'berkala', label: 'Servis Berkala', hard: true, tipe: 'jadwal', waspadaKm: 2000 },
        { id: 'nota', label: 'Kelengkapan Nota', tipe: 'nota' },
      ],
    },
    logistik: {
      nama: 'Logistik Regional',
      versi: 'v2',
      indikasi: { bobotKritis: 2, bobotCatatan: 1, skorKuat: 3, skorPerhatian: 1 },
      aturan: [
        { id: 'kerusakan', label: 'Kerusakan 12 Bulan', tipe: 'hitung', filter: { jenis: 'Kerusakan', bulan: 12 }, waspada: 1, kritis: 2, satuan: 'kejadian' },
        { id: 'rem', label: 'Kerusakan Sistem Rem', hard: true, tipe: 'hitung', filter: { jenis: 'Kerusakan', bulan: 12, komponen: 'Rem' }, kritis: 1, satuan: 'kejadian' },
        { id: 'terbuka', label: 'Kerusakan Belum Selesai', hard: true, tipe: 'hitung', filter: { jenis: 'Kerusakan', status: 'Terbuka' }, kritis: 1, satuan: 'kejadian' },
        { id: 'servis', label: 'Frekuensi Servis', tipe: 'hitung', filter: { bulan: 12 }, waspada: 5, kritis: 8, satuan: 'servis' },
        { id: 'usia', label: 'Usia Kendaraan', tipe: 'nilai', field: 'umur', batas: 8, waspadaSelisih: 1, satuan: 'thn' },
        { id: 'odometer', label: 'Odometer', hard: true, tipe: 'nilai', field: 'km', batasTipe: { 'Bus Besar': 250000, 'Van Operasional': 150000, 'MPV / Mobil Dinas VIP': 120000, 'SUV Operasional': 120000 }, waspadaPersen: 0.85, satuan: 'km' },
        { id: 'berkala', label: 'Servis Berkala', tipe: 'jadwal', waspadaKm: 1500 },
        { id: 'nota', label: 'Kelengkapan Nota', tipe: 'nota' },
      ],
    },
  };

  // Field yang bisa diubah di halaman Aturan Risiko, per jenis aturan.
  // path: nama properti di objek aturan. optional: boleh dikosongkan (null).
  const FIELDS = {
    hitung: [
      { path: 'waspada', label: 'Catatan mulai', optional: true },
      { path: 'kritis', label: 'Kritis mulai' },
    ],
    nilai_umur: [
      { path: 'batas', label: 'Maks umur (thn)' },
      { path: 'waspadaSelisih', label: 'Catatan jika sisa ≤ (thn)' },
    ],
    nilai_km: [
      { path: 'batasTipe.Bus Besar', label: 'Batas Bus (km)' },
      { path: 'batasTipe.Van Operasional', label: 'Batas Van (km)' },
      { path: 'batasTipe.MPV / Mobil Dinas VIP', label: 'Batas MPV (km)' },
      { path: 'batasTipe.SUV Operasional', label: 'Batas SUV (km)' },
      { path: 'waspadaPersen', label: 'Catatan mulai (0–1)' },
    ],
    jadwal: [
      { path: 'waspadaKm', label: 'Catatan jika sisa ≤ (km)' },
    ],
    nota: [],
  };

  function fieldsFor(a) {
    if (a.tipe === 'nilai') return a.field === 'umur' ? FIELDS.nilai_umur : FIELDS.nilai_km;
    return FIELDS[a.tipe] || [];
  }

  // Teks acuan dibuat dari angka aturan, jadi tidak pernah tertinggal dari angka sebenarnya.
  function acuanText(a) {
    if (a.tipe === 'hitung') {
      const parts = [];
      if (a.waspada != null) parts.push(`catatan ≥ ${a.waspada}`);
      parts.push(`kritis ≥ ${a.kritis}`);
      return `${parts.join(', ')} ${a.satuan} dalam ${a.filter && a.filter.bulan ? a.filter.bulan + ' bulan' : 'riwayat'}`;
    }
    if (a.tipe === 'nilai' && a.field === 'umur') return `Maks ${a.batas} thn, catatan jika sisa ≤ ${a.waspadaSelisih} thn`;
    if (a.tipe === 'nilai') return `Batas per tipe, catatan mulai ${Math.round((a.waspadaPersen || 1) * 100)}%`;
    if (a.tipe === 'jadwal') return `Tidak boleh terlewat, catatan jika sisa ≤ ${fmt(a.waspadaKm)} km`;
    if (a.tipe === 'nota') return 'Setiap servis wajib nota';
    return '';
  }

  function fmt(n) { return Number(n).toLocaleString('id-ID'); }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function withAcuan(cfg) {
    Object.values(cfg).forEach(t => t.aturan.forEach(a => { a.acuan = acuanText(a); }));
    return cfg;
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.pusat && s.logistik) return withAcuan(s);
    } catch (e) {}
    return withAcuan(clone(DEFAULT));
  }

  function bumpVersi(v) {
    const n = parseInt(String(v).replace(/\D/g, ''), 10);
    return 'v' + (isNaN(n) ? 1 : n + 1);
  }

  // Simpan perubahan. Versi tenant naik setiap kali aturannya disimpan.
  function save(cfg, original) {
    const out = clone(cfg);
    Object.keys(out).forEach(id => {
      const changed = JSON.stringify(out[id].aturan) !== JSON.stringify(original[id].aturan) ||
                      JSON.stringify(out[id].indikasi) !== JSON.stringify(original[id].indikasi);
      if (changed) out[id].versi = bumpVersi(original[id].versi);
      out[id].aturan.forEach(a => { delete a.acuan; });
    });
    localStorage.setItem(KEY, JSON.stringify(out));
    return withAcuan(out);
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return withAcuan(clone(DEFAULT));
  }

  root.NEXA_KONDISI = { load, save, reset, acuanText, fieldsFor, FIELDS, DEFAULT: clone(DEFAULT) };
})(window);
