/* FleetTrack Nexa v2 · Manager
   Logika bersama semua halaman Manager (manager.html, manager-*.html).
   Halaman yang ditampilkan dibaca dari <body data-page="...">; tab dari #hash.
   Data simulasi disimpan di localStorage sehingga tetap sama saat berpindah halaman. */
// ═══════════ DATA CONTOH (selaras dengan halaman Admin) ═══════════
const TODAY = '2026-11-25';
const KEY = 'nexa-manager-v11';
// Pengingat istirahat setelah mengemudi tanpa henti selama ini (jam). Tidak memblokir Driver.
const REST_REMINDER = 4;

const veh = (plate, model, type, unit, odo, status, reason, holder) => ({ plate, model, type, unit, odo, status, reason, holder: holder || '' });
const drv = (id, name, sim, exp, decl, hos, types) => ({ id, name, sim, exp, decl, hos, types });
const trp = (id, v, d, date, start, end, dest, stage, extra) => Object.assign({ id, v, d, date, endDate: date, start, end, dest, stage, pre: stage !== 'Terjadwal', gate: stage !== 'Terjadwal' ? 'Lolos' : 'Belum Diperiksa', odoEnd: null, km: 0, note: '' }, extra || {});

// Tiap mobil pool punya 3 Driver tetap: urutan pertama Driver utama, dua lainnya cadangan.
// null diisi Driver contoh tambahan di bawah.
const TEAM_PLAN = {
  'B 7720 SDA': ['DRV-004', null, null], 'B 1190 HJK': ['DRV-002', null, null], 'B 1234 XY': ['DRV-008', null, null],
  'B 8812 FAD': ['DRV-011', null, null], 'B 5521 NNO': [null, null, null], 'B 9014 PQR': [null, null, null],
  'B 4470 UVW': [null, null, null], 'B 3381 OPA': [null, null, null], 'B 2045 WSX': [null, null, null],
  'B 1023 KJA': ['DRV-006', null, null], 'B 7781 TQS': ['DRV-010', null, null], 'B 2290 PLM': ['DRV-005', null, 'DRV-003'],
  'B 6614 RRA': ['DRV-009', null, null], 'B 5108 GTA': ['DRV-007', 'DRV-001', null],
};
const EXTRA_NAMES = ['Bayu Saputra', 'Candra Wibowo', 'Dimas Pratama', 'Edi Susanto', 'Feri Kurniawan', 'Galih Permana', 'Hari Santoso', 'Imam Syafii', 'Joko Purnomo', 'Kurnia Adi', 'Lukman Hakim', 'Mulyono', 'Nanang Qosim', 'Oki Firmansyah', 'Purwanto', 'Rahmat Hidayat', 'Sigit Prabowo', 'Teguh Widodo', 'Untung Basuki', 'Wahyu Nugraha', 'Yanto Wijaya', 'Zaenal Arifin', 'Arif Rahman', 'Bagus Setyo', 'Danang Aji', 'Endro Wicaksono', 'Gunawan', 'Heru Cahyono', 'Iwan Setiadi', 'Krisna Bayu', 'Maman Suryadi'];
const SKILLS = { Bus: ['B2', ['Bus', 'Hiace']], Hiace: ['B1', ['Hiace', 'Mobil Dinas']], 'Mobil Dinas': ['A', ['Mobil Dinas']] };
function withTeams(data) {
  let n = 0;
  data.teams = {};
  Object.entries(TEAM_PLAN).forEach(([plate, slots]) => {
    const [sim, types] = SKILLS[data.vehicles.find((v) => v.plate === plate).type];
    data.teams[plate] = slots.map((id) => {
      if (id) return id;
      const extra = drv('DRV-' + String(12 + n).padStart(3, '0'), EXTRA_NAMES[n], sim, '2027-09-30', 'fit', 0, types);
      n += 1;
      data.drivers.push(extra);
      return extra.id;
    });
  });
  // Catatan jam kerja contoh: mengemudi hari ini, kerja hari ini, dan total minggu ini.
  data.drivers.forEach((d, i) => {
    d.driveToday = d.hos ? +(d.hos + (i % 3) * 0.5).toFixed(2) : 0;
    d.workToday = d.driveToday ? +(d.driveToday + 1 + (i % 4) * 0.5).toFixed(2) : 0;
    d.week = +(d.workToday + 10 + ((i * 7) % 22)).toFixed(2);
  });
  // Anomali perjalanan (simulasi) dan riwayat pengingat ke Driver.
  data.reminders = [];
  Object.assign(data.alerts.find((a) => a.id === 'AL-02'), { kind: 'driving', trip: 'TR-0242' });
  data.alerts.splice(1, 0,
    { id: 'AL-05', level: 'Tinggi', kind: 'driving', v: 'B 7781 TQS', d: 'DRV-010', trip: 'TR-0242', title: 'Melebihi batas kecepatan', detail: '95 km/jam di Tol Semarang–Solo (batas 80 km/jam) · 2 menit lalu', state: 'Aktif' },
    { id: 'AL-06', level: 'Tinggi', kind: 'driving', v: 'B 6614 RRA', d: 'DRV-009', trip: 'TR-0244', title: 'Keluar dari rute', detail: '3,2 km dari rute menuju Kec. Mijen · 6 menit lalu', state: 'Aktif' });
  // Jadwal contoh memakai Driver utama mobilnya.
  data.trips.find((t) => t.id === 'TR-0247').d = data.teams['B 2045 WSX'][0];
  // Contoh keberangkatan hari ini dengan kondisi berbeda.
  const team = (plate, i) => data.teams[plate][i];
  data.trips.push(
    trp('TR-0249', 'B 9014 PQR', team('B 9014 PQR', 0), TODAY, '14:00', '16:00', 'Antar berkas ke Kantor Gubernur', 'Terjadwal', { pre: true }),
    trp('TR-0250', 'B 4470 UVW', 'DRV-001', TODAY, '15:00', '18:00', 'Antar-jemput peserta pelatihan', 'Terjadwal', { pre: true, checkOpt: { fast: true }, loan: 'Driver utama dan kedua cadangan sedang cuti bersama' }),
    trp('TR-0251', 'B 1190 HJK', team('B 1190 HJK', 1), TODAY, '13:30', '16:30', 'Kunjungan lapangan Kec. Tembalang', 'Terjadwal'),
    trp('TR-0252', 'B 1234 XY', team('B 1234 XY', 0), TODAY, '16:00', '19:00', 'Antar rombongan kunjungan kerja', 'Terjadwal'),
    trp('TR-0253', 'B 3381 OPA', team('B 3381 OPA', 0), TODAY, '15:30', '17:00', 'Survei lokasi kegiatan', 'Terjadwal'),
  );
  // Kernet untuk penugasan Bus (Driver tim yang tidak sedang dipakai) dan surat tugas contoh.
  const busyIds = data.trips.filter((t) => ['Terjadwal', 'Berjalan', 'Menunggu Pengembalian'].includes(t.stage)).map((t) => t.d);
  data.trips.forEach((t, i) => {
    t.tripType = t.tripType || (t.endDate && t.endDate > t.date ? 'inap' : 'antar');
    t.st = t.st || { no: '090/ST/' + String(300 + i) + '/XI/2026', file: 'surat-tugas-' + t.id.toLowerCase() + '.pdf' };
    if (data.vehicles.find((v) => v.plate === t.v).type !== 'Bus' || t.kernet) return;
    const crew = (data.teams[t.v] || []).filter((id) => id !== t.d);
    t.kernet = crew.find((id) => !busyIds.includes(id)) || crew[0] || '';
    if (t.kernet && ['Terjadwal', 'Berjalan', 'Menunggu Pengembalian'].includes(t.stage)) busyIds.push(t.kernet);
  });
  return data;
}

const SEED = () => withTeams({
  vehicles: [
    veh('B 7720 SDA', 'Mercedes-Benz OH 1626', 'Bus', 'Pool Bus Antar-Jemput', 68420, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 1190 HJK', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 1', 91250, 'TIDAK SIAP JALAN', 'KIR kedaluwarsa sejak 18 Nov 2026.'),
    veh('B 6602 TRE', 'Toyota Innova Zenix', 'Mobil Dinas', 'Pool Transportasi VIP', 34880, 'SIAP JALAN', 'Semua dimensi normal.', 'Kepala Biro Umum'),
    veh('B 1234 XY', 'Mercedes-Benz OH 1626', 'Bus', 'Pool Kantor Pusat', 105600, 'SIAP DENGAN CATATAN', 'KIR habis dalam 45 hari.'),
    veh('B 8812 FAD', 'Toyota Hiace Premio', 'Hiace', 'Pool Operasional Regional 2', 61240, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 3307 KLM', 'Toyota Camry', 'Mobil Dinas', 'Pool Transportasi VIP', 27510, 'SIAP DENGAN CATATAN', 'Asuransi habis dalam 38 hari.', 'Sekretaris Daerah'),
    veh('B 5521 NNO', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 1', 88300, 'SIAP DENGAN CATATAN', 'Telemetri tidak mengirim data lebih dari 15 menit.'),
    veh('B 9014 PQR', 'Honda CR-V', 'Mobil Dinas', 'Pool Kantor Pusat', 44120, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 4470 UVW', 'Hino RK8', 'Bus', 'Pool Bus Antar-Jemput', 132400, 'SIAP DENGAN CATATAN', 'Pajak tahunan habis dalam 21 hari.'),
    veh('B 3381 OPA', 'Toyota Avanza', 'Mobil Dinas', 'Pool Operasional Regional 2', 57430, 'BELUM DINILAI', 'Belum ada cek sebelum berangkat hari ini.'),
    veh('B 2045 WSX', 'Toyota Hiace Premio', 'Hiace', 'Pool Operasional Regional 1', 72180, 'BELUM DINILAI', 'Belum ada cek sebelum berangkat hari ini.'),
    veh('B 1023 KJA', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 2', 39860, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 7781 TQS', 'Mercedes-Benz OH 1626', 'Bus', 'Pool Kantor Pusat', 98750, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 2290 PLM', 'Toyota Innova Zenix', 'Mobil Dinas', 'Pool Transportasi VIP', 22470, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 6614 RRA', 'Mitsubishi Pajero Sport', 'Mobil Dinas', 'Pool Operasional Regional 1', 51690, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 5108 GTA', 'Hino RK8', 'Bus', 'Pool Bus Antar-Jemput', 118320, 'SIAP JALAN', 'Semua dimensi normal.'),
  ],
  drivers: [
    drv('DRV-001', 'Supardi Ardiansyah', 'B2', '2027-03-12', 'fit', 1.5, ['Bus', 'Hiace', 'Mobil Dinas']),
    drv('DRV-002', 'Budi Setiadi', 'B1', '2026-09-04', 'tidak', 0, ['Hiace', 'Mobil Dinas']),
    drv('DRV-003', 'Ahmad Fauzi', 'B1', '2027-01-20', 'izin', 0, ['Hiace', 'Mobil Dinas']),
    drv('DRV-004', 'Dedi Wahyu', 'B2', '2026-03-14', 'fit', 0, ['Bus']),
    drv('DRV-005', 'Gita Rahayu', 'A', '2028-06-30', 'fit', 2.1, ['Mobil Dinas']),
    drv('DRV-006', 'Eko Prasetyo', 'B1', '2027-08-02', 'fit', 3.5, ['Hiace', 'Mobil Dinas']),
    drv('DRV-007', 'Agus Setiawan', 'B2', '2027-05-18', 'fit', 0.8, ['Bus', 'Hiace', 'Mobil Dinas']),
    drv('DRV-008', 'Hendra Wijaya', 'B2', '2027-10-11', null, 0, ['Bus', 'Hiace']),
    drv('DRV-009', 'Rudi Hartono', 'B1', '2027-02-14', 'fit', 1.0, ['Hiace', 'Mobil Dinas']),
    drv('DRV-010', 'Slamet Riyadi', 'B2', '2027-04-09', 'fit', 4.2, ['Bus']),
    drv('DRV-011', 'Fajar Nugroho', 'B1', '2027-06-22', 'fit', 3.4, ['Hiace', 'Mobil Dinas']),
  ],
  trips: [
    trp('TR-0244', 'B 6614 RRA', 'DRV-009', TODAY, '08:30', '15:00', 'Monitoring lapangan Kec. Mijen', 'Berjalan', { pos: [-7.0600, 110.3200] }),
    trp('TR-0243', 'B 2290 PLM', 'DRV-005', TODAY, '08:00', '12:00', 'Rapat koordinasi Provinsi', 'Berjalan', { pos: [-6.9932, 110.4203] }),
    trp('TR-0242', 'B 7781 TQS', 'DRV-010', TODAY, '05:30', '11:30', 'Antar-jemput Rute A', 'Berjalan', { pos: [-7.0800, 110.4100] }),
    trp('TR-0241', 'B 1023 KJA', 'DRV-006', TODAY, '07:00', '15:00', 'Dinas lapangan Ungaran', 'Berjalan', { pos: [-7.1397, 110.4050] }),
    trp('TR-0240', 'B 5108 GTA', 'DRV-007', TODAY, '05:00', '07:30', 'Antar-jemput Rute C', 'Menunggu Pengembalian'),
    trp('TR-0245', 'B 8812 FAD', 'DRV-011', TODAY, '13:00', '17:00', 'Antar tamu dinas ke bandara', 'Terjadwal'),
    trp('TR-0246', 'B 5108 GTA', 'DRV-001', '2026-11-26', '06:00', '09:00', 'Antar-jemput Rute B', 'Terjadwal'),
    trp('TR-0247', 'B 2045 WSX', 'DRV-009', '2026-11-27', '07:00', '17:00', 'Kab. Kendal', 'Terjadwal', { endDate: '2026-11-29', tripType: 'inap', purpose: 'Kunjungan kerja monitoring proyek', stay: 'Hotel Sae Inn Kendal', stops: ['Kantor Bappeda Kendal'], pax: 6 }),
    trp('TR-0239', 'B 1234 XY', 'DRV-001', '2026-11-24', '07:00', '17:00', 'Study tour pegawai', 'Selesai', { km: 290, odoEnd: 105600 }),
    trp('TR-0238', 'B 9014 PQR', 'DRV-005', '2026-11-24', '09:00', '13:00', 'Rapat koordinasi Provinsi', 'Selesai', { km: 80, odoEnd: 44120 }),
    trp('TR-0237', 'B 7720 SDA', 'DRV-004', '2026-11-22', '07:00', '16:00', 'Kunjungan kerja Kab. Kendal', 'Selesai', { km: 242, odoEnd: 68236 }),
    trp('TR-0236', 'B 9014 PQR', 'DRV-003', '2026-11-21', '10:00', '12:00', 'Antar dokumen ke Bappeda', 'Selesai', { km: 52, odoEnd: 44040 }),
  ],
  alerts: [
    { id: 'AL-02', level: 'Sedang', v: '', d: 'DRV-010', title: 'Slamet Riyadi belum istirahat sejak 4 jam lalu', detail: '4 j 12 m mengemudi tanpa henti · perjalanan TR-0242. Pengingat, Driver tidak diblokir.', state: 'Aktif' },
    { id: 'AL-03', level: 'Tinggi', v: 'B 1190 HJK', title: 'KIR kedaluwarsa', detail: 'Habis sejak 18 Nov 2026. Kendaraan diblokir sistem.', state: 'Aktif' },
    { id: 'AL-04', level: 'Sedang', v: 'B 5521 NNO', title: 'Telemetri tidak mengirim data', detail: 'Lebih dari 15 menit. Periksa perangkat sebelum penugasan.', state: 'Aktif' },
  ],
  services: [
    { id: 'SV-01', v: 'B 6602 TRE', type: 'Servis Berkala', shop: 'Toyota Cempaka Putih', nextKm: 35000, nextDate: '2026-11-02', history: [
      { date: '2026-05-02', odo: 30100, cost: 1250000, shop: 'Toyota Cempaka Putih', status: 'approved', version: 1, note: '', by: 'Admin', log: [] } ] },
    { id: 'SV-02', v: 'B 7781 TQS', type: 'Servis Berkala', shop: 'Mercedes-Benz Semarang', nextKm: 98000, nextDate: '2027-01-15', history: [
      { date: '2026-07-15', odo: 93000, cost: 3400000, shop: 'Mercedes-Benz Semarang', status: 'approved', version: 1, note: '', by: 'Manager', log: [] } ] },
    { id: 'SV-03', v: 'B 8812 FAD', type: 'Servis Berkala', shop: 'Bengkel Resmi Hiace', nextKm: 62000, nextDate: '2026-12-04', history: [
      { date: '2026-06-04', odo: 57100, cost: 1600000, shop: 'Bengkel Resmi Hiace', status: 'approved', version: 1, note: '', by: 'Admin', log: [] } ] },
    { id: 'SV-04', v: 'B 1234 XY', type: 'Servis Berkala', shop: 'Auto2000 Sudirman', nextKm: 110500, nextDate: '2027-05-18', history: [
      { date: '2026-11-18', odo: 105500, cost: 2350000, shop: 'Auto2000 Sudirman', status: 'pending', version: 1, note: '', by: 'Manager', log: [] } ] },
    { id: 'SV-05', v: 'B 2290 PLM', type: 'Ganti Oli', shop: 'Toyota Pandanaran', nextKm: 25000, nextDate: '2027-04-09', history: [
      { date: '2026-10-09', odo: 20000, cost: 650000, shop: 'Toyota Pandanaran', status: 'revision', version: 1, note: 'Foto nota buram, nominal tidak terbaca. Mohon unggah ulang.', by: 'Manager', log: [] } ] },
    { id: 'SV-06', v: 'B 3381 OPA', type: 'Inspeksi Aset Berkala', shop: '', nextKm: null, nextDate: '2026-12-10', history: [] },
  ],
  orders: [
    { id: 'WO-032', v: 'B 9014 PQR', issue: 'Spion kiri retak', source: 'Laporan pasca-trip 24 Nov · Gita Rahayu', priority: 'Rendah', status: 'report', photos: 1 },
    { id: 'WO-031', v: 'B 7720 SDA', issue: 'Rem utama gagal saat cek sebelum berangkat', source: 'Cek sebelum berangkat 25 Nov · Dedi Wahyu', priority: 'Kritis', status: 'review', photos: 2 },
    { id: 'WO-030', v: 'B 1190 HJK', issue: 'Lampu kabut kiri mati', source: 'Laporan pasca-trip 24 Nov · Budi Setiadi', priority: 'Rendah', status: 'approved', photos: 1 },
    { id: 'WO-029', v: 'B 3307 KLM', issue: 'AC tidak dingin', source: 'Temuan Manager · 18 Nov 2026', priority: 'Rendah', status: 'info', photos: 1, note: 'Sejak kapan AC tidak dingin, dan apakah unit masih dipakai rute harian?' },
    { id: 'WO-028', v: 'B 5521 NNO', issue: 'Kampas rem aus', source: 'Cek sebelum berangkat 4 Nov · Budi Setiadi', priority: 'Rendah', status: 'verify', actual: 1780000, photos: 1, nota: true, work: 2 },
    { id: 'WO-027', v: 'B 7720 SDA', issue: 'Ban belakang aus, perlu diganti', source: 'Laporan pasca-trip 20 Okt · Dedi Wahyu', priority: 'Rendah', status: 'revision', actual: 6400000, photos: 1, nota: true, work: 1, note: 'Foto nota buram, nominal tidak terbaca. Mohon unggah ulang nota asli dari bengkel.' },
    { id: 'WO-025', v: 'B 2290 PLM', issue: 'Wiper kanan tidak berfungsi', source: 'Temuan Manager · 12 Nov 2026', priority: 'Rendah', status: 'done', actual: 275000, photos: 1, nota: true, work: 2 },
    { id: 'WO-024', v: 'B 6614 RRA', issue: 'Kaca film terkelupas', source: 'Temuan Manager · 8 Nov 2026', priority: 'Rendah', status: 'rejected', photos: 1, note: 'Tidak memengaruhi keselamatan. Dijadwalkan bersama servis berkala.' },
  ],
});

let db;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  db = saved && Array.isArray(saved.trips) && saved.teams && saved.services ? saved : SEED();
} catch (e) { db = SEED(); }

const ui = { fleetQ: '', sideQ: '', page: {}, calMode: 'Bulan', calDate: TODAY, selected: null, readyFilter: 'all', typeQuery: '', repairView: 'active', up: {}, readyQuery: '' };

// ═══════════ HELPER ═══════════
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const V = (p) => db.vehicles.find((x) => x.plate === p);
const D = (id) => db.drivers.find((x) => x.id === id);
const T = (id) => db.trips.find((x) => x.id === id);
const iso = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const day = (s) => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const weekStart = (s) => addDays(s, -((day(s).getDay() + 6) % 7));
const fmtDate = (s, o) => day(s).toLocaleDateString('id-ID', o || { day: 'numeric', month: 'short', year: 'numeric' });
const short = (s) => fmtDate(s, { day: 'numeric', month: 'short' });
const num = (n) => Number(n || 0).toLocaleString('id-ID');
const rp = (n) => 'Rp ' + num(n);
const diffDays = (a, b) => Math.round((day(a) - day(b)) / 864e5);

function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'fixed bottom-5 right-5 z-[70] max-w-sm flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a1f36] text-white text-xs font-semibold shadow-lg';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function commit(msg) { save(); closeModal(); render(); if (msg) toast(msg); }
function resetDemo() { if (confirm('Kembalikan seluruh data simulasi seperti semula?')) { db = SEED(); commit('Data demo dikembalikan.'); } }
const nextId = (list, prefix, pad) => prefix + String(Math.max(0, ...list.map((x) => parseInt(String(x.id).replace(/\D/g, ''), 10) || 0)) + 1).padStart(pad, '0');

// ═══════════ KOMPONEN UI ═══════════
const TONE = {
  g: 'bg-emerald-50 text-emerald-700 border-emerald-200', y: 'bg-amber-50 text-amber-700 border-amber-200',
  r: 'bg-rose-50 text-rose-700 border-rose-200', n: 'bg-slate-100 text-slate-600 border-slate-200',
  b: 'bg-blue-50 text-blue-700 border-blue-200', p: 'bg-violet-50 text-violet-700 border-violet-200',
};
const BADGES = {
  'SIAP JALAN': 'g', 'SIAP DENGAN CATATAN': 'y', 'TIDAK SIAP JALAN': 'r', 'BELUM DINILAI': 'n',
  'SIAP BERTUGAS': 'g', 'SIAP DENGAN PEMANTAUAN': 'y', 'TIDAK SIAP BERTUGAS': 'r', 'BELUM CEK KESIAPAN': 'n',
  Terjadwal: 'b', Berjalan: 'g', 'Menunggu Pengembalian': 'y', Selesai: 'n', Dibatalkan: 'r',
  Lolos: 'g', 'Tidak Lolos': 'r', 'Belum Diperiksa': 'y',
  Menunggu: 'y', Disetujui: 'g', Ditolak: 'r', Diajukan: 'y',
  Kritis: 'r', Tinggi: 'y', Sedang: 'b', Rendah: 'n', Aktif: 'r', Ditindaklanjuti: 'b',
  'Usulan Admin': 'p', Dikonfirmasi: 'g', 'Perlu Jadwal Ulang': 'y',
};
const badge = (label, tone) => `<span class="inline-flex px-2.5 py-1 rounded-full text-[10.5px] font-bold border whitespace-nowrap ${TONE[tone || BADGES[label] || 'n']}">${esc(label)}</span>`;
const icon = (name, cls) => `<i data-lucide="${name}" class="${cls || 'size-4'}"></i>`;
const BTN = {
  primary: 'bg-[#2563eb] text-white hover:bg-[#1d4ed8] shadow-xs',
  plain: 'bg-white border border-[#d0d6e8] text-[#4b5675] hover:bg-[#f5f7fb]',
  danger: 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50',
  green: 'bg-[#16a34a] text-white hover:bg-[#15803d] shadow-xs',
};
function btn(label, onclick, kind, opt) {
  const o = opt || {};
  return `<button type="button" onclick="${onclick}" ${o.disabled ? 'disabled' : ''} title="${esc(o.title || '')}" class="inline-flex items-center justify-center gap-1.5 h-8.5 px-3 py-1.5 rounded-[7px] text-[12px] font-semibold whitespace-nowrap transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${BTN[kind || 'plain']}">${o.icon ? icon(o.icon, 'size-3.5') : ''}${label}</button>`;
}
const head = (title, sub, actions) => `<div class="mb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div><h1 class="text-2xl font-bold text-[#1a1f36]">${title}</h1><p class="text-sm text-[#52607a] mt-1">${sub}</p></div><div class="flex flex-wrap gap-2">${actions || ''}</div></div>`;
const card = (title, body, opt) => { const o = opt || {}; return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden ${o.cls || ''}"><div class="px-4 sm:px-5 py-3.5 border-b border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3"><div><h2 class="text-[14px] font-bold text-[#111827]">${title}</h2>${o.sub ? `<p class="text-[12px] text-[#9aa3bf] mt-0.5">${o.sub}</p>` : ''}</div><div class="flex flex-wrap items-center gap-2">${o.actions || ''}</div></div>${body}</section>`; };
const table = (cols, rows, empty) => `<div class="overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr class="border-b border-[#e4e8f0] bg-[#f8f9fc]">${cols.map((c) => `<th class="py-3 px-4 text-[10.5px] font-bold text-[#9aa3bf] uppercase tracking-[0.6px] whitespace-nowrap">${c}</th>`).join('')}</tr></thead><tbody class="divide-y divide-[#f1f3f9] text-[13px] text-[#52607a]">${rows.map((r) => `<tr class="hover:bg-[#f8f9fc] transition-colors">${r.map((c) => `<td class="py-3 px-4 align-middle">${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="py-10 text-center text-sm text-[#9aa3bf]">${empty || 'Belum ada data.'}</td></tr>`}</tbody></table></div>`;
const two = (a, b, mono) => `<p class="font-bold text-[#1a1f36] whitespace-nowrap ${mono ? 'font-mono text-[12.5px]' : ''}">${esc(a)}</p><p class="text-[11.5px] text-[#9aa3bf]">${esc(b)}</p>`;
const kpi = (label, value, note, ic, color, href) => `<a href="${href || '#' + CURRENT}" class="relative overflow-hidden block bg-white rounded-xl border border-[#e4e8f0] shadow-xs p-5 hover:shadow-md transition-all"><span class="absolute inset-x-0 top-0 h-1" style="background:${color}"></span><div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-[11.5px] font-semibold uppercase tracking-[.5px] text-[#9aa3bf]">${label}</p><p class="mt-1 text-[28px] font-extrabold leading-none text-[#111827] tracking-[-1px]">${value}</p></div><div class="flex size-10 shrink-0 items-center justify-center rounded-[10px]" style="background:${color}14;color:${color}">${icon(ic, 'size-5')}</div></div><p class="mt-3 text-[12px] text-[#9aa3bf]">${note}</p></a>`;
const tabs = (page, list, active) => `<div role="tablist" class="inline-flex max-w-full overflow-x-auto p-1 rounded-lg bg-white border border-[#e4e8f0] mb-5">${list.map(([key, label, ic, count]) => `<a role="tab" aria-selected="${key === active}" href="#${page}/${key}" class="flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold whitespace-nowrap ${key === active ? 'bg-[#222845] text-white' : 'text-[#52607a] hover:bg-[#f5f7fb]'}">${icon(ic)}${label}${count != null ? `<span class="rounded-full bg-[#f1f3f9] px-1.5 py-0.5 text-[10.5px] font-bold text-[#52607a]">${count}</span>` : ''}</a>`).join('')}</div>`;
const FIELD = 'w-full h-10 px-3 text-[13px] border border-[#d0d6e8] rounded-lg text-[#111827] bg-white focus:outline-none focus:border-[#2563eb]';
const field = (label, control, cls) => `<label class="block ${cls || ''}"><span class="block text-xs font-semibold text-[#374151] mb-1.5">${label}</span>${control}</label>`;
const options = (list, sel) => list.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
const select = (attrs, list, sel) => `<select ${attrs} class="h-9 px-3 text-[12.5px] font-medium border border-[#e4e8f0] rounded-lg bg-white text-[#1a1f36] focus:outline-none focus:border-[#2563eb]">${options(list, sel)}</select>`;
const note = (text, tone) => `<div class="rounded-lg border px-3.5 py-3 text-[12.5px] ${TONE[tone || 'b']}">${text}</div>`;
const info = (label, value) => `<div><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">${label}</p><div class="mt-1 text-[13px] font-semibold text-[#111827]">${value}</div></div>`;

function modal(title, sub, body, actions, wide) {
  $('modal-root').innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center p-4"><div class="fixed inset-0 bg-black/50" onclick="closeModal()"></div><div role="dialog" aria-modal="true" class="relative w-full ${wide === 'xl' ? 'max-w-5xl' : wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-[#e4e8f0]"><div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#e4e8f0]"><div><h3 class="text-lg font-bold text-[#111827]">${esc(title)}</h3><p class="text-xs text-[#9aa3bf] mt-0.5">${esc(sub || '')}</p></div><button type="button" onclick="closeModal()" title="Tutup" class="text-gray-400 hover:text-gray-600 p-1">${icon('x', 'size-5')}</button></div><div class="p-6 space-y-4 overflow-y-auto">${body}</div>${actions ? `<div class="px-6 py-4 border-t border-[#e4e8f0] flex flex-wrap justify-end gap-2.5">${actions}</div>` : ''}</div></div>`;
  icons();
}
function closeModal() { $('modal-root').innerHTML = ''; }
function icons() { if (window.lucide) lucide.createIcons(); }

// ═══════════ ATURAN KESIAPAN & PENUGASAN ═══════════
const ONGOING = ['Berjalan', 'Menunggu Pengembalian'];
const OPEN = ['Terjadwal', ...ONGOING];
const vBusy = (p, ignore) => db.trips.some((t) => t.v === p && t.id !== ignore && ONGOING.includes(t.stage));
// Driver dianggap bertugas juga saat menjadi kernet.
const dBusy = (d, ignore) => db.trips.some((t) => (t.d === d || t.kernet === d) && t.id !== ignore && ONGOING.includes(t.stage));
const poolVehicles = () => db.vehicles.filter((v) => !v.holder && !v.retired);

function dStatus(d) {
  if (d.exp < TODAY) return ['TIDAK SIAP BERTUGAS', 'SIM kedaluwarsa'];
  if (d.decl === 'tidak') return ['TIDAK SIAP BERTUGAS', 'Menyatakan tidak fit saat cek kesiapan'];
  if (d.decl === 'izin') return ['TIDAK SIAP BERTUGAS', 'Sedang izin'];
  if (!d.decl) return ['BELUM CEK KESIAPAN', 'Belum mengirim cek sebelum berangkat hari ini'];
  if (diffDays(d.exp, TODAY) <= 60) return ['SIAP DENGAN PEMANTAUAN', 'SIM habis ≤60 hari'];
  return ['SIAP BERTUGAS', 'Tidak ada catatan'];
}
const fmtH = (h) => { const m = Math.round((h || 0) * 60); return Math.floor(m / 60) + ' j ' + String(m % 60).padStart(2, '0') + ' m'; };
const needsRest = (d) => d.hos >= REST_REMINDER;
// Pengingat lembut: hanya penanda, tidak mengubah status.
const restBadge = (d) => (needsRest(d) ? badge('Belum istirahat ' + REST_REMINDER + ' jam', 'y') : '');
const workText = (d) => fmtH(d.driveToday) + ' mengemudi · ' + fmtH(d.workToday) + ' kerja hari ini';

// Penugasan bisa berhari-hari: rentang dari tanggal+jam berangkat sampai tanggal+jam kembali.
const endOf = (t) => t.endDate || t.date;
const span = (t) => [t.date + ' ' + t.start, endOf(t) + ' ' + t.end];
const overlap = (a, b) => { const [as, ae] = span(a), [bs, be] = span(b); return as < be && bs < ae; };
const activeOn = (t, date) => t.date <= date && date <= endOf(t);
const tripDays = (t) => diffDays(endOf(t), t.date) + 1;
// Teks jadwal: "08:00–16:00", atau "27 Nov 07:00 – 29 Nov 17:00 (3 hari)" bila berhari-hari.
const tripTitle = (t) => (t.purpose ? t.purpose + ' · ' + t.dest : t.dest);
const tripSearch = (t) => [t.dest, t.purpose, ...(t.stops || []), t.kernet && D(t.kernet) ? D(t.kernet).name : ''].join(' ');
const TRIP_TYPES = { antar: 'Antar-jemput', inap: 'Menginap' };
const CAPACITY = { Bus: 40, Hiace: 15, 'Mobil Dinas': 7 };
const needsKernet = (plate) => !!V(plate) && V(plate).type === 'Bus';
// Surat tugas opsional: dipakai untuk menampilkan tombol lampirkan, bukan syarat berangkat.
const hasSt = (t) => !!(t.st && (t.st.file || t.st.no));
const tripTime = (t) => (endOf(t) === t.date ? t.start + '–' + t.end : short(t.date) + ' ' + t.start + ' – ' + short(endOf(t)) + ' ' + t.end + ' (' + tripDays(t) + ' hari)');

// Daftar alasan penugasan ditolak. Kosong berarti boleh disimpan.
function assignProblems(a, ignore) {
  const v = V(a.v), d = D(a.d), out = [];
  if (!v || !d) return ['Pilih kendaraan dan driver.'];
  if (!a.date || !a.start || !a.end) return ['Lengkapi tanggal dan waktu.'];
  if (a.date < TODAY) out.push('Tanggal sudah lewat.');
  if (endOf(a) < a.date) out.push('Tanggal kembali tidak boleh sebelum tanggal berangkat.');
  else if (endOf(a) === a.date && a.start >= a.end) out.push('Jam kembali harus setelah jam berangkat.');
  if (v.holder || v.retired) out.push('Kendaraan tidak termasuk armada pool.');
  if (v.status === 'TIDAK SIAP JALAN') out.push('Kendaraan diblokir oleh sistem safety: ' + v.reason);
  if (d.exp < endOf(a)) out.push('SIM driver tidak berlaku sampai tanggal kembali.');
  if (a.date === TODAY && dStatus(d)[0] === 'TIDAK SIAP BERTUGAS') out.push('Driver tidak siap bertugas hari ini: ' + dStatus(d)[1] + '.');
  if (!d.types.includes(v.type)) out.push('Kompetensi driver tidak mencakup tipe ' + v.type + '.');
  db.trips.filter((t) => t.id !== ignore && OPEN.includes(t.stage) && overlap(t, a)).forEach((t) => {
    if (t.v === a.v) out.push('Kendaraan sudah dipakai pada ' + t.id + ': ' + tripTime(t) + '.');
    if (t.d === a.d) out.push('Driver sudah bertugas pada ' + t.id + ': ' + tripTime(t) + '.');
    if (t.kernet && t.kernet === a.d) out.push('Driver sudah bertugas sebagai kernet pada ' + t.id + ': ' + tripTime(t) + '.');
    if (a.kernet && (t.d === a.kernet || t.kernet === a.kernet)) out.push('Kernet sudah bertugas pada ' + t.id + ': ' + tripTime(t) + '.');
  });
  // Kernet (khusus Bus): harus bisa menggantikan pengemudi.
  const k = a.kernet && needsKernet(a.v) ? D(a.kernet) : null;
  if (k) {
    if (k.id === a.d) out.push('Kernet tidak boleh sama dengan pengemudi.');
    if (!k.types.includes('Bus')) out.push('Kernet harus punya SIM B2 untuk Bus.');
    if (k.exp < endOf(a)) out.push('Kernet: SIM tidak berlaku sampai tanggal kembali.');
    if (a.date === TODAY && dStatus(k)[0] === 'TIDAK SIAP BERTUGAS') out.push('Kernet tidak siap bertugas hari ini: ' + dStatus(k)[1] + '.');
  }
  return out;
}

function gateChecks(t) {
  const v = V(t.v), d = D(t.d);
  return [
    ['Jadwal keberangkatan hari ini', t.date <= TODAY],
    ['Cek sebelum berangkat diterima', t.pre],
    ['Kendaraan boleh jalan', ['SIAP JALAN', 'SIAP DENGAN CATATAN'].includes(v.status)],
    ['Driver siap bertugas', ['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN'].includes(dStatus(d)[0])],
    ['Kompetensi sesuai tipe kendaraan', d.types.includes(v.type)],
    ['Kendaraan dan driver tidak sedang bertugas', !vBusy(t.v, t.id) && !dBusy(t.d, t.id)],
    ...(needsKernet(t.v) ? [['Kernet ditugaskan dan siap', !!t.kernet && !!D(t.kernet) && dStatus(D(t.kernet))[0] !== 'TIDAK SIAP BERTUGAS' && !dBusy(t.kernet, t.id)]] : []),
  ];
}

// ═══════════ FORM PENUGASAN ═══════════
const teamOf = (plate) => db.teams[plate] || [];
const teamPlate = (driverId) => Object.keys(db.teams).find((p) => db.teams[p].includes(driverId));
const teamRole = (plate, driverId) => (teamOf(plate)[0] === driverId ? 'Utama' : 'Cadangan');
// Alasan seorang Driver tidak bisa dipilih untuk jadwal tersebut.
const driverProblems = (a, d) => assignProblems({ ...a, d }).filter((p) => /driver/i.test(p));
const teamAvailable = (a) => teamOf(a.v).some((d) => !driverProblems(a, d).length);
// Pilihan awal form: mobil pertama yang punya Driver tim tanpa benturan pada tanggal tersebut.
function defaultAssign(plate, date, driverId) {
  const base = { date: date || '2026-11-26', endDate: date || '2026-11-26', start: '08:00', end: '16:00' };
  let cars = plate ? [plate] : poolVehicles().sort((a, b) => V_STATUS.indexOf(a.status) - V_STATUS.indexOf(b.status)).map((v) => v.plate);
  if (!plate && driverId) cars = cars.filter((p) => teamOf(p).includes(driverId));
  for (const v of cars) for (const d of driverId ? [driverId] : teamOf(v)) if (!assignProblems({ ...base, v, d }).length) return { ...base, v, d };
  return { ...base, v: cars[0], d: driverId || teamOf(cars[0])[0] };
}
// ─── Pilih mobil: pencarian dengan gambar kecil ───
// current = tampilan mobil terpilih (dengan panah); selain itu satu baris di daftar pilihan.
function vehOption(plate, current) {
  const v = V(plate);
  return `${vehicleImage(v, 'xs')}<span class="min-w-0 flex-1"><span class="block font-mono text-[13px] font-bold text-[#111827]">${v.plate}</span><span class="block truncate text-[11.5px] text-[#9aa3bf]">${esc(v.model)} · ${v.type} · ${teamOf(plate).length ? 'tim ' + esc(D(teamOf(plate)[0]).name) : 'belum ada tim'}</span></span>${badge(SHORT_STATUS[v.status] || v.status, BADGES[v.status])}${current ? icon('chevrons-up-down', 'size-4 shrink-0 text-[#9aa3bf]') : ''}`;
}
function vehOptions(query) {
  const q = (query || '').trim().toLowerCase(), chosen = $('assign-form') ? formValues().v : '';
  const list = poolVehicles().filter((v) => !q || [v.plate, v.model, v.type].join(' ').toLowerCase().includes(q))
    .sort((a, b) => V_STATUS.indexOf(a.status) - V_STATUS.indexOf(b.status) || a.plate.localeCompare(b.plate));
  return list.map((v) => `<li><button type="button" onclick="pickVehicle('${v.plate}')" class="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#f5f7fb] ${v.plate === chosen ? 'bg-blue-50/60' : ''} ${v.status === 'TIDAK SIAP JALAN' ? 'opacity-60' : ''}">${vehOption(v.plate)}</button></li>`).join('')
    || '<li class="px-3 py-6 text-center text-[12.5px] text-[#9aa3bf]">Tidak ada mobil yang cocok.</li>';
}
function toggleVehPicker(open) {
  const menu = $('veh-menu'), show = open ?? menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !show);
  if (show) { $('veh-q').value = ''; $('veh-list').innerHTML = vehOptions(''); icons(); $('veh-q').focus(); }
}
function pickVehicle(plate) {
  $('assign-form').elements.v.value = plate;
  $('veh-current').innerHTML = vehOption(plate, true);
  toggleVehPicker(false);
  icons();
  checkAssign();
}
function openAssign(plate, date, driverId) {
  ui.up = { st: '' };
  const a = defaultAssign(plate, date, driverId);
  const body = `
    <form id="assign-form" data-preset="${a.d}" class="grid grid-cols-1 sm:grid-cols-2 gap-4" oninput="checkAssign()" onsubmit="event.preventDefault()">
      <div id="veh-picker" class="sm:col-span-2">
        <p class="block text-xs font-semibold text-[#374151] mb-1.5">Mobil Dinas *</p>
        <input type="hidden" name="v" value="${a.v}">
        <button type="button" id="veh-current" onclick="toggleVehPicker()" class="w-full flex items-center gap-3 rounded-lg border border-[#d0d6e8] bg-white px-3 py-2 text-left hover:border-[#2563eb]">${vehOption(a.v, true)}</button>
        <div id="veh-menu" class="hidden mt-1.5 rounded-lg border border-[#d0d6e8] bg-white shadow-sm overflow-hidden">
          <div class="p-2 border-b border-[#e4e8f0]"><label class="relative block">${icon('search', 'size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input id="veh-q" type="search" oninput="event.stopPropagation();$('veh-list').innerHTML=vehOptions(this.value);icons()" placeholder="Cari plat, model, atau tipe" aria-label="Cari mobil" class="w-full h-9 pl-8 pr-2.5 text-[12.5px] border border-[#e4e8f0] rounded-md focus:outline-none focus:border-[#2563eb]"></label></div>
          <ul id="veh-list" class="max-h-64 overflow-y-auto divide-y divide-[#f1f3f9]">${vehOptions('')}</ul>
        </div>
      </div>
      <div class="sm:col-span-2"><p class="text-xs font-semibold text-[#374151] mb-1.5">Driver mobil ini *</p><div id="assign-team" class="space-y-2"></div></div>
      <div class="sm:col-span-2 -mt-2 rounded-lg border border-dashed border-[#d0d6e8] px-3 py-2.5">
        <label class="flex items-start gap-3 cursor-pointer">
          <input type="radio" name="team" value="other" id="assign-other-radio" class="mt-1">
          <span class="min-w-0 flex-1"><span class="block text-[13px] font-bold text-[#111827]">Pilih Driver lain</span><span class="block text-[11.5px] text-[#9aa3bf]">Driver dari tim mobil lain, wajib menulis alasan</span></span>
          ${icon('user-plus', 'size-4 text-[#9aa3bf] mt-0.5')}
        </label>
        <p id="assign-all-off" class="hidden mt-2.5 rounded-md bg-amber-50 px-2.5 py-2 text-[12px] font-semibold text-amber-800">Ketiga Driver mobil ini tidak bisa bertugas pada jadwal tersebut.</p>
        <div id="assign-borrow" class="hidden mt-3 space-y-3">
          ${field('Driver lain *', `<select name="borrow" id="assign-borrow-d" class="${FIELD}"></select>`)}
          ${field('Alasan memakai Driver lain *', `<textarea name="reason" rows="2" placeholder="Misal: Driver utama sakit dan cadangan sedang bertugas" class="${FIELD} h-auto py-2"></textarea>`)}
        </div>
      </div>
      <div id="kernet-box" class="sm:col-span-2 hidden">
        ${field('Kernet * <span class="font-normal text-[#9aa3bf]">(khusus Bus · SIM B2, bisa menggantikan pengemudi)</span>', `<select name="kernet" id="kernet-select" class="${FIELD}"></select>`)}
        <div id="kernet-reason-box" class="hidden mt-3">${field('Alasan memakai kernet dari tim lain *', `<textarea name="kernetReason" rows="2" class="${FIELD} h-auto py-2"></textarea>`)}</div>
      </div>
      <div class="sm:col-span-2"><p class="text-xs font-semibold text-[#374151] mb-1.5">Jenis perjalanan *</p><div class="grid grid-cols-2 gap-2">
        ${[['antar', 'Antar-jemput', 'Pulang-pergi di hari yang sama', 'repeat'], ['inap', 'Menginap', 'Dinas berhari-hari', 'bed-double']].map(([k, l, sub, ic]) => `<label class="flex items-start gap-2.5 rounded-lg border border-[#e4e8f0] px-3 py-2.5 cursor-pointer hover:bg-[#f5f7fb] has-[:checked]:border-[#2563eb] has-[:checked]:bg-blue-50/40"><input type="radio" name="tripType" value="${k}" ${k === 'antar' ? 'checked' : ''} class="mt-0.5"><span><span class="flex items-center gap-1.5 text-[13px] font-bold text-[#111827]">${icon(ic, 'size-3.5')}${l}</span><span class="block text-[11.5px] text-[#9aa3bf]">${sub}</span></span></label>`).join('')}
      </div></div>
      ${field('Tanggal berangkat *', `<input name="date" type="date" min="${TODAY}" value="${a.date}" onchange="if(this.form.endDate.value<this.value)this.form.endDate.value=this.value;this.form.endDate.min=this.value" class="${FIELD}">`)}
      ${field('Jam berangkat *', `<input name="start" type="time" value="${a.start}" class="${FIELD}">`)}
      ${field('Estimasi tanggal kembali *', `<input name="endDate" type="date" min="${a.date}" value="${a.endDate}" class="${FIELD}">`)}
      ${field('Estimasi jam kembali *', `<input name="end" type="time" value="${a.end}" class="${FIELD}">`)}
      <p id="assign-days" class="sm:col-span-2 -mt-2 text-[11.5px] text-[#9aa3bf]">Untuk dinas luar kota yang berhari-hari, isi tanggal kembali yang berbeda.</p>
      <div id="stay-box" class="sm:col-span-2 hidden">${field('Lokasi menginap', `<input name="stay" placeholder="Misal: Hotel Grand Kendal" class="${FIELD}">`)}</div>
      ${field('Tujuan utama *', `<input name="dest" value="" placeholder="Misal: Kantor Bupati Kendal" class="${FIELD}">`, 'sm:col-span-2')}
      <div class="sm:col-span-2 -mt-2"><div id="stops" class="space-y-2"></div><button type="button" onclick="addStop()" class="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563eb] hover:underline">${icon('plus', 'size-3.5')}Tambah titik singgah</button></div>
      ${field('Keperluan *', `<input name="purpose" placeholder="Misal: Rapat koordinasi monitoring proyek" class="${FIELD}">`, 'sm:col-span-2')}
      ${field('Jumlah penumpang <span class="font-normal text-[#9aa3bf]">(opsional)</span>', `<input name="pax" type="number" min="1" placeholder="Misal: 12" class="${FIELD}">`)}
      ${field('Nomor surat tugas <span class="font-normal text-[#9aa3bf]">(opsional)</span>', `<input name="stNo" placeholder="Misal: 090/ST/BU/XI/2026" class="${FIELD}">`)}
      <div class="sm:col-span-2"><div id="zone-st">${uploadZone('st')}</div></div>
    </form>
    <div id="assign-check"></div>`;
  const actions = btn('Batal', 'closeModal()') +
    `<button type="button" id="assign-submit" onclick="submitAssign()" class="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-[7px] text-[12px] font-semibold disabled:opacity-45 disabled:cursor-not-allowed ${BTN.primary}">Simpan Penugasan</button>`;
  modal('Buat Penugasan', 'Penugasan untuk kendaraan pool.', body, actions);
  checkAssign();
}
const formValues = () => Object.fromEntries(new FormData($('assign-form')));
function addStop() {
  const box = $('stops');
  box.insertAdjacentHTML('beforeend', `<div class="flex items-center gap-2"><span class="w-20 shrink-0 text-[11.5px] font-semibold text-[#52607a]">Singgah ${box.children.length + 1}</span><input name="stop" placeholder="Misal: Kantor Bappeda" class="${FIELD}"><button type="button" onclick="this.parentElement.remove();renumberStops();checkAssign()" title="Hapus titik singgah" class="p-1.5 rounded-md text-[#9aa3bf] hover:bg-[#fef2f2] hover:text-[#dc2626]">${icon('x', 'size-4')}</button></div>`);
  icons();
  box.lastElementChild.querySelector('input').focus();
}
function renumberStops() { [...$('stops').children].forEach((row, i) => (row.firstElementChild.textContent = 'Singgah ' + (i + 1))); }
// Pilihan kernet: Driver tim bus (selain pengemudi) dulu, lalu Driver lain yang punya SIM untuk Bus.
function kernetOptions(plate, driverId, selected) {
  if (!needsKernet(plate)) return '<option value="">Tidak perlu (bukan Bus)</option>';
  const team = teamOf(plate).filter((id) => id !== driverId);
  const others = db.drivers.filter((x) => !teamOf(plate).includes(x.id) && x.id !== driverId && x.types.includes('Bus'));
  const opt = (x, label) => `<option value="${x.id}" ${x.id === selected ? 'selected' : ''}>${esc(x.name)} · ${label} · ${SHORT_STATUS[dStatus(x)[0]]}</option>`;
  return `<option value="">Pilih kernet…</option><optgroup label="Tim bus ini">${team.map((id) => opt(D(id), teamRole(plate, id))).join('')}</optgroup><optgroup label="Driver lain (wajib alasan)">${others.map((x) => opt(x, 'tim ' + (teamPlate(x.id) || '-'))).join('')}</optgroup>`;
}
// Menyesuaikan form dengan jenis perjalanan dan tipe kendaraan.
function syncTripForm(a) {
  const form = $('assign-form'), el = form && form.elements;
  if (!el || !el.endDate) return;
  const inap = a.tripType === 'inap';
  if (!inap) el.endDate.value = el.date.value;
  else if (el.endDate.value <= el.date.value) el.endDate.value = addDays(el.date.value, 1);
  el.endDate.readOnly = !inap;
  el.endDate.classList.toggle('bg-[#f8f9fc]', !inap);
  $('stay-box').classList.toggle('hidden', !inap);
  const bus = needsKernet(a.v), sel = $('kernet-select'), sig = a.v + '|' + a.d;
  $('kernet-box').classList.toggle('hidden', !bus);
  if (sel.dataset.sig !== sig) {
    // Kernet lama dipertahankan bila masih sah; selain itu pilih Driver tim pertama yang bisa.
    const keep = bus && sel.value && sel.value !== a.d ? sel.value : '';
    const pick = keep || (bus ? teamOf(a.v).find((id) => id !== a.d && !assignProblems({ ...a, kernet: id }).some((p) => /Kernet/.test(p))) || '' : '');
    sel.innerHTML = kernetOptions(a.v, a.d, pick);
    sel.value = pick;
    sel.dataset.sig = sig;
  }
  $('kernet-reason-box').classList.toggle('hidden', !(bus && sel.value && !teamOf(a.v).includes(sel.value)));
}
function readAssign() {
  const f = formValues(), borrowed = f.team === 'other' || !teamOf(f.v).some((d) => !driverProblems(f, d).length);
  const bus = needsKernet(f.v), kernet = bus ? f.kernet || '' : '', tripType = f.tripType || 'antar';
  const stops = $('stops') && $('stops').querySelectorAll ? [...$('stops').querySelectorAll('input[name=stop]')].map((i) => i.value.trim()).filter(Boolean) : [];
  return { ...f, d: borrowed ? f.borrow : f.team, borrowed, reason: borrowed ? (f.reason || '').trim() : '',
    kernet, kernetBorrowed: !!kernet && !teamOf(f.v).includes(kernet), kernetReason: (f.kernetReason || '').trim(),
    tripType, endDate: tripType === 'inap' ? f.endDate : f.date, stay: (f.stay || '').trim(), stops, purpose: (f.purpose || '').trim(),
    pax: f.pax ? Number(f.pax) : null, stNo: (f.stNo || '').trim() };
}
// Daftar Driver tim: yang tidak bisa bertugas tetap tampil beserta alasannya.
function renderTeam() {
  const form = $('assign-form'), box = $('assign-team'), f = formValues();
  const states = teamOf(f.v).map((id) => [id, driverProblems(f, id)]);
  const free = states.filter(([, p]) => !p.length).map(([id]) => id);
  const previous = box.dataset.plate === f.v && f.team ? f.team : form.dataset.preset;
  // Bila Driver lain sedang dipilih, pilihan itu dipertahankan.
  const chosen = f.team === 'other' ? null : free.includes(previous) ? previous : free[0];
  const signature = JSON.stringify([f.v, states]);
  // Digambar ulang hanya bila mobil atau ketersediaan berubah.
  if (box.dataset.signature !== signature) {
    box.dataset.signature = signature;
    box.dataset.plate = f.v;
    box.innerHTML = states.map(([id, problems]) => {
      const d = D(id), off = problems.length > 0, main = teamRole(f.v, id) === 'Utama';
      return `<label class="flex items-start gap-3 rounded-lg border border-[#e4e8f0] px-3 py-2.5 ${off ? 'bg-[#f8f9fc] cursor-not-allowed' : 'cursor-pointer hover:bg-blue-50/40'}">
        <input type="radio" name="team" value="${id}" ${id === chosen ? 'checked' : ''} ${off ? 'disabled' : ''} class="mt-1">
        <span class="min-w-0 flex-1"><span class="block text-[13px] font-bold ${off ? 'text-[#9aa3bf]' : 'text-[#111827]'}">${esc(d.name)}</span><span class="block text-[11.5px] ${off ? 'font-semibold text-rose-700' : 'text-[#9aa3bf]'}">${off ? esc(problems.join(' ')) : dStatus(d)[1]}</span></span>
        ${badge(main ? 'Utama' : 'Cadangan', main ? 'b' : 'n')}
      </label>`;
    }).join('');
  }
  const useOther = f.team === 'other' || !free.length;
  if (useOther) $('assign-other-radio').checked = true;
  $('assign-all-off').classList.toggle('hidden', free.length > 0);
  $('assign-borrow').classList.toggle('hidden', !useOther);
  if (!useOther) return;
  const select = $('assign-borrow-d');
  const others = options(db.drivers.filter((d) => !teamOf(f.v).includes(d.id) && !driverProblems(f, d.id).length).map((d) => [d.id, d.name + ' · tim ' + teamPlate(d.id) + ' · ' + dStatus(d)[0]]));
  if (select.dataset.signature !== others) { select.dataset.signature = others; select.innerHTML = others; }
}
// Kesiapan dan peringatan pasangan yang dipilih, tampil langsung di form.
function readinessBox(plate, driverId, kernetId) {
  const v = V(plate), d = D(driverId), s = dStatus(d);
  const box = (label, status, detail) => `<div class="rounded-lg border border-[#e4e8f0] p-3"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf] mb-1.5">${label}</p>${badge(status)}<p class="mt-1.5 text-[11.5px] text-[#52607a]">${detail}</p></div>`;
  const alerts = relatedAlerts(plate, driverId).map((a) => ({ tone: a.level === 'Kritis' ? 'r' : 'y', text: a.title }));
  return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${box('Kesiapan Mobil', v.status, esc(v.reason))}${box('Kesiapan Driver', s[0], s[1] + ' · ' + workText(d) + ' · SIM s.d. ' + fmtDate(d.exp))}${kernetId && D(kernetId) ? box('Kesiapan Kernet', dStatus(D(kernetId))[0], esc(D(kernetId).name) + ' · SIM ' + D(kernetId).sim + ' s.d. ' + fmtDate(D(kernetId).exp)) : ''}</div>${alerts.length ? '<div class="mt-1">' + issueLines(alerts) + '</div>' : ''}`;
}
function checkAssign() {
  renderTeam();
  syncTripForm(readAssign());
  const a = readAssign(), problems = assignProblems(a), warnings = [];
  if ($('assign-days') && a.date && a.endDate) $('assign-days').textContent = a.endDate > a.date ? 'Dinas ' + (diffDays(a.endDate, a.date) + 1) + ' hari: ' + fmtDate(a.date) + ' ' + a.start + ' sampai ' + fmtDate(a.endDate) + ' ' + a.end + '.' : 'Untuk dinas luar kota yang berhari-hari, isi tanggal kembali yang berbeda.';
  if (!a.dest.trim()) problems.push('Isi tujuan utama.');
  if (!a.purpose) problems.push('Isi keperluan perjalanan.');
  if (a.borrowed && !a.reason) problems.push('Isi alasan memakai Driver lain.');
  if (needsKernet(a.v) && !a.kernet) problems.push('Pilih kernet untuk Bus.');
  if (a.kernetBorrowed && !a.kernetReason) problems.push('Isi alasan memakai kernet dari tim lain.');
  if (a.tripType === 'inap' && endOf(a) <= a.date) problems.push('Perjalanan menginap: tanggal pulang harus setelah tanggal berangkat.');
  const cap = V(a.v) && CAPACITY[V(a.v).type];
  if (a.pax && cap && a.pax > cap) warnings.push('Jumlah penumpang (' + a.pax + ') melebihi kapasitas ' + V(a.v).type + ' (' + cap + ' orang).');
  $('assign-check').innerHTML = '<div class="space-y-3">' + (a.d ? readinessBox(a.v, a.d, a.kernet) : '') + (warnings.length ? note(warnings.map(esc).join('<br>'), 'y') : '') + (problems.length
    ? note('<p class="font-bold mb-1">Belum bisa disimpan:</p><ul class="list-disc pl-4 space-y-0.5">' + problems.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>', 'r')
    : note('Tidak ada benturan. Driver tetap mengirim cek sebelum berangkat.', 'g')) + '</div>';
  $('assign-submit').disabled = problems.length > 0;
  return problems;
}
function submitAssign() {
  if (checkAssign().length) return;
  const a = readAssign(), id = nextId(db.trips, 'TR-', 4);
  const st = a.stNo || ui.up.st ? { no: a.stNo, file: ui.up.st || '' } : null;
  db.trips.unshift(trp(id, a.v, a.d, a.date, a.start, a.end, a.dest.trim(), 'Terjadwal', { loan: a.reason, endDate: endOf(a), tripType: a.tripType, stay: a.tripType === 'inap' ? a.stay : '', stops: a.stops, purpose: a.purpose, pax: a.pax, kernet: a.kernet, kernetLoan: a.kernetBorrowed ? a.kernetReason : '', st }));
  ui.selected = ui.calDate = a.date;
  commit(id + ' dijadwalkan. Driver perlu mengirim cek sebelum berangkat.');
}
// ═══════════ DETAIL PERJALANAN & SAFETY GATE ═══════════
function openTrip(id) {
  const t = T(id), v = V(t.v), d = D(t.d);
  const checks = t.stage === 'Terjadwal' ? gateList(t) + `<p class="text-[11.5px] text-[#9aa3bf]">Cek sebelum berangkat (kondisi Driver dan kondisi mobil) dikirim dari aplikasi Driver. Tombol simulasi hanya untuk preview. Manager tidak dapat meloloskan syarat yang belum terpenuhi.</p>` : '';
  const alerts = OPEN.includes(t.stage) ? relatedAlerts(t.v, t.d) : [];
  const why = (text) => `<p class="mt-1 text-[11.5px] font-medium text-[#52607a]">${esc(text)}</p>`;
  const body = `<div class="flex flex-wrap gap-2">${tripBadge(t)}</div>
    <div class="grid grid-cols-2 gap-4">${info('Mobil Dinas', two(v.plate, v.model, true) + badge(v.status) + why(v.reason))}${info('Driver', two(d.name, 'SIM ' + d.sim) + badge(dStatus(d)[0]) + why(dStatus(d)[1] + ' · ' + workText(d)) + restBadge(d))}${info('Jadwal', endOf(t) === t.date ? fmtDate(t.date) + ' · ' + t.start + '–' + t.end : fmtDate(t.date) + ' ' + t.start + ' – ' + fmtDate(endOf(t)) + ' ' + t.end + ' (' + tripDays(t) + ' hari)')}${info('Tujuan utama', esc(t.dest) + (t.stops && t.stops.length ? `<p class="mt-0.5 text-[11.5px] font-normal text-[#52607a]">Singgah: ${t.stops.map(esc).join(' → ')}</p>` : ''))}${t.purpose ? info('Keperluan', esc(t.purpose)) : ''}${info('Jenis perjalanan', (TRIP_TYPES[t.tripType] || (endOf(t) > t.date ? 'Menginap' : 'Antar-jemput')) + (t.stay ? ` <span class="font-normal text-[#52607a]">· ${esc(t.stay)}</span>` : ''))}${t.kernet && D(t.kernet) ? info('Kernet', two(D(t.kernet).name, 'SIM ' + D(t.kernet).sim) + badge(dStatus(D(t.kernet))[0]) + (t.kernetLoan ? why('Dari tim lain: ' + t.kernetLoan) : '')) : needsKernet(t.v) ? info('Kernet', badge('Belum ditugaskan', 'r')) : ''}${t.pax ? info('Penumpang', t.pax + ' orang' + (t.pax > (CAPACITY[v.type] || 99) ? ` <span class="text-rose-700">· melebihi kapasitas ${CAPACITY[v.type]}</span>` : '')) : ''}${info('Surat tugas', hasSt(t) ? esc(t.st.no || 'Tanpa nomor') + (t.st.file ? ` <span class="font-normal text-[#9aa3bf]">· ${esc(t.st.file)}</span>` : '') : '<span class="font-normal text-[#9aa3bf]">Tidak dilampirkan</span>')}${['Berjalan', 'Menunggu Pengembalian', 'Selesai'].includes(t.stage) ? info('Diberangkatkan', 'pukul ' + (t.departedAt || t.start) + ' · oleh Manager') : ''}${info('Cek Sebelum Berangkat', badge(t.pre ? 'Diterima' : 'Belum', t.pre ? 'g' : 'y') + (t.pre ? ` <button type="button" onclick="openCheck('${id}')" class="ml-1 text-[12px] font-semibold text-[#2563eb] hover:underline">Lihat hasil cek</button>` + (checkFlags(t).length ? `<p class="mt-1 text-[11.5px] font-semibold text-rose-700">${checkFlags(t).length} tanda kecurigaan</p>` : '') : ''))}${info('Checklist Pasca-Trip', badge(t.stage === 'Selesai' ? 'Diterima' : 'Belum', t.stage === 'Selesai' ? 'g' : 'n'))}${t.stage === 'Selesai' ? info('Jarak', num(t.km) + ' km') + info('Odometer akhir', num(t.odoEnd) + ' km' + (t.ret ? ' ' + icon('camera', 'size-3.5 inline -mt-0.5 text-[#9aa3bf]') : '')) + (t.ret ? info('Bahan bakar', t.ret.fuel) + info('Pengembalian dikirim', t.ret.at) : '') : ''}</div>
    ${t.ret && t.ret.damage.length ? `<div><p class="text-[10.5px] font-bold uppercase tracking-wide text-rose-700 mb-1.5">Kerusakan baru dari Driver</p><div class="rounded-lg border border-rose-200 divide-y divide-rose-100">${t.ret.damage.map((x) => `<div class="px-3.5 py-2.5 text-[12.5px]"><p class="font-bold text-[#111827]">${esc(x.name)}: ${esc(x.note)}</p><p class="text-[11.5px] text-[#52607a]">Terjadi: ${esc(x.when)} · foto terlampir</p>${x.lastOk ? `<p class="text-[11.5px] font-semibold text-amber-700">Terakhir ditandai baik: ${esc(x.lastOk)}</p>` : ''}</div>`).join('')}</div></div>` : ''}
    ${tripReminders(id).length ? `<div><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf] mb-1.5">Pengingat ke Driver</p><div class="rounded-lg border border-[#e4e8f0] divide-y divide-[#f1f3f9]">${tripReminders(id).map((r) => `<div class="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[12.5px]"><span class="text-[#374151]">${esc(r.msg)}<span class="block text-[11px] text-[#9aa3bf]">Dikirim ${r.at}${r.confirmedAt ? ' · dikonfirmasi ' + r.confirmedAt : ''}</span></span>${badge(r.state, r.state === 'Dikonfirmasi' ? 'g' : 'b')}</div>`).join('')}</div></div>` : ''}
    ${t.stage === 'Berjalan' ? note('Saat sampai, Driver menekan <b>Selesai Perjalanan</b> di aplikasi Driver. Tombol simulasi hanya untuk preview.') : ''}
    ${t.stage === 'Menunggu Pengembalian' ? note('Driver sudah sampai. Pengembalian (odometer dan kondisi) diisi Driver lewat aplikasi Driver. Tombol simulasi hanya untuk preview.', 'y') : ''}
    ${t.loan ? note('<b>Memakai Driver lain.</b> Alasan: ' + esc(t.loan), 'y') : ''}
    ${t.note ? note('Catatan pasca-trip: ' + esc(t.note), 'y') : ''}
    ${t.stage === 'Terjadwal' && !t.pre ? rejectedNote(t) : ''}
    ${alerts.length ? `<div><p class="text-[10.5px] font-bold uppercase tracking-wide text-rose-700 mb-1.5">Peringatan Terkait</p><div class="rounded-lg border border-rose-200 overflow-hidden">${alertList(alerts, true)}</div></div>` : ''}${checks}`;
  let actions = btn('Tutup', 'closeModal()');
  if (t.stage === 'Terjadwal') {
    actions += btn('Batalkan', `cancelTrip('${id}')`, 'danger') + btn('Ubah Unit/Driver', `openReplace('${id}')`);
    if (!hasSt(t)) actions += btn('Lampirkan Surat Tugas', `openStUpload('${id}')`, 'plain', { icon: 'paperclip' });
    if (!t.pre || dStatus(d)[0] === 'BELUM CEK KESIAPAN') actions += btn('Simulasi Driver: kirim cek', `simulatePre('${id}')`, 'plain', { icon: 'clipboard-check' }) + btn('Simulasi: cek asal-asalan', `simulatePre('${id}',{fast:1,far:1})`, 'plain', { icon: 'smartphone' });
    actions += btn('Detail Keberangkatan', `askDispatch('${id}')`, 'primary', { icon: 'chevron-right' });
  }
  const pending = tripReminders(id).find((r) => r.state === 'Terkirim');
  if (pending) actions += btn('Simulasi Driver: Saya mengerti', `confirmRemind('${pending.id}')`, 'plain', { icon: 'smartphone' });
  if (t.stage === 'Berjalan') actions += btn('Ingatkan Driver', `openRemind('${id}','${(alerts.find((a) => a.kind === 'driving') || {}).id || ''}')`, 'primary', { icon: 'bell-ring' });
  if (t.stage === 'Berjalan') actions += btn('Simulasi Driver: Selesai Perjalanan', `simulateArrive('${id}')`, 'plain', { icon: 'smartphone' });
  if (t.stage === 'Menunggu Pengembalian') actions += btn('Simulasi Driver: pengembalian tanpa temuan', `simulateReturn('${id}')`, 'plain', { icon: 'smartphone' }) + btn('Simulasi Driver: temuan kritis', `simulateReturn('${id}',true)`, 'danger', { icon: 'smartphone' });
  modal('Detail Penugasan ' + id, v.unit, body, actions, true);
}
// ═══════════ CEK SEBELUM BERANGKAT (diisi Driver, diterima Manager) ═══════════
// Aturan yang perlu disepakati tim. Ubah di sini saja.
const CHECK_RULES = {
  secPerItem: 20,                          // di bawah ini dianggap "cek terlalu cepat"
  poolRadius: 200,                         // meter dari pool
  mustPhoto: ['Kondisi ban', 'Lampu utama'], // item yang selalu wajib difoto (selain odometer)
  randomPhotos: 2,                         // item acak yang diminta fotonya tiap cek
};
const hashOf = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const clock = (m) => { const x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const fmtDur = (s) => Math.floor(s / 60) + ' m ' + String(s % 60).padStart(2, '0') + ' d';
const TYPE_KEY = { Bus: 'bus', Hiace: 'hiace', 'Mobil Dinas': 'car' };

// Data demo: hasil cek disusun dari Template Checklist. Item minor yang cocok dengan laporan
// kerusakan terbuka ditandai bermasalah. checkOpt (fast / far) meniru cek yang mencurigakan.
function makeCheck(t) {
  const v = V(t.v), o = t.checkOpt || {}, h = hashOf(t.id), key = TYPE_KEY[v.type];
  const issues = db.orders.filter((x) => x.v === v.plate && !REPAIR_HISTORY.includes(x.status)).map((x) => x.issue);
  const hit = (name) => issues.find((i) => new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(i));
  const flat = (key ? templates()[key] : []).flatMap((g) => g.items.map((it) => ({ group: g.name, icon: g.icon, name: it.name, critical: it.critical })));
  const pool = flat.map((_, i) => i).filter((i) => !CHECK_RULES.mustPhoto.includes(flat[i].name));
  const random = pool.length ? Array.from({ length: Math.min(CHECK_RULES.randomPhotos, pool.length) }, (_, k) => pool[(h + k * 7) % pool.length]) : [];
  const items = flat.map((it, i) => {
    const issue = (!it.critical && hit(it.name)) || '', must = CHECK_RULES.mustPhoto.includes(it.name), rnd = random.includes(i);
    return { ...it, ok: !issue, note: issue, must, random: rnd, photo: must || rnd || !!issue };
  });
  const dur = o.fast ? items.length * 7 + (h % 15) : items.length * 22 + (h % 120);
  const sent = t.preAt ? toMin(t.preAt) : toMin(t.start) - 30;
  return {
    id: 'PRE-' + t.id.slice(3), tpl: key ? CHECK_TYPES[key] + ' v' + (2 + (h % 3)) : '-',
    startedAt: clock(sent - Math.ceil(dur / 60)), sentAt: clock(sent), dur,
    dist: o.far ? 1450 : 15 + (h % 140), fit: 'Fit', sleep: 6 + (h % 3), odo: v.odo, lastOdo: v.odo, items, declared: true,
  };
}
const checkOf = (t) => (t.pre ? t.check || (t.check = makeCheck(t)) : null);
// Lokasi pool (data demo) dan titik GPS saat Driver mengirim cek.
const POOL_POS = {
  'Pool Kantor Pusat': [-6.9837, 110.4093], 'Pool Bus Antar-Jemput': [-6.9932, 110.4385], 'Pool Transportasi VIP': [-6.9905, 110.4218],
  'Pool Operasional Regional 1': [-7.0051, 110.3880], 'Pool Operasional Regional 2': [-7.0410, 110.4200],
};
function checkPlace(t) {
  const c = checkOf(t), v = V(t.v), pool = POOL_POS[v.unit] || POOL_POS['Pool Kantor Pusat'];
  const angle = (hashOf(c.id) % 360) * Math.PI / 180, m = c.dist;
  const pos = [pool[0] + (m * Math.cos(angle)) / 111320, pool[1] + (m * Math.sin(angle)) / (111320 * Math.cos(pool[0] * Math.PI / 180))];
  return { pool, pos, poolName: v.unit, inside: m <= CHECK_RULES.poolRadius, coord: pos.map((x) => x.toFixed(5)).join(', ') };
}
let checkMap;
// Peta kecil di popup: area pool dan titik kirim cek.
function drawCheckMap(t) {
  if (checkMap) { checkMap.remove(); checkMap = null; }
  const el = $('check-map');
  if (!el || !el.classList || !window.L) return;
  const p = checkPlace(t), color = p.inside ? '#16a34a' : '#dc2626';
  const m = L.map(el, { zoomControl: false, scrollWheelZoom: false, attributionControl: false });
  checkMap = m;
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(m);
  L.circle(p.pool, { radius: CHECK_RULES.poolRadius, color: '#2563eb', weight: 1.5, dashArray: '4 4', fillOpacity: 0.08 }).addTo(m);
  L.marker(p.pool, { icon: L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], html: '<div style="width:22px;height:22px;border-radius:6px;background:#2563eb;color:#fff;font:700 12px sans-serif;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)">P</div>' }) }).addTo(m).bindTooltip(esc(p.poolName));
  L.marker(p.pos, { icon: L.divIcon({ className: '', iconSize: [18, 18], iconAnchor: [9, 9], html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>` }) }).addTo(m).bindTooltip('Titik kirim cek');
  // Area pool dihitung manual karena peta belum punya tampilan saat lingkaran ditambahkan.
  const r = CHECK_RULES.poolRadius, dLat = r / 111320, dLng = r / (111320 * Math.cos(p.pool[0] * Math.PI / 180));
  const area = L.latLngBounds([[p.pool[0] - dLat, p.pool[1] - dLng], [p.pool[0] + dLat, p.pool[1] + dLng], p.pos]).pad(0.15);
  // Popup baru selesai ditata setelah ini, jadi peta disesuaikan ulang begitu ukurannya berubah.
  const fit = () => { if (checkMap !== m || !el.clientWidth) return; m.invalidateSize(); m.fitBounds(area, { maxZoom: 17 }); };
  m.fitBounds(area, { maxZoom: 17 });
  new ResizeObserver(fit).observe(el);
  setTimeout(fit, 80);
}
function checkFlags(t) {
  const c = checkOf(t);
  if (!c) return [];
  const out = [], min = c.items.length * CHECK_RULES.secPerItem;
  if (c.items.length && c.dur < min) out.push('Cek terlalu cepat: ' + fmtDur(c.dur) + ' untuk ' + c.items.length + ' item (wajarnya ≥ ' + fmtDur(min) + ')');
  if (c.dist > CHECK_RULES.poolRadius) out.push('Dikirim ' + num(c.dist) + ' m dari pool (batas ' + CHECK_RULES.poolRadius + ' m)');
  if (c.odo < c.lastOdo) out.push('Odometer ' + num(c.odo) + ' km lebih kecil dari pengembalian terakhir (' + num(c.lastOdo) + ' km)');
  return out;
}

// Riwayat ketelitian cek per Driver. Angka awal adalah data demo.
function accOf(d) {
  if (!d.acc) {
    const h = hashOf(d.id);
    d.acc = { checks: 14 + (h % 10), avg: 300 + (h % 160), fast: h % 4 === 0 ? 2 : h % 3 === 0 ? 1 : 0, rejected: h % 5 === 0 ? 1 : 0, missed: h % 7 === 0 ? 1 : 0 };
    // Cek contoh yang diisi terlalu cepat ikut terhitung.
    d.acc.fast += db.trips.filter((t) => t.d === d.id && t.checkOpt && t.checkOpt.fast && !t.preAt).length;
  }
  return d.acc;
}
function accLine(d) {
  const a = accOf(d), warn = a.fast + a.rejected + a.missed > 0;
  const part = (n, text) => (n ? `<b class="text-amber-700">${text}</b>` : text);
  return `<p class="mt-1 flex items-start gap-1.5 text-[11px] ${warn ? 'text-amber-800' : 'text-[#9aa3bf]'}">${icon('clipboard-check', 'size-3 shrink-0 mt-px')}<span>Ketelitian cek bulan ini: ${a.checks} cek · rata-rata ${fmtDur(a.avg)} · ${part(a.fast, 'terlalu cepat ' + a.fast + '×')} · ${part(a.rejected, 'cek ditolak ' + a.rejected + '×')} · ${part(a.missed, 'kerusakan terlewat ' + a.missed + '×')}</span></p>`;
}

function simulatePre(id, opt) {
  const t = T(id), v = V(t.v);
  Object.assign(t, { pre: true, preAt: nowTime(), check: null, checkOpt: opt || null });
  if (!D(t.d).decl) D(t.d).decl = 'fit';
  if (v.base && v.base.status === 'BELUM DINILAI') setBase(v, 'SIAP JALAN', 'Cek sebelum berangkat lolos.');
  const a = accOf(D(t.d));
  a.checks++;
  if (opt && opt.fast) a.fast++;
  save(); render(); openTrip(id); toast('Cek sebelum berangkat diterima.');
}
// Safety Gate dihitung otomatis, Manager cukup menekan Berangkatkan.
function syncGates() {
  db.trips.filter((t) => t.stage === 'Terjadwal').forEach((t) => {
    if (V(t.v).status === 'TIDAK SIAP JALAN') t.gate = 'Tidak Lolos';
    else if (!t.pre || t.date > TODAY) t.gate = 'Belum Diperiksa';
    else t.gate = gateChecks(t).every((c) => c[1]) ? 'Lolos' : 'Tidak Lolos';
  });
}

// ─── Tampilan hasil cek (popup Berangkatkan dan Lihat hasil cek) ───
const photoTile = (img, label, tag, tagCls) => `<figure class="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg(img)}')">${tag ? `<span class="absolute left-1 top-1 rounded px-1.5 py-0.5 text-[9.5px] font-bold ${tagCls}">${tag}</span>` : ''}<figcaption class="absolute inset-x-0 bottom-0 bg-black/60 px-1.5 py-1 text-[10px] font-semibold text-white truncate">${esc(label)}</figcaption></figure>`;
// fn: fungsi yang membuka ulang popup ini (askDispatch atau openCheck).
function checklistView(t, open, fn) {
  fn = fn || 'askDispatch';
  const v = V(t.v), d = D(t.d), c = checkOf(t), flags = checkFlags(t);
  const bad = c.items.filter((i) => !i.ok), good = c.items.length - bad.length, critFail = bad.some((i) => i.critical);
  const label = (text) => `<p class="text-[10.5px] font-bold uppercase tracking-[.6px] text-[#9aa3bf] mb-2">${text}</p>`;
  const tile = (title, ok, value, lines, bar, extra, active) => `<div class="rounded-xl border p-4 transition-colors ${active ? 'border-[#2563eb] ring-2 ring-[#2563eb]/15' : 'border-[#e4e8f0]'}">
      <div class="flex items-center justify-between gap-2"><p class="text-[12px] font-semibold text-[#52607a]">${title}</p>${badge(ok ? 'Baik' : critFail ? 'Gagal' : 'Ada catatan', ok ? 'g' : critFail ? 'r' : 'y')}</div>
      <p class="mt-1.5 text-[20px] font-extrabold leading-none text-[#111827] tracking-[-.5px]">${value}</p>
      ${bar != null ? `<div class="mt-2.5 h-1.5 rounded-full bg-[#f1f3f9] overflow-hidden"><div class="h-full rounded-full ${ok ? 'bg-emerald-500' : critFail ? 'bg-rose-500' : 'bg-amber-400'}" style="width:${bar}%"></div></div>` : ''}
      <dl class="mt-3 space-y-1 text-[11.5px]">${lines.map(([k, val]) => `<div class="flex justify-between gap-3"><dt class="text-[#9aa3bf]">${k}</dt><dd class="font-semibold text-[#374151] text-right">${val}</dd></div>`).join('')}</dl>
      ${extra || ''}
    </div>`;
  const toggle = c.items.length ? `<button type="button" onclick="${fn}('${t.id}', ${!open})" class="mt-3 w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-lg border text-[12px] font-semibold transition-colors ${open ? 'border-[#2563eb] bg-blue-50 text-[#2563eb]' : 'border-[#d0d6e8] text-[#4b5675] hover:bg-[#f5f7fb]'}">${open ? 'Tutup rincian' : 'Lihat rincian checklist'}${icon(open ? 'chevron-left' : 'chevron-right', 'size-3.5')}</button>` : '';
  const crit = c.items.filter((i) => i.critical), critBad = crit.filter((i) => !i.ok).length;
  const summary = `<div class="grid grid-cols-1 ${open ? '' : 'sm:grid-cols-2'} gap-3">
      ${tile('Kondisi Driver', true, esc(c.fit), [['Tidur semalam', c.sleep + ' jam'], ['Mengemudi hari ini', fmtH(d.driveToday)], ['SIM ' + d.sim, 's.d. ' + fmtDate(d.exp)]])}
      ${tile('Kondisi Mobil', !bad.length, c.items.length ? good + '<span class="text-[13px] font-bold text-[#9aa3bf]"> / ' + c.items.length + ' item baik</span>' : '–', [['Odometer awal', num(c.odo) + ' km ' + icon('camera', 'size-3 inline -mt-0.5 text-[#9aa3bf]')], ['Pengembalian terakhir', num(c.lastOdo) + ' km'], ['Item kritis', crit.length + ' item, ' + (critBad ? '<span class="text-rose-700">' + critBad + ' gagal</span>' : 'semua lolos')]], c.items.length ? Math.round((good / c.items.length) * 100) : null, toggle, open)}
    </div>`;
  const sender = `<div class="flex items-center gap-3 rounded-lg bg-[#f5f7fb] px-3.5 py-2.5">
      <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-[#2563eb] border border-[#e4e8f0]">${icon('smartphone', 'size-4')}</span>
      <p class="text-[12px] text-[#52607a] leading-snug"><b class="text-[#111827]">${c.id}</b> dikirim <b class="text-[#111827]">${esc(d.name)}</b> pukul ${c.sentAt}<br>Durasi ${fmtDur(c.dur)} · ${num(c.dist)} m dari pool · template ${esc(c.tpl)}</p>
      <span class="ml-auto">${badge('Diterima', 'g')}</span>
    </div>`;
  const flagBox = flags.length ? `<div class="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3">
      <p class="flex items-center gap-1.5 text-[12px] font-bold text-rose-800">${icon('shield-alert', 'size-3.5')}Perlu dicermati</p>
      <ul class="mt-1.5 space-y-1 text-[12px] text-rose-900 list-disc pl-4">${flags.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    </div>` : '';
  const insBox = rejectedNote(t);
  const issues = bad.length ? `<div class="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
      <p class="flex items-center gap-1.5 text-[12px] font-bold text-amber-800">${icon('message-square-warning', 'size-3.5')}Catatan kondisi mobil</p>
      <ul class="mt-1.5 space-y-1 text-[12px] text-amber-900">${bad.map((i) => `<li><b>${esc(i.name)}</b>: ${esc(i.note)} <span class="text-amber-700">· dari Driver${i.critical ? ', item kritis' : ', minor'}</span></li>`).join('')}</ul>
    </div>` : '';
  const photos = [photoTile('odo', 'Odometer · ' + num(c.odo) + ' km', 'Wajib', 'bg-white/90 text-[#1a1f36]'),
    ...c.items.filter((i) => i.photo).map((i) => photoTile(i.ok ? 'work' : 'damage', i.name, !i.ok ? 'Bermasalah' : i.random ? 'Acak' : 'Wajib', !i.ok ? 'bg-amber-400 text-amber-950' : i.random ? 'bg-violet-500 text-white' : 'bg-white/90 text-[#1a1f36]'))];
  const photoBox = `<div>${label('Foto bukti · ' + photos.length + ' foto dari kamera langsung')}<div class="grid grid-cols-3 sm:grid-cols-4 gap-2">${photos.join('')}</div></div>`;
  const declared = `<p class="flex items-center gap-1.5 text-[11.5px] text-[#52607a]">${icon('square-check', 'size-3.5 shrink-0 text-emerald-600')}Driver menyatakan pemeriksaan ini sesuai kondisi sebenarnya.</p>`;
  const failed = fn === 'askDispatch' ? gateChecks(t).filter((x) => !x[1]).map((x) => x[0]) : [];
  const safe = fn !== 'askDispatch' ? '' : failed.length
    ? note('<p class="font-bold mb-1">Belum bisa diberangkatkan:</p><ul class="list-disc pl-4 space-y-0.5">' + failed.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>', 'r')
    : `<p class="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">${icon('shield-check', 'size-4 shrink-0')}Semua syarat keselamatan terpenuhi. Mobil siap diberangkatkan.</p>`;
  const place = checkPlace(t);
  const locBox = `<div>${label('Lokasi kirim cek')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">
      <div id="check-map" class="h-44 w-full bg-[#eef1f6] z-0"></div>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 border-t border-[#e4e8f0] text-[12px]">
        ${badge(place.inside ? 'Di area pool' : 'Di luar area pool', place.inside ? 'g' : 'r')}
        <span class="text-[#374151]"><b>${num(c.dist)} m</b> dari ${esc(place.poolName)}</span>
        <span class="ml-auto font-mono text-[11px] text-[#9aa3bf]">${place.coord}</span>
      </div>
      <p class="px-3.5 pb-2.5 text-[11px] text-[#9aa3bf]">GPS ponsel Driver saat menekan kirim · radius pool ${CHECK_RULES.poolRadius} m (garis putus-putus)</p>
    </div></div>`;
  const left = sender + flagBox + insBox + summary + locBox + issues + photoBox + declared + safe;
  if (!open) return `<div class="space-y-4">${left}</div>`;
  const chip = (it) => `<span class="inline-flex items-center gap-1 h-6.5 px-2 rounded-md border text-[11.5px] font-medium ${!it.ok ? (it.critical ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-800') : 'bg-white border-[#e4e8f0] text-[#374151]'}">${icon(!it.ok ? 'alert-triangle' : 'check', 'size-3 ' + (!it.ok ? (it.critical ? 'text-rose-500' : 'text-amber-500') : 'text-emerald-600'))}${esc(it.name)}${it.photo ? icon('camera', 'size-3 text-[#9aa3bf]') : ''}</span>`;
  const groups = [...new Set(c.items.map((i) => i.group))].map((g) => ({ name: g, icon: c.items.find((i) => i.group === g).icon, items: c.items.filter((i) => i.group === g) }));
  const panel = `<aside class="rounded-xl border border-[#e4e8f0] bg-[#f8f9fc] flex flex-col min-h-0">
      <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#e4e8f0]">
        <div><p class="text-[13px] font-bold text-[#111827]">Rincian Checklist Mobil</p><p class="text-[11.5px] text-[#9aa3bf]">${esc(v.plate)} · template ${esc(c.tpl)} · ${good} dari ${c.items.length} item baik</p></div>
        <button type="button" onclick="${fn}('${t.id}', false)" title="Tutup rincian" class="p-1 rounded-md text-[#9aa3bf] hover:bg-white hover:text-[#4b5675]">${icon('x', 'size-4')}</button>
      </div>
      <div class="p-3 space-y-2.5">${groups.map((g) => {
        const ok = g.items.filter((i) => i.ok).length;
        return `<section class="rounded-lg border border-[#e4e8f0] bg-white px-3.5 py-3">
          <div class="flex items-center gap-2">${icon(g.icon, 'size-4 shrink-0 text-[#52607a]')}<span class="text-[12.5px] font-bold text-[#1a1f36]">${esc(g.name)}</span><span class="ml-auto text-[11px] font-bold ${ok === g.items.length ? 'text-emerald-600' : 'text-amber-600'}">${ok}/${g.items.length}</span></div>
          <div class="mt-2 flex flex-wrap gap-1.5">${g.items.map(chip).join('')}</div>
        </section>`;
      }).join('')}<p class="px-1 text-[11px] text-[#9aa3bf]">${icon('camera', 'size-3 inline -mt-0.5')} = item difoto</p></div>
    </aside>`;
  return `<div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start"><div class="space-y-4">${left}</div>${panel}</div>`;
}
// ─── Detail keberangkatan: satu pintu untuk semua keadaan, tombolnya selalu Tolak · Ganti · Berangkatkan ───
const gateList = (t) => `<div class="rounded-lg border border-[#e4e8f0] divide-y divide-[#f1f3f9]">${gateChecks(t).map(([label, ok]) => `<div class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]"><span class="text-[#4b5675]">${label}</span><span class="inline-flex items-center gap-1 font-bold ${ok ? 'text-emerald-700' : 'text-rose-700'}">${icon(ok ? 'check-circle-2' : 'x-circle', 'size-3.5')}${ok ? 'Lolos' : 'Belum'}</span></div>`).join('')}</div>`;
const rejectedNote = (t) => (t.rejected ? note(`${icon('rotate-ccw', 'size-3.5 inline -mt-0.5 mr-1')}<b>Cek ${t.rejected.check} ditolak</b> pukul ${t.rejected.at} (${esc(t.rejected.reason)}): ${esc(t.rejected.note)}`, 'y') : '');
// Belum ada cek (menunggu Driver) atau tertahan sebelum cek dikirim.
function waitingView(t) {
  const st = departureState(t), blocked = st.tone === 'r';
  return `${rejectedNote(t)}
    ${blocked ? note('<b>Tertahan:</b> ' + esc(st.label.replace(/^Tertahan: /, '').replace(/\.$/, '')) + '. Ganti unit atau Driver agar bisa berangkat.', 'r') : note(`${icon('clock', 'size-3.5 inline -mt-0.5 mr-1')}${t.rejected ? 'Menunggu Driver mengirim cek ulang.' : 'Driver belum mengirim cek sebelum berangkat.'} Hasil cek akan tampil di sini setelah dikirim.`, 'b')}
    <div><p class="text-[10.5px] font-bold uppercase tracking-[.6px] text-[#9aa3bf] mb-2">Syarat keberangkatan</p>${gateList(t)}</div>`;
}
function openStUpload(id) {
  const t = T(id);
  ui.up = { st: '' };
  modal('Lampirkan Surat Tugas', id + ' · ' + tripTitle(t), `${field('Nomor surat tugas', `<input id="st-no" value="${esc((t.st && t.st.no) || '')}" placeholder="Misal: 090/ST/BU/XI/2026" class="${FIELD}">`)}<div id="zone-st">${uploadZone('st')}</div><div id="st-error"></div>`,
    btn('Batal', 'closeModal()') + btn('Simpan Surat Tugas', `saveStUpload('${id}')`, 'primary', { icon: 'upload' }));
}
function saveStUpload(id) {
  const no = $('st-no').value.trim();
  if (!no && !ui.up.st) return ($('st-error').innerHTML = note('Isi nomor atau unggah file surat tugas.', 'r'));
  T(id).st = { no, file: ui.up.st || '' };
  commit('Surat tugas ' + id + ' tersimpan.');
}
function askDispatch(id, open) {
  const t = T(id), v = V(t.v), d = D(t.d), ready = gateChecks(t).every((c) => c[1]);
  const actions = btn('Tolak', `openReject('${id}')`, 'danger', { icon: 'x', disabled: !t.pre, title: t.pre ? 'Minta Driver mengulang cek' : 'Belum ada cek yang bisa ditolak' })
    + btn('Ganti', `openReplace('${id}')`, 'plain', { icon: 'repeat', title: 'Ganti mobil atau Driver' })
    + btn('Berangkatkan', `startTrip('${id}')`, 'green', { icon: 'play', disabled: !ready, title: ready ? '' : 'Masih ada syarat yang belum terpenuhi' });
  modal('Detail Keberangkatan ' + id, d.name + ' · ' + v.plate + ' · ' + tripTitle(t) + ' · ' + tripTime(t), (t.pre ? checklistView(t, !!open) : waitingView(t)), actions, t.pre && open ? 'xl' : true);
  if (t.pre) drawCheckMap(t);
}
function openCheck(id, open) {
  const t = T(id), c = checkOf(t);
  modal('Hasil Cek ' + c.id, D(t.d).name + ' · ' + t.v + ' · ' + fmtDate(t.date), checklistView(t, !!open, 'openCheck'), btn('Kembali ke penugasan', `openTrip('${id}')`) + btn('Tutup', 'closeModal()'), open ? 'xl' : true);
  drawCheckMap(t);
}

// ─── Tolak cek: Driver diminta mengulang ───
const REJECT_REASONS = ['Kondisi mobil tidak sesuai laporan', 'Cek diisi terlalu cepat', 'Tidak dikirim dari pool', 'Foto tidak jelas', 'Lainnya'];
function openReject(id) {
  const t = T(id), c = checkOf(t), flags = checkFlags(t);
  const guess = flags.some((f) => /terlalu cepat/.test(f)) ? REJECT_REASONS[1] : flags.some((f) => /dari pool/.test(f)) ? REJECT_REASONS[2] : REJECT_REASONS[0];
  const body = `${note('Driver akan diminta <b>mengulang cek sebelum berangkat</b>. Penugasan kembali ke <b>Menunggu cek Driver</b> dan penolakan tercatat di riwayat Driver.', 'y')}
    ${field('Alasan *', `<select id="rj-reason" class="${FIELD}">${options(REJECT_REASONS, guess)}</select>`)}
    ${field('Catatan untuk Driver *', `<textarea id="rj-note" rows="3" placeholder="Misal: ban belakang kiri gundul, tandai sebagai bermasalah dan foto ulang" class="${FIELD} h-auto py-2"></textarea>`)}
    <div id="rj-error"></div>`;
  modal('Tolak Cek ' + c.id, D(t.d).name + ' · ' + t.v, body, btn('Batal', `askDispatch('${id}')`) + btn('Tolak Cek', `saveReject('${id}')`, 'danger', { icon: 'x' }));
}
function saveReject(id) {
  const t = T(id), c = checkOf(t), text = $('rj-note').value.trim();
  if (!text) return ($('rj-error').innerHTML = note('Tulis catatan untuk Driver.', 'r'));
  // Riwayat dibaca dulu, karena cek contoh yang terlalu cepat dihitung dari data cek yang akan dihapus.
  const a = accOf(D(t.d));
  t.rejected = { check: c.id, reason: $('rj-reason').value, note: text, at: nowTime() };
  Object.assign(t, { pre: false, preAt: null, check: null, checkOpt: null });
  a.rejected++;
  commit('Cek ' + c.id + ' ditolak. ' + D(t.d).name + ' diminta mengulang cek.');
}

function startTrip(id) {
  const t = T(id);
  if (!gateChecks(t).every((c) => c[1])) { save(); render(); openTrip(id); return toast('Kondisi berubah. Belum bisa diberangkatkan.'); }
  t.stage = 'Berjalan'; t.gate = 'Lolos'; t.departedAt = nowTime(); t.pos = t.pos || [-6.9825 - Math.random() * 0.08, 110.37 + Math.random() * 0.08];
  commit(D(t.d).name + ' sudah diberangkatkan. Selamat bertugas!');
}
function cancelTrip(id) { if (!confirm('Batalkan penugasan ' + id + '?')) return; T(id).stage = 'Dibatalkan'; commit(id + ' dibatalkan.'); }
// Meniru Driver menekan Selesai Perjalanan di aplikasi Driver.
function simulateArrive(id) {
  const t = T(id);
  if (t.stage !== 'Berjalan') return;
  t.stage = 'Menunggu Pengembalian';
  commit(D(t.d).name + ' sudah sampai. Menunggu laporan pengembalian.');
}
// Meniru laporan pengembalian yang dikirim dari aplikasi Driver.
function simulateReturn(id, critical) {
  const t = T(id);
  if (t.stage !== 'Menunggu Pengembalian') return;
  const v = V(t.v), c = checkOf(t), text = critical ? 'Rem terasa blong saat perjalanan pulang' : '', odo = v.odo + 55;
  const prior = critical && c ? c.items.find((i) => i.name === 'Rem utama' && i.ok) : null;
  const lastOk = prior ? D(t.d).name + ' · ' + c.id + ' pukul ' + c.sentAt : '';
  t.ret = { at: nowTime(), odoStart: v.odo, fuel: critical ? '¼' : '½', damage: critical ? [{ name: 'Rem utama', note: text, when: 'Selama perjalanan', lastOk }] : [] };
  Object.assign(t, { odoEnd: odo, km: odo - v.odo, stage: 'Selesai', note: text });
  v.odo = odo;
  if (critical) {
    const wo = addOrder(v.plate, text, 'Laporan pasca-trip ' + short(TODAY) + ' · ' + D(t.d).name, 'Kritis');
    if (lastOk) db.orders.find((o) => o.id === wo).lastOk = lastOk;
  }
  commit('Pengembalian dari ' + D(t.d).name + ' diterima.' + (critical ? ' Laporan kerusakan masuk ke Perbaikan.' : ''));
}

// ═══════════ PENGINGAT KE DRIVER ═══════════
const REMIND_TEMPLATES = ['Silakan istirahat sejenak di tempat yang aman.', 'Mohon kurangi kecepatan dan patuhi batas kecepatan.', 'Mohon kembali ke rute yang ditentukan.', 'Segera hubungi Manager.'];
const nowTime = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };
const tripReminders = (id) => db.reminders.filter((r) => r.trip === id);
// Perjalanan yang sedang berlangsung untuk sebuah peringatan.
const alertTrip = (a) => a.trip || (db.trips.find((t) => ONGOING.includes(t.stage) && ((a.v && t.v === a.v) || (a.d && t.d === a.d))) || {}).id;
function openRemind(tripId, alertId) {
  const t = T(tripId), d = D(t.d), a = alertId ? alertById(alertId) : null;
  const preset = !a ? 0 : /kecepatan/i.test(a.title) ? 1 : /rute/i.test(a.title) ? 2 : /istirahat/i.test(a.title) ? 0 : 3;
  const option = (value, text, checked) => `<label class="flex items-start gap-3 rounded-lg border border-[#e4e8f0] px-3 py-2.5 cursor-pointer hover:bg-blue-50/40"><input type="radio" name="remind-msg" value="${value}" ${checked ? 'checked' : ''} class="mt-1"><span class="flex-1 text-[13px] text-[#111827]">${text}</span></label>`;
  const body = `${a ? note('<b>Temuan:</b> ' + esc(a.title) + '<br>' + esc(a.detail), a.level === 'Sedang' ? 'y' : 'r') : ''}
    <div class="space-y-2">${REMIND_TEMPLATES.map((m, i) => option(i, esc(m), i === preset)).join('')}
      ${option('custom', `Tulis sendiri<textarea id="remind-custom" rows="2" onfocus="this.closest('label').querySelector('input').checked=true" class="${FIELD} h-auto py-2 mt-2"></textarea>`, false)}</div>
    <p class="text-[11.5px] text-[#9aa3bf]">Pesan muncul sebagai notifikasi di aplikasi Driver. Ini pengingat, bukan teguran resmi.</p>`;
  modal('Ingatkan ' + d.name, t.v + ' · ' + tripTitle(t), body, btn('Batal', 'closeModal()') + btn('Kirim Pengingat', `sendRemind('${tripId}','${alertId || ''}')`, 'primary', { icon: 'send' }));
}
function sendRemind(tripId, alertId) {
  const pick = document.querySelector('input[name="remind-msg"]:checked');
  const msg = !pick ? '' : pick.value === 'custom' ? $('remind-custom').value.trim() : REMIND_TEMPLATES[+pick.value];
  if (!msg) return toast('Pilih atau tulis pesan pengingat.');
  const t = T(tripId);
  db.reminders.unshift({ id: nextId(db.reminders, 'RM-', 3), trip: tripId, d: t.d, msg, at: nowTime(), state: 'Terkirim', alert: alertId || '' });
  if (alertId) { const a = alertById(alertId); a.response = (a.response ? a.response + ' | ' : '') + 'Pengingat dikirim ke Driver'; }
  commit('Pengingat dikirim ke ' + D(t.d).name + '.');
}
// Meniru Driver menekan "Saya mengerti" di aplikasi Driver.
function confirmRemind(id) {
  const r = db.reminders.find((x) => x.id === id);
  Object.assign(r, { state: 'Dikonfirmasi', confirmedAt: nowTime() });
  const a = r.alert && alertById(r.alert);
  if (a && a.state === 'Aktif') resolveAlert(a, 'Driver mengonfirmasi pengingat');
  save(); render(); openTrip(r.trip); toast(D(r.d).name + ' mengonfirmasi pengingat.');
}
const remindButton = (a) => { const trip = alertTrip(a); return trip ? btn('Ingatkan Driver', `openRemind('${trip}','${a.id}')`, 'primary', { icon: 'bell-ring' }) : ''; };

// Tingkat perhatian unit yang sedang bertugas: 0 normal, 1 perlu diperhatikan, 2 perlu tindakan.
const ATTN = [['Normal', '#16a34a', 'g'], ['Perlu diperhatikan', '#f59e0b', 'y'], ['Perlu tindakan', '#dc2626', 'r']];
// Perilaku Driver saja: ngebut, keluar rute, belum istirahat.
function unitAttention(t) {
  const issues = relatedAlerts(t.v, t.d).filter((a) => a.kind === 'driving' || (!a.v && a.d)).map((a) => ({ level: ['Kritis', 'Tinggi'].includes(a.level) ? 2 : 1, text: a.title, alert: a.id }));
  if (needsRest(D(t.d)) && !issues.some((i) => /istirahat/i.test(i.text))) issues.push({ level: 1, text: 'Belum istirahat ' + REST_REMINDER + ' jam' });
  issues.sort((a, b) => b.level - a.level);
  return { level: issues.length ? issues[0].level : 0, issues };
}

// ═══════════ TINDAK LANJUT SAFETY ═══════════
function addOrder(plate, issue, source, priority) { const id = nextId(db.orders, 'WO-', 3); db.orders.unshift({ id, v: plate, issue, source, priority, status: 'report', photos: 1 }); return id; }
function resolveAlert(a, response) { a.state = 'Ditindaklanjuti'; a.response = a.response ? a.response + ' | ' + response : response; }
const alertById = (id) => db.alerts.find((a) => a.id === id);

function toWorkshop(id) {
  const a = alertById(id), open = db.orders.find((o) => o.v === a.v && !REPAIR_HISTORY.includes(o.status));
  const ref = open ? open.id : addOrder(a.v, a.title, 'Peringatan ' + a.id, a.level === 'Kritis' ? 'Kritis' : 'Rendah');
  resolveAlert(a, 'Laporan perbaikan ' + ref);
  commit(open ? a.v + ' sudah punya laporan perbaikan aktif ' + ref + '.' : ref + ' dibuat di menu Perawatan. Lengkapi biaya dan bukti, lalu ajukan ke Admin.');
}
function replaceFromAlert(id) {
  const a = alertById(id);
  const list = db.trips.filter((t) => t.v === a.v && t.stage === 'Terjadwal');
  if (!list.length) return toast('Tidak ada jadwal yang memakai ' + a.v + '.');
  openReplace(list[0].id, id);
}
function openReplace(tripId, alertId) {
  const t = T(tripId);
  const vs = poolVehicles().filter((v) => !assignProblems({ ...t, v: v.plate, date: t.date }, t.id).some((p) => /Kendaraan|Bentrok/.test(p)));
  const body = `${info('Jadwal', tripId + ' · ' + fmtDate(t.date) + ' · ' + tripTime(t))}
    ${field('Mobil Dinas', `<select id="rep-v" onchange="$('rep-d').innerHTML=replaceOptions(this.value);$('rep-k').innerHTML=kernetOptions(this.value,$('rep-d').value,'')" class="${FIELD}">${options(vs.map((v) => [v.plate, v.plate + ' · ' + v.type + ' · ' + v.status]), t.v)}</select>`)}
    ${field('Driver', `<select id="rep-d" class="${FIELD}">${replaceOptions(vs.some((v) => v.plate === t.v) || !vs.length ? t.v : vs[0].plate, t.d)}</select>`)}
    ${field('Kernet (khusus Bus)', `<select id="rep-k" class="${FIELD}">${kernetOptions(t.v, t.d, t.kernet)}</select>`)}
    ${field('Alasan (wajib bila memakai Driver lain)', `<textarea id="rep-reason" rows="2" class="${FIELD} h-auto py-2">${esc(t.loan || '')}</textarea>`)}
    <div id="rep-error"></div>`;
  modal('Ganti Unit / Driver', 'Driver mengirim ulang cek setelah penggantian.', body, btn('Batal', 'closeModal()') + btn('Simpan Penggantian', `saveReplace('${tripId}','${alertId || ''}')`, 'primary'));
}
// Driver tim mobil terpilih di urutan atas, sisanya ditandai Driver lain.
function replaceOptions(plate, selected) {
  const team = teamOf(plate);
  return options([...team.map(D), ...db.drivers.filter((d) => !team.includes(d.id))].map((d) => [d.id, d.name + ' · ' + (team.includes(d.id) ? teamRole(plate, d.id) : 'Driver lain') + ' · ' + dStatus(d)[0]]), selected);
}
function saveReplace(tripId, alertId) {
  const t = T(tripId), next = { ...t, v: $('rep-v').value, d: $('rep-d').value };
  next.kernet = needsKernet(next.v) ? $('rep-k').value : '';
  const problems = assignProblems(next, t.id), outside = !teamOf(next.v).includes(next.d), reason = $('rep-reason').value.trim();
  if (needsKernet(next.v) && !next.kernet) problems.push('Pilih kernet untuk Bus.');
  if (outside && !reason) problems.push('Isi alasan memakai Driver lain.');
  if (problems.length) return ($('rep-error').innerHTML = note(problems.map(esc).join('<br>'), 'r'));
  Object.assign(t, { v: next.v, d: next.d, kernet: next.kernet, loan: outside ? reason : '', pre: false, check: null, checkOpt: null, rejected: null, gate: 'Belum Diperiksa' });
  if (alertId) resolveAlert(alertById(alertId), 'Unit pengganti ' + next.v + ' untuk ' + tripId);
  commit(tripId + ' diperbarui.');
}
function openResponse(id) {
  const a = alertById(id);
  modal('Catat Respons ' + id, a.title, `${field('Tindakan operasional', `<select id="res-action" class="${FIELD}">${options(['Hubungi driver dan minta istirahat', 'Koordinasikan pemeriksaan', 'Tunda / ubah penugasan', 'Eskalasi ke Admin', 'Monitor lanjutan'])}</select>`)}${field('Catatan *', `<textarea id="res-note" rows="3" class="${FIELD} h-auto py-2"></textarea>`)}`, btn('Batal', 'closeModal()') + btn('Simpan Respons', `saveResponse('${id}')`, 'primary'));
}
function saveResponse(id) {
  const text = $('res-note').value.trim();
  if (!text) return toast('Isi catatan respons.');
  resolveAlert(alertById(id), $('res-action').value + ': ' + text);
  commit('Respons dicatat. Kondisi teknis tidak otomatis dipulihkan.');
}
function alertList(list, stacked) {
  return `<div class="divide-y divide-[#f1f3f9]">${list.map((a) => `<div class="${stacked ? 'px-3 py-3 flex flex-col' : 'px-4 sm:px-5 py-3.5 flex flex-col 2xl:flex-row 2xl:items-center'} justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2">${badge(a.level)}<p class="text-[13px] font-bold text-[#111827]">${a.v ? `<span class="font-mono">${a.v}</span> · ` : ''}${esc(a.title)}</p></div><p class="text-[12px] text-[#9aa3bf] mt-1">${esc(a.detail)}</p>${a.response ? `<p class="text-[12px] text-blue-700 mt-1">Respons: ${esc(a.response)}</p>` : ''}</div><div class="flex flex-wrap gap-2 shrink-0">${a.state === 'Aktif' ? (a.kind === 'service' ? btn('Catat Servis Selesai', `openFinishService('${a.svc}')`, 'primary', { icon: 'wrench' }) : a.kind === 'driving' ? remindButton(a) : a.v ? btn('Laporan Perbaikan', `toWorkshop('${a.id}')`, 'primary', { icon: 'wrench' }) + btn('Ganti Unit', `replaceFromAlert('${a.id}')`, 'plain', { icon: 'repeat' }) : '') + btn('Catat Respons', `openResponse('${a.id}')`) : badge('Ditindaklanjuti')}</div></div>`).join('') || '<p class="py-10 text-center text-sm text-[#9aa3bf]">Tidak ada peringatan.</p>'}</div>`;
}

// ═══════════ HALAMAN: DASHBOARD ═══════════
// Gaya mengikuti dashboard Admin (admin.html).
function statCard(label, value, unit, note, ic, color, href) {
  return `<a href="${href}" class="block bg-white rounded-2xl border border-[#e4e8f0] shadow-xs p-5 hover:shadow-md transition-all duration-200">
    <div class="flex items-center justify-between gap-2"><p class="text-xs font-semibold uppercase tracking-wider text-[#9aa3bf]">${label}</p><span style="color:${color}">${icon(ic)}</span></div>
    <div class="mt-3 flex items-end gap-2"><p class="text-4xl font-extrabold tracking-tight text-[#111827]">${value}</p><p class="pb-1 text-xs text-[#9aa3bf]">${unit}</p></div>
    <p class="mt-3 text-xs text-[#52607a] truncate">${note}</p>
  </a>`;
}
const cardFooter = (ic, text) => `<div class="px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] flex items-center justify-center gap-1.5">${icon(ic, 'size-3 text-[#9aa3bf]')}<p class="text-[11.5px] text-[#9aa3bf]">${text}</p></div>`;

// ─── Kartu Keberangkatan: hanya yang siap diberangkatkan hari ini ───
// Penugasan yang tertahan atau masih menunggu cek Driver dipantau di Penugasan & Jadwal (tanggal hari ini).
const todayDepartures = () => departures().filter(([t]) => t.stage === 'Terjadwal');
const readyDepartures = () => todayDepartures().filter(([, s]) => s.label === 'Siap diberangkatkan');
function depRow(t, st) {
  const flags = t.pre ? checkFlags(t).length : 0;
  return `<li class="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5 hover:bg-[#f9fafc] transition-colors">
    <button type="button" onclick="askDispatch('${t.id}')" class="flex flex-1 min-w-0 items-start gap-4 text-left">
      <span class="w-12 shrink-0 font-mono text-[13px] font-bold text-[#2563eb]">${t.start}</span>
      <span class="min-w-0">
        <span class="block text-[13px] font-bold text-[#111827]">${esc(tripTitle(t))}</span>
        <span class="block text-[11.5px] text-[#52607a]">${t.v} · ${esc(D(t.d).name)}${t.loan ? ' (Driver lain)' : ''}${t.date < TODAY ? ' · terlewat sejak ' + short(t.date) : ''}</span>
        ${flags ? `<span class="flex items-start gap-1.5 mt-1 text-[11.5px] font-semibold leading-snug text-rose-700">${icon('shield-alert', 'size-3.5 shrink-0 mt-px')}<span>${flags} tanda kecurigaan pada cek Driver</span></span>` : ''}
      </span>
    </button>
    <div class="shrink-0 pl-16 sm:pl-0">${st.action}</div>
  </li>`;
}
function depPanel() {
  const ready = readyDepartures(), all = todayDepartures();
  const blocked = all.filter(([, s]) => s.tone === 'r').length, waiting = all.filter(([, s]) => s.label === 'Menunggu cek Driver').length;
  const body = ready.length
    ? `<ul class="divide-y divide-[#f1f3f9]">${ready.map(([t, st]) => depRow(t, st)).join('')}</ul>`
    : `<div class="py-10 text-center">${icon('circle-check', 'size-7 mx-auto text-emerald-500')}<p class="mt-2 text-[13px] font-bold text-[#1a1f36]">Belum ada yang siap diberangkatkan</p><p class="mt-0.5 text-[12px] text-[#9aa3bf]">Penugasan muncul di sini setelah Driver mengirim cek dan semua syarat terpenuhi.</p></div>`;
  const other = [blocked && `<b class="text-rose-700">${blocked}</b> tertahan`, waiting && `<b class="text-[#4b5675]">${waiting}</b> menunggu cek Driver`].filter(Boolean).join(' · ');
  const footer = `<a href="#penugasan/hari-ini" class="flex flex-wrap items-center justify-center gap-x-1.5 px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] text-[12px] text-[#9aa3bf] hover:bg-[#f1f3f9]">${other ? other + ' ·' : ''}<span class="inline-flex items-center gap-1 font-semibold text-[#2563eb]">Lihat semua penugasan hari ini ${icon('arrow-right', 'size-3.5')}</span></a>`;
  return card('Siap Diberangkatkan (' + ready.length + ')', `<div class="flex-1">${body}</div>` + footer, { cls: 'h-full flex flex-col', sub: 'Hari ini · buka Detail untuk menolak, mengganti, atau memberangkatkan' });
}

// Kerusakan yang dilaporkan Driver saat pengembalian dan belum diteruskan ke Admin.
// Temuan dari cek sebelum berangkat sudah terlihat di Detail Keberangkatan dan tetap masuk ke Perbaikan.
function reportPanel() {
  const list = db.orders.filter((o) => o.status === 'report' && /pasca-trip/i.test(o.source));
  const rows = list.map((o) => `<li class="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5">
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2">${o.priority === 'Kritis' ? badge('Kritis') : ''}<p class="text-[13px] font-bold text-[#111827]"><span class="font-mono">${o.v}</span> · ${esc(o.issue)}</p></div>
        <p class="text-[12px] text-[#9aa3bf] mt-1">${esc(o.source)}</p>
        ${o.lastOk ? `<p class="text-[11.5px] font-semibold text-amber-700 mt-0.5">Terakhir ditandai baik: ${esc(o.lastOk)}</p>` : ''}
      </div>
      ${btn('Teruskan ke Admin', `openRepair('${o.id}')`, 'primary', { icon: 'send' })}
    </li>`).join('');
  return card('Temuan Pasca-Trip (' + list.length + ')', `<div class="flex-1">${rows ? `<ul class="divide-y divide-[#f1f3f9]">${rows}</ul>` : emptyList('Tidak ada temuan baru dari pengembalian.')}</div>` + cardFooter('wrench', 'Mobil <b class="text-[#4b5675]">Siap dengan Catatan</b> sampai laporan diteruskan ke Admin'),
    { cls: 'h-full flex flex-col', sub: 'Kerusakan yang dilaporkan Driver saat pengembalian', actions: '<a href="#perawatan/perbaikan" class="text-[12.5px] font-semibold text-[#2563eb] hover:underline">Buka Perbaikan</a>' });
}
// ─── Armada di peta: unit yang sedang di jalan, klik untuk melihat lokasinya ───
// Hanya peringatan perilaku Driver (ngebut, keluar rute, belum istirahat). Servis, dokumen, dan perbaikan ada di Kesiapan dan Perawatan.
const onRoad = () => db.trips.filter((t) => t.stage === 'Berjalan' && t.pos);
function fleetUnits() {
  const q = (ui.fleetQ || '').trim().toLowerCase();
  return onRoad().map((t) => [t, unitAttention(t)])
    .filter(([t]) => !q || [t.v, D(t.d).name, tripSearch(t)].join(' ').toLowerCase().includes(q))
    .sort((a, b) => b[1].level - a[1].level || a[0].v.localeCompare(b[0].v));
}
function fleetRows(units) {
  return units.map(([t, at]) => {
    const d = D(t.d), last = tripReminders(t.id)[0], alertId = (at.issues.find((i) => i.alert) || {}).alert || '';
    return `<li class="px-4 py-3 hover:bg-[#f8f9fc] transition-colors">
      <button type="button" onclick="focusTrip('${t.id}')" title="Lihat lokasi di peta" class="flex w-full items-start gap-3 text-left">
        <span class="relative shrink-0">${vehicleImage(V(t.v), true)}<span class="absolute -top-1 -left-1 size-3 rounded-full ring-2 ring-white" style="background:${ATTN[at.level][1]}"></span></span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2"><span class="font-mono text-[12.5px] font-bold text-[#111827] whitespace-nowrap">${t.v}</span><span class="ml-auto shrink-0 text-[#9aa3bf]" title="Lihat di peta">${icon('map-pin', 'size-3.5')}</span></span>
          <span class="block mt-0.5 text-[12px] text-[#4b5675] truncate">${esc(d.name)}</span>
          <span class="block text-[11px] text-[#9aa3bf] truncate">${esc(tripTitle(t))} · ${fmtH(d.hos)} tanpa henti</span>
          ${at.level ? `<span class="inline-block mt-1.5">${badge(ATTN[at.level][0], ATTN[at.level][2])}</span>` : ''}
        </span>
      </button>
      ${at.issues.length || last ? `<div class="mt-1.5">${at.issues.map((i) => `<span class="flex items-start gap-1 mt-1 text-[11px] font-semibold leading-snug ${i.level === 2 ? 'text-rose-700' : 'text-amber-700'}">${icon('triangle-alert', 'size-3 shrink-0 mt-px')}<span>${esc(i.text)}</span></span>`).join('')}${last ? `<span class="block mt-1 text-[11px] font-semibold text-blue-700">Pengingat ${last.state.toLowerCase()} · ${last.at}</span>` : ''}</div>` : ''}
      ${at.level ? `<div class="mt-2 [&>button]:w-full">${btn('Ingatkan Driver', `openRemind('${t.id}','${alertId}')`, 'primary', { icon: 'bell-ring' })}</div>` : ''}
    </li>`;
  }).join('') || `<li class="py-10 text-center text-[12.5px] text-[#9aa3bf]">${(ui.fleetQ || '').trim() ? 'Tidak ada armada yang cocok.' : 'Tidak ada armada di jalan.'}</li>`;
}
// Hanya daftar yang digambar ulang, supaya kotak pencarian tidak kehilangan fokus.
function refreshFleet() {
  const units = fleetUnits();
  $('fleet-list').innerHTML = fleetRows(units);
  icons();
  if ((ui.fleetQ || '').trim() && units.length === 1) focusTrip(units[0][0].id);
}
function fleetPanel() {
  const tools = `<div class="px-3 py-2.5 border-b border-[#e4e8f0]">
      <label class="relative block">${icon('search', 'size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.fleetQ || '')}" oninput="ui.fleetQ=this.value;refreshFleet()" placeholder="Cari plat, Driver, atau tujuan" aria-label="Cari armada" class="w-full h-8 pl-8 pr-2.5 text-[12.5px] border border-[#e4e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"></label>
    </div>`;
  // Tinggi daftar disamakan dengan kartu peta di sebelahnya.
  return card('Armada di Peta (' + onRoad().length + ')', tools + `<ul id="fleet-list" class="divide-y divide-[#f1f3f9] overflow-y-auto lg:h-[400px]">${fleetRows(fleetUnits())}</ul>`,
    { sub: 'Klik unit untuk melihat lokasinya' });
}
// Memperbesar peta ke unit dan membuka keterangannya.
function focusTrip(id) {
  const m = pinByTrip[id];
  if (!map || !m) return;
  map.setView(m.getLatLng(), 14);
  m.openPopup();
}
// Isi tab Live Map: peta + Armada di Peta, lalu keberangkatan + laporan.
function liveMapView() {
  const attention = db.trips.filter((t) => t.stage === 'Berjalan' && unitAttention(t).level).length;

  return `<div class="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-4">
            ${card('Live Maps', '<div id="fleet-map" class="w-full z-0" style="height:420px"></div>' + `<div class="px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] flex flex-wrap items-center gap-4 text-[11.5px] text-[#52607a]">${ATTN.map(([label, color]) => `<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-full" style="background:${color}"></span>${label}</span>`).join('')}<span class="ml-auto text-[#9aa3bf]">Posisi simulasi</span></div>`, { cls: 'lg:col-span-3', sub: 'Posisi kendaraan yang sedang bertugas', actions: attention ? `<button type="button" onclick="focusAttention()" class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-rose-200 bg-rose-50 text-[12px] font-bold text-rose-700 hover:bg-rose-100">${icon('triangle-alert', 'size-3.5')}${attention} unit perlu perhatian</button>` : '<span class="text-[12px] font-semibold text-emerald-700">Semua unit normal</span>' })}
      ${fleetPanel()}
    </div>
    <!-- Dua kartu bawah dibuat sama tinggi; footer keduanya sejajar di bawah. -->
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div id="dispatch-panel" class="min-w-0 scroll-mt-20">${depPanel()}</div>
      <div class="min-w-0">${reportPanel()}</div>
    </div>`;
}
// Baris tab Dashboard; gayanya sama dengan tabs(), tetapi berupa tombol karena berganti tab tidak mengubah halaman.
function dashTabs(active) {
  return `<div role="tablist" class="inline-flex max-w-full overflow-x-auto p-1 rounded-lg bg-white border border-[#e4e8f0] mb-5">${[['', 'Live Map', 'map-pin'], ['jadwal', 'Jadwal Penugasan', 'calendar-check']].map(([key, label, ic]) => `<button type="button" role="tab" aria-selected="${key === active}" onclick="setDashTab('${key}')" class="flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold whitespace-nowrap ${key === active ? 'bg-[#222845] text-white' : 'text-[#52607a] hover:bg-[#f5f7fb]'}">${icon(ic)}${label}</button>`).join('')}</div>`;
}
// Ganti tab tanpa memuat ulang halaman: alamat diganti diam-diam, lalu digambar ulang.
function setDashTab(key) {
  history.replaceState(null, '', key ? '#' + key : location.pathname + location.search);
  if (key === 'jadwal' && !ui.selected) ui.selected = TODAY;
  render();
}
function pageDashboard(tab) {
  const dispatch = readyDepartures(), todayAll = todayDepartures();
  const blocked = db.vehicles.filter((v) => !v.retired && v.status === 'TIDAK SIAP JALAN');
  const active = db.trips.filter((t) => t.stage === 'Berjalan');
  const returningTrips = db.trips.filter((t) => t.stage === 'Menunggu Pengembalian');
  const returning = returningTrips.length;
  const onDuty = [...new Set(db.trips.filter((t) => ONGOING.includes(t.stage)).map((t) => t.d))].map(D);
  const resting = onDuty.filter(needsRest);
  const busiest = [...db.drivers].sort((a, b) => b.workToday - a.workToday)[0];
  const alerts = activeAlerts();
  const jadwal = tab === 'jadwal';

  return `<div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5.5">
      <div><h1 class="text-xl sm:text-2xl font-bold text-[#111827]">Dashboard Operasional</h1><p class="text-xs sm:text-sm text-gray-500 mt-1">Pemantauan operasional dan prioritas keselamatan · ${fmtDate(TODAY)}</p></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
      ${statCard('Siap Diberangkatkan', dispatch.length, 'penugasan', `<b class="text-[#dc2626]">${todayAll.filter(([, x]) => x.tone === 'r').length}</b> tertahan · ${todayAll.filter(([, x]) => x.label === 'Menunggu cek Driver').length} menunggu cek`, 'send', '#7c3aed', '#dashboard/berangkat')}
      ${statCard('Mobil Tidak Siap Jalan', blocked.length, 'unit', '<b class="text-[#dc2626]">Diblokir</b> dari penugasan', 'shield-alert', '#dc2626', '#kesiapan/mobil')}
      ${statCard('Unit Dalam Tugas', active.length, 'unit', `<b class="text-[#111827]">${returning}</b> menunggu pengembalian`, 'route', '#2563eb', '#penugasan')}
      ${statCard('Pengingat Istirahat', resting.length, 'driver', 'Kerja terlama: <b class="text-[#111827]">' + esc(busiest.name) + '</b> · ' + fmtH(busiest.workToday), 'timer', '#d97706', '#kesiapan/driver')}
    </div>
    ${dashTabs(jadwal ? 'jadwal' : '')}
    ${jadwal ? scheduleView() : liveMapView()}`;
}

// ─── Status device di popup peta ───
// Data demo: plat → jam terakhir device mengirim data. Plat yang tidak tercantum dianggap terkoneksi.
// B 2290 PLM sama dengan device berstatus Inactive di halaman Admin (Device).
const DEVICE_OFFLINE = { 'B 2290 PLM': '09:12' };
function deviceLine(plate) {
  const last = DEVICE_OFFLINE[plate];
  return `<div style="margin-top:4px;display:flex;align-items:center;gap:6px;font-weight:700;color:${last ? '#be123c' : '#15803d'}"><span style="width:8px;height:8px;border-radius:50%;background:${last ? '#dc2626' : '#16a34a'}"></span>${last ? 'Device tidak terkoneksi · terakhir ' + last : 'Device terkoneksi'}</div>`;
}

let map;
let attentionPins = [];
let pinByTrip = {};
// Memperbesar peta ke unit yang perlu perhatian.
function focusAttention() { if (map && attentionPins.length) map.fitBounds(L.latLngBounds(attentionPins), { padding: [60, 60], maxZoom: 13 }); }
function drawMap() {
  if (map) { map.remove(); map = null; }
  const el = $('fleet-map');
  if (!el) return;
  if (!window.L) return (el.innerHTML = '<p class="h-full flex items-center justify-center text-sm text-[#9aa3bf]">Peta membutuhkan koneksi internet.</p>');
  map = L.map(el, { center: [-7.06, 110.39], zoom: 11, scrollWheelZoom: false });
  // Tailwind CDN menata layout belakangan, jadi ukuran peta dihitung ulang saat wadahnya berubah.
  const current = map;
  new ResizeObserver(() => { if (map === current) current.invalidateSize(); }).observe(el);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri', maxZoom: 18 }).addTo(map);
  attentionPins = [];
  pinByTrip = {};
  db.trips.filter((t) => t.stage === 'Berjalan' && t.pos).forEach((t) => {
    const d = D(t.d), at = unitAttention(t), color = ATTN[at.level][1], size = at.level === 2 ? 22 : 18;
    if (at.level) attentionPins.push(t.pos);
    const pin = L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2], html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)${at.level === 2 ? ',0 0 0 6px rgba(220,38,38,.25)' : ''}"></div>` });
    const issues = at.issues.map((i) => `<div style="margin-top:4px;font-weight:700;color:${i.level === 2 ? '#be123c' : '#b45309'}">⚠ ${esc(i.text)}</div>`).join('');
    const firstAlert = (at.issues.find((i) => i.alert) || {}).alert || '';
    const remind = at.level ? `<button onclick="openRemind('${t.id}','${firstAlert}')" style="margin-top:8px;margin-right:10px;padding:4px 10px;border-radius:6px;background:#2563eb;color:#fff;font-weight:700">Ingatkan Driver</button>` : '';
    pinByTrip[t.id] = L.marker(t.pos, { icon: pin }).addTo(map).bindPopup(`<div style="min-width:220px;font-family:'Plus Jakarta Sans',sans-serif"><b>${t.v}</b> · ${esc(d.name)}${issues}<div style="margin-top:4px;color:#6b7280">${fmtH(d.hos)} tanpa henti · ${fmtH(d.workToday)} kerja hari ini</div><div style="color:#6b7280">${esc(tripTitle(t))}</div>${deviceLine(t.v)}${remind}<button onclick="openTrip('${t.id}')" style="margin-top:8px;color:#2563eb;font-weight:700">Lihat penugasan</button></div>`);
  });
}

// ═══════════ HALAMAN: PENUGASAN & JADWAL ═══════════
// Satu halaman: kalender di kiri, daftar jadwal di kanan.
const V_STATUS = ['SIAP JALAN', 'SIAP DENGAN CATATAN', 'TIDAK SIAP JALAN', 'BELUM DINILAI'];
const D_STATUS = ['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'TIDAK SIAP BERTUGAS', 'BELUM CEK KESIAPAN'];
const SHORT_STATUS = {
  'SIAP JALAN': 'Siap', 'SIAP DENGAN CATATAN': 'Ada catatan', 'TIDAK SIAP JALAN': 'Tidak siap', 'BELUM DINILAI': 'Belum dinilai',
  'SIAP BERTUGAS': 'Siap', 'SIAP DENGAN PEMANTAUAN': 'Dipantau', 'TIDAK SIAP BERTUGAS': 'Tidak siap', 'BELUM CEK KESIAPAN': 'Belum cek',
};
const DOT = { g: ['bg-emerald-500', 'text-emerald-700'], y: ['bg-amber-500', 'text-amber-700'], r: ['bg-rose-500', 'text-rose-700'], n: ['bg-slate-400', 'text-slate-600'] };

const activeAlerts = () => db.alerts.filter((a) => a.state === 'Aktif');
const relatedAlerts = (plate, driverId) => activeAlerts().filter((a) => (a.v && a.v === plate) || (a.d && a.d === driverId));
// Hal yang perlu diperhatikan pada penugasan yang belum selesai.
function tripIssues(t) {
  if (!OPEN.includes(t.stage)) return [];
  const v = V(t.v), d = D(t.d), alerts = relatedAlerts(t.v, t.d);
  const out = alerts.map((a) => ({ tone: a.level === 'Kritis' ? 'r' : 'y', text: a.title }));
  if (v.status === 'TIDAK SIAP JALAN' && !alerts.some((a) => a.v === t.v)) out.push({ tone: 'r', text: 'Mobil tidak siap: ' + v.reason });
  if (d.exp < t.date) out.push({ tone: 'r', text: 'SIM driver tidak berlaku' });
  else if (t.date === TODAY && !alerts.some((a) => a.d === t.d)) {
    const s = dStatus(d);
    if (s[0] !== 'SIAP BERTUGAS') out.push({ tone: s[0] === 'TIDAK SIAP BERTUGAS' ? 'r' : 'y', text: 'Driver: ' + s[1] });
  }
  return out;
}
const issueLines = (issues) => issues.map((i) => `<span class="flex items-start gap-1.5 mt-1 text-[11px] font-semibold leading-snug ${DOT[i.tone][1]}">${icon('triangle-alert', 'size-3 shrink-0 mt-0.5')}<span>${esc(i.text)}</span></span>`).join('');
function readyLine(ic, name, status) {
  const tone = DOT[BADGES[status]];
  return `<span class="flex items-center gap-1.5 mt-1 text-[11.5px]" title="${status}">${icon(ic, 'size-3.5 shrink-0 text-[#9aa3bf]')}<span class="truncate font-semibold text-[#374151]">${esc(name)}</span><span class="ml-auto flex shrink-0 items-center gap-1 text-[10.5px] font-bold ${tone[1]}"><span class="size-1.5 rounded-full ${tone[0]}"></span>${SHORT_STATUS[status]}</span></span>`;
}
const unitLines = (plate, driverId) => readyLine('truck', plate, V(plate).status) + readyLine('user', D(driverId).name, dStatus(D(driverId))[0]);

// ─── Keadaan keberangkatan ───
// Keadaan tiap penugasan yang perlu dipantau hari ini.
function departureState(t) {
  if (t.stage === 'Berjalan') return { group: 'road', label: 'Di jalan', tone: 'g' };
  if (t.stage === 'Menunggu Pengembalian') return { group: 'waiting', label: 'Menunggu pengembalian dari Driver', tone: 'y' };
  const v = V(t.v), d = D(t.d), failed = gateChecks(t).filter((c) => !c[1] && c[0] !== 'Cek sebelum berangkat diterima');
  if (failed.length) {
    const reason = !['SIAP JALAN', 'SIAP DENGAN CATATAN', 'BELUM DINILAI'].includes(v.status) ? v.reason
      : !['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'BELUM CEK KESIAPAN'].includes(dStatus(d)[0]) ? dStatus(d)[1]
      : !d.types.includes(v.type) ? 'Kompetensi driver tidak sesuai'
      : vBusy(t.v, t.id) || dBusy(t.d, t.id) ? 'Mobil atau driver masih bertugas'
      : needsKernet(t.v) && !t.kernet ? 'Kernet belum ditugaskan'
      : t.kernet && dStatus(D(t.kernet))[0] === 'TIDAK SIAP BERTUGAS' ? 'Kernet tidak siap bertugas'
      : t.kernet && dBusy(t.kernet, t.id) ? 'Kernet masih bertugas' : '';
    // Mobil yang belum dinilai dan Driver yang belum cek kesiapan dinilai lewat cek sebelum berangkat.
    if (reason) return { group: 'action', label: 'Tertahan: ' + reason, tone: 'r', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
  }
  if (!t.pre || dStatus(d)[0] === 'BELUM CEK KESIAPAN') return { group: 'waiting', label: 'Menunggu cek Driver', tone: 'n', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
  return { group: 'action', label: 'Siap diberangkatkan', tone: 'b', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
}
const departures = () => db.trips.filter((t) => ONGOING.includes(t.stage) || (t.stage === 'Terjadwal' && t.date <= TODAY)).sort(byTime).map((t) => [t, departureState(t)]);

// Keterangan yang sama dipakai di detail, daftar jadwal, agenda, dan ekspor.
function tripLabel(t) {
  if (t.stage === 'Selesai' || t.stage === 'Dibatalkan') return { label: t.stage, tone: BADGES[t.stage] };
  if (t.stage === 'Terjadwal' && t.date > TODAY) return { label: 'Terjadwal', tone: 'b' };
  return departureState(t);
}
const tripBadge = (t) => { const x = tripLabel(t); return badge(x.label, x.tone); };

// Kalender + Daftar Jadwal; dipakai halaman Penugasan dan tab Jadwal di Dashboard.
function scheduleView() {
  return `<div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
      <div class="min-w-0">${viewCalendar()}</div>
      <aside id="agenda-side" aria-label="Daftar jadwal" class="flex flex-col min-w-0 bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden xl:sticky xl:top-[4.5rem] xl:max-h-[calc(100vh-5.5rem)]">${sidePanel()}</aside>
    </div>`;
}

function pagePenugasan() {
  return head('Penugasan &amp; Jadwal', 'Klik tanggal untuk melihat jadwalnya, klik dua kali untuk membuat jadwal baru.') + scheduleView();
}

// ─── Panel kanan: daftar jadwal ───
// Daftar hanya muncul setelah Manager memilih tanggal di kalender.
function sidePanel() {
  const sel = ui.selected;
  if (!sel) return `<div class="px-4 py-3.5 border-b border-[#e4e8f0]"><h2 class="text-[14px] font-bold text-[#111827]">Daftar Jadwal</h2></div>
    <div class="px-6 py-12 text-center">
      <span class="mx-auto flex size-11 items-center justify-center rounded-full bg-[#f1f3f9] text-[#9aa3bf]">${icon('calendar-search', 'size-5')}</span>
      <p class="mt-3 text-[13px] font-bold text-[#1a1f36]">Pilih tanggal di kalender</p>
      <p class="mt-1 text-[12px] text-[#9aa3bf] leading-relaxed">Klik salah satu tanggal untuk melihat jadwalnya. Klik dua kali untuk membuat jadwal baru.</p>
    </div>`;
  const title = fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' });
  const count = db.trips.filter((t) => activeOn(t, sel) && t.stage !== 'Dibatalkan').length;
  return `<div class="px-4 py-3.5 border-b border-[#e4e8f0]">
      <div class="flex items-start justify-between gap-2"><div><h2 class="text-[14px] font-bold text-[#111827]">${title}</h2><p class="text-[11.5px] text-[#9aa3bf] mt-0.5">${count ? count + ' penugasan' : 'Belum ada penugasan'}</p></div><button type="button" onclick="selectDate(null)" title="Tutup daftar" class="p-1 rounded-md text-[#9aa3bf] hover:bg-[#f5f7fb] hover:text-[#4b5675]">${icon('x', 'size-4')}</button></div>
      ${sel >= TODAY ? `<div class="mt-2.5">${btn('Jadwal Baru', `newOnDate('${sel}')`, 'primary', { icon: 'plus' })}</div>` : ''}
      ${count ? `<label class="relative block mt-2.5">${icon('search', 'size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.sideQ)}" oninput="ui.sideQ=this.value;$('side-list').innerHTML=scheduleList();icons()" placeholder="Cari plat, Driver, tujuan, atau ID" aria-label="Cari jadwal" class="w-full h-8 pl-8 pr-2.5 text-[12.5px] border border-[#e4e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"></label>` : ''}
    </div><div id="side-list" class="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">${scheduleList()}</div>`;
}
function refreshSide() { $('agenda-side').innerHTML = sidePanel(); icons(); }
const emptyList = (text) => `<p class="py-8 text-center text-[12.5px] text-[#9aa3bf]">${text}</p>`;
function tripItem(t) {
  const issues = tripIssues(t), st = tripLabel(t);
  return `<div class="rounded-lg border border-[#e4e8f0] border-l-[3px] ${issues.some((i) => i.tone === 'r') ? 'border-l-rose-500' : 'border-l-blue-500'} hover:bg-[#f8f9fc] transition-colors">
    <button type="button" onclick="openTrip('${t.id}')" class="block w-full text-left p-3 pb-2">
      <span class="flex items-center justify-between gap-2"><span class="font-mono text-[11.5px] font-semibold text-[#2563eb]">${tripTime(t)}</span>${badge(st.label, st.tone)}</span>
      <span class="block mt-1 text-[13px] font-bold text-[#111827]">${esc(tripTitle(t))}</span>
      ${unitLines(t.v, t.d)}${t.kernet && D(t.kernet) ? readyLine('user-plus', D(t.kernet).name + ' (kernet)', dStatus(D(t.kernet))[0]) : ''}${issueLines(issues)}
      <span class="block mt-2 font-mono text-[10.5px] text-[#9aa3bf]">${t.id}${t.stage === 'Selesai' ? ' · ' + num(t.km) + ' km' : ''}</span>
    </button>
    ${st.action ? `<div class="px-3 pb-3 flex justify-end">${st.action}</div>` : ''}
  </div>`;
}
const byTime = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);
function scheduleList() {
  const sel = ui.selected, q = ui.sideQ.trim().toLowerCase();
  const all = db.trips.filter((t) => activeOn(t, sel) && t.stage !== 'Dibatalkan').sort(byTime);
  // Pencarian: plat, nama Driver, tujuan, atau ID penugasan.
  const trips = q ? all.filter((t) => [t.v, D(t.d).name, tripSearch(t), t.id].join(' ').toLowerCase().includes(q)) : all;
  if (q && !trips.length) return emptyList('Tidak ada jadwal yang cocok dengan "' + esc(ui.sideQ.trim()) + '".');
  return trips.map(tripItem).join('') || emptyList(sel >= TODAY ? 'Belum ada jadwal di tanggal ini.' : 'Tidak ada catatan di tanggal ini.');
}

// ─── Kalender ───
const SELECTED = ['ring-2', 'ring-inset', 'ring-[#FF8A0D]'];
// Hanya menandai ulang sel tanpa menggambar ulang kalender, supaya klik dua kali tetap terbaca.
function selectDate(date) {
  if (date !== ui.selected) ui.sideQ = '';
  ui.selected = date;
  document.querySelectorAll('[data-day]').forEach((cell) => SELECTED.forEach((c) => cell.classList.toggle(c, cell.dataset.day === date)));
  refreshSide();
}
function newOnDate(date, resource) {
  if (date < TODAY) return toast('Tanggal sudah lewat, jadwal baru tidak bisa dibuat.');
  const isDriver = !!D(resource);
  openAssign(isDriver ? '' : resource, date, isDriver ? resource : '');
}
const cellAttrs = (date, resource) => `data-day="${date}" tabindex="0" title="${date >= TODAY ? 'Klik dua kali untuk membuat jadwal' : 'Tanggal sudah lewat'}" onclick="selectDate('${date}')" ondblclick="newOnDate('${date}','${resource || ''}')" onkeydown="if(event.target===this&&event.key==='Enter')newOnDate('${date}','${resource || ''}')"`;

function calEvents() {
  const trips = db.trips.filter((t) => t.stage !== 'Dibatalkan').flatMap((t) => Array.from({ length: tripDays(t) }, (_, i) => {
    const date = addDays(t.date, i), first = i === 0, last = date === endOf(t);
    return { type: 'trip', date, start: first ? t.start : '00:00', end: last ? t.end : '23:59', v: t.v, d: t.d, title: tripTitle(t), ref: t.id, day: tripDays(t) > 1 ? 'Hari ' + (i + 1) + '/' + tripDays(t) : '' };
  }));
  return trips.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
function calCard(e) {
  const cls = 'bg-blue-50 border-blue-500 text-blue-800';
  const compact = ui.calMode === 'Bulan';
  const issues = tripIssues(T(e.ref)).filter((i) => i.tone === 'r');
  const risk = issues.length ? '⚠ ' : '';
  // Penugasan berhari-hari: hari pertama memakai jam berangkat, hari berikutnya label "Hari n/m".
  const when = e.day && e.start === '00:00' ? e.day : e.start;
  // Hanya penanda: klik dan klik dua kali diteruskan ke sel tanggal di bawahnya.
  return `<div title="${esc([tripTime(T(e.ref)) + ' ' + e.title + ' · ' + e.v, ...issues.map((i) => i.text)].join('\n'))}" class="block w-full text-left rounded-md border-l-[3px] px-1.5 py-1 mb-1 ${risk ? 'bg-rose-50 border-rose-500 text-rose-800' : cls}"><span class="block text-[10.5px] font-bold leading-snug ${compact ? 'truncate' : ''}">${risk}${when} ${esc(e.title)}</span><span class="block font-mono text-[10px] opacity-80 truncate">${e.v}${e.day ? ' · ' + e.day : ''}</span></div>`;
}
function calMove(n) { const d = day(ui.calDate); if (ui.calMode === 'Bulan') d.setMonth(d.getMonth() + n, 1); else d.setDate(d.getDate() + n * 7); ui.calDate = iso(d); render(); }
function calMode(mode) { ui.calMode = mode; if (ui.selected) ui.calDate = ui.selected; render(); }
function viewCalendar() {
  const mode = ui.calMode, ref = day(ui.calDate);
  const begin = mode === 'Bulan' ? weekStart(iso(new Date(ref.getFullYear(), ref.getMonth(), 1, 12))) : weekStart(ui.calDate);
  const days = Array.from({ length: mode === 'Bulan' ? 42 : 7 }, (_, i) => addDays(begin, i));
  const events = calEvents();
  const visible = events.filter((e) => days.includes(e.date));
  const title = mode === 'Bulan' ? ref.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : short(begin) + ' – ' + fmtDate(days[6]);
  const ring = (d) => (ui.selected === d ? SELECTED.join(' ') : '');
  let body;
  if (mode === 'Kendaraan') {
    const res = poolVehicles().map((v) => [v.plate, v.plate, v.model]);
    body = `<div class="overflow-x-auto select-none"><table class="w-full min-w-[760px] table-fixed border-collapse"><thead><tr class="bg-[#f8f9fc] border-b border-[#e4e8f0]"><th class="w-40 py-2.5 px-3 text-left text-[10.5px] font-bold uppercase text-[#9aa3bf]">Kendaraan</th>${days.map((d) => `<th class="py-2.5 px-1 text-[11px] font-bold ${d === TODAY ? 'text-[#2563eb]' : 'text-[#52607a]'}">${fmtDate(d, { weekday: 'short' })}<br>${short(d)}</th>`).join('')}</tr></thead><tbody>${res.map(([id, name, sub]) => `<tr class="border-b border-[#f1f3f9]"><th class="py-2 px-3 text-left align-top">${two(name, sub)}</th>${days.map((d) => { const es = visible.filter((e) => e.date === d && e.v === id); return `<td ${cellAttrs(d, id)} class="p-1 h-16 align-top border-l border-[#f1f3f9] cursor-pointer hover:bg-blue-50/40 ${ring(d)}">${es.map(calCard).join('') || '<span class="block text-center text-[11px] text-[#d0d6e8]">—</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="px-5 py-2.5 text-[11.5px] text-[#9aa3bf]">Kosong berarti tidak ada agenda tercatat, bukan jaminan kendaraan atau driver siap.</p>`;
  } else {
    const max = mode === 'Bulan' ? 3 : 20;
    const cells = days.map((d) => {
      const es = visible.filter((e) => e.date === d);
      const dim = mode === 'Bulan' && day(d).getMonth() !== ref.getMonth();
      return `<div ${cellAttrs(d)} class="group min-w-0 ${mode === 'Bulan' ? 'min-h-[124px]' : 'min-h-[560px]'} p-1.5 border-b border-r border-[#e4e8f0] cursor-pointer hover:bg-blue-50/40 focus:outline-none focus-visible:bg-blue-50 ${d === TODAY ? 'bg-blue-50/60' : dim ? 'bg-[#f8f9fc]' : ''} ${ring(d)}">
        <div class="flex items-center justify-between gap-1 mb-1.5"><span class="px-1.5 py-0.5 rounded text-[12px] font-bold ${d === TODAY ? 'bg-[#2563eb] text-white' : dim ? 'text-[#b4bccf]' : 'text-[#374151]'}">${mode === 'Bulan' ? day(d).getDate() : short(d)}</span>${d >= TODAY ? '<span aria-hidden="true" class="pr-1 text-[15px] font-bold leading-none text-[#9aa3bf] opacity-0 group-hover:opacity-100">+</span>' : ''}</div>
        <div class="${dim ? 'opacity-55' : ''}">${es.slice(0, max).map(calCard).join('')}${es.length > max ? `<p class="px-1 text-[10.5px] font-semibold text-[#2563eb]">+${es.length - max} agenda lain</p>` : ''}</div>
      </div>`;
    }).join('');
    body = `<div class="overflow-x-auto select-none"><div class="grid grid-cols-7 min-w-[560px]">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => `<div class="py-2.5 text-center text-[11px] font-bold text-[#52607a] bg-[#f8f9fc] border-b border-r border-[#e4e8f0]">${x}</div>`).join('')}${cells}</div></div>`;
  }
  const clashes = [];
  events.filter((e) => days.includes(e.date)).forEach((a, i, all) => all.slice(i + 1).forEach((b) => { if (overlap(a, b) && (a.v === b.v || (a.d && a.d === b.d)) && !(a.ref === b.ref)) clashes.push([a, b]); }));
  const chips = ['Bulan', 'Minggu', 'Kendaraan'].map((m) => `<button type="button" onclick="calMode('${m}')" class="px-3 py-1.5 text-[12px] font-semibold rounded-md whitespace-nowrap ${mode === m ? 'bg-[#222845] text-white' : 'text-[#52607a]'}">${m}</button>`).join('');
  const legend = [['bg-blue-500', 'Penugasan'], ['bg-rose-500', '⚠ Masalah safety']].map(([c, l]) => `<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm ${c}"></span>${l}</span>`).join('');
  return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden"><div class="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e8f0]"><div class="flex flex-wrap items-center gap-2">${btn('‹', 'calMove(-1)', 'plain', { title: 'Sebelumnya' })}${btn('Hari Ini', 'ui.calDate=TODAY;ui.selected=TODAY;render()')}${btn('›', 'calMove(1)', 'plain', { title: 'Berikutnya' })}<h2 class="ml-1 text-[16px] font-bold text-[#1a1f36]">${title}</h2></div><div class="flex flex-wrap items-center gap-2"><div class="inline-flex p-1 rounded-lg border border-[#e4e8f0]">${chips}</div>${btn('Buat Penugasan', "openAssign('',ui.selected>=TODAY?ui.selected:'')", 'primary', { icon: 'plus' })}</div></div><div class="px-5 py-2.5 flex flex-wrap gap-4 text-[11.5px] text-[#52607a] border-b border-[#e4e8f0]">${legend}</div>${body}</section>` +
    `<div class="mt-4">${clashes.length ? note('<b>Benturan jadwal:</b><br>' + clashes.map(([a, b]) => `${short(a.date)} · ${a.ref} dengan ${b.ref}`).join('<br>'), 'r') : note('Tidak ada benturan pada periode yang ditampilkan.', 'g')}</div>`;
}

// ═══════════ HALAMAN: KESIAPAN & SAFETY ═══════════
// Tiga tab: Mobil, Driver, Peringatan.
const timesOn = (key, value, date) => db.trips.filter((t) => t[key] === value && activeOn(t, date) && OPEN.includes(t.stage)).map((t) => tripTime(t)).join(', ');
// ─── Gambar Driver dan kendaraan ───
// Belum ada foto asli: Driver memakai inisial, kendaraan memakai ilustrasi sesuai tipe.
// Isi d.photo / v.photo dengan URL foto bila sudah tersedia.
const AVATAR_COLORS = ['#2563eb', '#7c3aed', '#0891b2', '#16a34a', '#d97706', '#db2777', '#4f46e5', '#0d9488'];
const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
// small: ukuran kecil untuk baris tabel.
function driverAvatar(d, small) {
  const size = small ? 'size-10 rounded-full' : 'size-20 sm:size-24 rounded-2xl';
  if (d.photo) return `<img src="${esc(d.photo)}" alt="${esc(d.name)}" class="${size} shrink-0 object-cover">`;
  return `<span class="inline-flex ${size} shrink-0 items-center justify-center ${small ? 'text-[13px]' : 'text-[26px] sm:text-[30px]'} font-bold text-white" style="background:${AVATAR_COLORS[hashOf(d.id) % AVATAR_COLORS.length]}" aria-hidden="true">${initials(d.name)}</span>`;
}
const WHEELS = (y) => `<circle cx="16" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="16" cy="${y}" r="1.8" fill="#9aa3bf"/><circle cx="48" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="48" cy="${y}" r="1.8" fill="#9aa3bf"/>`;
const VEH_SVG = {
  Bus: `<rect x="3" y="5" width="58" height="20" rx="4" fill="#2563eb"/><rect x="7" y="9" width="44" height="7" rx="1.5" fill="#dbeafe"/><path d="M18 9v7M29 9v7M40 9v7" stroke="#2563eb" stroke-width="1.2"/><rect x="53" y="9" width="5" height="10" rx="1" fill="#dbeafe"/><rect x="3" y="19" width="58" height="2" fill="#1d4ed8"/>${WHEELS(25)}`,
  Hiace: `<path d="M5 24V12q0-5 5-5h31q4 0 7 3l8 7q3 2 3 5v2z" fill="#e5e7eb" stroke="#9aa3bf"/><path d="M10 10h13v6H10zM26 10h12v6H26z" fill="#bfdbfe"/><path d="M41 10h1q3 0 5 2l4 4H41z" fill="#bfdbfe"/><rect x="5" y="19" width="54" height="1.6" fill="#2563eb"/>${WHEELS(24)}`,
  'Mobil Dinas': `<path d="M4 23v-5q0-3 3-3h8l6-6q2-2 5-2h12q3 0 5 2l6 6h6q5 0 5 4v4z" fill="#475569"/><path d="M23 9.5h7v5.5H18zM33 9.5h5q2 0 3 1.5l3.5 4H33z" fill="#cbd5e1"/>${WHEELS(23)}`,
};
// small: ukuran kecil untuk daftar sempit (Armada di Peta).
function vehicleImage(v, small) {
  const src = v.photo || 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32">${VEH_SVG[v.type] || VEH_SVG['Mobil Dinas']}</svg>`);
  // small: true = daftar sempit, 'xs' = baris tabel (setinggi avatar Driver).
  const box = small === 'xs' ? 'h-10 w-14 rounded-lg' : small ? 'h-12 w-16 rounded-lg' : 'h-20 w-28 sm:h-24 sm:w-36 rounded-2xl', img = small === 'xs' ? 'w-[44px]' : small ? 'w-[52px]' : 'w-[100px] sm:w-[124px]';
  return `<span class="flex ${box} shrink-0 items-center justify-center border border-[#e4e8f0] bg-[#f5f7fb] overflow-hidden"><img src="${src}" alt="${esc(v.type)}" class="${v.photo ? 'h-full w-full object-cover' : img}"></span>`;
}

// Satu tab satu tujuan: Mobil, Driver, Peringatan. Daftar diurutkan dari yang bermasalah.
const CAR_GROUP ={ 'TIDAK SIAP JALAN': 'no', 'BELUM DINILAI': 'unknown', 'SIAP DENGAN CATATAN': 'ok', 'SIAP JALAN': 'ok' };
const DRIVER_GROUP = { 'TIDAK SIAP BERTUGAS': 'no', 'BELUM CEK KESIAPAN': 'unknown', 'SIAP DENGAN PEMANTAUAN': 'ok', 'SIAP BERTUGAS': 'ok' };
const READY_LABELS = {
  mobil: [['all', 'Semua'], ['ok', 'Bisa dipakai'], ['no', 'Tidak bisa dipakai'], ['unknown', 'Belum dicek']],
  driver: [['all', 'Semua'], ['ok', 'Bisa bertugas'], ['no', 'Tidak bisa bertugas'], ['unknown', 'Belum cek kesiapan']],
};
const RANK = ['TIDAK SIAP JALAN', 'BELUM DINILAI', 'SIAP DENGAN CATATAN', 'SIAP JALAN', 'TIDAK SIAP BERTUGAS', 'BELUM CEK KESIAPAN', 'SIAP DENGAN PEMANTAUAN', 'SIAP BERTUGAS'];
const todayUse = (key, id) => { const used = timesOn(key, id, TODAY); return used ? 'Bertugas hari ini ' + used : 'Belum ada tugas hari ini'; };

function readyItems(tab) {
  if (tab === 'mobil') return poolVehicles().map((v) => ({ id: v.plate, status: v.status, group: CAR_GROUP[v.status], text: v.plate + ' ' + v.model + ' ' + teamOf(v.plate).map((d) => D(d).name).join(' ') }));
  return db.drivers.map((d) => ({ id: d.id, status: dStatus(d)[0], group: DRIVER_GROUP[dStatus(d)[0]], text: d.name + ' ' + (teamPlate(d.id) || '') }));
}
// Baris daftar: gambar besar di kiri, lalu judul, status, dan keterangan di kanan.
// open: aksi untuk membuka detail (tombol Detail; gambar dan judul juga bisa diklik).
const readyRow = (image, title, sub, action, body, open) => `<li class="flex items-start gap-4 sm:gap-5 px-4 sm:px-5 py-4">
    <button type="button" onclick="${open}" title="Lihat detail" class="shrink-0 rounded-2xl hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#2563eb]">${image}</button>
    <div class="flex-1 min-w-0">
      <div class="flex items-start justify-between gap-3">
        <button type="button" onclick="${open}" class="min-w-0 text-left">${title}<p class="text-[12px] text-[#9aa3bf] mt-0.5">${sub}</p></button>
        <div class="shrink-0 flex flex-wrap justify-end gap-2">${btn('Detail', open, 'plain', { icon: 'eye' })}${action || ''}</div>
      </div>
      <div class="mt-2.5">${body}</div>
    </div>
  </li>`;
// Mobil tidak siap jalan: buka perbaikan yang sedang berjalan, atau ajukan perbaikan baru untuk mobil itu.
function repairButton(plate) {
  const open = db.orders.find((o) => o.v === plate && !REPAIR_HISTORY.includes(o.status));
  return btn('Perbaikan', open ? `openOrderModal('${open.id}')` : `openRepair('', '${plate}')`, 'danger', { icon: 'wrench', title: open ? 'Lihat perbaikan ' + open.id : 'Ajukan perbaikan untuk ' + plate });
}
function carRow(plate) {
  const v = V(plate);
  const team = teamOf(plate).map((id, i) => { const d = D(id), tone = DOT[BADGES[dStatus(d)[0]]]; return `<span class="inline-flex items-center gap-1.5 text-[11.5px] ${i ? 'text-[#52607a]' : 'font-bold text-[#1a1f36]'}" title="${i ? 'Cadangan' : 'Driver utama'} · ${dStatus(d)[0]}"><span class="size-1.5 rounded-full ${tone[0]}"></span>${esc(d.name)}${i ? '' : ' ★'}</span>`; }).join('');
  return readyRow(vehicleImage(v),
    `<p class="font-mono text-[15px] font-bold text-[#111827]">${plate}</p>`, esc(v.model) + ' · ' + v.type,
    v.status === 'TIDAK SIAP JALAN' ? repairButton(plate) : btn('Tugaskan', `openAssign('${plate}')`),
    `${badge(v.status)}<p class="mt-1.5 text-[12.5px] text-[#4b5675]">${esc(v.reason)}</p><p class="mt-2 flex flex-wrap gap-x-3 gap-y-1">${team}</p><p class="mt-1 text-[11px] text-[#9aa3bf]">${todayUse('v', plate)}</p>`, `openVehicle('${plate}')`);
}
function driverRow(id) {
  const d = D(id), s = dStatus(d), plate = teamPlate(id);
  return readyRow(driverAvatar(d),
    `<p class="text-[15px] font-bold text-[#111827]">${esc(d.name)}</p>`, plate ? teamRole(plate, id) + ' · ' + plate : 'Belum masuk tim',
    s[0] === 'TIDAK SIAP BERTUGAS' ? '' : btn('Tugaskan', `openAssign('','','${id}')`),
    `<span class="inline-flex flex-wrap gap-1.5">${badge(s[0])}${restBadge(d)}</span><p class="mt-1.5 text-[12.5px] text-[#4b5675]">${esc(s[1])}</p><p class="mt-1 text-[11px] text-[#9aa3bf]">Hari ini ${workText(d)} · minggu ini ${fmtH(d.week)} · SIM ${d.sim} s.d. ${fmtDate(d.exp)} · ${todayUse('d', id)}</p>${accLine(d)}`, `openDriver('${id}')`);
}
// ─── Paginasi ───
const PAGE_SIZE = 10;
// Mengambil potongan halaman aktif; halaman dijaga tetap dalam rentang bila data berkurang.
function pageSlice(key, list) {
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, ui.page[key] || 1), pages);
  ui.page[key] = page;
  return { rows: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pages, total: list.length };
}
// Nomor halaman yang ditampilkan: awal, akhir, dan sekitar halaman aktif.
function pageNumbers(page, pages) {
  const keep = [...new Set([1, pages, page - 1, page, page + 1])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? ['…', n] : [n]));
}
function pager(key, p, redraw) {
  if (p.total <= PAGE_SIZE) return '';
  const go = (n) => `ui.page['${key}']=${n};${redraw}`;
  const nav = (n, label, off, title) => `<button type="button" onclick="${go(n)}" ${off ? 'disabled' : ''} title="${title}" class="inline-flex items-center justify-center size-8 rounded-md border border-[#e4e8f0] bg-white text-[#52607a] hover:bg-[#f5f7fb] disabled:opacity-40 disabled:cursor-not-allowed">${icon(label, 'size-4')}</button>`;
  const nums = pageNumbers(p.page, p.pages).map((n) => (n === '…' ? '<span class="px-1 text-[12px] text-[#9aa3bf]">…</span>'
    : `<button type="button" onclick="${go(n)}" aria-current="${n === p.page}" class="inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-md text-[12px] font-semibold ${n === p.page ? 'bg-[#222845] text-white' : 'border border-[#e4e8f0] bg-white text-[#52607a] hover:bg-[#f5f7fb]'}">${n}</button>`)).join('');
  const from = (p.page - 1) * PAGE_SIZE + 1, to = Math.min(p.page * PAGE_SIZE, p.total);
  return `<div class="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-[#e4e8f0]">
      <p class="text-[12px] text-[#52607a]">Menampilkan <b class="text-[#111827]">${from}–${to}</b> dari <b class="text-[#111827]">${p.total}</b></p>
      <div class="flex items-center gap-1">${nav(p.page - 1, 'chevron-left', p.page === 1, 'Sebelumnya')}${nums}${nav(p.page + 1, 'chevron-right', p.page === p.pages, 'Berikutnya')}</div>
    </div>`;
}
function readyList(tab) {
  const q = ui.readyQuery.trim().toLowerCase();
  const list = readyItems(tab).filter((x) => (ui.readyFilter === 'all' || x.group === ui.readyFilter) && x.text.toLowerCase().includes(q))
    .sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status));
  const p = pageSlice('ready', list);
  return list.length ? `<ul class="divide-y divide-[#f1f3f9]">${p.rows.map((x) => (tab === 'mobil' ? carRow(x.id) : driverRow(x.id))).join('')}</ul>` + pager('ready', p, `$('ready-body').innerHTML=readyList('${tab}');icons()`) : emptyList('Tidak ada yang cocok.');
}
function refreshReady() { render(); }
// Kategori lalu pencarian; tampil di kanan baris tab.
function readyTools(tab) {
  const items = readyItems(tab);
  const kinds = READY_LABELS[tab].map(([key, label]) => [key, label + ' (' + (key === 'all' ? items.length : items.filter((x) => x.group === key).length) + ')']);
  return `<div class="flex flex-col sm:flex-row gap-2">
      ${select(`aria-label="Kategori" onchange="ui.readyFilter=this.value;ui.page.ready=1;refreshReady()"`, kinds, ui.readyFilter)}
      <label class="relative block w-full sm:w-80">${icon('search', 'size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.readyQuery)}" oninput="ui.readyQuery=this.value;ui.page.ready=1;$('ready-body').innerHTML=readyList('${tab}');icons()" placeholder="${tab === 'mobil' ? 'Cari plat, mobil, Driver' : 'Cari nama atau plat'}" aria-label="Cari" class="w-full h-9 pl-8 pr-3 text-[12.5px] border border-[#e4e8f0] rounded-lg bg-white focus:outline-none focus:border-[#2563eb]"></label>
    </div>`;
}
function viewReady(tab) {
  const hint = tab === 'mobil' ? 'Titik warna di nama menunjukkan kesiapan Driver. ★ Driver utama.' : 'Rincian kesehatan tidak ditampilkan pada role Manager.';
  return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden"><div id="ready-body">${readyList(tab)}</div><p class="px-5 py-3 border-t border-[#e4e8f0] bg-[#f8f9fc] text-[11.5px] text-[#9aa3bf]">${hint}</p></section>`;
}
function viewAlerts() {
  const active = activeAlerts(), done = db.alerts.filter((a) => a.state !== 'Aktif');
  const pa = pageSlice('alerts', active), pd = pageSlice('alertsDone', done);
  return card('Perlu ditindaklanjuti (' + active.length + ')', `<div id="alerts-active">${alertList(pa.rows) + pager('alerts', pa, 'render()')}</div>`, { sub: 'Respons tidak menghapus temuan asli', actions: btn('Ekspor CSV', "exportCSV('alerts')", 'plain', { icon: 'download' }) }) +
    (done.length ? `<details ${ui.doneOpen ? 'open' : ''} ontoggle="ui.doneOpen=this.open" class="mt-4 bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden"><summary class="cursor-pointer px-5 py-3.5 text-[14px] font-bold text-[#111827]">Sudah ditindaklanjuti (${done.length})</summary><div class="border-t border-[#e4e8f0]">${alertList(pd.rows) + pager('alertsDone', pd, 'render()')}</div></details>` : '');
}
function pageKesiapan(tab) {
  const count = (name, group) => readyItems(name).filter((x) => x.group === group).length;
  const alerts = activeAlerts(), today = db.trips.filter((t) => t.date === TODAY && OPEN.includes(t.stage));
  const cards = `<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
      ${statCard('Mobil Bisa Dipakai', count('mobil', 'ok'), 'dari ' + poolVehicles().length + ' unit', `<b class="text-[#dc2626]">${count('mobil', 'no')}</b> tidak bisa dipakai · ${count('mobil', 'unknown')} belum dicek`, 'truck', '#16a34a', '#kesiapan/mobil')}
      ${statCard('Driver Bisa Bertugas', count('driver', 'ok'), 'dari ' + db.drivers.length + ' driver', `<b class="text-[#dc2626]">${count('driver', 'no')}</b> tidak bisa bertugas · ${count('driver', 'unknown')} belum cek kesiapan`, 'users', '#2563eb', '#kesiapan/driver')}
      ${statCard('Bertugas Hari Ini', today.length, 'penugasan', `<b class="text-[#111827]">${today.filter((t) => t.stage === 'Berjalan').length}</b> sedang di jalan`, 'route', '#7c3aed', '#dashboard/berangkat')}
      ${statCard('Peringatan Aktif', alerts.length, 'peringatan', `<b class="text-[#dc2626]">${alerts.filter((a) => a.level === 'Kritis').length}</b> kritis`, 'shield-alert', '#dc2626', '#kesiapan/safety')}
    </div>`;
  return head('Kesiapan &amp; Safety', 'Cek mobil dan Driver yang bisa dipakai hari ini, serta peringatan yang perlu ditangani.') + cards +
    // Tab di kiri, pencarian dan kategori di kanan dalam satu baris.
    `<div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">${tabs('kesiapan', [['mobil', 'Mobil', 'truck'], ['driver', 'Driver', 'users'], ['safety', 'Peringatan', 'shield-alert', activeAlerts().length]], tab).replace(' mb-5', '')}${tab === 'safety' ? '' : readyTools(tab)}</div>` +
    (tab === 'safety' ? viewAlerts() : viewReady(tab));
}

// ═══════════ HALAMAN: PERAWATAN ═══════════
const REC = { pending: ['Menunggu Persetujuan Admin', 'y'], approved: ['Disetujui Admin', 'g'], revision: ['Perlu Revisi', 'r'] };
const REPAIR = { report: ['Laporan Masuk', 'b'], review: ['Menunggu Persetujuan Admin', 'y'], info: ['Perlu Info Tambahan', 'p'], rejected: ['Ditolak', 'r'], approved: ['Disetujui · Bawa ke Bengkel', 'b'], verify: ['Menunggu Verifikasi Admin', 'y'], revision: ['Perlu Revisi Bukti', 'r'], done: ['Selesai', 'g'] };
const photo = (label, i) => `<figure class="rounded-lg border border-[#e4e8f0] overflow-hidden"><div class="h-24 flex items-center justify-center ${i ? 'bg-slate-200 text-slate-500' : 'bg-[#f8f9fc] text-[#9aa3bf]'}">${icon(i ? 'image' : 'receipt', 'size-7')}</div><figcaption class="px-2 py-1.5 text-[11px] text-[#52607a]">${esc(label)}</figcaption></figure>`;
// ─── Servis: jadwal menetap per kendaraan, diperbarui setiap kali servis selesai ───
// Batas servis dikunci oleh odometer dan tanggal. Lewat salah satu → SIAP DENGAN CATATAN + peringatan.
const SERVICE_TYPES = ['Servis Berkala', 'Ganti Oli', 'Ganti Ban', 'Ganti Aki', 'Tune Up', 'Inspeksi Aset Berkala', 'Lainnya'];
const SVC = (id) => db.services.find((s) => s.id === id);
const lastEntry = (s) => s.history[0];
function serviceState(s) {
  const v = V(s.v), kmOver = s.nextKm ? v.odo - s.nextKm : null, dayOver = s.nextDate ? diffDays(TODAY, s.nextDate) : null;
  const late = [kmOver != null && kmOver >= 0 ? 'lewat ' + num(kmOver) + ' km' : '', dayOver != null && dayOver > 0 ? 'lewat ' + dayOver + ' hari' : ''].filter(Boolean);
  if (late.length) return { key: 'late', label: 'Terlambat', tone: 'r', late: late.join(', '), text: 'Servis terlambat (' + s.type + ', ' + late.join(', ') + ')' };
  const soon = (kmOver != null && kmOver > -1000) || (dayOver != null && dayOver > -30);
  return soon ? { key: 'soon', label: 'Segera', tone: 'y', text: '' } : { key: 'ok', label: 'Terjadwal', tone: 'b', text: '' };
}
const dueText = (s) => [s.nextKm ? num(s.nextKm) + ' km' : '', s.nextDate ? fmtDate(s.nextDate) : ''].filter(Boolean).join(' / ') || '-';
// Peringatan servis terlambat dibuat dan ditutup otomatis.
function syncServiceAlerts() {
  db.services.forEach((s) => {
    const st = serviceState(s), open = db.alerts.find((a) => a.svc === s.id && a.state === 'Aktif');
    if (st.key === 'late' && !open) db.alerts.push({ id: nextId(db.alerts, 'AL-', 2), level: 'Sedang', kind: 'service', svc: s.id, v: s.v, title: 'Servis terlambat', detail: s.type + ' ' + st.late + ' · batas ' + dueText(s), state: 'Aktif' });
    if (st.key !== 'late' && open) resolveAlert(open, 'Servis selesai dicatat');
  });
}

function openRecord(id) {
  const s = SVC(id), v = V(s.v), st = serviceState(s);
  const box = (label, value) => `<div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">${label}</p><p class="mt-1 text-[12.5px] font-semibold text-[#111827]">${value}</p></div>`;
  const entry = (h, i) => `<div class="px-4 py-3.5 ${i ? 'border-t border-[#f1f3f9]' : ''}">
      <div class="flex flex-wrap items-center justify-between gap-2"><p class="text-[13px] font-bold text-[#111827]">${fmtDate(h.date)} · <span class="font-mono">${num(h.odo)} km</span></p>${badge(...REC[h.status])}</div>
      <p class="mt-0.5 text-[12px] text-[#52607a]">${esc(h.shop)} · <span class="font-mono">${rp(h.cost)}</span> · Nota v${h.version}${h.by ? ' · dicatat ' + h.by : ''}</p>
      <div class="mt-2 flex gap-2"><span class="block w-24 h-16 rounded-lg border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('nota')}');${h.status === 'revision' ? 'filter:blur(2px)' : ''}" title="Nota bengkel"></span><span class="block w-24 h-16 rounded-lg border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('work')}')" title="Foto pengerjaan"></span></div>
      ${h.note ? `<p class="mt-2 text-[12px] font-semibold text-rose-700">Revisi dari Admin: ${esc(h.note)}</p>` : ''}
      ${h.log && h.log.length ? `<p class="mt-1 text-[11px] text-[#9aa3bf]">Riwayat nota: ${h.log.map(esc).join(' → ')}</p>` : ''}
      <div class="mt-2 flex flex-wrap justify-end gap-2">${h.status === 'pending' ? btn('Simulasi Admin: Minta Revisi', `serviceDecide('${id}',${i},false)`, 'danger') + btn('Simulasi Admin: Sesuai', `serviceDecide('${id}',${i},true)`, 'green') : ''}${h.status === 'revision' ? btn('Unggah Ulang Nota', `openReupload('${id}',${i})`, 'primary', { icon: 'upload' }) : ''}</div>
    </div>`;
  const body = `<div class="flex flex-wrap gap-2">${badge(st.label, st.tone)}</div>
    ${st.key === 'late' ? note('<b>' + esc(st.text) + '.</b> Status mobil menjadi SIAP DENGAN CATATAN sampai servis selesai dicatat.', 'y') : ''}
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">${box('Mobil', s.v + '<span class="block text-[11px] font-normal text-[#9aa3bf]">' + esc(v.model) + '</span>')}${box('Jenis Servis', esc(s.type))}${box('Servis Berikutnya', dueText(s))}${box('Odometer Terakhir', '<span class="font-mono">' + num(v.odo) + ' km</span><span class="block text-[11px] font-normal text-[#9aa3bf]">dari laporan Driver</span>')}</div>
    <div><h4 class="text-[13px] font-bold text-[#111827] mb-2">Riwayat Servis</h4><div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${s.history.map(entry).join('') || '<p class="py-6 text-center text-[12.5px] text-[#9aa3bf]">Belum ada riwayat.</p>'}</div></div>
    <p class="flex items-center gap-2 text-[11.5px] text-[#9aa3bf]">${icon('info', 'size-4')}Nota tidak pernah ditimpa. Unggah ulang menyimpan versi baru. Verifikasi Admin tidak mengubah status mobil.</p>`;
  modal(s.type + ' · ' + s.v, esc(s.shop || 'Bengkel belum ditentukan'), body, btn('Tutup', 'closeModal()') + btn('Catat Servis Selesai', `openFinishService('${id}')`, 'primary', { icon: 'check' }), true);
}

// 1. Buat jadwal servis sekali, tanpa biaya.
function openService() {
  const cars = db.vehicles.filter((v) => !v.retired);
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      ${field('Mobil Dinas *', `<select id="sv-v" onchange="$('sv-odo-now').textContent=num(V(this.value).odo)+' km'" class="${FIELD}">${options(cars.map((v) => [v.plate, v.plate + ' · ' + v.model]))}</select>`)}
      ${field('Jenis Servis *', `<select id="sv-type" class="${FIELD}">${options(SERVICE_TYPES)}</select>`)}
      ${field('Bengkel Langganan', `<input id="sv-shop" placeholder="Misal: Auto2000 Sudirman" class="${FIELD}">`, 'sm:col-span-2')}
      ${field('Servis Berikutnya (km)', `<input id="sv-next-km" type="number" min="0" placeholder="53500" class="${FIELD} font-mono">`)}
      ${field('Servis Berikutnya (tanggal)', `<input id="sv-next-date" type="date" min="${TODAY}" class="${FIELD}">`)}
    </div>
    <p class="mt-3 text-[12px] text-[#52607a]">Odometer terakhir dari Driver: <b id="sv-odo-now" class="font-mono">${num(cars[0].odo)} km</b>. Isi salah satu atau keduanya. Mana yang tercapai lebih dulu menjadi batas servis.</p>`;
  drawer('Buat Jadwal Servis', 'Jadwal menetap dan diperbarui setiap kali servis selesai. Biaya diisi setelah servis.', body, 'Simpan Jadwal', 'saveService()');
}
function readNext(prefix, odo, after) {
  const km = Number($(prefix + 'next-km').value), date = $(prefix + 'next-date').value;
  if (!km && !date) return 'Isi servis berikutnya (km atau tanggal).';
  if (km && km <= odo) return 'Servis berikutnya (km) harus lebih besar dari ' + num(odo) + ' km.';
  if (date && date <= after) return 'Tanggal servis berikutnya harus setelah ' + fmtDate(after) + '.';
  return { nextKm: km || null, nextDate: date || null };
}
function saveService() {
  const plate = $('sv-v').value, type = $('sv-type').value, next = readNext('sv-', V(plate).odo, TODAY);
  if (typeof next === 'string') return drawerError(next);
  if (db.services.some((s) => s.v === plate && s.type === type)) return drawerError('Jadwal ' + type + ' untuk ' + plate + ' sudah ada. Perbarui lewat Catat Servis Selesai.');
  const id = nextId(db.services, 'SV-', 2);
  db.services.unshift({ id, v: plate, type, shop: $('sv-shop').value.trim(), ...next, history: [] });
  commit('Jadwal ' + type + ' ' + plate + ' disimpan.');
}

// 2. Servis selesai: tanggal, odometer, biaya, nota, bukti, lalu batas berikutnya.
function openFinishService(id) {
  const s = SVC(id), v = V(s.v);
  ui.up = { nota: '', work: '' };
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      ${field('Tanggal Servis *', `<input id="fs-date" type="date" max="${TODAY}" value="${TODAY}" class="${FIELD}">`)}
      ${field('Odometer Saat Servis (km) *', `<input id="fs-odo" type="number" min="0" value="${v.odo}" class="${FIELD} font-mono">`)}
      ${field('Nama Bengkel *', `<input id="fs-shop" value="${esc(s.shop || '')}" class="${FIELD}">`)}
      ${field('Biaya (Rp) *', `<input id="fs-cost" type="number" min="0" placeholder="1500000" class="${FIELD} font-mono">`)}
      <div id="zone-nota">${uploadZone('nota')}</div><div id="zone-work">${uploadZone('work')}</div>
      <p class="sm:col-span-2 pt-2 border-t border-[#e4e8f0] text-[12px] font-bold text-[#111827]">Servis berikutnya</p>
      ${field('Servis Berikutnya (km)', `<input id="fs-next-km" type="number" min="0" placeholder="${v.odo + 5000}" class="${FIELD} font-mono">`)}
      ${field('Servis Berikutnya (tanggal)', `<input id="fs-next-date" type="date" class="${FIELD}">`)}
    </div>`;
  drawer('Catat Servis Selesai', s.type + ' · ' + s.v + ' · batas sebelumnya ' + dueText(s), body, 'Simpan &amp; Kirim ke Admin', `saveFinishService('${id}')`);
}
function saveFinishService(id) {
  const s = SVC(id), v = V(s.v), date = $('fs-date').value, odo = Number($('fs-odo').value), cost = Number($('fs-cost').value), shop = $('fs-shop').value.trim();
  if (!date || !odo || !cost || !shop) return drawerError('Lengkapi tanggal, odometer, bengkel, dan biaya.');
  if (!ui.up.nota || !ui.up.work) return drawerError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
  const next = readNext('fs-', odo, date);
  if (typeof next === 'string') return drawerError(next);
  s.history.unshift({ date, odo, cost, shop, status: 'pending', version: 1, note: '', by: 'Manager', log: [] });
  Object.assign(s, { shop, ...next });
  v.odo = Math.max(v.odo, odo);
  commit('Servis ' + s.v + ' dicatat. Batas berikutnya ' + dueText(s) + '. Nota menunggu verifikasi Admin.');
}
function openReupload(id, i) {
  ui.up = { nota: '', work: '' };
  const h = SVC(id).history[i];
  drawer('Unggah Ulang Nota', fmtDate(h.date) + ' · versi lama tetap tersimpan', `${note('<b>Revisi dari Admin:</b> ' + esc(h.note), 'r')}<div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4"><div id="zone-nota">${uploadZone('nota')}</div><div id="zone-work">${uploadZone('work')}</div></div>`, 'Kirim ke Admin', `saveReupload('${id}',${i})`);
}
function saveReupload(id, i) {
  if (!ui.up.nota || !ui.up.work) return drawerError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
  const h = SVC(id).history[i];
  h.log = [...(h.log || []), 'v' + h.version + ' ditolak: ' + h.note];
  Object.assign(h, { version: h.version + 1, status: 'pending', note: '' });
  save(); render(); openRecord(id); toast('Nota v' + h.version + ' dikirim ke Admin.');
}
// Meniru keputusan Admin, hanya untuk preview.
function serviceDecide(id, i, ok) {
  Object.assign(SVC(id).history[i], ok ? { status: 'approved', note: '' } : { status: 'revision', note: 'Foto nota buram, nominal tidak terbaca. Mohon unggah ulang.' });
  save(); render(); openRecord(id); toast(ok ? 'Nota diverifikasi Admin.' : 'Admin meminta revisi nota.');
}

function serviceView() {
  const ORDER = { late: 0, soon: 1, ok: 2 };
  const rows = db.services.map((s) => [s, serviceState(s)]).sort((a, b) => ORDER[a[1].key] - ORDER[b[1].key]).map(([s, st]) => {
    const v = V(s.v), h = lastEntry(s);
    return [two(s.v, v.model, true), two(s.type, s.shop || '-'), `<span class="font-mono whitespace-nowrap">${dueText(s)}</span>`, `<span class="font-mono whitespace-nowrap">${num(v.odo)} km</span>`, badge(st.label, st.tone), h ? two(fmtDate(h.date), REC[h.status][0]) : '<span class="text-[#9aa3bf]">Belum ada</span>',
      `<div class="flex justify-end gap-2">${btn('Detail', `openRecord('${s.id}')`)}${btn('Catat Selesai', `openFinishService('${s.id}')`, st.key === 'ok' ? 'plain' : 'primary')}</div>`];
  });
  return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
    <div class="px-4 py-3 border-b border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3"><p class="text-[12px] text-[#9aa3bf]">Batas servis dikunci odometer dan tanggal. Terlambat → mobil SIAP DENGAN CATATAN.</p>
      <button type="button" onclick="openService()" class="h-9 px-3.5 text-[12.5px] font-semibold rounded-[7px] bg-[#2563eb] text-white hover:bg-[#1d4ed8] shadow-xs flex items-center gap-1.5 whitespace-nowrap">${icon('plus')} Buat Jadwal Servis</button></div>
    ${table(['Mobil', 'Jenis Servis', 'Servis Berikutnya', 'Odometer Terakhir', 'Status', 'Servis Terakhir', 'Aksi'], rows, 'Belum ada jadwal servis.')}
  </section>`;
}

// ═══════════ STATUS KENDARAAN (dihitung otomatis) ═══════════
// base: kondisi dari dokumen, cek Driver, atau penangguhan Manager. Perbaikan dan servis dihitung dari datanya.
const SEVERITY = ['TIDAK SIAP JALAN', 'BELUM DINILAI', 'SIAP DENGAN CATATAN', 'SIAP JALAN'];
function repairState(plate) {
  const list = db.orders.filter((o) => o.v === plate);
  const working = list.find((o) => ['review', 'info', 'approved'].includes(o.status));
  if (working) return ['TIDAK SIAP JALAN', 'Dalam perbaikan: ' + working.issue];
  const reported = list.find((o) => o.status === 'report');
  return reported ? ['SIAP DENGAN CATATAN', 'Laporan kerusakan: ' + reported.issue] : null;
}
function syncVehicles() {
  syncServiceAlerts();
  db.vehicles.forEach((v) => {
    if (!v.base) v.base = { status: v.status, reason: v.reason };
    const late = db.services.filter((s) => s.v === v.plate).map(serviceState).filter((st) => st.key === 'late').map((st) => ['SIAP DENGAN CATATAN', st.text]);
    const parts = [[v.base.status, v.base.reason], repairState(v.plate), ...late].filter(Boolean).sort((a, b) => SEVERITY.indexOf(a[0]) - SEVERITY.indexOf(b[0]));
    const issues = parts.filter((p) => p[0] !== 'SIAP JALAN');
    v.status = parts[0][0];
    v.reason = issues.length ? issues.map((p) => p[1].replace(/\.$/, '')).join(' · ') + '.' : v.base.reason;
  });
}
const setBase = (v, status, reason) => { v.base = { status, reason }; syncVehicles(); };

// ─── Perbaikan: Manager mengajukan, Admin menyetujui, Manager membawa ke bengkel (di luar sistem), lalu mengunggah nota dan bukti untuk diverifikasi Admin ───
const MANAGER_TURN = ['report', 'info', 'approved', 'revision'];
const ADMIN_TURN = ['review', 'verify'];
const REPAIR_HISTORY = ['done', 'rejected'];
const SVG = {
  nota: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#e9edf5"/><rect x="95" y="12" width="130" height="176" rx="4" fill="#fff" stroke="#cfd6e6"/><rect x="108" y="26" width="70" height="8" rx="2" fill="#1a1f36"/><g fill="#cfd6e6"><rect x="108" y="48" width="104" height="5"/><rect x="108" y="60" width="90" height="5"/><rect x="108" y="72" width="100" height="5"/><rect x="108" y="84" width="80" height="5"/><rect x="108" y="96" width="96" height="5"/></g><rect x="150" y="150" width="62" height="14" rx="2" fill="#2563eb" opacity=".85"/></svg>',
  work: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#d9dee9"/><rect y="140" width="320" height="60" fill="#b8c0d1"/><rect x="40" y="70" width="240" height="60" rx="14" fill="#52607a"/><rect x="70" y="48" width="130" height="36" rx="10" fill="#6b7a99"/><circle cx="95" cy="138" r="20" fill="#1a1f36"/><circle cx="225" cy="138" r="20" fill="#1a1f36"/><circle cx="95" cy="138" r="8" fill="#9aa3bf"/><circle cx="225" cy="138" r="8" fill="#9aa3bf"/></svg>',
  damage: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#d9dee9"/><rect y="140" width="320" height="60" fill="#b8c0d1"/><rect x="40" y="70" width="240" height="60" rx="14" fill="#52607a"/><rect x="70" y="48" width="130" height="36" rx="10" fill="#6b7a99"/><circle cx="95" cy="138" r="20" fill="#1a1f36"/><circle cx="225" cy="138" r="20" fill="#1a1f36"/><circle cx="225" cy="138" r="30" fill="none" stroke="#dc2626" stroke-width="5"/></svg>',
};
const svgImg = (k) => 'data:image/svg+xml;utf8,' + encodeURIComponent(SVG[k] || SVG.damage);
// Biaya baru diisi setelah perbaikan selesai, dari nota bengkel.
const repairCost = (o) => (o.actual ? [rp(o.actual), 'sesuai nota'] : ['-', 'diisi setelah selesai']);
const proofCount = (o) => (o.photos || 0) + (o.nota ? 1 + (o.work || 0) : 0);

// Panel samping (gaya admin-maintenance.html)
function drawer(title, sub, body, submitLabel, onsubmit) {
  $('modal-root').innerHTML = `<div class="fixed inset-0 z-50"><div class="absolute inset-0 bg-black/50" onclick="closeModal()"></div>
    <div role="dialog" aria-modal="true" class="absolute inset-y-0 right-0 w-full max-w-xl bg-white shadow-2xl flex flex-col">
      <div class="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#e4e8f0]"><div><h3 class="text-lg font-bold text-[#111827]">${title}</h3><p class="text-xs text-[#9aa3bf] mt-0.5">${sub}</p></div><button type="button" onclick="closeModal()" class="text-gray-400 hover:text-gray-600 p-1" title="Tutup">${icon('x', 'size-5')}</button></div>
      <div class="flex-1 overflow-y-auto px-5 py-5">${body}<p id="drawer-error" class="hidden mt-4 text-xs font-semibold text-rose-600"></p></div>
      <div class="px-5 py-4 border-t border-[#e4e8f0] flex justify-end gap-2.5"><button type="button" onclick="closeModal()" class="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg">Batal</button><button type="button" onclick="${onsubmit}" class="px-4 py-2 text-xs font-semibold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg shadow-xs flex items-center gap-1.5">${icon('send', 'size-3.5')} ${submitLabel}</button></div>
    </div></div>`;
  icons();
}
const drawerError = (msg) => { $('drawer-error').textContent = msg; $('drawer-error').classList.remove('hidden'); };
// Simulasi unggah: klik mengisi foto contoh, klik lagi untuk menghapus.
SVG.odo = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#1a1f36"/><circle cx="160" cy="100" r="78" fill="#0b0f1f" stroke="#52607a" stroke-width="4"/><rect x="92" y="112" width="136" height="34" rx="5" fill="#000" stroke="#52607a"/><text x="160" y="137" font-family="monospace" font-size="24" fill="#a7f3d0" text-anchor="middle">ODO</text></svg>';
const UPLOAD = { st: ['Surat tugas (PDF/foto, opsional)', 'file-text', 'surat-tugas', true], damage: ['Bukti (Foto kerusakan)', 'camera', 'kerusakan'], nota: ['Foto Nota Bengkel', 'receipt', 'nota-bengkel'], work: ['Foto Pengerjaan Fisik', 'camera', 'pengerjaan'] };
SVG.st = SVG.nota;
function uploadZone(k) {
  const [label, ic] = UPLOAD[k], done = ui.up[k];
  return `<p class="block text-xs font-semibold text-[#374151] mb-1.5">${label}${UPLOAD[k][3] ? '' : ' *'}</p>
    <div role="button" tabindex="0" title="${done ? 'Klik untuk menghapus' : 'Klik untuk unggah'}" onclick="pickUpload('${k}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pickUpload('${k}')}" class="relative flex flex-col items-center justify-center gap-1.5 h-32 rounded-lg border-2 ${done ? 'border-solid border-emerald-400' : 'border-dashed border-[#d0d6e8] bg-[#f8f9fc] hover:border-[#2563eb] hover:bg-blue-50/40'} cursor-pointer transition-colors text-center px-3 overflow-hidden bg-cover bg-center" style="${done ? `background-image:url('${svgImg(k)}')` : ''}">
      ${done ? `<span class="absolute left-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[10.5px] font-semibold text-white">${icon('check-circle-2', 'size-3 text-emerald-400')}${esc(done)}</span>` : `${icon(ic, 'size-6 text-[#9aa3bf]')}<span class="text-xs font-semibold text-[#4b5675]">Klik untuk unggah foto</span><span class="text-[10.5px] text-[#9aa3bf]">JPG / PNG, maks. 5 MB</span>`}
    </div>`;
}
function pickUpload(k) {
  // Form penugasan memeriksa ulang syarat surat tugas setelah file dipilih.
  setTimeout(() => { if (k === 'st' && document.getElementById('assign-check')) checkAssign(); });
  ui.up[k] = ui.up[k] ? '' : UPLOAD[k][2] + '-' + TODAY.replace(/-/g, '') + '.jpg';
  $('zone-' + k).innerHTML = uploadZone(k);
  if ($('drawer-error')) $('drawer-error').classList.add('hidden');
  icons();
}

// Ajukan perbaikan: baru, atau dari laporan Driver/temuan yang masuk.
// preset: plat yang langsung terpilih (dari tombol Perbaikan di Kesiapan › Mobil).
function openRepair(orderId, preset) {
  const o = orderId ? db.orders.find((x) => x.id === orderId) : null;
  const cars = db.vehicles.filter((v) => !v.retired), plate = o ? o.v : preset || cars[0].plate;
  ui.up = { damage: o && o.photos ? 'foto-dari-laporan.jpg' : '' };
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      ${field('Nama Armada *', `<select id="rp-v" ${o ? 'disabled' : ''} onchange="$('rp-type').value=V(this.value).type" class="${FIELD}">${options(cars.map((v) => [v.plate, v.plate + ' · ' + v.model]), plate)}</select>`)}
      ${field('Tipe Armada', `<input id="rp-type" value="${esc(V(plate).type)}" readonly class="${FIELD} bg-[#f8f9fc] text-[#52607a]">`)}
      ${field('Masalah *', `<textarea id="rp-issue" rows="3" placeholder="Misal: Rem berdecit dan terasa dalam saat diinjak" class="${FIELD} h-auto py-2">${o ? esc(o.issue) : ''}</textarea>`, 'sm:col-span-2')}
      <div id="zone-damage" class="sm:col-span-2">${uploadZone('damage')}</div>
    </div>${o ? `<div class="mt-4">${note('Dari laporan: ' + esc(o.source), 'b')}</div>` : ''}`;
  drawer('Ajukan Perbaikan', 'Admin menyetujui dulu sebelum kendaraan dibawa ke bengkel. Biaya diisi setelah perbaikan selesai.', body, 'Ajukan ke Admin', `saveRepair('${orderId || ''}')`);
}
function saveRepair(orderId) {
  const issue = $('rp-issue').value.trim();
  if (!issue) return drawerError('Isi masalah yang ditemukan.');
  if (!ui.up.damage) return drawerError('Foto bukti kerusakan wajib diunggah.');
  let o = orderId && db.orders.find((x) => x.id === orderId);
  if (!o) { o = { id: nextId(db.orders, 'WO-', 3), v: $('rp-v').value, source: 'Temuan Manager · ' + fmtDate(TODAY), priority: 'Rendah' }; db.orders.unshift(o); }
  Object.assign(o, { issue, photos: Math.max(o.photos || 0, 1), status: 'review', date: TODAY, note: '' });
  ui.repairView = 'active';
  commit(o.id + ' diajukan ke Admin.');
}

// Setelah dari bengkel: wajib nota dan bukti pengerjaan.
function openFinish(id) {
  const o = db.orders.find((x) => x.id === id), v = V(o.v);
  ui.up = { nota: '', work: '' };
  const body = `${o.status === 'revision' ? `<div class="mb-4">${note('<b>Catatan revisi dari Admin:</b> ' + esc(o.note), 'r')}</div>` : ''}
    <div class="grid grid-cols-2 gap-3 mb-4">
      <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Armada</p><p class="mt-1 text-[12.5px] font-semibold text-[#111827]">${o.v} · ${esc(v.model)}</p></div>
      <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Masalah</p><p class="mt-1 text-[12.5px] font-semibold text-[#111827]">${esc(o.issue)}</p></div>
    </div>
    ${field('Biaya sesuai nota (Rp) *', `<input id="fn-cost" type="number" min="0" value="${o.actual || ''}" placeholder="Sesuai nota bengkel" class="${FIELD} font-mono">`)}
    <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4"><div id="zone-nota">${uploadZone('nota')}</div><div id="zone-work">${uploadZone('work')}</div></div>`;
  drawer(o.status === 'revision' ? 'Unggah Ulang Nota &amp; Bukti' : 'Catat Hasil Perbaikan', o.id + ' · ' + esc(o.issue), body, 'Kirim ke Admin', `saveFinish('${id}')`);
}
function saveFinish(id) {
  const o = db.orders.find((x) => x.id === id), actual = Number($('fn-cost').value);
  if (!actual) return drawerError('Isi biaya sesuai nota.');
  if (!ui.up.nota || !ui.up.work) return drawerError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
  Object.assign(o, { actual, nota: true, work: 2, status: 'verify', note: '', sentAt: TODAY });
  commit(id + ' dikirim ke Admin untuk diverifikasi.');
}

// Detail (gaya modal lampiran di admin-maintenance.html)
function openOrderModal(id) {
  const o = db.orders.find((x) => x.id === id), v = V(o.v), [cost, costNote] = repairCost(o);
  const box = (label, value, mono) => `<div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">${label}</p><p class="mt-1 text-[12.5px] font-semibold text-[#111827] ${mono ? 'font-mono' : ''}">${value}</p></div>`;
  const shots = (kind, n, label) => Array.from({ length: n }, (_, i) => `<span class="block"><span class="block h-28 rounded-xl border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg(kind)}')"></span><span class="mt-1.5 block text-[11.5px] text-[#52607a] truncate">${label}${n > 1 ? ' ' + (i + 1) : ''}</span></span>`).join('');
  const STATE_NOTE = {
    report: ['Laporan masuk. Periksa masalah dan foto bukti, lalu ajukan ke Admin.', 'b'],
    review: ['Menunggu persetujuan Admin.', 'y'],
    info: ['<b>Admin meminta info tambahan:</b> ' + esc(o.note || ''), 'p'],
    rejected: ['<b>Ditolak Admin:</b> ' + esc(o.note || ''), 'r'],
    approved: ['<b>Disetujui Admin.</b> Bawa kendaraan ke bengkel (di luar sistem). Setelah selesai, catat nota dan bukti pengerjaan.', 'b'],
    verify: ['Nota dan bukti sudah dikirim. Menunggu verifikasi Admin.', 'y'],
    revision: ['<b>Perlu revisi bukti:</b> ' + esc(o.note || ''), 'r'],
    done: ['<b>Selesai.</b> Nota dan bukti sudah diverifikasi Admin.', 'g'],
  };
  const body = `<div class="flex flex-wrap gap-2">${badge(...REPAIR[o.status])}${o.priority === 'Kritis' ? badge('Kritis', 'r') : ''}</div>
    ${note(...STATE_NOTE[o.status])}
    ${note(...({ report: ['Status mobil: <b>SIAP DENGAN CATATAN</b> sampai laporan diteruskan ke Admin.', 'y'], review: ['Status mobil: <b>TIDAK SIAP JALAN</b> sampai nota dan bukti diunggah.', 'r'], info: ['Status mobil: <b>TIDAK SIAP JALAN</b> sampai nota dan bukti diunggah.', 'r'], approved: ['Status mobil: <b>TIDAK SIAP JALAN</b> sampai nota dan bukti diunggah.', 'r'], rejected: ['Laporan ini tidak lagi memengaruhi status mobil.', 'n'] }[o.status] || ['Status mobil kembali siap. Verifikasi Admin tidak mengubah status mobil.', 'g']))}
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">${box('Nama Armada', o.v + '<span class="block text-[11px] font-normal text-[#9aa3bf]">' + esc(v.model) + '</span>')}${box('Tipe Armada', esc(v.type))}${box('Biaya', cost + `<span class="block text-[11px] font-normal text-[#9aa3bf] font-sans">${costNote}</span>`, true)}${box('Sumber', esc(o.source))}</div>
    ${o.answer ? info('Jawaban Manager', esc(o.answer)) : ''}
    ${o.status === 'info' ? field('Jawaban untuk Admin *', `<textarea id="wo-answer" rows="3" class="${FIELD} h-auto py-2"></textarea>`) : ''}
    ${o.photos ? `<div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Kerusakan</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${shots('damage', o.photos, 'Kerusakan')}</div></div>` : ''}
    ${o.nota ? `<div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Nota Bengkel</h4><div class="h-44 rounded-xl border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('nota')}');${o.status === 'revision' ? 'filter:blur(2px)' : ''}"></div></div><div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Pengerjaan Fisik</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${shots('work', o.work, 'Pengerjaan')}</div></div>` : ''}
    <p class="flex items-center gap-2 text-[11.5px] text-[#9aa3bf]">${icon('info', 'size-4')}Manager mengajukan dan mengunggah bukti. Persetujuan dan verifikasi dilakukan Admin.</p>`;
  const MANAGER_ACTION = {
    report: btn('Ajukan ke Admin', `openRepair('${id}')`, 'primary', { icon: 'send' }),
    info: btn('Kirim Jawaban', `answerOrder('${id}')`, 'primary', { icon: 'send' }),
    approved: btn('Catat Hasil Perbaikan', `openFinish('${id}')`, 'primary', { icon: 'upload' }),
    revision: btn('Unggah Ulang Nota &amp; Bukti', `openFinish('${id}')`, 'primary', { icon: 'upload' }),
  };
  const ADMIN_SIM = {
    review: btn('Simulasi Admin: Minta Info', `adminDecide('${id}','ask')`, 'plain') + btn('Simulasi Admin: Tolak', `adminDecide('${id}','reject')`, 'danger') + btn('Simulasi Admin: Setujui', `adminDecide('${id}','approve')`, 'green'),
    verify: btn('Simulasi Admin: Minta Revisi', `adminDecide('${id}','revise')`, 'danger') + btn('Simulasi Admin: Sesuai', `adminDecide('${id}','pass')`, 'green'),
  };
  modal(o.issue, o.id + ' · ' + o.v + ' · ' + v.type, body, btn('Tutup', 'closeModal()') + (ADMIN_SIM[o.status] || '') + (MANAGER_ACTION[o.status] || ''), true);
}
function answerOrder(id) {
  const text = $('wo-answer').value.trim();
  if (!text) return toast('Isi jawaban untuk Admin.');
  Object.assign(db.orders.find((x) => x.id === id), { status: 'review', answer: text, note: '' });
  commit('Jawaban dikirim. ' + id + ' kembali menunggu persetujuan Admin.');
}
// Meniru keputusan Admin, hanya untuk preview.
function adminDecide(id, action) {
  const o = db.orders.find((x) => x.id === id);
  const RESULT = {
    approve: ['approved', '', 'disetujui Admin. Bawa kendaraan ke bengkel.'],
    reject: ['rejected', 'Tidak memengaruhi keselamatan. Dijadwalkan bersama servis berkala.', 'ditolak Admin.'],
    ask: ['info', 'Mohon lampirkan foto yang lebih jelas dan sejak kapan masalah terjadi.', 'dikembalikan: Admin meminta info tambahan.'],
    revise: ['revision', 'Foto nota buram, nominal tidak terbaca. Mohon unggah ulang nota asli.', 'perlu revisi bukti.'],
    pass: ['done', '', 'diverifikasi Admin. Perbaikan selesai.'],
  }[action];
  Object.assign(o, { status: RESULT[0], note: RESULT[1] });
  if (action === 'pass') {
    o.doneAt = TODAY;
  }
  save(); render(); openOrderModal(id); toast(id + ' ' + RESULT[2]);
}

function repairView() {
  const history = ui.repairView === 'history';
  const list = db.orders.filter((o) => REPAIR_HISTORY.includes(o.status) === history)
    .sort((a, b) => (MANAGER_TURN.includes(b.status) ? 1 : 0) - (MANAGER_TURN.includes(a.status) ? 1 : 0));
  const count = (states) => db.orders.filter((o) => states.includes(o.status)).length;
  const stat = (label, value, color) => `<div class="bg-white border border-[#e4e8f0] rounded-[10px] p-4"><p class="text-[11px] font-semibold text-[#9aa3bf] uppercase tracking-wide">${label}</p><p class="text-xl font-bold ${color}">${value}</p></div>`;
  const th = (label, cls) => `<th class="py-3 px-4 text-[10.5px] font-bold text-[#9aa3bf] uppercase tracking-[0.6px] whitespace-nowrap ${cls || ''}">${label}</th>`;
  const view = (key, label, n) => `<button type="button" onclick="ui.repairView='${key}';render()" aria-pressed="${ui.repairView === key}" class="px-3 py-1.5 text-[12px] font-semibold rounded-md whitespace-nowrap ${ui.repairView === key ? 'bg-[#222845] text-white' : 'text-[#52607a]'}">${label} (${n})</button>`;
  const rows = list.map((o) => {
    const v = V(o.v), [cost, costNote] = repairCost(o), turn = MANAGER_TURN.includes(o.status);
    return `<tr class="hover:bg-[#f8f9fc] transition-colors cursor-pointer" onclick="openOrderModal('${o.id}')">
      <td class="py-3 px-4"><p class="font-semibold text-[#1a1f36] whitespace-nowrap">${o.v}</p><p class="text-[11.5px] text-[#9aa3bf]">${esc(v.model)}</p></td>
      <td class="py-3 px-4 text-[#52607a] whitespace-nowrap">${esc(v.type)}</td>
      <td class="py-3 px-4"><p class="text-[#1a1f36]">${esc(o.issue)}</p><p class="text-[11.5px] text-[#9aa3bf]">${esc(o.source)}</p></td>
      <td class="py-3 px-4 text-right whitespace-nowrap"><p class="font-mono text-[12.5px] font-semibold text-[#1a1f36]">${cost}</p><p class="text-[11px] text-[#9aa3bf]">${costNote}</p></td>
      <td class="py-3 px-4">${badge(...REPAIR[o.status])}</td>
      <td class="py-3 px-4 text-center">${proofCount(o) ? `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-emerald-600">${icon(o.nota ? 'receipt' : 'camera', 'size-3.5')}${o.nota ? icon('camera', 'size-3.5') : ''}<span class="text-[11px] font-semibold">${proofCount(o)}</span></span>` : '<span class="text-[#9aa3bf]">-</span>'}</td>
      <td class="py-3 px-4 text-right"><button type="button" onclick="event.stopPropagation();openOrderModal('${o.id}')" class="h-8 px-3 rounded-[7px] text-[12px] font-semibold whitespace-nowrap ${turn ? 'bg-[#2563eb] text-white hover:bg-[#1d4ed8]' : 'border border-[#d0d6e8] bg-white text-[#374151] hover:bg-[#f5f7fb]'}">Detail</button></td>
    </tr>`;
  }).join('');
  return `<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">${stat('Perlu Tindakan Anda', count(MANAGER_TURN), 'text-rose-600')}${stat('Menunggu Admin', count(ADMIN_TURN), 'text-amber-600')}${stat('Selesai', count(['done']), 'text-emerald-600')}</div>
    <div class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
      <div class="px-4 py-3 border-b border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex p-1 rounded-lg border border-[#e4e8f0]">${view('active', 'Aktif', db.orders.length - count(REPAIR_HISTORY))}${view('history', 'Riwayat', count(REPAIR_HISTORY))}</div>
        <button type="button" onclick="openRepair()" class="h-9 px-3.5 text-[12.5px] font-semibold rounded-[7px] bg-[#2563eb] text-white hover:bg-[#1d4ed8] shadow-xs flex items-center gap-1.5 whitespace-nowrap">${icon('plus')} Ajukan Perbaikan</button>
      </div>
      <div class="overflow-x-auto"><table class="w-full border-collapse text-left"><thead><tr class="border-b border-[#e4e8f0] bg-[#f8f9fc]">${th('Nama Armada')}${th('Tipe Armada')}${th('Masalah')}${th('Biaya', 'text-right')}${th('Status')}${th('Bukti', 'text-center')}${th('Aksi', 'text-right')}</tr></thead>
      <tbody class="divide-y divide-[#f1f3f9] text-[13px]">${rows || `<tr><td colspan="7" class="py-10 text-center text-sm text-[#9aa3bf]">Belum ada data.</td></tr>`}</tbody></table></div>
    </div>`;
}
function pagePerawatan(tab) {
  let body;
  const asking = db.orders.filter((o) => MANAGER_TURN.includes(o.status)).length;
  if (tab === 'servis') body = serviceView();
  else body = repairView();
  return head('Perawatan &amp; Perbaikan', 'Kelola jadwal servis dan ajukan perbaikan armada.') +
    tabs('perawatan', [['servis', 'Servis', 'receipt'], ['perbaikan', 'Perbaikan', 'hammer', asking || null]], tab) + body;
}

// ═══════════ HALAMAN: LAPORAN ═══════════
// ═══════════ DETAIL ARMADA & DRIVER, PERFORMA, PEMAKAIAN ═══════════
// Data profil dan riwayat 30 hari di bawah adalah data demo yang disusun tetap (tidak acak tiap dibuka).
const HISTORY_DAYS = 30;
const DESTS = ['Rapat koordinasi Provinsi', 'Antar berkas ke Kantor Gubernur', 'Kunjungan lapangan Kec. Tembalang', 'Antar-jemput Rute A', 'Antar-jemput Rute B', 'Monitoring lapangan Kec. Mijen', 'Antar tamu dinas ke bandara', 'Survei lokasi kegiatan', 'Kunjungan kerja Kab. Kendal', 'Dinas lapangan Ungaran'];
const FINDINGS = ['Lampu sein kiri redup', 'Wiper kanan berdecit', 'Tekanan ban belakang kurang', 'Bunyi pada rem depan', 'AC kurang dingin', 'Spion kiri longgar'];
const CHECK_TONE = { Lolos: 'g', Catatan: 'y', Gagal: 'r' };

// Pengacak tetap yang merata (hashOf saja terlalu mirip untuk tanggal yang berurutan).
const mixHash = (s) => { let h = hashOf(s); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
let USAGE = null;
// Riwayat pemakaian: perjalanan nyata yang sudah selesai + riwayat contoh 30 hari terakhir.
function usageLog() {
  if (USAGE) return USAGE;
  const out = [];
  db.vehicles.filter((v) => !v.retired && teamOf(v.plate).length).forEach((v) => {
    const team = teamOf(v.plate);
    for (let k = 1; k <= HISTORY_DAYS; k++) {
      const date = addDays(TODAY, -k), roll = (key, n) => mixHash(v.plate + '|' + date + '|' + key) % n;
      if (roll('use', 100) >= (v.type === 'Bus' ? 58 : 46)) continue;
      const r = roll('driver', 10), preRoll = roll('pre', 60), postRoll = roll('post', 22);
      const pre = preRoll === 0 ? 'Gagal' : preRoll < 4 ? 'Catatan' : 'Lolos';
      const post = pre === 'Gagal' ? '-' : postRoll === 0 ? 'Gagal' : postRoll < 3 ? 'Catatan' : 'Lolos';
      const finding = FINDINGS[roll('finding', FINDINGS.length)];
      out.push({
        id: 'H-' + v.plate.replace(/\s/g, '') + '-' + k, date, v: v.plate, d: team[r < 6 ? 0 : r < 8 ? 1 : 2] || team[0],
        dest: DESTS[roll('dest', DESTS.length)], km: pre === 'Gagal' ? 0 : 18 + roll('km', v.type === 'Bus' ? 210 : 150),
        hours: pre === 'Gagal' ? 0 : 2 + roll('hours', 7), pre, post,
        finding: pre === 'Gagal' ? 'Batal: ' + finding.toLowerCase() + ', diganti unit lain' : post !== 'Lolos' ? finding : pre === 'Catatan' ? finding + ' (minor)' : '',
        speeding: pre !== 'Gagal' && roll('speed', 14) === 0 ? 1 : 0, offroute: pre !== 'Gagal' && roll('route', 20) === 0 ? 1 : 0,
        late: pre !== 'Gagal' && roll('late', 12) === 0,
      });
    }
  });
  return (USAGE = out);
}
// Perjalanan nyata ikut dihitung (tidak disimpan di cache supaya selalu terbaru).
function historyOf(filter) {
  const real = db.trips.filter((t) => t.stage === 'Selesai').map((t) => ({
    id: t.id, date: t.date, v: t.v, d: t.d, dest: tripTitle(t), km: t.km || 0, hours: Math.max(1, (diffDays(endOf(t), t.date) * 1440 + toMin(t.end) - toMin(t.start)) / 60),
    pre: t.check && t.check.items.some((i) => !i.ok) ? 'Catatan' : 'Lolos', post: t.ret && t.ret.damage.length ? 'Gagal' : t.note ? 'Catatan' : 'Lolos',
    finding: t.note || '', speeding: 0, offroute: 0, late: false, real: true,
  }));
  return [...real, ...usageLog()].filter(filter).sort((a, b) => b.date.localeCompare(a.date));
}
const lastDays = (list) => list.filter((x) => x.date > addDays(TODAY, -HISTORY_DAYS - 1));

// ─── Data armada ───
const TYPE_INFO = {
  Bus: 'Bus penumpang besar untuk antar-jemput pegawai dan rombongan (30–40 penumpang).',
  Hiace: 'Minibus 12–15 penumpang untuk perjalanan dinas berkelompok.',
  'Mobil Dinas': 'Kendaraan penumpang 4–7 orang untuk perjalanan dinas pejabat dan staf.',
};
// Tanggal dokumen yang disebut di status kendaraan dibuat sesuai.
const DOC_FIXED = { 'B 1190 HJK': { KIR: '2026-11-18' }, 'B 1234 XY': { KIR: '2027-01-09' }, 'B 3307 KLM': { Asuransi: '2027-01-02' }, 'B 4470 UVW': { Pajak: '2026-12-16' } };
function docState(date) {
  if (!date) return ['Tidak wajib', 'n'];
  const left = diffDays(date, TODAY);
  return left < 0 ? ['Kedaluwarsa', 'r'] : left <= 60 ? ['Segera habis (' + left + ' hari)', 'y'] : ['Berlaku', 'g'];
}
function vProfile(v) {
  const h = hashOf(v.plate), [brand, ...rest] = v.model.split(' '), digits = (n, s) => String(hashOf(v.plate + s)).padStart(n, '7').slice(-n);
  const due = (k, base) => (DOC_FIXED[v.plate] || {})[k] || addDays(TODAY, base + (hashOf(v.plate + k) % 300));
  return {
    brand, model: rest.join(' ') || v.model, category: v.holder ? 'Kendaraan Jabatan' : 'Kendaraan Operasional (Pool)', holder: v.holder || v.unit,
    year: 2016 + (h % 9), fuel: v.type === 'Mobil Dinas' ? 'Bensin (Pertamax)' : 'Solar (Dexlite)',
    chassis: 'MH' + ['F', 'R', 'K'][h % 3] + digits(14, 'rangka'), engine: ['1GD', '2KD', 'OM9', 'J08'][h % 4] + '-' + digits(7, 'mesin'),
    note: v.note || '',
    docs: [['KIR', v.type === 'Mobil Dinas' ? '' : due('KIR', 70)], ['STNK', due('STNK', 400)], ['Pajak', due('Pajak', 90)], ['Asuransi', due('Asuransi', 120)]],
  };
}
// Status operasional: Maintenance selama perbaikan berjalan, selain itu status kesiapan.
const opStatus = (v) => (db.orders.some((o) => o.v === v.plate && ['review', 'info', 'approved'].includes(o.status)) ? ['Maintenance', 'p'] : [v.status, BADGES[v.status]]);

// ─── Data Driver ───
const ADDRESSES = ['Jl. Pandanaran No. 12, Semarang Tengah', 'Jl. Majapahit No. 88, Pedurungan', 'Perum Graha Taman Asri Blok C-4, Tembalang', 'Jl. Setiabudi No. 45, Banyumanik', 'Jl. Siliwangi No. 210, Semarang Barat', 'Jl. Fatmawati No. 7, Pedurungan'];
function dProfile(d) {
  const h = hashOf(d.id), user = d.name.toLowerCase().replace(/[^a-z ]/g, '').trim().split(' ').slice(0, 2).join('.');
  const simNo = (s) => String(hashOf(d.id + s)).padStart(12, '3').slice(-12).replace(/(\d{4})(\d{4})(\d{4})/, '$1-$2-$3');
  const sims = [{ type: d.sim, no: simNo(d.sim), exp: d.exp }];
  if (d.sim !== 'A') sims.push({ type: 'A', no: simNo('A'), exp: addDays(d.exp, 200 + (h % 300)) });
  return {
    user, phone: '08' + String(hashOf(d.id + 'hp')).padStart(10, '1').slice(-10).replace(/(\d{2})(\d{4})(\d{4})/, '$1-$2-$3'), email: user + '@nexa.id',
    address: ADDRESSES[h % ADDRESSES.length], joined: addDays(TODAY, -(400 + (h % 2200))), account: d.exp < TODAY ? ['Aktif · perlu perpanjang SIM', 'y'] : ['Aktif', 'g'], sims,
  };
}

// ─── Angka performa & pemakaian (30 hari) ───
function vehicleUsage(v) {
  const list = lastDays(historyOf((x) => x.v === v.plate)), used = list.filter((x) => x.pre !== 'Gagal');
  const days = new Set(used.map((x) => x.date)).size;
  return { list, trips: used.length, km: used.reduce((s, x) => s + x.km, 0), hours: used.reduce((s, x) => s + x.hours, 0), days, util: Math.round((days / HISTORY_DAYS) * 100),
    findings: list.filter((x) => x.finding).length, failed: list.filter((x) => x.pre === 'Gagal' || x.post === 'Gagal').length };
}
function driverPerf(d) {
  const list = lastDays(historyOf((x) => x.d === d.id)), done = list.filter((x) => x.pre !== 'Gagal'), a = accOf(d);
  // Pelanggaran dari riwayat + peringatan perilaku yang tercatat untuk Driver ini.
  const mine = db.alerts.filter((x) => x.kind === 'driving' && (x.d === d.id || (x.trip && T(x.trip) && T(x.trip).d === d.id)));
  const speeding = done.reduce((s, x) => s + x.speeding, 0) + mine.filter((x) => /kecepatan/i.test(x.title)).length;
  const offroute = done.reduce((s, x) => s + x.offroute, 0) + mine.filter((x) => /rute/i.test(x.title)).length;
  const onTime = done.length ? Math.round((done.filter((x) => !x.late).length / done.length) * 100) : 100;
  // Skor sederhana: mulai 100, dikurangi pelanggaran, keterlambatan, dan cek yang tidak teliti.
  const score = Math.max(0, Math.min(100, Math.round(100 - speeding * 6 - offroute * 5 - (100 - onTime) * 0.4 - a.fast * 3 - a.rejected * 5 - a.missed * 6)));
  // Rincian pelanggaran: peringatan yang tercatat (hari ini) + yang terekam di riwayat perjalanan.
  const violations = [
    ...mine.map((x) => ({ date: TODAY, v: x.v || (x.trip && T(x.trip) ? T(x.trip).v : ''), kind: /kecepatan/i.test(x.title) ? 'speed' : 'route', title: x.title, detail: x.detail, dest: x.trip && T(x.trip) ? tripTitle(T(x.trip)) : '' })),
    ...done.flatMap((x) => [
      ...(x.speeding ? [{ date: x.date, v: x.v, kind: 'speed', title: 'Melebihi batas kecepatan', detail: (85 + (hashOf(x.id + 's') % 20)) + ' km/jam (batas 80 km/jam)', dest: x.dest }] : []),
      ...(x.offroute ? [{ date: x.date, v: x.v, kind: 'route', title: 'Keluar dari rute', detail: (1 + (hashOf(x.id + 'r') % 40) / 10).toFixed(1).replace('.', ',') + ' km dari rute', dest: x.dest }] : []),
    ]),
  ];
  return { list, trips: done.length, km: done.reduce((s, x) => s + x.km, 0), hours: done.reduce((s, x) => s + x.hours, 0), speeding, offroute, onTime, score, acc: a, violations };
}
const scoreTone = (n) => (n >= 85 ? ['Baik', 'g'] : n >= 70 ? ['Cukup', 'y'] : ['Kurang', 'r']);
// 4 minggu terakhir, dari yang terlama.
function weekly(list, value) {
  return [3, 2, 1, 0].map((w) => {
    const from = addDays(TODAY, -(w + 1) * 7), to = addDays(TODAY, -w * 7 - 1);
    return [short(addDays(from, 1)) + '–' + short(to), list.filter((x) => x.date > from && x.date <= to).reduce((s, x) => s + value(x), 0)];
  });
}
// Grafik batang satu seri: batang tipis bersudut atas, jarak antarbatang, angka hanya pada nilai tertinggi, tooltip saat diarahkan.
function weekBars(points, unit, title) {
  const max = Math.max(1, ...points.map((p) => p[1])), top = points.findIndex((p) => p[1] === max);
  return `<figure><figcaption class="text-[12px] font-semibold text-[#374151] mb-2">${title}</figcaption>
    <div class="flex items-end gap-3 h-36 border-b border-[#e4e8f0] px-1" role="img" aria-label="${esc(title + ': ' + points.map((p) => p[0] + ' ' + p[1] + ' ' + unit).join(', '))}">
      ${points.map(([label, val], i) => `<div class="flex-1 h-full flex flex-col justify-end items-center group" title="${esc(label + ': ' + num(val) + ' ' + unit)}">
        <span class="text-[11px] font-semibold text-[#374151] mb-1 ${i === top ? '' : 'invisible group-hover:visible'}">${num(val)}</span>
        <span class="block w-full max-w-10 rounded-t-[4px] bg-[#2563eb] group-hover:bg-[#1d4ed8]" style="height:${Math.max(2, (val / max) * 100)}%"></span>
      </div>`).join('')}
    </div>
    <div class="flex gap-3 px-1 mt-1.5">${points.map(([label]) => `<span class="flex-1 text-center text-[10.5px] text-[#9aa3bf]">${label}</span>`).join('')}</div>
  </figure>`;
}
const statBox = (label, value, note) => `<div class="rounded-xl border border-[#e4e8f0] p-3.5"><p class="text-[11px] font-semibold uppercase tracking-wide text-[#9aa3bf]">${label}</p><p class="mt-1 text-[22px] font-extrabold leading-tight text-[#111827]">${value}</p>${note ? `<p class="text-[11.5px] text-[#52607a]">${note}</p>` : ''}</div>`;
const meter = (pct, tone) => `<span class="block h-1.5 w-full rounded-full bg-[#f1f3f9] overflow-hidden"><span class="block h-full rounded-full ${{ g: 'bg-emerald-500', y: 'bg-amber-400', r: 'bg-rose-500', b: 'bg-[#2563eb]' }[tone || 'b']}" style="width:${Math.min(100, pct)}%"></span></span>`;
const dl = (rows) => `<dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">${rows.map(([k, v]) => `<div><dt class="text-[11px] font-semibold uppercase tracking-wide text-[#9aa3bf]">${k}</dt><dd class="mt-0.5 text-[13px] font-semibold text-[#111827]">${v}</dd></div>`).join('')}</dl>`;
const sectionTitle = (t) => `<h4 class="text-[13px] font-bold text-[#111827] mb-3">${t}</h4>`;
const innerTabs = (list, active, go) => `<div class="flex gap-1 border-b border-[#e4e8f0] -mt-1 overflow-x-auto overflow-y-hidden">${list.map(([k, label]) => `<button type="button" onclick="${go(k)}" class="px-3.5 py-2 text-[12.5px] font-semibold whitespace-nowrap border-b-2 -mb-px ${k === active ? 'border-[#2563eb] text-[#2563eb]' : 'border-transparent text-[#52607a] hover:text-[#111827]'}">${label}</button>`).join('')}</div>`;
const checkBadge = (s) => (s === '-' ? '<span class="text-[#9aa3bf]">–</span>' : badge(s, CHECK_TONE[s]));

// ─── Detail armada ───
// Alamat: #armada/B-7781-TQS/<tab> dan #driver/DRV-010/<tab>.
const VEH_TABS = [['data', 'Data Armada'], ['docs', 'Dokumen'], ['history', 'Riwayat Pemakaian'], ['usage', 'Pemakaian']];
const DRV_TABS = [['profile', 'Data Driver'], ['sim', 'SIM'], ['history', 'Riwayat Berkendara'], ['perf', 'Performa']];
const plateSlug = (p) => p.replace(/\s+/g, '-');
const plateFromSlug = (slug) => (db.vehicles.find((v) => plateSlug(v.plate) === slug) || {}).plate;
function openVehicle(plate, tab) { closeModal(); go('#armada/' + plateSlug(plate) + (tab && tab !== 'data' ? '/' + tab : '')); }
function openDriver(id, tab) { closeModal(); go('#driver/' + id + (tab && tab !== 'profile' ? '/' + tab : '')); }
// Kerangka halaman detail: tombol kembali, kartu profil, lalu tab dan isinya.
const detailPage = (back, header, actions, tabsHtml, body) => `<a href="${back[0]}" class="inline-flex items-center gap-1.5 mb-4 text-[12.5px] font-semibold text-[#52607a] hover:text-[#111827]">${icon('arrow-left', 'size-4')}${back[1]}</a>
  <section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs p-5 mb-4"><div class="flex flex-col md:flex-row md:items-start justify-between gap-4">${header}<div class="flex flex-wrap gap-2 shrink-0">${actions}</div></div></section>
  <section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs"><div class="px-5 pt-3">${tabsHtml}</div><div class="p-5">${body}</div></section>`;
const notFound = (what, back) => `<div class="py-16 text-center"><p class="text-[15px] font-bold text-[#111827]">${what} tidak ditemukan</p><a href="${back}" class="mt-2 inline-block text-[13px] font-semibold text-[#2563eb] hover:underline">Kembali ke Kesiapan &amp; Safety</a></div>`;
function vehiclePage(tab, slug) {
  const plate = plateFromSlug(slug);
  if (!plate) return notFound('Kendaraan', '#kesiapan/mobil');
  tab = tab || 'data';
  const v = V(plate), p = vProfile(v), u = vehicleUsage(v), op = opStatus(v), team = teamOf(plate);
  const header = `<div class="flex items-start gap-4">${vehicleImage(v)}<div class="min-w-0"><p class="font-mono text-[17px] font-bold text-[#111827]">${plate}</p><p class="text-[12.5px] text-[#9aa3bf]">${esc(v.model)} · ${v.type} · ${esc(p.holder)}</p><div class="mt-2 flex flex-wrap gap-1.5">${badge(op[0], op[1])}${op[0] === 'Maintenance' ? badge(v.status) : ''}</div><p class="mt-1.5 text-[12px] text-[#52607a]">${esc(v.reason)}</p></div></div>`;
  let body;
  if (tab === 'data') {
    body = `${sectionTitle('Data Armada')}${dl([['Plat nomor', `<span class="font-mono">${plate}</span>`], ['Brand', esc(p.brand)], ['Model', esc(p.model)], ['Kategori', esc(p.category)], ['Unit kerja / pemegang', esc(p.holder)], ['Odometer', num(v.odo) + ' km'], ['Status', badge(op[0], op[1])], ['Tahun kendaraan', p.year], ['Jenis BBM', esc(p.fuel)], ['No. rangka', `<span class="font-mono text-[12px]">${p.chassis}</span>`], ['No. mesin', `<span class="font-mono text-[12px]">${p.engine}</span>`], ['Catatan', esc(p.note || v.reason)]])}
      <div class="mt-5 pt-4 border-t border-[#e4e8f0]">${sectionTitle('Tipe Armada')}${dl([['Nama tipe', v.type], ['Jumlah unit', db.vehicles.filter((x) => x.type === v.type && !x.retired).length + ' unit']])}<p class="mt-3 text-[12.5px] text-[#4b5675]">${TYPE_INFO[v.type] || ''}</p></div>
      ${team.length ? `<div class="mt-5 pt-4 border-t border-[#e4e8f0]">${sectionTitle('Tim Driver')}<div class="flex flex-wrap gap-2">${team.map((id, i) => `<button type="button" onclick="openDriver('${id}')" class="inline-flex items-center gap-2 rounded-lg border border-[#e4e8f0] px-2.5 py-1.5 hover:bg-[#f5f7fb]"><span class="text-[12.5px] font-semibold text-[#111827]">${esc(D(id).name)}</span><span class="text-[11px] text-[#9aa3bf]">${i ? 'Cadangan' : 'Utama ★'}</span></button>`).join('')}</div></div>` : ''}`;
  } else if (tab === 'docs') {
    body = `${sectionTitle('Dokumen Kendaraan')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Dokumen', 'Berlaku sampai', 'Status'], p.docs.map(([k, date]) => { const s = docState(date); return [`<b class="text-[#111827]">${k}</b>`, date ? fmtDate(date) : '–', badge(s[0], s[1])]; }))}</div>
      <p class="mt-3 text-[11.5px] text-[#9aa3bf]">Dokumen yang kedaluwarsa membuat kendaraan Tidak Siap Jalan. KIR tidak wajib untuk mobil dinas penumpang.</p>`;
  } else if (tab === 'history') {
    const ps = pageSlice('vhist', u.list);
    body = `${sectionTitle('Riwayat Pemakaian · ' + HISTORY_DAYS + ' hari terakhir')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Tanggal', 'Driver', 'Tujuan', 'KM', 'Pra-trip', 'Pasca-trip', 'Temuan'], ps.rows.map((x) => [fmtDate(x.date), `<button type="button" onclick="openDriver('${x.d}')" class="font-semibold text-[#111827] hover:text-[#2563eb] whitespace-nowrap">${esc(D(x.d).name)}</button>`, esc(x.dest), x.km ? num(x.km) : '–', checkBadge(x.pre), checkBadge(x.post), x.finding ? `<span class="text-[12px] ${x.pre === 'Gagal' || x.post === 'Gagal' ? 'text-rose-700' : 'text-amber-700'}">${esc(x.finding)}</span>` : '<span class="text-[#9aa3bf]">–</span>']), 'Belum ada riwayat pemakaian.')}${pager('vhist', ps, 'render()')}</div>`;
  } else {
    body = `${sectionTitle('Pemakaian Armada · ' + HISTORY_DAYS + ' hari terakhir')}
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">${statBox('Perjalanan', u.trips, 'perjalanan selesai')}${statBox('Jarak', num(u.km) + ' km', 'rata-rata ' + (u.trips ? num(Math.round(u.km / u.trips)) : 0) + ' km/perjalanan')}${statBox('Utilisasi', u.util + '%', u.days + ' dari ' + HISTORY_DAYS + ' hari dipakai')}${statBox('Temuan', u.findings, u.failed + ' gagal cek')}</div>
      <div class="mb-5">${meter(u.util, u.util >= 60 ? 'g' : u.util >= 30 ? 'b' : 'y')}<p class="mt-1 text-[11.5px] text-[#9aa3bf]">Utilisasi = hari kendaraan dipakai ÷ ${HISTORY_DAYS} hari.</p></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">${weekBars(weekly(u.list.filter((x) => x.pre !== 'Gagal'), (x) => x.km), 'km', 'Jarak per minggu (km)')}${weekBars(weekly(u.list.filter((x) => x.pre !== 'Gagal'), () => 1), 'perjalanan', 'Perjalanan per minggu')}</div>`;
  }
  const tabsHtml = innerTabs(VEH_TABS, tab, (k) => `openVehicle('${plate}','${k}')`);
  const actions = v.status === 'TIDAK SIAP JALAN' ? repairButton(plate) : btn('Tugaskan', `openAssign('${plate}')`, 'primary', { icon: 'plus' });
  return detailPage(['#kesiapan/mobil', 'Kembali ke daftar mobil'], header, actions, tabsHtml, body);
}

// ─── Detail Driver ───
function driverPage(tab, id) {
  if (!D(id)) return notFound('Driver', '#kesiapan/driver');
  tab = tab || 'profile';
  const d = D(id), p = dProfile(d), s = dStatus(d), plate = teamPlate(id), perf = driverPerf(d);
  const header = `<div class="flex items-start gap-4">${driverAvatar(d)}<div class="min-w-0"><p class="text-[17px] font-bold text-[#111827]">${esc(d.name)}</p><p class="text-[12.5px] text-[#9aa3bf]">${plate ? teamRole(plate, id) + ' · ' + plate : 'Belum masuk tim'} · @${p.user} · ${d.id}</p><div class="mt-2 flex flex-wrap gap-1.5">${badge(s[0])}${restBadge(d)}</div><p class="mt-1.5 text-[12px] text-[#52607a]">${esc(s[1])}</p></div></div>`;
  let body;
  if (tab === 'profile') {
    body = `${sectionTitle('Data Driver')}${dl([['Nama lengkap', esc(d.name)], ['Nomor telepon', p.phone], ['Alamat', esc(p.address)], ['Status akun', badge(p.account[0], p.account[1])], ['Kompetensi kendaraan', d.types.join(', ')]])}`;
  } else if (tab === 'sim') {
    body = `${sectionTitle('SIM · ' + p.sims.length + ' terdaftar')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Tipe SIM', 'Nomor SIM', 'Masa berlaku', 'Status'], p.sims.map((x) => { const st = docState(x.exp); return [`<b class="text-[#111827]">SIM ${x.type}</b>`, `<span class="font-mono text-[12px]">${x.no}</span>`, fmtDate(x.exp), badge(st[0], st[1])]; }))}</div>
      <p class="mt-3 text-[11.5px] text-[#9aa3bf]">SIM utama (${d.sim}) menentukan tipe kendaraan yang boleh dibawa. SIM yang kedaluwarsa membuat Driver Tidak Siap Bertugas.</p>`;
  } else if (tab === 'history') {
    // Riwayat berkendara: armada mana saja yang pernah dibawa Driver ini.
    const trips = perf.list.filter((x) => x.pre !== 'Gagal');
    const byVeh = {};
    trips.forEach((x) => { const r = byVeh[x.v] || (byVeh[x.v] = { plate: x.v, trips: 0, km: 0, last: x.date }); r.trips++; r.km += x.km; if (x.date > r.last) r.last = x.date; });
    const vehRows = Object.values(byVeh).sort((a, b) => b.trips - a.trips || b.km - a.km);
    const vehLink = (pl) => `<button type="button" onclick="openVehicle('${pl}','history')" class="font-mono font-semibold text-[#111827] hover:text-[#2563eb] whitespace-nowrap">${pl}</button>`;
    const vehDesc = (pl) => { const v = V(pl); return v ? `<span class="text-[12px] text-[#52607a]">${esc(v.model)} · ${v.type}</span>` : '–'; };
    const ps = pageSlice('dhist', trips);
    body = `${sectionTitle('Armada yang pernah dibawa · ' + HISTORY_DAYS + ' hari terakhir')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Armada', 'Kendaraan', 'Perjalanan', 'Jarak', 'Terakhir dipakai'], vehRows.map((r) => [vehLink(r.plate), vehDesc(r.plate), r.trips + 'x', num(r.km) + ' km', fmtDate(r.last)]), 'Belum pernah membawa armada.')}</div>
      <div class="mt-5">${sectionTitle('Riwayat perjalanan')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Tanggal', 'Armada', 'Kendaraan', 'Tujuan', 'KM'], ps.rows.map((x) => [fmtDate(x.date), vehLink(x.v), vehDesc(x.v), esc(x.dest), x.km ? num(x.km) : '–']), 'Belum ada riwayat berkendara.')}${pager('dhist', ps, 'render()')}</div></div>`;
  } else {
    // Tanpa skor gabungan: performa dibaca langsung dari angka-angka di bawah.
    const a = perf.acc, vs = pageSlice('dviol', perf.violations);
    body = `${sectionTitle('Performa Kinerja · ' + HISTORY_DAYS + ' hari terakhir')}
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">${statBox('Perjalanan', perf.trips, num(perf.km) + ' km')}${statBox('Jam mengemudi', fmtH(perf.hours).replace(' 00 m', ''), 'total ' + HISTORY_DAYS + ' hari')}${statBox('Tepat waktu', perf.onTime + '%', 'kembali sesuai jadwal')}${statBox('Pelanggaran', perf.speeding + perf.offroute, perf.speeding + ' ngebut · ' + perf.offroute + ' keluar rute')}</div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">${weekBars(weekly(perf.list.filter((x) => x.pre !== 'Gagal'), () => 1), 'perjalanan', 'Perjalanan per minggu')}
        <div><p class="text-[12px] font-semibold text-[#374151] mb-2">Ketelitian cek</p><div class="rounded-xl border border-[#e4e8f0] divide-y divide-[#f1f3f9] text-[12.5px]">${[['Cek dikirim', a.checks], ['Rata-rata durasi', fmtDur(a.avg)], ['Cek terlalu cepat', a.fast + '×'], ['Cek ditolak Manager', a.rejected + '×'], ['Kerusakan terlewat', a.missed + '×']].map(([k, val]) => `<div class="flex justify-between px-3.5 py-2"><span class="text-[#4b5675]">${k}</span><b class="text-[#111827]">${val}</b></div>`).join('')}</div></div></div>
      <div class="mt-6">${sectionTitle('Rincian Pelanggaran · ' + perf.violations.length + ' kejadian')}<div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${table(['Tanggal', 'Jenis', 'Keterangan', 'Armada', 'Perjalanan'], vs.rows.map((x) => [fmtDate(x.date) + (x.date === TODAY ? ' <span class="text-[11px] text-[#9aa3bf]">hari ini</span>' : ''), badge(x.title, x.kind === 'speed' ? 'r' : 'y'), `<span class="text-[12px] text-[#4b5675]">${esc(x.detail)}</span>`, x.v ? `<button type="button" onclick="openVehicle('${x.v}')" class="font-mono font-semibold text-[#111827] hover:text-[#2563eb] whitespace-nowrap">${x.v}</button>` : '–', esc(x.dest || '–')]), 'Tidak ada pelanggaran. 👍')}${pager('dviol', vs, 'render()')}</div></div>`;
  }
  const tabsHtml = innerTabs(DRV_TABS, tab, (k) => `openDriver('${id}','${k}')`);
  const actions = s[0] === 'TIDAK SIAP BERTUGAS' ? '' : btn('Tugaskan', `openAssign('','','${id}')`, 'primary', { icon: 'plus' });
  return detailPage(['#kesiapan/driver', 'Kembali ke daftar Driver'], header, actions, tabsHtml, body);
}

// ─── Ringkasan di Laporan ───
// Tabel rapat: jarak antarkolom lebih kecil agar dua tabel muat berdampingan.
// Judul kolom juga boleh turun ke dua baris.
const compactTable = (html) => html.replace(/ px-4/g, ' px-3').replace(/(<th class="[^"]*?) whitespace-nowrap/g, '$1 h-14');
function perfSection() {
  const drivers = db.drivers.map((d) => [d, driverPerf(d)]).sort((a, b) => b[1].score - a[1].score || b[1].trips - a[1].trips);
  const ps = pageSlice('perf', drivers);
  // Versi ringkas agar muat berdampingan: angka utama di atas, keterangan kecil di bawahnya.
  const sub = (main, note, tone) => `<span class="block whitespace-nowrap font-semibold ${tone || 'text-[#111827]'}">${main}</span><span class="block whitespace-nowrap text-[11px] text-[#9aa3bf]">${note}</span>`;
  return card('Performa Kinerja Driver', '<div class="flex-1">' + compactTable(table(['Driver', 'Perjalanan', 'Tepat waktu', 'Pelanggaran', 'Skor'], ps.rows.map(([d, p]) => {
    const t = scoreTone(p.score), a = p.acc, notes = a.fast + a.rejected + a.missed, bad = p.speeding + p.offroute;
    return [`<button type="button" onclick="openDriver('${d.id}','perf')" class="flex items-center gap-3 text-left">${driverAvatar(d, true)}<span class="min-w-0"><span class="block font-bold text-[#111827] hover:text-[#2563eb] whitespace-nowrap">${esc(d.name)}</span><span class="block text-[11px] text-[#9aa3bf]">${teamPlate(d.id) || 'Belum masuk tim'}</span></span></button>`,
      sub(p.trips + 'x', num(p.km) + ' km'), `<b class="text-[#111827]">${p.onTime}%</b>`,
      sub(bad, notes ? notes + ' catatan cek' : 'cek teliti', bad ? 'text-rose-700' : ''),
      // Skor berwarna sesuai predikat; nama predikat tampil sebagai keterangan kecil.
      sub(`<span class="${{ g: 'text-emerald-700', y: 'text-amber-700', r: 'text-rose-700' }[t[1]]}" title="${t[0]}">${p.score}</span>`, t[0])];
  }))) + '</div>' + pager('perf', ps, 'render()'), { cls: 'h-full flex flex-col', sub: HISTORY_DAYS + ' hari terakhir · klik nama untuk detail' });
}
function usageSection() {
  const rows = db.vehicles.filter((v) => !v.retired).map((v) => [v, vehicleUsage(v)]).sort((a, b) => b[1].util - a[1].util);
  const ps = pageSlice('usage', rows);
  const sub = (main, note, tone) => `<span class="block whitespace-nowrap font-semibold ${tone || 'text-[#111827]'}">${main}</span><span class="block whitespace-nowrap text-[11px] text-[#9aa3bf]">${note}</span>`;
  return card('Pemakaian Armada', '<div class="flex-1">' + compactTable(table(['Kendaraan', 'Perjalanan', 'Utilisasi', 'Temuan'], ps.rows.map(([v, u]) => [
    `<button type="button" onclick="openVehicle('${v.plate}','usage')" class="flex items-center gap-3 text-left">${vehicleImage(v, 'xs')}<span class="min-w-0"><span class="block font-mono font-bold text-[#111827] hover:text-[#2563eb] whitespace-nowrap">${v.plate}</span><span class="block max-w-[118px] truncate text-[11px] text-[#9aa3bf]" title="${esc(v.model)} · ${v.type}">${esc(v.model)} · ${v.type}</span></span></button>`,
    sub(u.trips + 'x', num(u.km) + ' km'),
    `<div class="w-24"><div class="flex items-baseline justify-between"><b class="text-[12.5px] text-[#111827]">${u.util}%</b><span class="text-[11px] text-[#9aa3bf]">${u.days}/${HISTORY_DAYS} hr</span></div><div class="mt-1">${meter(u.util, u.util >= 60 ? 'g' : u.util >= 30 ? 'b' : 'y')}</div></div>`,
    u.findings ? `<b class="text-amber-700">${u.findings}</b>` : '<span class="text-[#9aa3bf]">0</span>'])) ) + '</div>' + pager('usage', ps, 'render()'), { cls: 'h-full flex flex-col', sub: HISTORY_DAYS + ' hari terakhir · klik plat untuk detail' });
}

function pageLaporan() {
  const done = db.trips.filter((t) => t.stage === 'Selesai');
  const fleet = db.vehicles.filter((v) => !v.retired);
  const km30 = fleet.reduce((s, v) => s + vehicleUsage(v).km, 0), openOrders = db.orders.filter((o) => !REPAIR_HISTORY.includes(o.status)).length;
  return head('Laporan Operasional', 'Ringkasan penugasan, performa Driver, pemakaian armada, dan keselamatan.', btn('Ekspor Perjalanan', "exportCSV('trips')", 'primary', { icon: 'download' }) + btn('Ekspor Peringatan', "exportCSV('alerts')", 'plain', { icon: 'download' })) +
    // Kartu ringkasan bergaya sama dengan Dashboard.
    `<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
      ${statCard('Total Penugasan', db.trips.length, 'penugasan', '<b class="text-[#111827]">' + db.trips.filter((t) => OPEN.includes(t.stage)).length + '</b> masih berjalan atau terjadwal', 'calendar-check', '#2563eb', '#penugasan')}
      ${statCard('Perjalanan Selesai', done.length, 'perjalanan', 'Sudah dikembalikan Driver', 'check-circle-2', '#16a34a', '#penugasan')}
      ${statCard('Jarak Tempuh', num(km30), 'km', HISTORY_DAYS + ' hari terakhir · ' + fleet.length + ' kendaraan', 'route', '#0891b2', '#laporan')}
      ${statCard('Permintaan Perbaikan', db.orders.length, 'permintaan', '<b class="text-[#dc2626]">' + openOrders + '</b> masih terbuka', 'wrench', '#ea580c', '#perawatan/perbaikan')}
    </div>
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">${perfSection()}<div id="usage-section" class="scroll-mt-20 h-full">${usageSection()}</div></div>`;
}
function exportCSV(type) {
  const rows = type === 'alerts'
    ? [['ID', 'Prioritas', 'Mobil', 'Temuan', 'Status', 'Respons'], ...db.alerts.map((a) => [a.id, a.level, a.v, a.title, a.state, a.response || ''])]
    : [['ID', 'Tanggal Berangkat', 'Jam Berangkat', 'Tanggal Kembali', 'Jam Kembali', 'Mobil', 'Driver', 'Kernet', 'Jenis', 'Tujuan Utama', 'Titik Singgah', 'Keperluan', 'Surat Tugas', 'Status', 'Keterangan', 'KM'], ...db.trips.map((t) => [t.id, t.date, t.start, endOf(t), t.end, t.v, D(t.d).name, t.kernet && D(t.kernet) ? D(t.kernet).name : '', TRIP_TYPES[t.tripType] || '', t.dest, (t.stops || []).join(' > '), t.purpose || '', hasSt(t) ? t.st.no || t.st.file : '', t.stage, tripLabel(t).label, t.km])];
  // Awalan kutip tunggal mencegah teks dibaca sebagai rumus oleh spreadsheet.
  const cell = (x) => '"' + String(x ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'manager_' + type + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  toast('File CSV dibuat.');
}

// ═══════════ HALAMAN: TEMPLATE CHECKLIST ═══════════
// Tampilan dan perilaku disamakan dengan admin-templates.html.
const CHECK_TYPES = { bus: 'Bus', hiace: 'Hiace', car: 'Mobil Dinas', motor: 'Motor', pickup: 'Pickup' };
const checkBase = () => ([
  { name: 'Kendali', icon: 'gauge', items: [['Rem utama', 1], ['Rem parkir', 1], ['Kemudi', 1]] },
  { name: 'Roda', icon: 'circle-dot', items: [['Kondisi ban', 1], ['Tekanan ban', 1], ['Mur roda', 1]] },
  { name: 'Visibilitas', icon: 'lightbulb', items: [['Lampu utama', 1], ['Lampu sein', 1], ['Wiper', 1], ['Spion', 1]] },
  { name: 'Keselamatan Umum', icon: 'shield-check', items: [['Sabuk pengaman', 1], ['APAR', 1], ['Kotak P3K', 1]] },
  { name: 'Khusus Bus / Hiace', icon: 'door-open', only: ['bus', 'hiace'], items: [['Pintu darurat', 1], ['Palu pemecah kaca', 1]] },
  { name: 'Eksterior & Kenyamanan', icon: 'armchair', items: [['AC', 0], ['Body baret', 0], ['Lampu kabut', 0]] },
]);
const allowedGroups = (type) => checkBase().filter((g) => !g.only || g.only.includes(type));
const makeTemplate = (type) => allowedGroups(type).map((g) => ({ name: g.name, icon: g.icon, items: g.items.map(([name, c]) => ({ name, critical: !!c })) }));
// Dibuat saat pertama dipakai, jadi data demo lama di localStorage tetap terbaca. Motor dan Pickup belum punya checklist.
const templates = () => db.templates || (db.templates = { bus: makeTemplate('bus'), hiace: makeTemplate('hiace'), car: makeTemplate('car'), motor: [], pickup: [] });
const itemsOf = (type) => templates()[type].flatMap((g) => g.items);
const currentType = () => route()[1];

const TPL_BTN = 'h-9 px-3.5 text-[12.5px] font-semibold rounded-[7px] transition-colors flex items-center gap-1.5 whitespace-nowrap';
const TPL_PRIMARY = TPL_BTN + ' bg-[#2563eb] text-white hover:bg-[#1d4ed8] disabled:opacity-40 disabled:pointer-events-none shadow-xs';

function typeList() {
  const q = ui.typeQuery.trim().toLowerCase();
  return Object.entries(CHECK_TYPES).filter(([, v]) => v.toLowerCase().includes(q)).map(([k, v]) => {
    const n = itemsOf(k).length, active = k === currentType();
    const count = n
      ? `<span class="text-[11px] whitespace-nowrap ${active ? 'text-white/70' : 'text-[#9aa3bf]'}">${n} item</span>`
      : `<span class="text-[10.5px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap bg-amber-50 text-amber-700 border-amber-200">Belum ada</span>`;
    return `<li><button type="button" onclick="setType('${k}')" aria-current="${active}" class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-[13px] font-semibold transition-colors ${active ? 'bg-[#222845] text-white' : 'text-[#1a1f36] hover:bg-[#f5f7fb]'}"><span class="truncate">${v}</span>${count}</button></li>`;
  }).join('') || '<li class="px-3 py-4 text-center text-[12px] text-[#9aa3bf]">Tipe tidak ditemukan.</li>';
}

function pageTemplate(type) {
  const label = CHECK_TYPES[type], groups = templates()[type], all = itemsOf(type);
  const filled = Object.entries(CHECK_TYPES).filter(([k]) => itemsOf(k).length);
  const missing = Object.keys(CHECK_TYPES).length - filled.length;
  const stat = (name, value, labelColor, valueColor) => `<div class="bg-white border border-[#e4e8f0] rounded-[10px] p-4"><p class="text-[11px] font-semibold ${labelColor} uppercase tracking-wide">${name}</p><p class="text-xl font-bold ${valueColor}">${value}</p></div>`;
  const row = (it, gi, ii) => `<li class="flex items-center gap-3 px-5 py-3">
      <span class="text-[13px] font-medium text-[#1a1f36] flex-1">${esc(it.name)}</span>
      <span class="text-[10.5px] font-bold px-2 py-1 rounded-md border whitespace-nowrap ${it.critical ? TONE.r : TONE.y}">${it.critical ? 'HARD FAIL' : 'MINOR'}</span>
      <button type="button" role="switch" aria-checked="${it.critical}" title="is_critical" onclick="toggleCritical(${gi}, ${ii})" class="relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${it.critical ? 'bg-rose-500' : 'bg-[#d0d6e8]'}"><span class="absolute top-0.5 left-0.5 size-4.5 rounded-full bg-white shadow transition-transform ${it.critical ? 'translate-x-4.5' : ''}"></span></button>
      <button type="button" onclick="removeItem(${gi}, ${ii})" class="w-8 h-8 flex items-center justify-center rounded-md text-[#9aa3bf] hover:bg-[#fef2f2] hover:text-[#dc2626] transition-colors" title="Hapus item">${icon('trash-2')}</button>
    </li>`;
  const body = !all.length
    ? `<div class="bg-white border border-dashed border-[#d0d6e8] rounded-[10px] px-5 py-10 text-center">
        ${icon('clipboard-list', 'size-8 mx-auto text-amber-500')}
        <h3 class="mt-3 text-[15px] font-bold text-[#1a1f36]">Belum ada checklist untuk ${label}</h3>
        <p class="mt-1 text-[12.5px] text-[#52607a]">Salin dari tipe lain, atau isi sendiri lewat Tambah Item.</p>
        <div class="mt-4 flex flex-col sm:flex-row justify-center gap-2 max-w-sm mx-auto">
          <select id="copy-from" aria-label="Salin dari tipe" class="${FIELD}">${options(filled.map(([k, v]) => [k, v + ' (' + itemsOf(k).length + ' item)']))}</select>
          <button type="button" onclick="copyTemplate()" ${filled.length ? '' : 'disabled'} class="${TPL_PRIMARY} justify-center h-10">${icon('copy')} Salin</button>
        </div>
      </div>`
    : `<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">${stat('Total Item', all.length, 'text-[#9aa3bf]', 'text-[#1a1f36]')}${stat('Item Kritis (Hard Fail)', all.filter((i) => i.critical).length, 'text-rose-500', 'text-rose-600')}${stat('Item Minor', all.filter((i) => !i.critical).length, 'text-amber-600', 'text-amber-600')}</div>
      <div class="flex items-start gap-3 rounded-[10px] border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 mb-5 text-[12.5px] leading-relaxed">${icon('octagon-alert', 'size-4.5 shrink-0 mt-0.5')}<p>Jika driver menandai satu item <span class="font-bold">kritis</span> sebagai bermasalah, status kendaraan langsung menjadi <span class="font-bold">TIDAK SIAP JALAN</span> dan diblokir dari penugasan, tidak peduli skor item lainnya.</p></div>
      <div class="space-y-4">${groups.map((g, gi) => (!g.items.length ? '' : `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
        <header class="px-5 py-3 border-b border-[#e4e8f0] bg-[#f8f9fc] flex items-center gap-2.5">${icon(g.icon, 'size-4 text-[#52607a]')}<h3 class="text-[13px] font-bold text-[#1a1f36]">${esc(g.name)}</h3><span class="ml-auto text-[11px] text-[#9aa3bf]">${g.items.length} item</span></header>
        <ul class="divide-y divide-[#f1f3f9]">${g.items.map((it, ii) => row(it, gi, ii)).join('')}</ul>
      </section>`)).join('')}</div>`;
  return head('Template Checklist', 'Atur formulir checklist harian per tipe mobil dinas. Item kritis yang gagal otomatis memblokir kendaraan (Hard Fail).') +
    `<div class="flex flex-col lg:flex-row lg:items-start gap-5">
      <div class="lg:hidden">
        <label for="type-select" class="block text-xs font-semibold text-[#374151] mb-1.5">Tipe Kendaraan</label>
        <select id="type-select" onchange="setType(this.value)" class="${FIELD}">${options(Object.entries(CHECK_TYPES).map(([k, v]) => [k, v + (itemsOf(k).length ? ' (' + itemsOf(k).length + ' item)' : ' (belum ada checklist)')]), type)}</select>
      </div>
      <aside class="hidden lg:flex flex-col w-64 shrink-0 sticky top-[4.5rem] max-h-[calc(100vh-9rem)] bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
        <div class="p-3 border-b border-[#e4e8f0]">
          <p class="text-[11px] font-bold uppercase tracking-wide text-[#9aa3bf] mb-2">Tipe Kendaraan</p>
          <input type="search" value="${esc(ui.typeQuery)}" oninput="ui.typeQuery=this.value;$('type-list').innerHTML=typeList()" placeholder="Cari tipe..." aria-label="Cari tipe kendaraan" class="w-full h-9 px-3 text-[13px] border border-[#d0d6e8] rounded-[7px] text-[#1a1f36] focus:outline-none focus:border-[#2563eb]">
        </div>
        <ul id="type-list" class="flex-1 overflow-y-auto p-2 space-y-1">${typeList()}</ul>
        ${missing ? `<p class="px-3 py-2.5 border-t border-[#e4e8f0] text-[11.5px] font-semibold text-amber-700">${missing} tipe belum punya checklist</p>` : ''}
      </aside>
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 class="text-lg font-bold text-[#1a1f36]">${label}</h2>
          <div class="flex items-center gap-2">
            <button type="button" onclick="openAddItem()" class="${TPL_BTN} border border-[#d0d6e8] bg-white text-[#374151] hover:bg-[#f5f7fb]">${icon('plus')} Tambah Item</button>
            <button type="button" onclick="saveTemplate()" ${all.length ? '' : 'disabled'} class="${TPL_PRIMARY}">${icon('save')} Simpan Template</button>
          </div>
        </div>
        ${body}
      </div>
    </div>`;
}
function setType(type) { history.replaceState(null, '', '#' + type); render(); }
function toggleCritical(gi, ii) { const it = templates()[currentType()][gi].items[ii]; it.critical = !it.critical; render(); }
function removeItem(gi, ii) { templates()[currentType()][gi].items.splice(ii, 1); render(); }
// Hanya dipakai saat checklist masih kosong, jadi tidak menimpa data.
function copyTemplate() {
  const type = currentType(), from = $('copy-from').value;
  if (!from || itemsOf(type).length) return;
  const names = allowedGroups(type).map((g) => g.name);
  templates()[type] = templates()[from].filter((g) => names.includes(g.name)).map((g) => ({ name: g.name, icon: g.icon, items: g.items.map((i) => ({ ...i })) }));
  render();
  toast('Disalin dari ' + CHECK_TYPES[from] + '. Sesuaikan itemnya, lalu simpan.');
}
function openAddItem() {
  $('modal-root').innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div class="fixed inset-0 bg-black/50" onclick="closeModal()"></div>
    <div role="dialog" aria-modal="true" class="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#e4e8f0] p-6 z-10">
      <div class="flex items-center justify-between pb-3 border-b border-gray-100 mb-4"><h3 class="text-base font-bold text-[#111827]">Tambah Item Checklist</h3><button type="button" onclick="closeModal()" title="Tutup" class="text-gray-400 hover:text-gray-600 p-1">${icon('x', 'size-5')}</button></div>
      <form onsubmit="addItem(event)">
        <div class="space-y-3.5">
          ${field('Nama Item *', `<input id="n-name" required placeholder="Misal: Kondisi wiper" class="${FIELD}">`)}
          ${field('Kelompok *', `<select id="n-group" class="${FIELD}">${options(allowedGroups(currentType()).map((g) => g.name))}</select>`)}
          <label class="flex items-center justify-between gap-3 rounded-lg border border-[#e4e8f0] px-3 py-2.5 cursor-pointer">
            <span><span class="block text-[13px] font-semibold text-[#111827]">Item Kritis (is_critical)</span><span class="block text-[11.5px] text-[#9aa3bf]">Gagal = Hard Fail, kendaraan diblokir</span></span>
            <input type="checkbox" id="n-critical" class="size-4 rounded border-[#d0d6e8] text-rose-600 focus:ring-0">
          </label>
        </div>
        <div class="mt-6 flex justify-end gap-2.5 pt-4 border-t border-gray-100">
          <button type="button" onclick="closeModal()" class="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg">Batal</button>
          <button type="submit" class="px-4 py-2 text-xs font-semibold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg shadow-xs">Tambah</button>
        </div>
      </form>
    </div>
  </div>`;
  icons();
}
function addItem(e) {
  e.preventDefault();
  const type = currentType(), name = $('n-name').value.trim(), groupName = $('n-group').value;
  if (!name) return toast('Isi nama item.');
  const allowed = allowedGroups(type), order = allowed.map((g) => g.name);
  let group = templates()[type].find((g) => g.name === groupName);
  if (!group) {
    group = { name: groupName, icon: allowed.find((g) => g.name === groupName).icon, items: [] };
    templates()[type].push(group);
    templates()[type].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  }
  group.items.push({ name, critical: $('n-critical').checked });
  closeModal(); render(); toast('Item ditambahkan');
}
function saveTemplate() { save(); toast('Template ' + CHECK_TYPES[currentType()] + ' berhasil disimpan'); }

// ═══════════ ROUTER ═══════════
const PAGES = {
  dashboard: { title: 'Dashboard', render: pageDashboard, tabs: ['', 'berangkat', 'jadwal'] },
  penugasan: { title: 'Penugasan & Jadwal', render: pagePenugasan, tabs: [''] },
  kesiapan: { title: 'Kesiapan & Safety', render: pageKesiapan, tabs: ['mobil', 'driver', 'safety'] },
  template: { title: 'Template Checklist', render: pageTemplate, tabs: ['bus', 'hiace', 'car', 'motor', 'pickup'] },
  perawatan: { title: 'Perawatan', render: pagePerawatan, tabs: ['servis', 'perbaikan'] },
  laporan: { title: 'Laporan Operasional', render: pageLaporan, tabs: [''] },
  // Halaman detail: bagian kedua alamat adalah plat / ID, bagian ketiga tab. Menu yang menyala: Kesiapan & Safety.
  armada: { title: 'Detail Armada', render: vehiclePage, tabs: ['data', 'docs', 'history', 'usage'], param: true, nav: 'kesiapan' },
  driver: { title: 'Detail Driver', render: driverPage, tabs: ['profile', 'sim', 'history', 'perf'], param: true, nav: 'kesiapan' },
};
const NAV_BASE = 'flex items-center gap-3 pl-6 pr-4 py-2.5 rounded-r-full text-[13px] transition-colors';
const NAV_ON = 'bg-[#FF8A0D] text-white font-semibold shadow-md shadow-orange-500/20';
const NAV_OFF = 'text-slate-300/80 hover:text-white hover:bg-white/5';

// ─── Navigasi antarhalaman ───
// Setiap halaman Manager adalah file sendiri. Kode lama memakai alamat "#halaman/tab";
// toUrl() mengubahnya menjadi "manager-halaman.html#tab".
const PAGE_FILES = {"dashboard":"manager.html","penugasan":"manager-penugasan.html","kesiapan":"manager-kesiapan.html","template":"manager-template.html","perawatan":"manager-perawatan.html","laporan":"manager-laporan.html","armada":"manager-armada.html","driver":"manager-driver.html"};
const CURRENT = (document.body && document.body.dataset.page) || 'dashboard';
function toUrl(hash) {
  const [page, ...rest] = String(hash).replace(/^#/, '').split('/');
  if (!PAGE_FILES[page]) return hash;
  const tail = rest.filter((x) => x !== '').join('/');
  return PAGE_FILES[page] + (tail ? '#' + tail : '');
}
function go(hash) {
  const url = toUrl(hash), [file, tab] = url.split('#');
  if (file === PAGE_FILES[CURRENT]) location.hash = tab ? '#' + tab : '';
  else location.href = url;
}
// Tautan "#halaman/..." di isi halaman diganti alamat file supaya bisa dibuka di tab baru juga.
function fixLinks(rootEl) {
  if (!rootEl || !rootEl.querySelectorAll) return;
  rootEl.querySelectorAll('a[href^="#"]').forEach((a) => { const h = a.getAttribute('href'); if (PAGE_FILES[h.slice(1).split('/')[0]]) a.setAttribute('href', toUrl(h)); });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (a && PAGE_FILES[a.getAttribute('href').slice(1).split('/')[0]]) { e.preventDefault(); go(a.getAttribute('href')); }
});
function route() {
  const parts = location.hash.slice(1).split('/');
  const name = PAGES[CURRENT] ? CURRENT : 'dashboard', page = PAGES[name];
  const param = page.param ? decodeURIComponent(parts[0] || '') : '', t = page.param ? parts[1] : parts[0];
  return [name, page.tabs.includes(t) ? t : page.tabs[0], param];
}
function render() {
  syncVehicles();
  syncGates();
  const [name, tab, param] = route();
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const keep = ['sb-item'].filter((c) => a.classList.contains(c)).join(' ');
    a.className = `${NAV_BASE} ${a.dataset.nav === (PAGES[name].nav || name) ? NAV_ON : NAV_OFF} ${keep}`;
  });
  $('crumb').textContent = PAGES[name].title + (param ? ' · ' + (name === 'armada' ? plateFromSlug(param) || param : (D(param) || {}).name || param) : '');
  document.title = PAGES[name].title + ' - Manager FleetTrack Nexa v2';
  $('bell-dot').classList.toggle('hidden', !db.alerts.some((a) => a.state === 'Aktif'));
  $('page').innerHTML = PAGES[name].render(tab, param);
  fixLinks($('page'));
  drawMap();
  icons();
}

// ═══════════ SHELL ═══════════
const sidebar = $('sidebar'), backdrop = $('sidebar-backdrop');
const setSidebar = (open) => { sidebar.classList.toggle('-translate-x-full', !open); backdrop.classList.toggle('hidden', !open); };
$('sidebar-toggle-btn').addEventListener('click', () => setSidebar(sidebar.classList.contains('-translate-x-full')));
$('sidebar-close-btn').addEventListener('click', () => setSidebar(false));
backdrop.addEventListener('click', () => setSidebar(false));
$('user-menu-btn').addEventListener('click', (e) => { e.stopPropagation(); $('user-dropdown').classList.toggle('hidden'); });
document.addEventListener('click', () => $('user-dropdown').classList.add('hidden'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
// Alamat seperti #kesiapan/driver atau #kesiapan/safety langsung membuka bagian yang dimaksud.
function openFromHash() {
  ui.selected = null; ui.sideQ = ''; ui.page = {};
  if (CURRENT === 'dashboard' && route()[1] === 'jadwal') ui.selected = TODAY;
  if (CURRENT === 'penugasan' && location.hash === '#hari-ini') ui.selected = TODAY;
  ui.readyFilter = 'all'; ui.readyQuery = '';
  render();
  window.scrollTo(0, 0);
  if (route()[1] === 'berangkat' && $('dispatch-panel')) $('dispatch-panel').scrollIntoView({ behavior: 'smooth' });
}
window.addEventListener('hashchange', () => { setSidebar(false); closeModal(); openFromHash(); });
// Menunggu sidebar.js selesai memberi class pada menu sebelum render pertama.
document.addEventListener('DOMContentLoaded', openFromHash);
