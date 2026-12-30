/* Menghitung isi dashboard Admin dari data halaman lain, supaya angkanya cocok saat diklik. Tanpa DOM supaya bisa diuji di Node.
   read({ fleet, driver, maint, sale }) menghitung ulang tiap dipanggil; sumber yang tidak disebut memakai data aslinya. */
(function (root) {
  const NexaStatus = root.NexaStatus || require('../ui/status.js');
  const { date } = root.NexaList || require('../ui/list.js');
  const FleetData = root.FleetData || require('./fleet-data.js');
  const DriverData = root.DriverData || require('./driver-data.js');
  const MaintData = root.MaintData || require('./maint-data.js');
  const SaleFlow = root.SaleFlow || require('../sale-flow.js');

  // Jadwal servis belum punya sumber data sendiri, jadi kedua jadwal ini tetap seperti di dashboard lama.
  const SERVICES = [
    { plate: 'B 6602 TRE', date: '2026-11-03', note: 'Servis berkala terlambat 23 hari' },
    { plate: 'B 8812 FAD', date: '2026-12-04', note: 'Servis berkala 62.000 km' },
  ];
  const DOC_NAMES = { 'Pajak Tahunan': 'Pajak tahunan', Asuransi: 'Asuransi kendaraan' };
  const WAITING = ['Menunggu Approval', 'Menunggu Verifikasi'];
  // Urutan judul: keadaan pertama yang masih ada yang disebut.
  const TITLES = ['TIDAK SIAP JALAN', 'BELUM DINILAI', 'SIAP DENGAN CATATAN'];

  const daysLeft = (iso) => Math.ceil((new Date(iso + 'T00:00:00+07:00') - DriverData.TODAY) / 86400000);
  // Dua yang pertama, lalu jumlah sisanya.
  const list = (items, text) => items.slice(0, 2).map(text).join(' & ') + (items.length > 2 ? ` dan ${items.length - 2} lainnya` : '');
  const plates = (items) => list(items, (x) => x.plate);
  const both = (...parts) => parts.filter(Boolean).join(' · ');

  function titleOf(vehicles, count) {
    if (!vehicles.length) return 'Belum ada kendaraan';
    const key = TITLES.find(count);
    return key ? `${count(key)} kendaraan ${NexaStatus.vehicle(key).label.toLowerCase()}` : 'Semua kendaraan siap';
  }

  function dueOf(vehicles, docs) {
    const services = SERVICES.flatMap((s) => {
      const v = vehicles.find((x) => x.plate === s.plate);
      return v ? [{ ...s, v, expired: 'Terlambat' }] : [];
    });
    const papers = docs.map((d) => {
      const name = DOC_NAMES[d.name] || d.name;
      return { v: d.v, date: d.iso, expired: 'Kedaluwarsa', note: d.state === 'KEDALUWARSA' ? `${name} sudah kedaluwarsa` : name };
    });
    return services.concat(papers).sort((a, b) => a.date.localeCompare(b.date)).map(({ v, date: on, note, expired }) => {
      const left = daysLeft(on);
      return { plate: v.plate, model: `${v.brand} ${v.model}`, status: left < 0 ? expired : `${left} hari`, tone: left < 0 ? 'bad' : 'warn', note, date: on };
    });
  }

  function driverRow(d, source) {
    const sim = source.firstSim(d);
    const [simState, mcuState] = [source.simState(sim.exp), source.simState(d.mcu)];
    const bad = (state) => state === 'KEDALUWARSA' || state === 'Belum ada';
    const near = [[simState, sim.exp], [mcuState, d.mcu]].filter(([state]) => state === '≤60 HARI').map(([, iso]) => daysLeft(iso));
    const row = {
      id: d.id, name: d.name,
      sim: { KEDALUWARSA: `${sim.type} kedaluwarsa sejak ${date(sim.exp)}`, '≤60 HARI': `${sim.type} berakhir ${date(sim.exp)}`, BERLAKU: 'Berlaku' }[simState] || simState,
      mcu: { KEDALUWARSA: `Kedaluwarsa sejak ${date(d.mcu)}`, '≤60 HARI': `Berakhir ${date(d.mcu)}`, BERLAKU: 'Berlaku' }[mcuState] || mcuState,
    };
    if (bad(simState) || bad(mcuState)) {
      // Perpanjangan SIM yang sudah diunggah tinggal menunggu verifikasi, asalkan MCU-nya tidak bermasalah.
      const uploaded = simState === 'KEDALUWARSA' && d.pending && !bad(mcuState);
      return { ...row, ...(uploaded ? { status: 'Verifikasi', tone: 'warn', order: -1 } : { status: 'Tidak siap', tone: 'bad', order: -2 }) };
    }
    if (near.length) return { ...row, status: `${Math.min(...near)} hari`, tone: 'warn', order: Math.min(...near) };
    return { ...row, status: 'Lengkap', tone: 'none', order: Infinity };
  }

  function read({ fleet = FleetData, driver = DriverData, maint = MaintData, sale = SaleFlow } = {}) {
    const vehicles = fleet.vehicles();
    const withStatus = (key) => vehicles.filter((v) => v.status === key);
    const count = (key) => withStatus(key).length;
    const melekat = (items) => items.filter((v) => v.cat === 'Melekat').length;
    const pool = (items) => items.length - melekat(items);

    const docs = vehicles.flatMap((v) => fleet.docs(v).filter((d) => d.state !== 'LENGKAP').map((d) => ({ ...d, v })));
    const expired = docs.filter((d) => d.state === 'KEDALUWARSA');
    const due = dueOf(vehicles, docs);
    const services = SERVICES.filter((s) => vehicles.some((v) => v.plate === s.plate));
    const late = services.filter((s) => daysLeft(s.date) < 0).length;

    const blocked = withStatus('TIDAK SIAP JALAN');
    const waiting = (kind) => maint.active(kind).filter((item) => WAITING.includes(maint.status(item)));
    const [repairs, checks] = [waiting('repair'), waiting('service')];
    const uploads = driver.queue().filter((q) => !q.decision);
    const { suggestions, requests } = sale.state();
    const sent = suggestions.filter((s) => s.status === 'Terkirim');
    const pending = requests.filter((r) => r.status === 'Menunggu').sort((a, b) => b.id - a.id);
    const actions = [
      { label: 'Kendaraan Diblokir', sub: plates(blocked), count: blocked.length, icon: 'shield-alert', tone: 'bad', href: 'admin-fleet.html' },
      { label: 'Dokumen Kedaluwarsa', sub: list(expired, (d) => `${d.name} ${d.v.plate} habis ${date(d.iso)}`), count: expired.length, icon: 'file-warning', tone: 'bad', href: 'admin-fleet.html' },
      { label: 'Perbaikan Menunggu Approval Admin', sub: both('Diajukan Manager', plates(repairs)), count: repairs.length, icon: 'wrench', tone: 'warn', href: 'admin-repair.html' },
      { label: 'Verifikasi Dokumen Driver', sub: 'Unggahan dari aplikasi mobile', count: uploads.length, icon: 'id-card', tone: 'warn', href: 'admin-driver.html' },
      { label: 'Servis Berkala Menunggu Accept Admin', sub: both(plates(checks), 'nota & Check Service Manager'), count: checks.length, icon: 'receipt', tone: 'warn', href: 'admin-service.html' },
      { label: 'Saran Auditor Menunggu Diajukan', sub: sent.length ? both(plates(sent), 'usulan penjualan') : 'Tidak ada saran baru', count: sent.length, icon: 'lightbulb', tone: 'warn', href: 'admin-mutation.html#saran' },
      { label: 'Mutasi Menunggu Persetujuan Executive', sub: pending.length ? list(pending, (r) => `${r.plate} · ${r.type.toLowerCase()}`) : 'Tidak ada pengajuan menunggu', count: pending.length, icon: 'arrow-left-right', tone: 'idle', href: 'admin-mutation.html' },
    ];

    const drivers = driver.drivers().map((d) => driverRow(d, driver)).sort((a, b) => (a.order === b.order ? 0 : a.order - b.order));
    const ready = withStatus('SIAP JALAN');
    const share = (key, note) => ({ key, count: count(key), percent: vehicles.length ? Math.round((count(key) / vehicles.length) * 100) : 0, note });
    return {
      title: titleOf(vehicles, count),
      stats: [
        { label: 'Total mobil dinas', value: vehicles.length, unit: 'unit aktif', note: `${pool(vehicles)} Pool (GPS) · ${melekat(vehicles)} Melekat`, icon: 'truck', href: 'admin-fleet.html' },
        { label: 'Armada tidak siap jalan', value: blocked.length, unit: 'unit diblokir', note: `+ ${count('BELUM DINILAI')} belum dinilai hari ini`, icon: 'shield-alert', href: 'admin-fleet.html' },
        { label: 'Dokumen perlu perhatian', value: docs.length, unit: 'dokumen', note: `${expired.length} kedaluwarsa · ${docs.length - expired.length} habis ≤60 hari`, icon: 'file-warning', href: 'admin-fleet.html' },
        { label: 'Servis jatuh tempo', value: services.length, unit: 'jadwal', note: `${late} terlambat · ${services.length - late} dalam ≤30 hari`, icon: 'calendar-clock', href: 'admin-service.html' },
      ],
      readiness: [
        share('SIAP JALAN', `${pool(ready)} Pool · ${melekat(ready)} Melekat`),
        share('SIAP DENGAN CATATAN', 'Boleh jalan, perlu tindak lanjut'),
        share('TIDAK SIAP JALAN', 'Diblokir dari penugasan'),
        share('BELUM DINILAI', 'Belum ada checklist hari ini'),
      ],
      actions: [...actions.filter((a) => a.count), ...actions.filter((a) => !a.count)],
      due,
      drivers: drivers.map(({ order, ...row }) => row),
      driverNote: `${driver.drivers().filter((d) => d.status === 'Active').length} driver aktif · ${drivers.filter((d) => d.status === 'Lengkap').length} siap bertugas`,
    };
  }

  const api = { read };
  root.DashboardData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
