/* Data demo mobil dinas milik Admin beserta perubahannya. Disimpan di memori, kembali ke awal saat halaman dimuat ulang.
   Riwayat servis dari data induk bersama (assets/fleet-master.js), sama dengan yang dilihat Auditor. */
(function (root) {
  const FleetMaster = root.FleetMaster || require('../fleet-master.js');

  const DRIVERS_MASTER = [
    { id: "DRV-001", name: "Supardi Ardiansyah", sims: ["SIM B2", "SIM A"], simState: "BERLAKU", health: "SEHAT", unit: "Pool Kantor Pusat" },
    { id: "DRV-002", name: "Budi Setiadi", sims: ["SIM B1"], simState: "KEDALUWARSA", health: "TIDAK SEHAT", unit: "Pool Operasional Regional 1" },
    { id: "DRV-003", name: "Ahmad Fauzi", sims: ["SIM B2"], simState: "≤60 HARI", health: "IZIN", unit: "Pool Kantor Pusat" },
    { id: "DRV-004", name: "Dedi Wahyu", sims: ["SIM B2"], simState: "KEDALUWARSA", health: "SEHAT", unit: "Pool Bus Antar-Jemput" },
    { id: "DRV-005", name: "Gita Rahayu", sims: ["SIM A", "SIM C"], simState: "BERLAKU", health: "SEHAT", unit: "Pool Transportasi VIP" },
  ];
  const REQUIRED_SIM = { Bus: "SIM B2", Hiace: "SIM B1 / B2", "Mobil Dinas": "SIM A" };
  const UNITS = ['Pool Kantor Pusat', 'Pool Operasional Regional 1', 'Pool Operasional Regional 2', 'Pool Transportasi VIP', 'Pool Bus Antar-Jemput'];

  // Tanggal acuan data demo, supaya status dokumen tidak berubah mengikuti hari ini.
  const TODAY = new Date("2026-11-25T00:00:00+07:00");
  const DEFAULT_DOCS = [
    ["KIR", "2027-05-10"],
    ["STNK", "2027-09-01"],
    ["Pajak Tahunan", "2027-03-20"],
    ["Asuransi", "2027-07-15"],
  ];

  let vehicles = [
    { plate: "B 7720 SDA", brand: "Mercedes-Benz", model: "OH 1626", type: "Bus", year: 2022, unit: "Pool Bus Antar-Jemput", odo: 68420, status: "TIDAK SIAP JALAN", maintenance: true, drivers: ["Dedi Wahyu", "Supardi Ardiansyah"], reason: "Maintenance / Perbaikan: Item kritis rem utama gagal (checklist 06:12). Diblokir dari penugasan." },
    { plate: "B 1190 HJK", brand: "Toyota", model: "Hiace Commuter", type: "Hiace", year: 2021, unit: "Pool Operasional Regional 1", odo: 91250, status: "TIDAK SIAP JALAN", maintenance: false, drivers: ["Budi Setiadi"], reason: "Dokumen kedaluwarsa: KIR habis sejak 18 Nov 2026." },
    { plate: "B 6602 TRE", brand: "Toyota", model: "Innova Zenix", type: "Mobil Dinas", year: 2023, unit: "Pool Transportasi VIP", odo: 34880, status: "TIDAK SIAP JALAN", maintenance: true, drivers: [], reason: "Maintenance: Perawatan berkala terlambat 23 hari dari jadwal." },
    { plate: "B 1234 XY", brand: "Mercedes-Benz", model: "OH 1626", type: "Bus", year: 2020, unit: "Pool Kantor Pusat", odo: 105600, status: "SIAP DENGAN CATATAN", maintenance: true, drivers: ["Supardi Ardiansyah"], reason: "Dalam servis berkala (menunggu accept Admin) & lampu kabut mati." },
    { plate: "B 8812 FAD", brand: "Toyota", model: "Hiace Premio", type: "Hiace", year: 2022, unit: "Pool Operasional Regional 2", odo: 61240, status: "SIAP DENGAN CATATAN", maintenance: false, drivers: ["Ahmad Fauzi"], reason: "Servis berkala jatuh tempo dalam 9 hari." },
    { plate: "B 3307 KLM", brand: "Toyota", model: "Camry", type: "Mobil Dinas", year: 2023, unit: "Pool Transportasi VIP", odo: 27510, status: "SIAP DENGAN CATATAN", maintenance: false, drivers: ["Gita Rahayu"], reason: "Asuransi habis dalam 38 hari." },
    { plate: "B 5521 NNO", brand: "Toyota", model: "Hiace Commuter", type: "Hiace", year: 2021, unit: "Pool Operasional Regional 1", odo: 88300, status: "SIAP DENGAN CATATAN", maintenance: false, drivers: ["Budi Setiadi"], reason: "Telemetri tidak mengirim data lebih dari 15 menit." },
    { plate: "B 9014 PQR", brand: "Honda", model: "CR-V", type: "Mobil Dinas", year: 2022, unit: "Pool Kantor Pusat", odo: 44120, status: "SIAP DENGAN CATATAN", maintenance: false, drivers: ["Gita Rahayu", "Ahmad Fauzi"], reason: "Kerusakan ringan: spion kiri retak." },
    { plate: "B 4470 UVW", brand: "Hino", model: "RK8", type: "Bus", year: 2019, unit: "Pool Bus Antar-Jemput", odo: 132400, status: "SIAP DENGAN CATATAN", maintenance: false, drivers: ["Dedi Wahyu"], reason: "Pajak tahunan habis dalam 21 hari." },
    { plate: "B 3381 OPA", brand: "Toyota", model: "Avanza", type: "Mobil Dinas", year: 2021, unit: "Pool Operasional Regional 2", odo: 57430, status: "BELUM DINILAI", maintenance: false, drivers: [], reason: "Belum ada checklist hari ini dan telemetri tidak mengirim data." },
    { plate: "B 2045 WSX", brand: "Toyota", model: "Hiace Premio", type: "Hiace", year: 2022, unit: "Pool Operasional Regional 1", odo: 72180, status: "BELUM DINILAI", maintenance: false, drivers: [], reason: "Belum ada checklist pra-trip hari ini." },
    { plate: "B 1023 KJA", brand: "Toyota", model: "Hiace Commuter", type: "Hiace", year: 2023, unit: "Pool Operasional Regional 2", odo: 39860, status: "SIAP JALAN", maintenance: false, drivers: ["Ahmad Fauzi"], reason: "Semua dimensi normal." },
    { plate: "B 7781 TQS", brand: "Mercedes-Benz", model: "OH 1626", type: "Bus", year: 2021, unit: "Pool Kantor Pusat", odo: 98750, status: "SIAP JALAN", maintenance: false, drivers: ["Supardi Ardiansyah"], reason: "Semua dimensi normal." },
    { plate: "B 2290 PLM", brand: "Toyota", model: "Innova Zenix", type: "Mobil Dinas", year: 2023, unit: "Pool Transportasi VIP", odo: 22470, status: "SIAP JALAN", maintenance: false, drivers: ["Gita Rahayu"], reason: "Semua dimensi normal." },
    { plate: "B 6614 RRA", brand: "Mitsubishi", model: "Pajero Sport", type: "Mobil Dinas", year: 2022, unit: "Pool Operasional Regional 1", odo: 51690, status: "SIAP JALAN", maintenance: false, drivers: ["Ahmad Fauzi"], reason: "Semua dimensi normal." },
    { plate: "B 5108 GTA", brand: "Hino", model: "RK8", type: "Bus", year: 2020, unit: "Pool Bus Antar-Jemput", odo: 118320, status: "SIAP JALAN", maintenance: false, drivers: ["Dedi Wahyu"], reason: "Semua dimensi normal." },
  ];

  const MELEKAT = { "B 6602 TRE": "Kepala Biro Umum", "B 3307 KLM": "Sekretaris Daerah" };
  const ENGINE = { Bus: ["OM 906 LA", "Solar"], Hiace: ["1GD-FTV", "Solar"], "Mobil Dinas": ["2.0L Bensin", "Bensin"] };
  const DOC_OVERRIDES = {
    "B 1190 HJK": { KIR: "2026-11-18" },
    "B 1234 XY": { KIR: "2027-01-09" },
    "B 3307 KLM": { Asuransi: "2027-01-02" },
    "B 4470 UVW": { "Pajak Tahunan": "2026-12-16" },
  };
  vehicles.forEach((v, i) => {
    v.cat = MELEKAT[v.plate] ? 'Melekat' : 'Pool';
    v.holder = MELEKAT[v.plate] || 'Bergantian (Pool)';
    v.vin = 'MHF' + ['AB8GS', 'SS22P', 'HX02P', 'BZ1FB'][i % 4] + String(1203456 + i * 48271).slice(-7) + 'P0';
    [v.engine, v.fuel] = ENGINE[v.type];
    v.docs = Object.fromEntries(DEFAULT_DOCS.map(([name, iso]) => [name, (DOC_OVERRIDES[v.plate] || {})[name] || iso]));
  });

  // [tanggal, driver, tujuan, km awal, km akhir, pra, pasca, temuan]; dari checklist pra/pasca-trip dan penugasan Manager
  const USAGE = {
    "B 7720 SDA": [
      ["2026-11-25", "Dedi Wahyu", "Antar-jemput Rute A", 68380, 68420, "GAGAL", "-", "Rem utama gagal uji pra-trip, perjalanan dibatalkan"],
      ["2026-11-24", "Supardi Ardiansyah", "Antar-jemput Rute B", 68236, 68380, "LOLOS", "CATATAN", "Pedal rem terasa dalam di akhir rute"],
      ["2026-11-22", "Dedi Wahyu", "Kunjungan kerja Kab. Kendal", 67994, 68236, "LOLOS", "LOLOS", "-"],
    ],
    "B 9014 PQR": [
      ["2026-11-24", "Gita Rahayu", "Rapat koordinasi Provinsi", 44040, 44120, "LOLOS", "CATATAN", "Spion kiri retak (terserempet di parkiran)"],
      ["2026-11-21", "Ahmad Fauzi", "Antar dokumen ke Bappeda", 43988, 44040, "LOLOS", "LOLOS", "-"],
      ["2026-11-19", "Budi Setiadi", "Monitoring lapangan Kec. Mijen", 43790, 43988, "LOLOS", "CATATAN", "Ban kanan depan aus, perlu dicek"],
    ],
    "B 1234 XY": [
      ["2026-11-24", "Supardi Ardiansyah", "Study tour pegawai", 105310, 105600, "CATATAN", "CATATAN", "Lampu kabut kiri mati"],
      ["2026-11-20", "Supardi Ardiansyah", "Antar-jemput Rute C", 105170, 105310, "LOLOS", "LOLOS", "-"],
    ],
    "B 2290 PLM": [
      ["2026-11-24", "Gita Rahayu", "Antar tamu dinas ke bandara", 22410, 22470, "LOLOS", "LOLOS", "-"],
    ],
  };

  let types = ['Bus', 'Hiace', 'Mobil Dinas'];
  // Riwayat dicatat per plat. Kalau plat diubah, catat plat riwayatnya supaya tidak hilang; null berarti tidak punya riwayat.
  const historyPlate = {};

  const clean = (plate) => String(plate).trim().replace(/\s+/g, ' ').toUpperCase();
  // B7720SDA, B-7720-SDA, dan B 7720 SDA adalah plat yang sama.
  const same = (a, b) => clean(a).replace(/[\s-]/g, '') === clean(b).replace(/[\s-]/g, '');
  const get = (plate) => vehicles.find((v) => same(v.plate, plate)) || null;
  const historyOf = (plate) => (plate in historyPlate ? historyPlate[plate] : plate);
  const DUPLICATE = { ok: false, error: 'Plat nomor sudah terdaftar.' };

  function docState(iso) {
    const days = Math.ceil((new Date(iso + 'T00:00:00+07:00') - TODAY) / 86400000);
    if (days < 0) return 'KEDALUWARSA';
    return days <= 60 ? '≤60 HARI' : 'LENGKAP';
  }

  const api = {
    UNITS,
    REQUIRED_SIM,
    drivers: DRIVERS_MASTER,
    vehicles: () => vehicles.slice(),
    get,
    docs: (v) => DEFAULT_DOCS.map(([name, fallback]) => {
      const iso = (v.docs && v.docs[name]) || fallback;
      return { name, iso, state: docState(iso) };
    }),
    usage: (plate) => (USAGE[historyOf(plate)] || []).map(([date, driver, dest, from, to, pre, post, finding]) => ({ date, driver, dest, from, to, pre, post, finding })),
    services: (plate) => FleetMaster.service(historyOf(plate)).map(({ date, kind, odo, cost }) => ({ date, kind, odo, cost })),

    add(payload) {
      if (get(payload.plate)) return { ...DUPLICATE };
      vehicles.unshift({ ...payload, plate: clean(payload.plate), status: 'BELUM DINILAI', maintenance: false });
      return { ok: true };
    },
    update(plate, payload) {
      const v = get(plate);
      if (!v) return { ok: false };
      const next = payload.plate === undefined ? v.plate : clean(payload.plate);
      const owner = get(next);
      if (owner && owner !== v) return { ...DUPLICATE };
      if (next !== v.plate) {
        historyPlate[next] = historyOf(v.plate);
        historyPlate[v.plate] = null;
      }
      Object.assign(v, payload, { plate: next });
      return { ok: true };
    },
    remove(plates) {
      const before = vehicles.length;
      vehicles = vehicles.filter((v) => !plates.some((plate) => same(plate, v.plate)));
      return before - vehicles.length;
    },
    setDrivers(plate, names) { get(plate).drivers = names.slice(); },

    types: () => types.slice(),
    typeCount: (name) => vehicles.filter((v) => v.type === name).length,
    addType(name) {
      const text = String(name || '').trim();
      if (!text) return { ok: false, error: 'Nama tipe tidak boleh kosong.' };
      const existing = types.find((t) => t.toLowerCase() === text.toLowerCase());
      if (existing) return { ok: false, error: `Tipe "${existing}" sudah tersedia dan dipilih.`, existing };
      types.push(text);
      return { ok: true };
    },
    removeType(name) {
      const used = api.typeCount(name);
      if (used) return { ok: false, error: `Tipe "${name}" tidak dapat dihapus karena masih dipakai oleh ${used} armada.` };
      if (types.length <= 1) return { ok: false, error: 'Minimal harus tersedia 1 tipe mobil dinas.' };
      types = types.filter((t) => t !== name);
      return { ok: true };
    },
  };

  root.FleetData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
