/* Data perbaikan dan servis milik Admin serta perpindahan tahapnya. Tanpa DOM.
   Tersimpan selama tab browser terbuka, jadi Perbaikan, Servis Berkala, dan Riwayat Perawatan membaca data yang sama.
   Tahap: requested → executing → verify → done; pengajuan yang ditolak menjadi rejected. */
(function (root) {
  const FleetMaster = root.FleetMaster || require('../fleet-master.js');
  const KEY = 'nexa_maint_items_v4';
  const STATUSES = ['Menunggu Approval', 'Tidak Siap Jalan', 'Siap Dengan Catatan', 'Menunggu Verifikasi', 'Ditolak'];
  const READINESS = ['Tidak Siap Jalan', 'Siap Dengan Catatan'];
  const SERVICE_TYPES = ['Servis Rutin', 'Ganti Ban', 'Ganti Aki'];
  const COMPONENTS = { oli: 'Oli & Cairan', rem: 'Sistem Rem', ban: 'Kondisi Ban', aki: 'Aki / Baterai', lampu: 'Kelistrikan & Lampu' };
  const STEPS = ['1. Diajukan Manager', '2. Approve Admin', '3. Eksekusi Manager', '4. Accept Admin'];
  // Langkah yang sedang berjalan di tiap tahap; yang sebelumnya selesai.
  const STEP_AT = { requested: 0, executing: 2, verify: 3, done: 4, rejected: -1 };

  // Nama kendaraan dan tipe armada diambil dari data induk.
  // odo = odometer saat dikerjakan: tidak melebihi odometer unit di FleetMaster, dan tidak lebih kecil dari
  // odometer servis terakhir di FleetMaster.service(plat) pada tanggal sebelumnya.
  const SEED = [
    // PERBAIKAN (kind: 'repair')
    {
      id: 'PRB-031', kind: 'repair', stage: 'verify', plate: 'B 7720 SDA',
      issue: 'Rem utama gagal uji pra-trip & kebocoran seal', date: '2026-11-26',
      odo: 68300, cost: 3250000, shop: 'Auto2000 Sudirman',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Pra-Trip Dedi Wahyu',
      photos: ['Kampas & seal rem baru terpasang', 'Hasil uji tekanan rem bengkel'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-030', kind: 'repair', stage: 'requested', plate: 'B 1234 XY',
      issue: 'AC kabin belakang tidak dingin & kompresor berisik', date: '2026-11-27',
      odo: 105450, cost: 1850000, shop: 'Bengkel Bus Cempaka Putih (Usulan)',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Pasca-Trip Supardi',
      photos: ['Kondisi unit kompresor AC'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-029', kind: 'repair', stage: 'executing', plate: 'B 9014 PQR',
      issue: 'Spion elektrik kiri patah akibat senggolan parkir', date: '2026-11-25',
      odo: 44020, cost: 2150000, shop: 'Honda Pondok Indah',
      readiness: 'Siap Dengan Catatan', requester: 'Sari Manager · Gita Rahayu',
      photos: ['Foto kondisi spion kiri'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-028', kind: 'repair', stage: 'done', plate: 'B 5521 NNO',
      issue: 'Penggantian kampas rem depan & belakang aus', date: '2026-11-12',
      odo: 87800, cost: 1780000, shop: 'Bengkel Resmi Hiace',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Budi Setiadi',
      photos: ['Kampas rem lama', 'Kampas rem baru', 'Uji jalan'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-027', kind: 'repair', stage: 'done', plate: 'B 3381 OPA',
      issue: 'Penggantian alternator pengisian melemah', date: '2026-11-02',
      odo: 56850, cost: 2450000, shop: 'Auto2000 Salemba',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Rahmat',
      photos: ['Alternator baru terpasang', 'Pengujian tegangan 14.2V'],
      checkService: { enabled: false }
    },

    // SERVIS BERKALA (kind: 'service')
    {
      id: 'SRV-041', kind: 'service', stage: 'verify', plate: 'B 8812 FAD',
      serviceType: 'Servis Rutin', date: '2026-11-27',
      odo: 61150, nextKm: 67000, nextDate: '2027-05-27', cost: 2650000, shop: 'Auto2000 Sudirman',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Eksekusi Terjadwal',
      photos: ['Penggantian oli & filter', 'Pengecekan rem & suspensi'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-040', kind: 'service', stage: 'requested', plate: 'B 6602 TRE',
      serviceType: 'Ganti Ban', date: '2026-11-28',
      odo: 34800, nextKm: 65000, nextDate: '2027-11-28', cost: 4800000, shop: 'Bridgestone Tomang (Usulan)',
      readiness: 'Siap Dengan Catatan', requester: 'Sari Manager · Pengajuan Berkala',
      photos: ['Ketebalan alur ban depan'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Tidak Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-039', kind: 'service', stage: 'executing', plate: 'B 7720 SDA',
      serviceType: 'Ganti Aki', date: '2026-11-24',
      odo: 68200, nextKm: 96100, nextDate: '2027-11-24', cost: 3400000, shop: 'Shop&Drive Pusat',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Jadwal Kelistrikan',
      photos: ['Pengukuran CCA aki lama'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Tidak Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-038', kind: 'service', stage: 'done', plate: 'B 5521 NNO',
      serviceType: 'Servis Rutin', date: '2026-11-10',
      odo: 87700, nextKm: 92700, nextDate: '2027-05-10', cost: 2150000, shop: 'Auto2000 Cempaka Putih',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Jadwal 85.000 km',
      photos: ['Ruang mesin bersih', 'Check sheet servis resmi'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-037', kind: 'service', stage: 'done', plate: 'B 9014 PQR',
      serviceType: 'Ganti Ban', date: '2026-10-20',
      odo: 43300, nextKm: 73300, nextDate: '2027-10-20', cost: 5400000, shop: 'Michelin Center Jakarta',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Penggantian Ban 4 Roda',
      photos: ['Ban baru terpasang', 'Spooring & balancing selesai'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
  ];

  // Gambar contoh untuk nota dan foto pengerjaan.
  const PICTURES = {
    nota: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#e9edf5"/><rect x="95" y="12" width="130" height="176" rx="4" fill="#fff" stroke="#cfd6e6"/><rect x="108" y="26" width="70" height="8" rx="2" fill="#1a1f36"/><g fill="#cfd6e6"><rect x="108" y="48" width="104" height="5"/><rect x="108" y="60" width="90" height="5"/><rect x="108" y="72" width="100" height="5"/><rect x="108" y="84" width="80" height="5"/><rect x="108" y="96" width="96" height="5"/></g><rect x="150" y="150" width="62" height="14" rx="2" fill="#2563eb" opacity=".85"/></svg>`,
    work: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#d9dee9"/><rect y="140" width="320" height="60" fill="#b8c0d1"/><rect x="40" y="70" width="240" height="60" rx="14" fill="#52607a"/><rect x="70" y="48" width="130" height="36" rx="10" fill="#6b7a99"/><circle cx="95" cy="138" r="20" fill="#1a1f36"/><circle cx="225" cy="138" r="20" fill="#1a1f36"/><circle cx="95" cy="138" r="8" fill="#9aa3bf"/><circle cx="225" cy="138" r="8" fill="#9aa3bf"/></svg>`,
  };

  // Dipakai selama belum ada yang tersimpan, atau kalau penyimpanan diblokir.
  let memory = SEED.map((item) => {
    const unit = FleetMaster.get(item.plate);
    return { ...item, vehicle: `${item.plate} - ${unit.brand} ${unit.model}`, fleetType: unit.type };
  });

  // Dibaca ulang tiap kali, supaya halaman yang dibuka lagi lewat Back tidak menimpa perubahan dari halaman lain.
  function all() {
    try {
      const saved = JSON.parse(root.sessionStorage.getItem(KEY));
      if (Array.isArray(saved) && saved.length) memory = saved;
    } catch (e) { /* isi rusak atau penyimpanan diblokir: pakai yang di memori */ }
    return memory;
  }
  const get = (id) => all().find((item) => item.id === id);
  function change(item, values, message) {
    Object.assign(item, values);
    try { root.sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* berlaku sampai halaman ditutup */ }
    return { ok: true, message };
  }
  const MOVED = { ok: false, error: 'Tahap pekerjaan ini sudah berubah.' };

  const api = {
    SERVICE_TYPES, STATUSES, READINESS,
    all, get,
    active: (kind) => all().filter((item) => item.kind === kind && item.stage !== 'done'),
    done: (kind) => all().filter((item) => item.kind === kind && item.stage === 'done'),
    model: (item) => item.vehicle.replace(`${item.plate} - `, ''),
    picture: (name) => 'data:image/svg+xml;utf8,' + encodeURIComponent(PICTURES[name]),
    status(item) {
      if (item.stage === 'executing') return item.readiness === 'Siap Dengan Catatan' ? 'Siap Dengan Catatan' : 'Tidak Siap Jalan';
      return { verify: 'Menunggu Verifikasi', done: 'Siap Jalan', rejected: 'Ditolak' }[item.stage] || 'Menunggu Approval';
    },
    steps: (item) => STEPS.map((label, i) => ({ label, state: i < STEP_AT[item.stage] ? 'done' : i === STEP_AT[item.stage] ? 'now' : 'todo' })),
    // null kalau Manager tidak mengisinya.
    checks(item) {
      if (!item.checkService?.enabled) return null;
      const results = item.checkService.items || {};
      return Object.entries(COMPONENTS).map(([key, label]) => ({ label, value: results[key] || 'Lulus' }));
    },

    accept(id) {
      const item = get(id);
      if (item?.stage === 'requested') return change(item, { stage: 'executing', rejectNote: '' }, `${id} di-Approve Admin · Diteruskan ke Eksekusi Manager.`);
      if (item?.stage === 'verify') return change(item, { stage: 'done', readiness: 'Siap Jalan', rejectNote: '' }, `${id} diterima (Accept Admin) · Kendaraan Siap Jalan & masuk Riwayat Perawatan.`);
      return MOVED;
    },
    // Simulasi: di aplikasi sungguhan Manager yang menyelesaikannya.
    finish(id) {
      const item = get(id);
      if (item?.stage !== 'executing') return MOVED;
      return change(item, { stage: 'verify', photos: item.photos?.length ? item.photos : ['Foto pengerjaan bengkel'] }, `Simulasi: Manager menyelesaikan eksekusi ${id} · Menunggu Verifikasi Admin.`);
    },
    reject(id, { readiness, reason }) {
      const item = get(id);
      const note = reason.trim();
      if (!note) return { ok: false, error: 'Alasan penolakan wajib diisi.' };
      if (item?.stage === 'verify') return change(item, { stage: 'executing', readiness, rejectNote: note }, `${id} ditolak · Dikembalikan ke Eksekusi Manager (${readiness}).`);
      if (item?.stage === 'requested') return change(item, { stage: 'rejected', readiness, rejectNote: note }, `${id} ditolak Admin.`);
      return MOVED;
    },
  };

  root.MaintData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
