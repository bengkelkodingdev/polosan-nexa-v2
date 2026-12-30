/* Data demo driver milik Admin beserta perubahannya: SIM, dokumen, kesehatan, plotting, dan antrean verifikasi.
   Disimpan di memori, kembali ke awal saat halaman dimuat ulang. Tanpa DOM supaya bisa diuji di Node. */
(function (root) {
  const { date } = root.NexaList || require('../ui/list.js');

  // req: SIM yang disarankan untuk armada itu.
  const FLEET = [
    { value: '-', label: 'Belum di-plot' },
    { value: 'B 7720 SDA - Bus', label: 'B 7720 SDA · Mercedes-Benz OH 1626 (Bus · Pool)', req: 'SIM B2' },
    { value: 'B 1234 XY - Bus Medium', label: 'B 1234 XY · Mercedes-Benz OH 1626 (Bus · Pool)', req: 'SIM B2' },
    { value: 'B 5521 NNO - Hiace Commuter', label: 'B 5521 NNO · Toyota Hiace Commuter (Hiace · Pool)', req: 'SIM B1' },
    { value: 'B 8812 FAD - Hiace Premio', label: 'B 8812 FAD · Toyota Hiace Premio (Hiace · Pool)', req: 'SIM B1' },
    { value: 'B 2290 PLM - Innova Zenix', label: 'B 2290 PLM · Toyota Innova Zenix (Mobil Dinas · Melekat)', req: 'SIM A' },
    { value: 'B 9014 PQR - CR-V', label: 'B 9014 PQR · Honda CR-V (Mobil Dinas · Pool)', req: 'SIM A' },
    { value: 'B 6614 RRA - Pajero Sport', label: 'B 6614 RRA · Mitsubishi Pajero Sport (Mobil Dinas · Pool)', req: 'SIM A' },
  ];
  const UNITS = ['Pool Kantor Pusat', 'Pool Operasional Regional 1', 'Pool Operasional Regional 2', 'Pool Transportasi VIP', 'Pool Bus Antar-Jemput'];
  const ASSIGN = ['Pool (bergantian)', 'Tetap (pejabat)'];
  const SIM_TYPES = ['SIM A', 'SIM B1', 'SIM B2', 'SIM C'];
  const ACCOUNTS = ['Active', 'Under Review', 'Suspended', 'On Leave'];
  // Tanggal acuan data demo, sama dengan fleet-data.js.
  const TODAY = new Date('2026-11-25T00:00:00+07:00');

  // trips: [tanggal, plat, tujuan, km, temuan]. pending: perpanjangan SIM sudah diunggah lewat aplikasi mobile.
  let drivers = [
    {
      id: "DRV-001", name: "Supardi Ardiansyah", user: "supardi", phone: "081122334455", email: "supardi.a@nexa.test",
      addr: "Jl. Pandanaran No. 12, Semarang Tengah, Kota Semarang, Jawa Tengah 50134",
      join: "2022-01-12", status: "Active", mcu: "2027-05-10",
      vehicle: "B 1234 XY - Bus Medium", inc: 0, nip: "198705122010011003", unit: "Pool Kantor Pusat", assign: "Pool (bergantian)", cert: "2027-09-01",
      sims: [
        { type: "SIM B2", num: "SIM-B2-990123", exp: "2027-03-12" },
        { type: "SIM A", num: "SIM-A-990124", exp: "2028-04-18" },
      ],
      trips: [["2026-11-24", "B 7720 SDA", "Antar-jemput Rute B", 144, "Pedal rem terasa dalam di akhir rute"], ["2026-11-24", "B 1234 XY", "Study tour pegawai", 290, "Lampu kabut kiri mati"], ["2026-11-20", "B 1234 XY", "Antar-jemput Rute C", 140, "-"]]
    },
    {
      id: "DRV-002", name: "Budi Setiadi", user: "budi.s", phone: "081299887766", email: "budi.setiadi@nexa.test",
      addr: "Jl. Gajah Raya No. 45, Gayamsari, Kota Semarang, Jawa Tengah 50166",
      join: "2022-03-05", status: "Active", mcu: "2027-02-01",
      vehicle: "B 5521 NNO - Hiace Commuter", inc: 1, nip: "198911032012011005", unit: "Pool Operasional Regional 1", assign: "Pool (bergantian)", cert: "2026-12-30", pending: true,
      sims: [
        { type: "SIM B1", num: "SIM-B1-441290", exp: "2026-09-04" },
      ],
      trips: [["2026-11-19", "B 9014 PQR", "Monitoring lapangan Kec. Mijen", 198, "Ban kanan depan aus, perlu dicek"]]
    },
    {
      id: "DRV-003", name: "Ahmad Fauzi", user: "ahmad.f", phone: "081233445566", email: "ahmad.fauzi@nexa.test",
      addr: "Jl. Imam Bonjol No. 207, Pendrikan Kidul, Kec. Semarang Tengah, Kota Semarang, Jawa Tengah 50131",
      join: "2023-06-18", status: "Under Review", mcu: "2026-12-15",
      vehicle: "-", inc: 0, nip: "199202142015011002", unit: "Pool Kantor Pusat", assign: "Pool (bergantian)", cert: "2027-04-11",
      sims: [
        { type: "SIM B2", num: "SIM-B2-881231", exp: "2027-01-20" },
      ],
      trips: [["2026-11-21", "B 9014 PQR", "Antar dokumen ke Bappeda", 52, "-"]]
    },
    {
      id: "DRV-004", name: "Dedi Wahyu", user: "dedi.w", phone: "081244556677", email: "dedi.wahyu@nexa.test",
      addr: "Jl. Setiabudi No. 88, Banyumanik, Kota Semarang, Jawa Tengah 50263",
      join: "2023-01-10", status: "Suspended", mcu: "",
      vehicle: "B 7720 SDA - Bus", inc: 3, nip: "198301302008011004", unit: "Pool Bus Antar-Jemput", assign: "Pool (bergantian)", cert: "",
      sims: [
        { type: "SIM B2", num: "SIM-B2-772109", exp: "2026-03-14" },
      ],
      trips: [["2026-11-25", "B 7720 SDA", "Antar-jemput Rute A", 40, "Rem utama gagal uji pra-trip, perjalanan dibatalkan"], ["2026-11-22", "B 7720 SDA", "Kunjungan kerja Kab. Kendal", 242, "-"]]
    },
    {
      id: "DRV-005", name: "Gita Rahayu", user: "gita.r", phone: "081277889900", email: "gita.rahayu@nexa.test",
      addr: "Jl. Pemuda No. 3, Semarang Tengah, Kota Semarang, Jawa Tengah 50139",
      join: "2023-08-20", status: "Active", mcu: "2027-09-20",
      vehicle: "B 2290 PLM - Innova Zenix", inc: 0, nip: "199506212019012001", unit: "Pool Transportasi VIP", assign: "Tetap (pejabat)", cert: "2028-02-11",
      sims: [
        { type: "SIM A", num: "SIM-A-220199", exp: "2028-06-30" },
        { type: "SIM C", num: "SIM-C-220200", exp: "2027-11-12" },
      ],
      trips: [["2026-11-24", "B 9014 PQR", "Rapat koordinasi Provinsi", 80, "Spion kiri retak (terserempet di parkiran)"], ["2026-11-24", "B 2290 PLM", "Antar tamu dinas ke bandara", 60, "-"]]
    },
  ].map((d) => ({ ...d, trips: d.trips.map(([on, plate, dest, km, finding]) => ({ date: on, plate, dest, km, finding })) }));
  // Tidak memakai ulang nomor driver yang sudah dihapus, supaya alamat lamanya tidak membuka orang lain.
  let lastId = drivers.length;

  // Deklarasi pra-trip hari ini. Dicatat per ID supaya tidak hilang saat nama driver diubah.
  const PRETRIP = {
    'DRV-001': ['SEHAT', '25 Nov 2026 05:42'],
    'DRV-002': ['TIDAK SEHAT', '25 Nov 2026 06:05'],
    'DRV-003': ['IZIN', '25 Nov 2026 05:30'],
    'DRV-004': ['SEHAT', '25 Nov 2026 05:55'],
    'DRV-005': ['SEHAT', '25 Nov 2026 06:12'],
  };
  // Unggahan dari aplikasi mobile. Namanya dicatat saat drivernya dihapus, karena unggahannya tetap ada.
  const QUEUE = [
    { id: 'DOK-1', by: 'DRV-002', name: '', doc: 'SIM A (perpanjangan)', sent: '25 Nov 2026 08:14', decision: '' },
    { id: 'DOK-2', by: 'DRV-004', name: '', doc: 'SIM B2 (perpanjangan)', sent: '24 Nov 2026 16:40', decision: '' },
    { id: 'DOK-3', by: 'DRV-005', name: '', doc: 'Sertifikat P3K', sent: '23 Nov 2026 10:02', decision: '' },
  ];

  const get = (id) => drivers.find((d) => d.id === id) || null;

  function stateOf(iso, normal) {
    if (!iso) return 'Belum ada';
    const days = Math.ceil((new Date(iso + 'T00:00:00+07:00') - TODAY) / 86400000);
    if (days < 0) return 'KEDALUWARSA';
    return days <= 60 ? '≤60 HARI' : normal;
  }
  const docState = (iso) => stateOf(iso, 'LENGKAP');

  const api = {
    TODAY, FLEET, UNITS, ASSIGN, SIM_TYPES, ACCOUNTS,
    drivers: () => drivers.slice(),
    get,
    add(payload) {
      const driver = { mcu: '', inc: 0, cert: '', trips: [], ...payload, id: 'DRV-' + String(++lastId).padStart(3, '0') };
      drivers.unshift(driver);
      return driver;
    },
    update(id, payload) { Object.assign(get(id), payload, { id }); },
    remove(ids) {
      QUEUE.filter((q) => ids.includes(q.by) && get(q.by)).forEach((q) => { q.name = get(q.by).name; });
      drivers = drivers.filter((d) => !ids.includes(d.id));
    },
    toggleSuspend(id) {
      const driver = get(id);
      driver.status = driver.status === 'Suspended' ? 'Active' : 'Suspended';
      return driver.status;
    },
    plot(id, { assign, vehicle }) { Object.assign(get(id), { assign, vehicle }); },

    // SIM yang paling cepat habis.
    firstSim: (driver) => driver.sims.slice().sort((a, b) => (a.exp || '9999').localeCompare(b.exp || '9999'))[0] || { type: '', num: '', exp: '' },
    simState: (iso) => stateOf(iso, 'BERLAKU'),
    docState,
    health(driver) {
      const [value, time] = PRETRIP[driver.id] || ['Belum Pra-Trip', ''];
      return { value, time };
    },
    docs: (driver) => [
      { name: 'KTP', until: 'Seumur hidup', source: 'Admin', state: 'LENGKAP' },
      ...driver.sims.map((s) => ({ name: `${s.type} (${s.num})`, until: date(s.exp), source: driver.pending ? 'Mobile' : 'Admin', state: driver.pending ? 'MENUNGGU VERIFIKASI' : docState(s.exp) })),
      { name: 'Sertifikat Defensive Driving', until: date(driver.cert), source: 'Admin', state: docState(driver.cert) },
    ],
    // null kalau belum di-plot. SIM B2 mencukupi untuk armada yang menyarankan SIM B1.
    fits(driver, vehicle) {
      const { req } = FLEET.find((f) => f.value === vehicle) || {};
      if (!req) return null;
      const types = driver.sims.map((s) => s.type);
      return { ok: types.includes(req) || (req === 'SIM B1' && types.includes('SIM B2')), need: req, have: types.join(', ') };
    },

    queue: () => QUEUE.map((q) => ({ id: q.id, driver: (get(q.by) || q).name, doc: q.doc, sent: q.sent, decision: q.decision })),
    decide(id, approved) { QUEUE.find((q) => q.id === id).decision = approved ? 'Disetujui' : 'Ditolak'; },
  };

  root.DriverData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
