/* FleetTrack Nexa v2 · Manager
   Logika bersama semua halaman Manager (manager.html, manager-*.html).
   Halaman yang ditampilkan dibaca dari <body data-page="...">; tab dari #hash.
   Data simulasi disimpan di localStorage sehingga tetap sama saat berpindah halaman. */
// ═══════════ DATA CONTOH (selaras dengan halaman Admin) ═══════════
const TODAY = '2026-11-25';
const KEY = 'nexa-manager-v12';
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
  'B 1345 KLA': [null, null, null], 'B 2456 MNB': [null, null, null], 'B 3567 PQA': [null, null, null], 'B 4678 RST': [null, null, null],
  'B 5789 UVA': [null, null, null], 'B 6890 WXC': [null, null, null], 'B 7901 YZD': [null, null, null], 'B 8123 ACE': [null, null, null],
};
const EXTRA_NAMES = ['Bayu Saputra', 'Candra Wibowo', 'Dimas Pratama', 'Edi Susanto', 'Feri Kurniawan', 'Galih Permana', 'Hari Santoso', 'Imam Syafii', 'Joko Purnomo', 'Kurnia Adi', 'Lukman Hakim', 'Mulyono', 'Nanang Qosim', 'Oki Firmansyah', 'Purwanto', 'Rahmat Hidayat', 'Sigit Prabowo', 'Teguh Widodo', 'Untung Basuki', 'Wahyu Nugraha', 'Yanto Wijaya', 'Zaenal Arifin', 'Arif Rahman', 'Bagus Setyo', 'Danang Aji', 'Endro Wicaksono', 'Gunawan', 'Heru Cahyono', 'Iwan Setiadi', 'Krisna Bayu', 'Maman Suryadi', 'Arif Budiman', 'Bagus Santoso', 'Cahyo Nugroho', 'Danang Wibisono', 'Eka Putra', 'Farid Maulana', 'Guntur Aditya', 'Haryanto', 'Indra Kusuma', 'Jamal Ihsan', 'Kardi Utomo', 'Latif Rahman', 'Muji Slamet', 'Novi Hartanto', 'Oscar Pranata', 'Pandu Winata', 'Rizal Mahendra', 'Sigit Purnomo', 'Teguh Prakoso', 'Untung Subagyo', 'Wahyu Hidayat', 'Yusuf Ramadhan', 'Zainal Arifin', 'Bambang Irawan'];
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
    // Selesai kerja terakhir: yang sudah bekerja hari ini baru selesai pagi tadi, lainnya kemarin.
    d.lastEnd = d.workToday ? TODAY + ' ' + ['08:30', '09:15', '09:45'][i % 3] : '2026-11-24 ' + ['16:00', '17:30', '19:00', '15:15', '21:30'][i % 5];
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
    trp('TR-0253', 'B 3381 OPA', team('B 3381 OPA', 0), TODAY, '15:30', '17:00', 'Survei lokasi kegiatan', 'Terjadwal', { pre: true }),
    // Keberangkatan malam yang sudah siap, supaya kartu di Dashboard terisi.
    trp('TR-0264', 'B 8123 ACE', team('B 8123 ACE', 0), TODAY, '18:00', '20:00', 'Antar pulang peserta pelatihan', 'Terjadwal', { pre: true }),
    trp('TR-0265', 'B 2045 WSX', team('B 2045 WSX', 0), TODAY, '18:30', '20:30', 'Jemput tamu dinas di stasiun', 'Terjadwal', { pre: true }),
    // Trip kedua mobil B 2290 PLM hari ini dengan Driver berbeda (trip pertama: TR-0243).
    trp('TR-0254', 'B 2290 PLM', team('B 2290 PLM', 1), TODAY, '13:00', '17:00', 'Antar tim audit ke Ungaran', 'Terjadwal', { pre: true }),
  );
  // Perangkat IoT yang sedang mati. Mobil lain dianggap nyala.
  data.vehicles.find((v) => v.plate === 'B 3381 OPA').iot = { on: false, last: '24 Nov 17:20' };
  data.vehicles.find((v) => v.plate === 'B 5521 NNO').iot = { on: false, last: '25 Nov 09:15' };
  // Contoh kerusakan kritis yang belum ditangani: trip pertama B 8812 FAD melapor rem rusak, trip kedua (TR-0245) terdampak.
  const reporter = data.drivers.find((d) => d.id === team('B 8812 FAD', 1)).name, issue = 'Rem utama terasa dalam dan berbunyi', lastOk = reporter + ' · PRE-0255 pukul 06:00';
  data.trips.push(trp('TR-0255', 'B 8812 FAD', team('B 8812 FAD', 1), TODAY, '06:30', '09:30', 'Antar tamu dinas ke stasiun', 'Selesai', {
    km: 46, odoEnd: 61240, note: issue, ret: { at: '09:41', odoStart: 61194, fuel: '½', damage: [{ name: 'Rem utama', note: issue, when: 'Selama perjalanan', lastOk }] } }));
  Object.assign(data.trips.find((t) => t.id === 'TR-0245'), {
    voided: { check: 'PRE-0245', at: '09:41', why: 'mobil rusak setelah cek dikirim (Rem utama)' },
    notice: { at: '09:41', text: 'Jangan memakai B 8812 FAD karena rusak. Tunggu arahan Manager.' } });
  data.orders.unshift({ id: 'WO-033', v: 'B 8812 FAD', issue, source: 'Laporan pasca-trip 25 Nov · ' + reporter, priority: 'Kritis', status: 'report', photos: 1, lastOk,
    proof: { by: reporter, trip: 'TR-0255', at: '09:41' } });
  data.alerts.unshift({ id: 'AL-07', level: 'Kritis', kind: 'damage', v: 'B 8812 FAD', order: 'WO-033', title: 'Kerusakan kritis: Rem utama', detail: 'Dilaporkan ' + reporter + ' dari TR-0255 pukul 09:41 · mobil diblokir otomatis', state: 'Aktif' });
  // Beberapa mobil rusak di hari yang sama. Laporan B 2456 MNB sengaja tanpa foto.
  const MORE = [
    ['WO-034', 'B 1345 KLA', 'Kemudi', 'Kemudi berat dan bergetar', 1, '09:12', ['TR-0256', '07:00', '09:00', 'Antar berkas ke Bappeda'], ['TR-0257', '12:00', '15:00', 'Rapat Dinas Perhubungan']],
    ['WO-035', 'B 2456 MNB', 'Kondisi ban', 'Ban depan kiri sobek', 0, '08:47', ['TR-0258', '06:00', '08:30', 'Jemput narasumber'], ['TR-0259', '13:30', '16:00', 'Kunjungan ke RSUD']],
    ['WO-036', 'B 3567 PQA', 'Lampu utama', 'Lampu utama mati', 1, '10:05', ['TR-0260', '07:30', '09:45', 'Antar peserta bimtek'], ['TR-0261', '14:00', '18:00', 'Jemput peserta bimtek']],
    ['WO-037', 'B 4678 RST', 'Rem parkir', 'Rem parkir tidak menahan', 1, '08:20', ['TR-0262', '05:30', '08:00', 'Antar-jemput Rute D'], ['TR-0263', '15:00', '18:00', 'Antar-jemput Rute D sore']],
  ];
  const moreLogs = {};
  MORE.forEach(([wo, plate, part, text, photos, at, first, second], i) => {
    const by = data.drivers.find((d) => d.id === team(plate, 1)).name, v = data.vehicles.find((x) => x.plate === plate);
    const good = by + ' · PRE-' + first[0].slice(3) + ' sebelum pukul ' + first[1];
    data.trips.push(trp(first[0], plate, team(plate, 1), TODAY, first[1], first[2], first[3], 'Selesai', { km: 30 + i * 7, odoEnd: v.odo, note: text, ret: { at, odoStart: v.odo - 30 - i * 7, fuel: '½', damage: [{ name: part, note: text, when: 'Selama perjalanan', lastOk: good }] } }));
    data.trips.push(trp(second[0], plate, team(plate, 0), TODAY, second[1], second[2], second[3], 'Terjadwal', { notice: { at, text: 'Jangan memakai ' + plate + ' karena rusak. Tunggu arahan Manager.' } }));
    data.orders.unshift({ id: wo, v: plate, issue: text, source: 'Laporan pasca-trip 25 Nov · ' + by, priority: 'Kritis', status: 'report', photos, lastOk: good, proof: { by, trip: first[0], at } });
    data.alerts.unshift({ id: 'AL-' + String(8 + i).padStart(2, '0'), level: 'Kritis', kind: 'damage', v: plate, order: wo, title: 'Kerusakan kritis: ' + part, detail: 'Dilaporkan ' + by + ' dari ' + first[0] + ' pukul ' + at + ' · mobil diblokir otomatis', state: 'Aktif' });
    moreLogs[wo] = [['25 Nov ' + at, 'Dilaporkan ' + by + ' dari ' + first[0] + ' pukul ' + at + '. Mobil diblokir otomatis']];
  });
  // Riwayat penanganan contoh, supaya tiap tahap perbaikan punya jejaknya.
  const LOGS = {
    'WO-033': [['25 Nov 09:41', 'Dilaporkan ' + reporter + ' dari TR-0255 pukul 09:41. Mobil diblokir otomatis']],
    'WO-032': [['24 Nov 13:12', 'Dilaporkan Gita Rahayu dari TR-0238 pukul 13:12']],
    'WO-031': [['25 Nov 06:18', 'Dilaporkan Dedi Wahyu dari cek sebelum berangkat. Mobil diblokir otomatis'], ['25 Nov 06:30', 'Manager: mengirim perbaikan ke Admin dengan 2 foto']],
    'WO-030': [['24 Nov 16:05', 'Dilaporkan Budi Setiadi dari laporan pasca-trip'], ['24 Nov 16:20', 'Manager: mengajukan perbaikan ke Admin'], ['25 Nov 08:10', 'Admin: Disetujui · Bawa ke Bengkel']],
    'WO-029': [['18 Nov 10:00', 'Manager: mengajukan perbaikan ke Admin'], ['19 Nov 09:15', 'Admin: Perlu Info Tambahan']],
    'WO-028': [['4 Nov 06:40', 'Dilaporkan Budi Setiadi dari cek sebelum berangkat'], ['4 Nov 07:05', 'Manager: mengajukan perbaikan ke Admin'], ['5 Nov 09:00', 'Admin: Disetujui · Bawa ke Bengkel'], ['9 Nov 15:30', 'Manager: mengirim nota dan foto pengerjaan']],
    'WO-027': [['20 Okt 17:10', 'Dilaporkan Dedi Wahyu dari laporan pasca-trip'], ['21 Okt 08:00', 'Manager: mengajukan perbaikan ke Admin'], ['22 Okt 10:20', 'Admin: Disetujui · Bawa ke Bengkel'], ['27 Okt 14:00', 'Manager: mengirim nota dan foto pengerjaan'], ['28 Okt 09:30', 'Admin: Perlu Revisi Bukti']],
    'WO-025': [['12 Nov 09:10', 'Manager: mengajukan perbaikan ke Admin'], ['12 Nov 14:00', 'Admin: Disetujui · Bawa ke Bengkel'], ['13 Nov 16:45', 'Manager: mengirim nota dan foto pengerjaan'], ['14 Nov 09:00', 'Admin: Selesai']],
    'WO-024': [['8 Nov 11:00', 'Manager: mengajukan perbaikan ke Admin'], ['9 Nov 08:30', 'Admin: Ditolak']],
  };
  Object.assign(LOGS, moreLogs);
  data.orders.forEach((o) => { if (LOGS[o.id]) o.log = LOGS[o.id].map(([at, text]) => ({ at, text })); });
  // Kernet untuk penugasan Bus (Driver tim yang tidak sedang dipakai).
  const busyIds = data.trips.filter((t) => ['Terjadwal', 'Berjalan', 'Menunggu Pengembalian'].includes(t.stage)).map((t) => t.d);
  data.trips.forEach((t, i) => {
    t.tripType = t.tripType || (t.endDate && t.endDate > t.date ? 'inap' : 'antar');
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
    veh('B 5521 NNO', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 1', 88300, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 9014 PQR', 'Honda CR-V', 'Mobil Dinas', 'Pool Kantor Pusat', 44120, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 4470 UVW', 'Hino RK8', 'Bus', 'Pool Bus Antar-Jemput', 132400, 'SIAP DENGAN CATATAN', 'Pajak tahunan habis dalam 21 hari.'),
    veh('B 3381 OPA', 'Toyota Avanza', 'Mobil Dinas', 'Pool Operasional Regional 2', 57430, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 2045 WSX', 'Toyota Hiace Premio', 'Hiace', 'Pool Operasional Regional 1', 72180, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 1023 KJA', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 2', 39860, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 7781 TQS', 'Mercedes-Benz OH 1626', 'Bus', 'Pool Kantor Pusat', 98750, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 2290 PLM', 'Toyota Innova Zenix', 'Mobil Dinas', 'Pool Transportasi VIP', 22470, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 6614 RRA', 'Mitsubishi Pajero Sport', 'Mobil Dinas', 'Pool Operasional Regional 1', 51690, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 5108 GTA', 'Hino RK8', 'Bus', 'Pool Bus Antar-Jemput', 118320, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 9345 FGH', 'Toyota Hiace Commuter', 'Hiace', 'Pool Kantor Pusat', 214300, 'TIDAK DAPAT DIPAKAI', 'Rusak berat karena kecelakaan, menunggu penghapusan aset oleh Admin.'),
    veh('B 1345 KLA', 'Toyota Avanza', 'Mobil Dinas', 'Pool Kantor Pusat', 48210, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 2456 MNB', 'Toyota Innova Zenix', 'Mobil Dinas', 'Pool Transportasi VIP', 30540, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 3567 PQA', 'Toyota Hiace Commuter', 'Hiace', 'Pool Operasional Regional 1', 77320, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 4678 RST', 'Hino RK8', 'Bus', 'Pool Bus Antar-Jemput', 121900, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 5789 UVA', 'Toyota Avanza', 'Mobil Dinas', 'Pool Operasional Regional 2', 35870, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 6890 WXC', 'Honda CR-V', 'Mobil Dinas', 'Pool Kantor Pusat', 26430, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 7901 YZD', 'Toyota Hiace Premio', 'Hiace', 'Pool Operasional Regional 2', 54980, 'SIAP JALAN', 'Semua dimensi normal.'),
    veh('B 8123 ACE', 'Mercedes-Benz OH 1626', 'Bus', 'Pool Kantor Pusat', 87650, 'SIAP JALAN', 'Semua dimensi normal.'),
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
    trp('TR-0247', 'B 2045 WSX', 'DRV-009', '2026-11-27', '07:00', '17:00', 'Kab. Kendal', 'Terjadwal', { endDate: '2026-11-29', tripType: 'inap', purpose: 'Kunjungan kerja monitoring proyek', stay: 'Hotel Sae Inn Kendal', stops: ['Kantor Bappeda Kendal'] }),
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
    { id: 'WO-030', v: 'B 1190 HJK', issue: 'Lampu kabut kiri mati', source: 'Laporan pasca-trip 24 Nov · Budi Setiadi', priority: 'Rendah', status: 'approved', eta: '2026-11-28', photos: 1 },
    { id: 'WO-029', v: 'B 3307 KLM', issue: 'AC tidak dingin', source: 'Temuan Manager · 18 Nov 2026', priority: 'Rendah', status: 'info', photos: 1, note: 'Sejak kapan AC tidak dingin, dan apakah unit masih dipakai rute harian?' },
    { id: 'WO-028', v: 'B 6602 TRE', issue: 'Kampas rem aus', source: 'Cek sebelum berangkat 4 Nov · Budi Setiadi', priority: 'Rendah', status: 'verify', actual: 1780000, photos: 1, nota: true, work: 2 },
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

const ui = { fleetQ: '', dashView: 'peta', dashDate: TODAY, dashMonth: TODAY, sideQ: '', page: {}, calMode: 'Bulan', calDate: TODAY, selected: null, readyFilter: 'all', svcQ: '', svcFilter: 'all', typeQuery: '', drafts: {}, repairView: 'active', up: {}, readyQuery: '' };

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
  const old = $('toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'toast';
  el.className = 'fixed bottom-5 right-5 z-[70] max-w-sm flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a1f36] text-white text-xs font-semibold shadow-lg';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function commit(msg) { save(); closeModal(); render(); if (msg) toast(msg); }
function resetDemo() { if (confirm('Kembalikan seluruh data simulasi seperti semula?')) { db = SEED(); ui.drafts = {}; commit('Data demo dikembalikan.'); } }
const nextId = (list, prefix, pad) => prefix + String(Math.max(0, ...list.map((x) => parseInt(String(x.id).replace(/\D/g, ''), 10) || 0)) + 1).padStart(pad, '0');

// ═══════════ KOMPONEN UI ═══════════
const TONE = {
  g: 'bg-emerald-50 text-emerald-700 border-emerald-200', y: 'bg-amber-50 text-amber-700 border-amber-200',
  r: 'bg-rose-50 text-rose-700 border-rose-200', n: 'bg-slate-100 text-slate-600 border-slate-200',
  b: 'bg-blue-50 text-blue-700 border-blue-200', p: 'bg-violet-50 text-violet-700 border-violet-200',
};
const BADGES = {
  'SIAP JALAN': 'g', 'SIAP DENGAN CATATAN': 'y', 'TIDAK SIAP JALAN': 'r', 'TIDAK DAPAT DIPAKAI': 'n',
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
function icons() { drawFaces(); if (window.lucide) lucide.createIcons(); }
// ─── Dropdown bergambar: Driver (foto) dan mobil (gambar) ───
// Select asli tetap menyimpan nilainya (disembunyikan); tombol dan daftarnya menampilkan foto dan status.
const FACE = {
  driver: { find: (id) => D(id), row: (id) => faceRow(id), text: (d) => d.name, ask: 'Pilih Driver…', search: 'Cari nama Driver' },
  car: { find: (id) => V(id), row: (id) => vehOption(id), text: (v) => [v.plate, v.model, v.type].join(' '), ask: 'Pilih mobil…', search: 'Cari plat, model, atau tipe' },
};
const faceField = (label, select, kind, locked) => `<div data-face="${kind || 'driver'}"><p class="block text-xs font-semibold text-[#374151] mb-1.5">${label}</p>${select}
    <button type="button" data-face-now aria-expanded="false" ${locked ? 'disabled' : ''} onclick="faceToggle(this)" class="w-full min-h-14 flex items-center gap-3 rounded-lg border border-[#d0d6e8] px-3 py-2 text-left ${locked ? 'bg-[#f8f9fc] cursor-default' : 'bg-white hover:border-[#2563eb]'}"></button>
    <div data-face-menu class="hidden mt-1.5 rounded-lg border border-[#d0d6e8] bg-white shadow-sm overflow-hidden">
      <div class="p-2 border-b border-[#e4e8f0]"><input type="search" oninput="event.stopPropagation();faceList(this.closest('[data-face]'))" placeholder="${FACE[kind || 'driver'].search}" aria-label="${FACE[kind || 'driver'].search}" class="w-full h-9 px-3 text-[12.5px] border border-[#e4e8f0] rounded-md focus:outline-none focus:border-[#2563eb]"></div>
      <ul class="max-h-60 overflow-y-auto divide-y divide-[#f1f3f9]"></ul>
    </div></div>`;
function faceRow(id) {
  const d = D(id), st = dStatus(d)[0], plate = teamPlate(id);
  return `${driverAvatar(d, true)}<span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-bold text-[#111827]">${esc(d.name)}</span><span class="block truncate text-[11.5px] text-[#52607a]">${plate ? teamRole(plate, id) + ' ' + plate + ' · ' : ''}SIM ${d.sim}</span>${restLine(d, 'mt-0.5')}</span><span class="shrink-0">${badge(SHORT_STATUS[st], BADGES[st])}</span>`;
}
// Hanya digambar ulang bila pilihannya berubah. Mengembalikan true bila ada yang digambar.
function drawFaces() {
  let changed = false;
  document.querySelectorAll('[data-face]').forEach((root) => {
    const value = root.querySelector('select').value, now = root.querySelector('[data-face-now]'), face = FACE[root.dataset.face];
    if (now.dataset.value === value) return;
    now.dataset.value = value;
    now.innerHTML = (face.find(value) ? face.row(value) : `<span class="flex-1 text-[13px] text-[#52607a]">${face.ask}</span>`) + (now.disabled ? '' : icon('chevrons-up-down', 'size-4 shrink-0 text-[#9aa3bf]'));
    changed = true;
  });
  return changed;
}
function faceToggle(button, open) {
  const root = button.closest('[data-face]'), menu = root.querySelector('[data-face-menu]'), show = open ?? menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !show);
  button.setAttribute('aria-expanded', String(show));
  if (!show) return;
  root.querySelector('input').value = '';
  faceList(root);
  root.querySelector('input').focus();
}
function faceList(root) {
  const select = root.querySelector('select'), q = root.querySelector('input').value.trim().toLowerCase(), face = FACE[root.dataset.face];
  const rows = (list) => [...list].filter((o) => face.find(o.value) && face.text(face.find(o.value)).toLowerCase().includes(q)).slice(0, 30)
    .map((o) => `<li><button type="button" onclick="facePick(this,'${o.value}')" class="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#f5f7fb] ${o.value === select.value ? 'bg-blue-50/60' : ''}">${face.row(o.value)}</button></li>`).join('');
  const groups = [...select.querySelectorAll('optgroup')];
  root.querySelector('ul').innerHTML = (groups.length
    ? groups.map((g) => { const r = rows(g.children); return r && `<li class="bg-[#f8f9fc] px-3 py-1.5 text-[11px] font-semibold text-[#52607a]">${esc(g.label)}</li>` + r; }).join('')
    : rows(select.options)) || '<li class="px-3 py-6 text-center text-[12.5px] text-[#52607a]">Tidak ada yang cocok.</li>';
  icons();
}
function facePick(button, id) {
  const root = button.closest('[data-face]'), select = root.querySelector('select');
  select.value = id;
  faceToggle(root.querySelector('[data-face-now]'), false);
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  icons();
  root.querySelector('[data-face-now]').focus();
}

// ═══════════ DATA MASIH KOSONG (akun baru) ═══════════
// Susunan halaman tidak berubah. Aksi yang butuh kendaraan atau Driver menjelaskan bahwa datanya dari Admin.
const fleetReady = () => poolVehicles().length > 0 && db.drivers.length > 0;
function askAdmin() {
  modal('Kendaraan dan Driver belum ada', 'Didaftarkan oleh Admin', '<p class="text-[13px] leading-relaxed text-[#374151]">Penugasan, servis, dan perbaikan membutuhkan kendaraan dan Driver. Keduanya didaftarkan oleh Admin. Hubungi Admin jika datanya belum muncul.</p>',
    btn('Mengerti', 'closeModal()', 'primary'));
}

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
// ─── Istirahat Driver ───
// Jam simulasi tetap, supaya hitungan "berapa jam lalu" cocok dengan jadwal contoh.
const DEMO_NOW = '10:30', REST_ENOUGH = 8;
function restNote(d) {
  const mine = (t) => t.d === d.id || t.kernet === d.id, now = db.trips.find((t) => mine(t) && ONGOING.includes(t.stage));
  if (now) return { tone: 'b', icon: 'steering', text: now.stage === 'Berjalan' ? 'Sedang bertugas sejak ' + now.start : 'Sudah sampai, menunggu pengembalian' };
  const ends = db.trips.filter((t) => mine(t) && t.stage === 'Selesai').map((t) => endOf(t) + ' ' + ((t.ret && t.ret.at) || t.end));
  const last = [...ends, d.lastEnd].filter(Boolean).sort().pop();
  if (!last) return { tone: 'n', icon: 'moon', text: 'Belum pernah bertugas' };
  const mins = Math.max(0, Math.round((new Date(TODAY + 'T' + DEMO_NOW) - new Date(last.replace(' ', 'T'))) / 60000)), hours = Math.floor(mins / 60);
  const ago = hours ? hours + ' jam' + (hours < 10 && mins % 60 ? ' ' + (mins % 60) + ' menit' : '') : mins + ' menit';
  if (mins < REST_ENOUGH * 60) return { tone: 'y', icon: 'clock', text: mins < 5 ? 'Baru saja selesai kerja' : 'Baru selesai kerja ' + ago + ' lalu' };
  return { tone: 'g', icon: 'moon', text: hours >= 48 ? 'Istirahat, terakhir kerja ' + short(last.slice(0, 10)) : 'Istirahat ' + ago };
}
const restLine = (d, cls) => { const r = restNote(d); return `<span class="flex items-center gap-1 text-[11.5px] font-semibold ${{ b: 'text-blue-700', y: 'text-amber-700', g: 'text-emerald-700', n: 'text-[#52607a]' }[r.tone]} ${cls || ''}">${icon(r.icon === 'steering' ? 'route' : r.icon, 'size-3 shrink-0')}<span>${esc(r.text)}</span></span>`; };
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
const needsKernet = (plate) => !!V(plate) && V(plate).type === 'Bus';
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
  if (isBlocked(v)) out.push('Kendaraan diblokir oleh sistem safety: ' + v.reason);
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

// IoT dicek saat pra-trip: kalau mati, mobil tidak bisa dilacak sehingga belum boleh berangkat.
const iotOn = (v) => !v.iot || v.iot.on;
function gateChecks(t) {
  const v = V(t.v), d = D(t.d);
  return [
    ['Jadwal keberangkatan hari ini', t.date <= TODAY],
    ['Checklist untuk ' + v.type + ' sudah dibuat', hasChecklist(v.type)],
    ['Cek sebelum berangkat diterima', checkDone(t)],
    ['Perangkat IoT nyala', iotOn(v)],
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
  return `${vehicleImage(v, 'xs')}<span class="min-w-0 flex-1"><span class="block font-mono text-[13px] font-bold text-[#111827]">${v.plate}</span><span class="block truncate text-[11.5px] text-[#9aa3bf]">${esc(v.model)} · ${v.type} · ${teamOf(plate).length ? 'tim ' + esc(D(teamOf(plate)[0]).name) : 'belum ada tim'}${usedBy(plate) ? ' · sedang dipakai' : ''}</span></span>${badge(SHORT_STATUS[v.status] || v.status, BADGES[v.status])}${current ? icon('chevrons-up-down', 'size-4 shrink-0 text-[#9aa3bf]') : ''}`;
}
function vehOptions(query) {
  const q = (query || '').trim().toLowerCase(), chosen = $('assign-form') ? formValues().v : '';
  const list = poolVehicles().filter((v) => !q || [v.plate, v.model, v.type].join(' ').toLowerCase().includes(q))
    .sort((a, b) => V_STATUS.indexOf(a.status) - V_STATUS.indexOf(b.status) || a.plate.localeCompare(b.plate));
  return list.map((v) => `<li><button type="button" onclick="pickVehicle('${v.plate}')" class="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#f5f7fb] ${v.plate === chosen ? 'bg-blue-50/60' : ''} ${isBlocked(v) ? 'opacity-60' : ''}">${vehOption(v.plate)}</button></li>`).join('')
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
  if (!fleetReady()) return askAdmin();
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
          ${faceField('Driver lain *', '<select name="borrow" id="assign-borrow-d" class="hidden"></select>')}
          ${field('Alasan memakai Driver lain *', `<textarea name="reason" rows="2" placeholder="Misal: Driver utama sakit dan cadangan sedang bertugas" class="${FIELD} h-auto py-2"></textarea>`)}
        </div>
      </div>
      <div id="kernet-box" class="sm:col-span-2 hidden">
        ${faceField('Kernet * <span class="font-normal text-[#9aa3bf]">(khusus Bus · SIM B2, bisa menggantikan pengemudi)</span>', '<select name="kernet" id="kernet-select" class="hidden"></select>')}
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
    tripType, endDate: tripType === 'inap' ? f.endDate : f.date, stay: (f.stay || '').trim(), stops, purpose: (f.purpose || '').trim() };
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
      return `<label class="flex items-center gap-3 rounded-lg border border-[#e4e8f0] px-3 py-2.5 ${off ? 'bg-[#f8f9fc] cursor-not-allowed' : 'cursor-pointer hover:bg-blue-50/40'}">
        <input type="radio" name="team" value="${id}" ${id === chosen ? 'checked' : ''} ${off ? 'disabled' : ''} class="shrink-0">
        ${driverAvatar(d, true)}
        <span class="min-w-0 flex-1"><span class="block text-[13px] font-bold ${off ? 'text-[#9aa3bf]' : 'text-[#111827]'}">${esc(d.name)}</span><span class="block text-[11.5px] ${off ? 'font-semibold text-rose-700' : 'text-[#9aa3bf]'}">${off ? esc(problems.join(' ')) : dStatus(d)[1]}</span>${restLine(d, 'mt-0.5')}</span>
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
  return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${box('Kesiapan Mobil', v.status, esc(v.reason))}${box('Kesiapan Driver', s[0], '<b class="text-[#374151]">' + restNote(d).text + '</b> · ' + s[1] + ' · ' + workText(d) + ' · SIM s.d. ' + fmtDate(d.exp))}${kernetId && D(kernetId) ? box('Kesiapan Kernet', dStatus(D(kernetId))[0], esc(D(kernetId).name) + ' · SIM ' + D(kernetId).sim + ' s.d. ' + fmtDate(D(kernetId).exp)) : ''}</div>${alerts.length ? '<div class="mt-1">' + issueLines(alerts) + '</div>' : ''}`;
}
function checkAssign() {
  renderTeam();
  syncTripForm(readAssign());
  const a = readAssign(), problems = assignProblems(a);
  if ($('assign-days') && a.date && a.endDate) $('assign-days').textContent = a.endDate > a.date ? 'Dinas ' + (diffDays(a.endDate, a.date) + 1) + ' hari: ' + fmtDate(a.date) + ' ' + a.start + ' sampai ' + fmtDate(a.endDate) + ' ' + a.end + '.' : 'Untuk dinas luar kota yang berhari-hari, isi tanggal kembali yang berbeda.';
  if (!a.dest.trim()) problems.push('Isi tujuan utama.');
  if (!a.purpose) problems.push('Isi keperluan perjalanan.');
  if (a.borrowed && !a.reason) problems.push('Isi alasan memakai Driver lain.');
  if (needsKernet(a.v) && !a.kernet) problems.push('Pilih kernet untuk Bus.');
  if (a.kernetBorrowed && !a.kernetReason) problems.push('Isi alasan memakai kernet dari tim lain.');
  if (a.tripType === 'inap' && endOf(a) <= a.date) problems.push('Perjalanan menginap: tanggal pulang harus setelah tanggal berangkat.');
  $('assign-check').innerHTML = '<div class="space-y-3">' + (a.d ? readinessBox(a.v, a.d, a.kernet) : '') + (problems.length
    ? note('<p class="font-bold mb-1">Belum bisa disimpan:</p><ul class="list-disc pl-4 space-y-0.5">' + problems.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>', 'r')
    : note('Tidak ada benturan. Driver tetap mengirim cek sebelum berangkat.', 'g')) + '</div>';
  $('assign-submit').disabled = problems.length > 0;
  if (drawFaces()) icons();
  return problems;
}
function submitAssign() {
  if (checkAssign().length) return;
  const a = readAssign(), id = nextId(db.trips, 'TR-', 4);
  db.trips.unshift(trp(id, a.v, a.d, a.date, a.start, a.end, a.dest.trim(), 'Terjadwal', { loan: a.reason, endDate: endOf(a), tripType: a.tripType, stay: a.tripType === 'inap' ? a.stay : '', stops: a.stops, purpose: a.purpose, kernet: a.kernet, kernetLoan: a.kernetBorrowed ? a.kernetReason : '' }));
  ui.selected = ui.calDate = ui.dashDate = ui.dashMonth = a.date;
  commit(id + ' dijadwalkan. Driver perlu mengirim cek sebelum berangkat.');
}
// ═══════════ DETAIL PERJALANAN & SAFETY GATE ═══════════
// Susunan detail: ringkasan, peringatan, mobil dan Driver, rincian, syarat, lalu tombol.
const tripCard = (label, image, name, sub, badges, lines) => `<div class="rounded-lg border border-[#e4e8f0] p-3.5">
    <p class="text-[12px] font-semibold text-[#52607a] mb-2.5">${label}</p>
    <div class="flex items-center gap-3">${image}<div class="min-w-0"><p class="text-[13.5px] font-bold text-[#111827] truncate">${name}</p><p class="text-[12px] text-[#52607a] truncate">${sub}</p></div></div>
    <div class="mt-3 flex flex-wrap gap-1.5">${badges}</div>
    <div class="mt-2 space-y-1 text-[12px] leading-snug text-[#52607a]">${lines.filter(Boolean).join('')}</div>
  </div>`;
const driverCard = (label, d, extra) => tripCard(label, driverAvatar(d, true), esc(d.name), 'SIM ' + d.sim, badge(dStatus(d)[0]) + restBadge(d), [restLine(d), dStatus(d)[1] === 'Tidak ada catatan' ? '' : `<p>${esc(dStatus(d)[1])}</p>`, `<p>Hari ini ${workText(d)}</p>`, extra ? `<p>${esc(extra)}</p>` : '']);
// Syarat yang belum terpenuhi ditulis langsung; daftar lengkapnya bisa dibuka.
function tripGate(t) {
  const list = gateChecks(t), open = list.filter((c) => !c[1]);
  return `<div><p class="text-[13px] font-bold text-[#111827] mb-2">Syarat keberangkatan</p>
    <details class="group rounded-lg border border-[#e4e8f0]"><summary class="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]"><span class="font-semibold ${open.length ? 'text-amber-800' : 'text-emerald-700'}">${list.length - open.length} dari ${list.length} terpenuhi</span><span class="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563eb]">Lihat semua ${icon('chevron-down', 'size-3.5 group-open:rotate-180')}</span></summary><div class="px-3 pb-3">${gateList(t)}</div></details>
    ${open.length ? `<ul class="mt-2 space-y-1">${open.map(([label]) => `<li class="flex items-center gap-1.5 text-[12.5px] text-[#374151]">${icon('x-circle', 'size-3.5 shrink-0 text-rose-600')}Belum: ${esc(label)}</li>`).join('')}</ul>` : ''}</div>`;
}
function openTrip(id) {
  const t = T(id), v = V(t.v), d = D(t.d), k = t.kernet && D(t.kernet), st = tripLabel(t), held = st.label.startsWith('Tertahan: ');
  // Hanya peringatan perilaku Driver. Servis, dokumen, dan kerusakan sudah tertulis di kartu mobil.
  const alerts = ONGOING.includes(t.stage) ? relatedAlerts(t.v, t.d).filter((a) => a.kind === 'driving') : [], fatal = fatalOrder(t.v), done = t.stage === 'Selesai';
  const when = endOf(t) === t.date ? fmtDate(t.date) + ' · ' + t.start + '–' + t.end : fmtDate(t.date) + ' ' + t.start + ' – ' + fmtDate(endOf(t)) + ' ' + t.end + ' (' + tripDays(t) + ' hari)';
  const summary = `<div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div class="min-w-0"><p class="text-[16px] font-bold text-[#111827]">${esc(t.dest)}</p><p class="mt-0.5 text-[12.5px] text-[#52607a]">${when}</p></div>
      ${badge(held ? 'Tertahan' : st.label, st.tone)}
    </div>`;
  const warn = [...(held ? [{ red: true, title: st.label.slice(10).replace(/\.$/, '') }] : []),
    ...alerts.map((a) => ({ red: ['Kritis', 'Tinggi'].includes(a.level), title: a.title, detail: a.detail })),
    ...(t.stage === 'Berjalan' && needsRest(d) && !alerts.some((a) => /istirahat/i.test(a.title)) ? [{ title: 'Belum istirahat ' + REST_REMINDER + ' jam' }] : [])];
  const remind = t.stage === 'Berjalan' ? btn('Ingatkan Driver', `openRemind('${id}','${(alerts[0] || {}).id || ''}')`, 'primary', { icon: 'bell-ring' }) : '';
  const warnings = warn.length ? `<div class="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3"><div class="flex flex-wrap items-center justify-between gap-2"><p class="text-[12.5px] font-bold text-rose-800">${held ? 'Alasan tertahan' : warn.length + ' peringatan untuk Driver'}</p>${remind}</div><ul class="mt-2 space-y-2">${warn.map((w) => `<li class="flex items-start gap-2 text-[12.5px]">${icon('triangle-alert', 'size-3.5 shrink-0 mt-0.5 ' + (w.red ? 'text-rose-600' : 'text-amber-600'))}<span><b class="text-[#111827]">${esc(w.title)}</b>${w.detail ? `<span class="block text-[12px] text-[#52607a]">${esc(w.detail)}</span>` : ''}</span></li>`).join('')}</ul></div>` : '';
  const people = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      ${tripCard('Mobil dinas', vehicleImage(v, 'xs'), `<span class="font-mono">${v.plate}</span>`, esc(v.model) + ' · ' + v.type, badge(v.status), [v.reason === 'Semua dimensi normal.' ? '' : `<p>${esc(v.reason)}</p>`, `<p>${esc(v.unit)}</p>`])}
      ${driverCard('Driver', d, t.loan ? 'Driver lain. Alasan: ' + t.loan : '')}
      ${k ? driverCard('Kernet', k, t.kernetLoan ? 'Dari tim lain: ' + t.kernetLoan : '') : needsKernet(t.v) ? `<div class="rounded-lg border border-rose-200 p-3.5 text-[12.5px]"><p class="text-[12px] font-semibold text-[#52607a] mb-2">Kernet</p>${badge('Belum ditugaskan', 'r')}</div>` : ''}
    </div>`;
  const flags = t.pre ? checkFlags(t).length : 0;
  const rows = [
    t.purpose && ['Keperluan', esc(t.purpose)],
    t.stops && t.stops.length && ['Titik singgah', t.stops.map(esc).join(' → ')],
    ['Jenis perjalanan', (TRIP_TYPES[t.tripType] || (endOf(t) > t.date ? 'Menginap' : 'Antar-jemput')) + (t.stay ? ' · ' + esc(t.stay) : '')],
    (ONGOING.includes(t.stage) || done) && ['Diberangkatkan', 'Pukul ' + (t.departedAt || t.start) + ' oleh Manager'],
    ['Cek sebelum berangkat', t.pre ? `<span class="text-emerald-700">Diterima</span>${flags ? ` · <span class="text-rose-700">${flags} tanda kecurigaan</span>` : ''} · <button type="button" onclick="openCheck('${id}')" class="font-semibold text-[#2563eb] hover:underline">Lihat hasil</button>` : 'Belum dikirim'],
    t.stage !== 'Terjadwal' && t.stage !== 'Dibatalkan' && ['Laporan pengembalian', done ? `<span class="text-emerald-700">Diterima</span>${t.ret ? ' pukul ' + t.ret.at : ''}` : 'Belum dikirim'],
    done && ['Jarak tempuh', num(t.km) + ' km'], done && ['Odometer akhir', num(t.odoEnd) + ' km'], done && t.ret && ['Bahan bakar', t.ret.fuel],
    t.moved && ['Jadwal semula', esc(t.moved.from) + '. Jadwal diundur karena: ' + esc(t.moved.why)],
    t.cancelled && ['Dibatalkan', 'Pukul ' + t.cancelled.at + '. Alasan: ' + esc(t.cancelled.why)],
    t.notice && ['Pesan ke Driver', 'Pukul ' + t.notice.at + ': ' + esc(t.notice.text)],
    t.note && ['Catatan pasca-trip', esc(t.note)],
  ].filter(Boolean);
  const details = `<div><p class="text-[13px] font-bold text-[#111827] mb-2">Rincian</p><dl class="rounded-lg border border-[#e4e8f0] divide-y divide-[#f1f3f9]">${rows.map(([a, b]) => `<div class="flex flex-col sm:flex-row gap-x-4 gap-y-0.5 px-3.5 py-2.5 text-[12.5px]"><dt class="w-44 shrink-0 text-[#52607a]">${a}</dt><dd class="min-w-0 font-semibold text-[#111827]">${b}</dd></div>`).join('')}</dl></div>`;
  const damage = t.ret && t.ret.damage.length ? `<div><p class="text-[13px] font-bold text-rose-700 mb-2">Kerusakan yang dilaporkan</p><div class="rounded-lg border border-rose-200 divide-y divide-rose-100">${t.ret.damage.map((x) => `<div class="px-3.5 py-2.5 text-[12.5px]"><p class="font-bold text-[#111827]">${esc(x.name)}: ${esc(x.note)}</p><p class="text-[12px] text-[#52607a]">Terjadi: ${esc(x.when)} · foto terlampir</p>${x.lastOk ? `<p class="text-[12px] font-semibold text-amber-700">Terakhir ditandai baik: ${esc(x.lastOk)}</p>` : ''}</div>`).join('')}</div></div>` : '';
  const sent = tripReminders(id), reminders = sent.length ? `<div><p class="text-[13px] font-bold text-[#111827] mb-2">Pengingat ke Driver</p><div class="rounded-lg border border-[#e4e8f0] divide-y divide-[#f1f3f9]">${sent.map((r) => `<div class="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[12.5px]"><span class="text-[#374151]">${esc(r.msg)}<span class="block text-[12px] text-[#52607a]">Dikirim ${r.at}${r.confirmedAt ? ' · dikonfirmasi ' + r.confirmedAt : ''}</span></span>${badge(r.state, r.state === 'Dikonfirmasi' ? 'g' : 'b')}</div>`).join('')}</div></div>` : '';
  // Tombol simulasi dipisah dari tombol Manager, karena hanya untuk simulasi.
  const pending = sent.find((r) => r.state === 'Terkirim'), sim = (label, fn) => btn(label, fn, 'plain', { icon: 'smartphone' });
  const sims = [
    t.stage === 'Terjadwal' && !fatal && (!t.pre || dStatus(d)[0] === 'BELUM CEK KESIAPAN') && sim('Simulasi Driver: kirim cek', `simulatePre('${id}')`) + sim('Simulasi: cek asal-asalan', `simulatePre('${id}',{fast:1,far:1})`),
    pending && sim('Simulasi Driver: Saya mengerti', `confirmRemind('${pending.id}')`),
    t.stage === 'Berjalan' && sim('Simulasi Driver: Selesai Perjalanan', `simulateArrive('${id}')`),
    t.stage === 'Menunggu Pengembalian' && sim('Simulasi Driver: pengembalian tanpa temuan', `simulateReturn('${id}')`) + sim('Simulasi Driver: temuan kritis', `simulateReturn('${id}',true)`),
  ].filter(Boolean).join('');
  const preview = sims ? `<div class="rounded-lg border border-dashed border-[#d0d6e8] px-3.5 py-3"><p class="text-[12px] text-[#52607a] mb-2">Simulasi: meniru aplikasi Driver</p><div class="flex flex-wrap gap-2">${sims}</div></div>` : '';
  const body = [summary, warnings, people, t.stage === 'Terjadwal' ? (!t.pre ? rejectedNote(t) + voidedNote(t) : '') + tripGate(t) : '', damage, details, reminders, preview].filter(Boolean).join('');
  let actions = btn('Tutup', 'closeModal()');
  if (t.stage === 'Terjadwal') {
    actions += btn('Batalkan', fatal ? `openCancel('${id}')` : `cancelTrip('${id}')`, 'danger') + (fatal ? btn('Undur Jadwal', `openPostpone('${id}')`) : '') + btn('Ubah Unit/Driver', `openReplace('${id}')`);
    actions += fatal ? btn('Tangani', `openImpact('${fatal.id}')`, 'primary', { icon: 'arrow-right' }) : btn('Detail Keberangkatan', `askDispatch('${id}')`, 'primary', { icon: 'chevron-right' });
  }
  modal('Detail Penugasan', id, body, actions, true);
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
// Cek tanpa satu pun item tidak dihitung sebagai cek.
const checkDone = (t) => !!t.pre && checkOf(t).items.length > 0;
const checklistLink = (v) => `<a href="#template/${TYPE_KEY[v.type] || ''}" class="inline-flex items-center gap-1 font-bold underline hover:no-underline">Buat checklist ${esc(v.type)} ${icon('arrow-right', 'size-3.5')}</a>`;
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
  if (!a.checks) return `<p class="mt-1 flex items-start gap-1.5 text-[11px] text-[#52607a]">${icon('clipboard-check', 'size-3 shrink-0 mt-px')}<span>Belum pernah mengirim cek.</span></p>`;
  return `<p class="mt-1 flex items-start gap-1.5 text-[11px] ${warn ? 'text-amber-800' : 'text-[#9aa3bf]'}">${icon('clipboard-check', 'size-3 shrink-0 mt-px')}<span>Ketelitian cek bulan ini: ${a.checks} cek · rata-rata ${fmtDur(a.avg)} · ${part(a.fast, 'terlalu cepat ' + a.fast + '×')} · ${part(a.rejected, 'cek ditolak ' + a.rejected + '×')} · ${part(a.missed, 'kerusakan terlewat ' + a.missed + '×')}</span></p>`;
}

function simulatePre(id, opt) {
  const t = T(id), v = V(t.v);
  if (!hasChecklist(v.type)) return toast('Checklist ' + v.type + ' belum dibuat, jadi Driver belum bisa mengirim cek.');
  if (fatalOrder(v.plate)) return toast(v.plate + ' sedang diblokir karena rusak, jadi Driver belum bisa mengirim cek.');
  Object.assign(t, { pre: true, preAt: nowTime(), check: null, checkOpt: opt || null, voided: null });
  if (!D(t.d).decl) D(t.d).decl = 'fit';
  const a = accOf(D(t.d));
  if (!a.checks) a.avg = checkOf(t).dur;
  a.checks++;
  if (opt && opt.fast) a.fast++;
  save(); render(); openTrip(id); toast('Cek sebelum berangkat diterima.');
}
// Safety Gate dihitung otomatis, Manager cukup menekan Berangkatkan.
function syncGates() {
  db.trips.filter((t) => t.stage === 'Terjadwal').forEach((t) => {
    if (isBlocked(V(t.v))) t.gate = 'Tidak Lolos';
    else if (!t.pre || t.date > TODAY) t.gate = 'Belum Diperiksa';
    else t.gate = gateChecks(t).every((c) => c[1]) ? 'Lolos' : 'Tidak Lolos';
  });
}

// ─── Status perangkat IoT ───
function iotBox(t, actionable) {
  const v = V(t.v), on = iotOn(v);
  return `<div class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3.5 py-3 ${on ? 'border-[#e4e8f0]' : 'border-rose-200 bg-rose-50'}">
      <span class="flex size-8 shrink-0 items-center justify-center rounded-full ${on ? 'bg-emerald-50 text-emerald-700' : 'bg-white text-rose-700'}">${icon(on ? 'radio' : 'wifi-off', 'size-4')}</span>
      <div class="flex-1 min-w-0"><p class="text-[12.5px] font-bold text-[#111827]">Perangkat IoT</p><p class="text-[12px] ${on ? 'text-[#52607a]' : 'text-rose-800'}">${on ? 'Mobil bisa dilacak selama perjalanan.' : 'Terakhir mengirim data ' + esc(v.iot.last) + '. Mobil tidak bisa dilacak. Nyalakan perangkatnya atau ganti mobil.'}</p></div>
      ${badge(on ? 'Nyala' : 'Mati', on ? 'g' : 'r')}
      ${!on && actionable && t.stage === 'Terjadwal' ? btn('Simulasi Driver: nyalakan IoT', `simulateIot('${t.id}')`, 'plain', { icon: 'smartphone' }) : ''}
    </div>`;
}
// Meniru perangkat yang kembali mengirim data.
function simulateIot(id) {
  const v = V(T(id).v);
  v.iot = { on: true, last: short(TODAY) + ' ' + nowTime() };
  activeAlerts().filter((a) => a.v === v.plate && /^Telemetri/.test(a.title)).forEach((a) => resolveAlert(a, 'Perangkat IoT nyala lagi'));
  save(); render(); askDispatch(id); toast('Perangkat IoT ' + v.plate + ' sudah nyala.');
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
      ${tile('Kondisi Mobil', c.items.length > 0 && !bad.length, c.items.length ? good + '<span class="text-[13px] font-bold text-[#9aa3bf]"> / ' + c.items.length + ' item baik</span>' : '–', [['Odometer awal', num(c.odo) + ' km ' + icon('camera', 'size-3 inline -mt-0.5 text-[#9aa3bf]')], ['Pengembalian terakhir', num(c.lastOdo) + ' km'], ['Item wajib lolos', !c.items.length ? '<span class="text-rose-700">belum ada yang dicek</span>' : crit.length + ' item, ' + (critBad ? '<span class="text-rose-700">' + critBad + ' gagal</span>' : 'semua lolos')]], c.items.length ? Math.round((good / c.items.length) * 100) : null, toggle, open)}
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
      <ul class="mt-1.5 space-y-1 text-[12px] text-amber-900">${bad.map((i) => `<li><b>${esc(i.name)}</b>: ${esc(i.note)} <span class="text-amber-700">· dari Driver${i.critical ? ', wajib lolos' : ', boleh jalan dengan catatan'}</span></li>`).join('')}</ul>
    </div>` : '';
  const photos = [photoTile('odo', 'Odometer · ' + num(c.odo) + ' km', 'Wajib', 'bg-white/90 text-[#1a1f36]'),
    ...c.items.filter((i) => i.photo).map((i) => photoTile(i.ok ? 'work' : 'damage', i.name, !i.ok ? 'Bermasalah' : i.random ? 'Acak' : 'Wajib', !i.ok ? 'bg-amber-400 text-amber-950' : i.random ? 'bg-violet-500 text-white' : 'bg-white/90 text-[#1a1f36]'))];
  const photoBox = `<div>${label('Foto bukti · ' + photos.length + ' foto dari kamera langsung')}<div class="grid grid-cols-3 sm:grid-cols-4 gap-2">${photos.join('')}</div></div>`;
  const declared = `<p class="flex items-center gap-1.5 text-[11.5px] text-[#52607a]">${icon('square-check', 'size-3.5 shrink-0 text-emerald-600')}Driver menyatakan pemeriksaan ini sesuai kondisi sebenarnya.</p>`;
  const failed = fn === 'askDispatch' ? gateChecks(t).filter((x) => !x[1]).map((x) => (/^Checklist untuk/.test(x[0]) ? 'Checklist ' + v.type + ' belum dibuat' : /IoT/.test(x[0]) ? 'Perangkat IoT mati' : x[0])) : [];
  const safe = fn !== 'askDispatch' ? '' : failed.length
    ? note('<p class="font-bold mb-1">Belum bisa diberangkatkan:</p><ul class="list-disc pl-4 space-y-0.5">' + failed.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' + (hasChecklist(v.type) ? '' : '<p class="mt-2">' + checklistLink(v) + '</p>'), 'r')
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
  const left = sender + flagBox + insBox + summary + iotBox(t, fn === 'askDispatch') + locBox + issues + photoBox + declared + safe;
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
  return `${rejectedNote(t)}${voidedNote(t)}
    ${blocked ? note('<b>Tertahan:</b> ' + esc(st.label.replace(/^Tertahan: /, '').replace(/\.$/, '')) + '. ' + (hasChecklist(V(t.v).type) ? 'Ganti unit atau Driver agar bisa berangkat.' : checklistLink(V(t.v))) + (fatalOrder(t.v) ? '<span class="block mt-2.5">' + impactLink(t.v) + '</span>' : ''), 'r') : note(`${icon('clock', 'size-3.5 inline -mt-0.5 mr-1')}${t.rejected ? 'Menunggu Driver mengirim cek ulang.' : 'Driver belum mengirim cek sebelum berangkat.'} Hasil cek akan tampil di sini setelah dikirim.`, 'b')}
    <div><p class="text-[10.5px] font-bold uppercase tracking-[.6px] text-[#9aa3bf] mb-2">Syarat keberangkatan</p>${gateList(t)}</div>`;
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
    const order = db.orders.find((o) => o.id === wo);
    if (lastOk) order.lastOk = lastOk;
    order.proof = { by: D(t.d).name, trip: t.id, at: t.ret.at };
    reportFatal(order, 'Rem utama', 'Dilaporkan ' + D(t.d).name + ' dari ' + t.id + ' pukul ' + nowTime());
    commit('Kerusakan kritis dilaporkan. ' + v.plate + ' diblokir otomatis.');
    return openImpact(wo);
  }
  commit('Pengembalian dari ' + D(t.d).name + ' diterima.');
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
// Yang diganti cukup mobilnya: Driver yang sudah ditugaskan dipertahankan.
// Bila tidak bisa membawa mobil itu, disarankan Driver utama mobil pengganti, lalu cadangannya.
// taken: pengganti yang sudah dipilih untuk penugasan lain pada layar yang sama.
function replaceDriver(t, plate, taken) {
  // Penugasan ini sendiri diabaikan, supaya Driver semula tidak dianggap bentrok dengan dirinya.
  const ok = (d) => !assignProblems({ ...t, v: plate, d, kernet: '' }, t.id).some((p) => /driver/i.test(p)) && !(taken || []).some((x) => overlap(t, x) && (x.d === d || x.kernet === d));
  return ok(t.d) ? t.d : teamOf(plate).find(ok) || teamOf(plate)[0] || t.d;
}
// Mobil yang kosong pada jadwal itu; yang bisa dibawa Driver semula dan bertipe sama di atas.
function replaceVehicles(t, taken) {
  const rank = (v) => (v.plate === t.v ? -4 : 0) + (D(t.d).types.includes(v.type) ? 0 : 2) + (v.type === V(t.v).type ? 0 : 1) + (v.type === 'Bus' && V(t.v).type !== 'Bus' ? 1 : 0) + (iotOn(v) ? 0 : 3);
  return poolVehicles().filter((v) => !assignProblems({ ...t, v: v.plate }, t.id).some((p) => /Kendaraan|Bentrok/.test(p)) && !(taken || []).some((x) => x.v === v.plate && overlap(t, x)))
    .sort((a, b) => rank(a) - rank(b) || V_STATUS.indexOf(a.status) - V_STATUS.indexOf(b.status));
}
const replaceKernet = (t, plate, d) => (needsKernet(plate) ? [t.kernet, ...teamOf(plate)].filter(Boolean).find((id) => id !== d && !assignProblems({ ...t, v: plate, d, kernet: id }, t.id).some((p) => /Kernet/.test(p))) || '' : '');
// Mengembalikan daftar masalah; kosong berarti penggantian sudah diterapkan.
function applyReplace(t, choice, reason) {
  const next = { ...t, ...choice, kernet: needsKernet(choice.v) ? choice.kernet : '' };
  const problems = assignProblems(next, t.id), outside = !teamOf(next.v).includes(next.d) && next.d !== t.d, old = { v: t.v, d: t.d };
  if (needsKernet(next.v) && !next.kernet) problems.push('Pilih kernet untuk Bus.');
  if (outside && !reason) problems.push('Isi alasan memakai Driver lain.');
  if (problems.length) return problems;
  if (old.v !== next.v) decide(t, old.v, 'memakai ' + next.v + (next.d !== old.d ? ' dengan ' + D(next.d).name : ''));
  Object.assign(t, { v: next.v, d: next.d, kernet: next.kernet, loan: outside ? reason : next.d === t.d ? t.loan || '' : '', pre: false, check: null, checkOpt: null, rejected: null, voided: null, gate: 'Belum Diperiksa',
    notice: { at: nowTime(), text: 'Penugasan memakai ' + next.v + '. Kirim cek baru sebelum berangkat.' + (next.d !== old.d ? ' ' + D(old.d).name + ' diberi tahu tidak jadi bertugas.' : '') } });
  return [];
}
// ─── Kartu pilihan mobil dan Driver pengganti ───
// Nilai disimpan di input tersembunyi (data-f); tombolnya menampilkan gambar dan status seperti form Penugasan.
const swapTag = (text, tone) => `<span class="shrink-0">${badge(text, tone)}</span>`;
function swapDriverOption(t, plate, id, current) {
  const d = D(id), s = dStatus(d), role = id === t.d ? 'Driver semula' : teamOf(plate).includes(id) ? teamRole(plate, id) : 'Driver lain';
  const bad = assignProblems({ ...t, v: plate, d: id, kernet: '' }, t.id).filter((p) => /driver/i.test(p));
  return { off: bad.length > 0, html: `${driverAvatar(d, true)}<span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-bold text-[#111827]">${esc(d.name)}</span><span class="block text-[11.5px] ${bad.length ? 'font-semibold text-rose-700' : 'truncate text-[#52607a]'}">${bad.length ? esc(bad.join(' ')) : role + ' · SIM ' + d.sim}</span>${restLine(d, 'mt-0.5')}</span>${swapTag(SHORT_STATUS[s[0]], BADGES[s[0]])}${current ? icon('chevrons-up-down', 'size-4 shrink-0 text-[#9aa3bf]') : ''}` };
}
const swapVehicle = (plate, current) => vehOption(plate, current) + (iotOn(V(plate)) ? '' : swapTag('IoT mati', 'r'));
// Menjelaskan kenapa Driver semula tidak dipakai.
function swapHint(t, plate, d) {
  if (d === t.d) return '';
  return D(t.d).types.includes(V(plate).type) ? 'Driver semula: ' + esc(D(t.d).name) + '.' : 'SIM ' + esc(D(t.d).name) + ' tidak sesuai untuk ' + V(plate).type + ', jadi disarankan Driver mobil ini.';
}
function swapCard(t, plate, d, k, ready) {
  const picker = (f, label, value, html) => `<div><p class="block text-xs font-semibold text-[#374151] mb-1.5">${label}</p>
      <input type="hidden" data-f="${f}" value="${value}" onchange="${f === 'v' ? `impactPick('${t.id}')` : `swapDraw('${t.id}')`}">
      <button type="button" data-f="${f}-now" aria-expanded="false" onclick="swapToggle('${t.id}','${f}')" class="w-full flex items-center gap-3 rounded-lg border border-[#d0d6e8] bg-white px-3 py-2 text-left hover:border-[#2563eb]">${html}</button>
      <div data-f="${f}-menu" class="hidden mt-1.5 rounded-lg border border-[#d0d6e8] bg-white shadow-sm overflow-hidden">
        <div class="p-2 border-b border-[#e4e8f0]"><input type="search" data-f="${f}-q" oninput="swapList('${t.id}','${f}')" placeholder="${f === 'v' ? 'Cari plat, model, atau tipe' : 'Cari nama Driver'}" aria-label="${f === 'v' ? 'Cari mobil' : 'Cari Driver'}" class="w-full h-9 px-3 text-[12.5px] border border-[#e4e8f0] rounded-md focus:outline-none focus:border-[#2563eb]"></div>
        <ul data-f="${f}-list" class="max-h-60 overflow-y-auto divide-y divide-[#f1f3f9]"></ul>
      </div></div>`;
  return `<div class="mt-3 space-y-3">
      ${picker('v', 'Mobil pengganti', plate, swapVehicle(plate, true))}
      ${picker('d', 'Driver', d, swapDriverOption(t, plate, d, true).html)}
      <p data-f="hint" class="-mt-1.5 text-[12px] text-amber-700 ${swapHint(t, plate, d) ? '' : 'hidden'}">${swapHint(t, plate, d)}</p>
      <div data-f="kbox" class="${needsKernet(plate) ? '' : 'hidden'}">${faceField('Kernet (khusus Bus)', `<select data-f="k" onchange="swapDraw('${t.id}')" class="hidden">${kernetOptions(plate, d, k)}</select>`)}</div>
      ${ready ? `<div data-f="ready">${readinessBox(plate, d, k)}</div>` : ''}
    </div>
    <p data-f="warn" role="status" class="hidden mt-2 text-[12px] font-semibold text-rose-700"></p>`;
}
function swapToggle(id, f, open) {
  const menu = impactField(id, f + '-menu'), show = open ?? menu.classList.contains('hidden');
  ['v', 'd'].forEach((x) => { impactField(id, x + '-menu').classList.add('hidden'); impactField(id, x + '-now').setAttribute('aria-expanded', 'false'); });
  if (!show) return;
  menu.classList.remove('hidden');
  impactField(id, f + '-now').setAttribute('aria-expanded', 'true');
  impactField(id, f + '-q').value = '';
  swapList(id, f);
  impactField(id, f + '-q').focus();
}
function swapList(id, f) {
  const t = T(id), plate = impactField(id, 'v').value, chosen = impactField(id, f).value, q = impactField(id, f + '-q').value.trim().toLowerCase();
  const row = (value, html, off) => `<li><button type="button" ${off ? 'disabled' : ''} onclick="swapPick('${id}','${f}','${value}')" class="w-full flex items-center gap-3 px-3 py-2 text-left ${off ? 'bg-[#f8f9fc] opacity-70 cursor-not-allowed' : 'hover:bg-[#f5f7fb]'} ${value === chosen ? 'bg-blue-50/60' : ''}">${html}</button></li>`;
  const title = (text) => `<li class="bg-[#f8f9fc] px-3 py-1.5 text-[11px] font-semibold text-[#52607a]">${text}</li>`;
  let html;
  if (f === 'v') html = replaceVehicles(t).filter((v) => !q || [v.plate, v.model, v.type].join(' ').toLowerCase().includes(q)).map((v) => row(v.plate, swapVehicle(v.plate))).join('');
  else {
    const team = teamOf(plate).filter((x) => x !== t.d), match = (x) => !q || D(x).name.toLowerCase().includes(q);
    const mine = team.filter(match).map((x) => { const o = swapDriverOption(t, plate, x); return row(x, o.html, o.off); }).join('');
    // Driver lain dibatasi supaya daftarnya tetap ringan; sisanya lewat pencarian.
    const others = db.drivers.filter((d) => d.id !== t.d && !team.includes(d.id) && d.types.includes(V(plate).type) && match(d.id)).map((d) => [d.id, swapDriverOption(t, plate, d.id)]).filter(([, o]) => !o.off).slice(0, 20).map(([x, o]) => row(x, o.html)).join('');
    const first = swapDriverOption(t, plate, t.d);
    html = (match(t.d) ? title('Driver yang sudah ditugaskan') + row(t.d, first.html, first.off) : '') + (mine ? title('Driver mobil ini') + mine : '') + (others ? title('Driver dari tim lain') + others : '');
  }
  impactField(id, f + '-list').innerHTML = html || '<li class="px-3 py-6 text-center text-[12.5px] text-[#52607a]">Tidak ada yang cocok.</li>';
  icons();
}
function swapPick(id, f, value) {
  impactField(id, f).value = value;
  if (f === 'd') impactField(id, 'd').dataset.manual = value === T(id).d ? '' : '1';
  swapToggle(id, f, false);
  if (f === 'v') impactPick(id); else swapDraw(id);
  impactField(id, f + '-now').focus();
}
// Menggambar ulang pilihan setelah mobil, Driver, atau kernet berubah.
function swapDraw(id) {
  const t = T(id), plate = impactField(id, 'v').value, d = impactField(id, 'd').value, k = impactField(id, 'k').value;
  impactField(id, 'v-now').innerHTML = swapVehicle(plate, true);
  impactField(id, 'd-now').innerHTML = swapDriverOption(t, plate, d, true).html;
  impactField(id, 'hint').textContent = impactField(id, 'd').dataset.manual ? '' : swapHint(t, plate, d);
  impactField(id, 'hint').classList.toggle('hidden', !impactField(id, 'hint').textContent);
  if (needsKernet(plate) && (!k || k === d)) impactField(id, 'k').innerHTML = kernetOptions(plate, d, replaceKernet(t, plate, d));
  impactField(id, 'kbox').classList.toggle('hidden', !needsKernet(plate));
  if (impactField(id, 'ready')) impactField(id, 'ready').innerHTML = readinessBox(plate, d, needsKernet(plate) ? impactField(id, 'k').value : '');
  icons();
  impactCheck();
}
function openReplace(tripId, alertId) {
  const t = T(tripId);
  const vs = replaceVehicles(t);
  const first = vs.length ? vs[0].plate : t.v, driver = first === t.v ? t.d : replaceDriver(t, first);
  const hint = !vs.length ? note('Tidak ada mobil lain yang kosong pada jadwal ini. Undur atau batalkan lewat detail penugasan.', 'r') : '';
  const body = `${hint}${info('Jadwal', tripId + ' · ' + fmtDate(t.date) + ' · ' + tripTime(t))}
    ${vs.length ? `<div data-impact="${tripId}">${swapCard(t, first, driver, first === t.v ? t.kernet : replaceKernet(t, first, driver), true)}</div>` : ''}
    ${field('Alasan (wajib bila memakai Driver lain)', `<textarea id="rep-reason" rows="2" class="${FIELD} h-auto py-2">${esc(t.loan || (fatalOrder(t.v) ? 'Mobil ' + t.v + ' rusak' : ''))}</textarea>`)}
    <div id="rep-error"></div>`;
  modal('Ganti Unit / Driver', 'Driver mengirim ulang cek setelah penggantian.', body, btn('Batal', 'closeModal()') + btn('Simpan Penggantian', `saveReplace('${tripId}','${alertId || ''}')`, 'primary', { disabled: !vs.length }), true);
}
function saveReplace(tripId, alertId) {
  const t = T(tripId), oldDriver = t.d;
  const problems = applyReplace(t, { v: impactField(tripId, 'v').value, d: impactField(tripId, 'd').value, kernet: impactField(tripId, 'k').value }, $('rep-reason').value.trim());
  if (problems.length) return ($('rep-error').innerHTML = note(problems.map(esc).join('<br>'), 'r'));
  if (alertId) resolveAlert(alertById(alertId), 'Unit pengganti ' + t.v + ' untuk ' + tripId);
  commit(tripId + ' diperbarui. ' + D(t.d).name + (t.d !== oldDriver ? ' dan ' + D(oldDriver).name : '') + ' diberi tahu.');
}
// ═══════════ KERUSAKAN KRITIS ═══════════
// Mobil diblokir begitu Driver melapor, tanpa menunggu Manager. Blokir dibuka setelah perbaikan
// diputuskan Admin; Driver tetap mengirim cek baru sebelum berangkat. Manager memutuskan penugasan yang terdampak.
const isFatal = (o) => o.priority === 'Kritis' && !REPAIR_HISTORY.includes(o.status);
const fatalOrder = (plate) => db.orders.find((o) => o.v === plate && isFatal(o));
// Terdampak: penugasan sampai besok yang masih memakai mobil ini dan belum diputuskan.
const affectedTrips = (o) => db.trips.filter((t) => t.v === o.v && t.stage === 'Terjadwal' && t.date <= addDays(TODAY, 1) && !(o.decisions || []).some((x) => x.trip === t.id && x.keep)).sort(byTime);
const addLog = (o, text) => (o.log = o.log || []).push({ at: short(TODAY) + ' ' + nowTime(), text });
const damageAlerts = () => activeAlerts().filter((a) => a.kind === 'damage');

// Cek yang dikirim sebelum kerusakan atau sebelum perbaikan selesai tidak berlaku lagi.
function voidChecks(plate, why, notice) {
  db.trips.filter((t) => t.v === plate && t.stage === 'Terjadwal').forEach((t) => {
    if (t.pre) t.voided = { check: checkOf(t).id, at: nowTime(), why };
    Object.assign(t, { pre: false, preAt: null, check: null, checkOpt: null, notice: { at: nowTime(), text: notice } });
  });
}
function reportFatal(o, part, by) {
  addLog(o, by + '. Mobil diblokir otomatis');
  voidChecks(o.v, 'mobil rusak setelah cek dikirim (' + part + ')', 'Jangan memakai ' + o.v + ' karena rusak. Tunggu arahan Manager.');
  db.alerts.unshift({ id: nextId(db.alerts, 'AL-', 2), level: 'Kritis', kind: 'damage', v: o.v, order: o.id, title: 'Kerusakan kritis: ' + part, detail: by + ' · mobil diblokir otomatis', state: 'Aktif' });
}
// Peringatan selesai setelah semua penugasan terdampak diputuskan dan laporan diteruskan ke Admin.
function syncDamageAlerts() {
  damageAlerts().forEach((a) => {
    const o = db.orders.find((x) => x.id === a.order);
    if (!o || REPAIR_HISTORY.includes(o.status) || (o.status !== 'report' && !affectedTrips(o).length)) resolveAlert(a, o ? 'Penugasan terdampak diputuskan, perbaikan ' + o.id : 'Laporan tidak ada lagi');
  });
}
function decide(t, plate, text, keep) {
  const o = fatalOrder(plate);
  if (!o) return;
  (o.decisions = o.decisions || []).push({ trip: t.id, text, keep: !!keep, at: nowTime() });
  addLog(o, 'Manager: ' + t.id + ' ' + text);
}
const voidedNote = (t) => (t.voided ? note(`${icon('rotate-ccw', 'size-3.5 inline -mt-0.5 mr-1')}<b>Cek ${t.voided.check} tidak berlaku lagi</b> sejak pukul ${t.voided.at}: ${esc(t.voided.why)}. Driver perlu mengirim cek baru.`, 'y') : '');
const impactLink = (plate) => { const o = fatalOrder(plate); return o ? btn('Tangani kerusakan', `openImpact('${o.id}')`, 'primary', { icon: 'arrow-right' }) : ''; };


// Foto dari Driver ditampilkan; bila belum ada, Manager wajib mengunggahnya sebelum mengirim perbaikan.
function proofBox(o, send) {
  const who = o.proof ? esc(o.proof.by) + ' · ' + o.proof.trip + ' · pukul ' + o.proof.at : esc(o.source);
  const shot = `<figure><div class="h-32 rounded-lg border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('damage')}')"></div><figcaption class="mt-1.5 text-[11.5px] text-[#52607a]">${who}</figcaption></figure>`;
  const zone = !send ? '' : o.photos ? `<div id="zone-extra">${uploadZone('extra')}</div>` : `<div id="zone-damage">${uploadZone('damage')}</div>`;
  return `<div><p class="text-[13px] font-bold text-[#111827] mb-2">Bukti kerusakan</p>
    ${o.photos ? '' : '<div class="mb-3">' + note('Driver belum melampirkan foto. Unggah foto kerusakan sebelum mengirim perbaikan.', 'y') + '</div>'}
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${o.photos ? `<div><p class="text-xs font-semibold text-[#374151] mb-1.5">Foto dari laporan (${o.photos})</p>${shot}</div>` : ''}${zone}</div>
    ${o.lastOk ? `<p class="mt-2 text-[12px] font-semibold text-amber-700">Terakhir ditandai baik: ${esc(o.lastOk)}</p>` : ''}</div>`;
}
// Mobil rusak yang belum selesai ditangani; yang penugasannya paling dekat didahulukan.
const openDamage = () => damageAlerts().map((a) => db.orders.find((o) => o.id === a.order))
  .sort((a, b) => { const k = (o) => { const t = affectedTrips(o)[0]; return t ? t.date + t.start : '9'; }; return k(a).localeCompare(k(b)); });
// Pilihan pengganti untuk semua penugasan satu mobil. taken mencegah mobil yang sama disarankan dua kali.
function impactRows(o, taken, ready) {
  return affectedTrips(o).map((t) => {
    const vs = replaceVehicles(t, taken), head = `<p class="text-[13px] font-bold text-[#111827]">${esc(tripTitle(t))}</p>
      <p class="text-[12px] text-[#52607a]">${t.date === TODAY ? 'Hari ini' : short(t.date)} · ${tripTime(t)} · ${t.id} · Driver semula: ${esc(D(t.d).name)}</p>`;
    if (!vs.length) return { ok: false, html: `<div class="rounded-lg border border-rose-200 p-3.5">${head}<p class="mt-2 text-[12.5px] text-rose-700">Tidak ada mobil kosong pada jadwal ini, jadi penugasannya tetap tertahan. Undur atau batalkan lewat detail penugasan.</p><div class="mt-2.5">${btn('Buka penugasan', `openTrip('${t.id}')`)}</div></div>` };
    const plate = vs[0].plate, d = replaceDriver(t, plate, taken), k = replaceKernet(t, plate, d);
    taken.push({ ...t, v: plate, d, kernet: k });
    return { ok: true, html: `<div data-impact="${t.id}" class="rounded-lg border border-[#e4e8f0] p-3.5">${head}${swapCard(t, plate, d, k, ready)}</div>` };
  });
}
function openImpact(orderId) {
  const o = db.orders.find((x) => x.id === orderId), send = o.status === 'report', rows = impactRows(o, [], true);
  ui.up = { damage: '', extra: '' };
  const swap = rows.some((r) => r.ok), label = swap && send ? 'Ganti &amp; Kirim Perbaikan' : swap ? 'Ganti Mobil' : 'Kirim Perbaikan';
  const body = `${info('Kerusakan', esc(o.issue) + `<p class="mt-0.5 text-[12px] font-normal text-[#52607a]">${esc(o.source)} · mobil sudah diblokir otomatis</p>`)}
    ${rows.length ? `<div><p class="text-[13px] font-bold text-[#111827] mb-2">Ganti mobil untuk penugasan ini</p><div class="space-y-2">${rows.map((r) => r.html).join('')}</div></div>` : '<p class="text-[12.5px] text-[#52607a]">Tidak ada penugasan yang perlu diganti mobilnya.</p>'}
    ${send ? '' : `<p class="flex flex-wrap items-center gap-2 text-[12.5px] text-[#374151]">Perbaikan ${o.id} ${badge(...REPAIR[o.status])}</p>`}
    ${proofBox(o, send)}
    <div id="impact-error"></div>`;
  const more = openDamage().length > 1;
  modal(o.v + ' rusak', o.id + ' · ' + V(o.v).model, body, (more ? btn('Lihat semua mobil rusak', 'openImpactAll()', 'plain', { icon: 'list' }) : '') + btn('Tutup', 'closeModal()') + (swap || send ? btn(label, `saveImpact('${o.id}')`, 'primary', { icon: send ? 'send' : 'repeat' }) : ''), true);
}
// Semua mobil rusak dalam satu layar, pengganti sudah disarankan untuk masing-masing.
function openImpactAll(done, errors) {
  const list = openDamage(), taken = [];
  if (!list.length) return closeModal();
  if (list.length === 1 && !done) return openImpact(list[0].id);
  ui.up = { damage: '', extra: '' };
  let ready = 0, stuck = 0;
  const cards = list.map((o) => {
    const send = o.status === 'report', rows = impactRows(o, taken), noPhoto = send && !o.photos, error = (errors || {})[o.id];
    const todo = !noPhoto && (send || rows.some((r) => r.ok));
    if (todo) ready += 1;
    stuck += rows.filter((r) => !r.ok).length;
    return `<section class="rounded-xl border ${noPhoto || error ? 'border-amber-300' : 'border-[#e4e8f0]'} overflow-hidden">
      <header class="flex items-center gap-3 bg-[#f8f9fc] px-3.5 py-2.5 border-b border-[#e4e8f0]">
        ${o.photos ? `<span role="img" aria-label="Foto kerusakan ${o.v}" class="h-10 w-14 shrink-0 rounded-md border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('damage')}')"></span>` : ''}
        <div class="flex-1 min-w-0"><p class="font-mono text-[13px] font-bold text-[#111827]">${o.v}</p><p class="text-[12px] text-[#52607a] truncate" title="${esc(o.issue)}">${esc(o.issue)}${o.proof ? ' · ' + esc(o.proof.by) + ' ' + o.proof.at : ''}</p></div>
        ${send ? '' : badge('Perbaikan terkirim', 'g')}${btn('Rincian', `openImpact('${o.id}')`)}
      </header>
      <div class="p-3 space-y-2">
        ${error ? note(error.map(esc).join('<br>'), 'r') : ''}
        ${noPhoto ? note('Belum ada foto kerusakan, jadi belum bisa diproses. Buka <b>Rincian</b> untuk mengunggahnya.', 'y') : ''}
        ${rows.map((r) => r.html).join('') || '<p class="px-1 text-[12.5px] text-[#52607a]">Tidak ada penugasan terdampak. Perbaikannya saja yang dikirim.</p>'}
      </div>
    </section>`;
  });
  const lines = [done ? `<b>${done} mobil selesai ditangani.</b> Yang di bawah ini masih perlu perhatian.` : 'Mobil pengganti sudah disarankan, mulai dari yang berangkat paling awal. Drivernya tetap, dan bisa diganti kalau perlu.',
    stuck ? `${stuck} penugasan belum mendapat mobil karena tidak ada yang kosong.` : ''].filter(Boolean);
  modal(list.length + ' mobil rusak', 'Diblokir otomatis sejak dilaporkan Driver', `${note(lines.join(' '), done ? 'g' : 'b')}<div class="space-y-3">${cards.join('')}</div>`,
    btn('Tutup', 'closeModal()') + (ready ? btn('Ganti &amp; Kirim Semua (' + ready + ')', 'saveImpactAll()', 'primary', { icon: 'send' }) : ''), true);
}
const impactField = (id, f) => document.querySelector(`[data-impact="${id}"] [data-f="${f}"]`);
function impactPick(id) {
  const t = T(id), plate = impactField(id, 'v').value, now = impactField(id, 'd');
  // Driver yang dipilih sendiri oleh Manager dipertahankan selama masih bisa membawa mobil ini.
  if (now.dataset.manual && swapDriverOption(t, plate, now.value).off) now.dataset.manual = '';
  const d = now.dataset.manual ? now.value : replaceDriver(t, plate);
  now.value = d;
  impactField(id, 'k').innerHTML = kernetOptions(plate, d, replaceKernet(t, plate, d));
  swapDraw(id);
}
// Menandai mobil atau orang yang dipilih dua kali pada jam yang bentrok.
function impactCheck() {
  const rows = [...document.querySelectorAll('[data-impact]')].map((el) => {
    const id = el.dataset.impact, v = impactField(id, 'v').value;
    return { ...T(id), id, v, people: [impactField(id, 'd').value, needsKernet(v) ? impactField(id, 'k').value : ''].filter(Boolean) };
  });
  rows.forEach((a) => {
    const others = rows.filter((b) => b.id !== a.id && overlap(a, b));
    const car = others.find((b) => b.v === a.v), who = others.find((b) => b.people.some((p) => a.people.includes(p)));
    const text = car ? a.v + ' juga dipilih untuk ' + car.id + ' pada jam yang sama.' : who ? D(a.people.find((p) => who.people.includes(p))).name + ' juga dipilih untuk ' + who.id + ' pada jam yang sama.' : '';
    impactField(a.id, 'warn').textContent = text;
    impactField(a.id, 'warn').classList.toggle('hidden', !text);
  });
}
// Memproses satu mobil. Semua penggantiannya berhasil, atau tidak ada yang diubah.
function applyImpact(o) {
  if (o.status === 'report' && !o.photos && !ui.up.damage) return ['Unggah foto kerusakan dulu. Admin membutuhkannya untuk menyetujui perbaikan.'];
  const ids = affectedTrips(o).map((t) => t.id).filter((id) => impactField(id, 'v'));
  const trips = JSON.stringify(db.trips), decisions = JSON.stringify(o.decisions || []), log = JSON.stringify(o.log || []), problems = [];
  ids.forEach((id) => applyReplace(T(id), { v: impactField(id, 'v').value, d: impactField(id, 'd').value, kernet: impactField(id, 'k').value }, 'Mobil ' + o.v + ' rusak').forEach((p) => problems.push(id + ': ' + p)));
  if (problems.length) {
    db.trips = JSON.parse(trips); o.decisions = JSON.parse(decisions); o.log = JSON.parse(log);
    return problems;
  }
  if (o.status === 'report') {
    Object.assign(o, { status: 'review', date: TODAY, note: '', photos: (o.photos || 0) + (ui.up.damage ? 1 : 0) + (ui.up.extra ? 1 : 0) });
    addLog(o, 'Manager: mengirim perbaikan ke Admin dengan ' + o.photos + ' foto');
  }
  return [];
}
function saveImpact(orderId) {
  const o = db.orders.find((x) => x.id === orderId), send = o.status === 'report', ids = [...document.querySelectorAll('[data-impact]')].map((el) => el.dataset.impact);
  const problems = applyImpact(o);
  if (problems.length) return ($('impact-error').innerHTML = note(problems.map(esc).join('<br>'), 'r'));
  commit([ids.length ? ids.map((id) => id + ' memakai ' + T(id).v).join(', ') : '', send ? 'perbaikan ' + o.id + ' dikirim ke Admin' : ''].filter(Boolean).join(' dan ').replace(/^p/, 'P') + '.');
  // Masih ada mobil rusak lain: kembali ke daftarnya.
  if (openDamage().length) openImpactAll(1);
}
// Yang bermasalah dilewati dan ditampilkan lagi beserta alasannya; yang lain tetap diproses.
function saveImpactAll() {
  const errors = {}, list = openDamage().filter((o) => o.status !== 'report' || o.photos);
  list.forEach((o) => { const p = applyImpact(o); if (p.length) errors[o.id] = p; });
  save(); render();
  const left = openDamage(), done = list.filter((o) => !left.includes(o)).length;
  if (!left.length) { closeModal(); return toast(done + ' mobil selesai ditangani dan dikirim ke Admin.'); }
  openImpactAll(done, errors);
}

// Undur dan batalkan tersedia di detail penugasan yang mobilnya rusak.
function openPostpone(id) {
  const t = T(id), next = addDays(t.date < TODAY ? TODAY : t.date, 1), back = addDays(next, tripDays(t) - 1);
  modal('Undur Jadwal ' + id, D(t.d).name + ' · ' + tripTitle(t), `<div class="grid grid-cols-2 gap-4">
      ${field('Tanggal berangkat *', `<input id="pp-date" type="date" min="${TODAY}" value="${next}" class="${FIELD}">`)}${field('Jam berangkat *', `<input id="pp-start" type="time" value="${t.start}" class="${FIELD}">`)}
      ${field('Tanggal kembali *', `<input id="pp-back" type="date" min="${TODAY}" value="${back}" class="${FIELD}">`)}${field('Jam kembali *', `<input id="pp-end" type="time" value="${t.end}" class="${FIELD}">`)}
    </div>${field('Alasan *', `<textarea id="pp-why" rows="2" class="${FIELD} h-auto py-2">${esc('Mobil ' + t.v + ' rusak, menunggu perbaikan')}</textarea>`)}
    ${note('Penugasan tetap memakai <b>' + t.v + '</b>. Kalau sampai waktunya mobil belum selesai diperbaiki, penugasan ini tetap tertahan.', 'y')}<div id="pp-error"></div>`,
    btn('Kembali', `openTrip('${id}')`) + btn('Simpan Jadwal Baru', `savePostpone('${id}')`, 'primary', { icon: 'calendar-clock' }));
}
function savePostpone(id) {
  const t = T(id), why = $('pp-why').value.trim(), next = { ...t, date: $('pp-date').value, start: $('pp-start').value, endDate: $('pp-back').value, end: $('pp-end').value };
  // Mobilnya memang sedang diblokir; bentrok jadwal dan kondisi Driver tetap diperiksa.
  const problems = assignProblems(next, id).filter((p) => !/diblokir/.test(p));
  if (next.date + next.start <= t.date + t.start) problems.push('Jadwal baru harus lebih lambat dari jadwal lama.');
  if (!why) problems.push('Isi alasan.');
  if (problems.length) return ($('pp-error').innerHTML = note(problems.map(esc).join('<br>'), 'r'));
  const from = tripDays(t) > 1 ? tripTime(t) : short(t.date) + ' ' + tripTime(t), to = (next.date === TODAY ? 'hari ini' : short(next.date)) + ' ' + next.start;
  Object.assign(t, { date: next.date, start: next.start, endDate: next.endDate, end: next.end, moved: { from, why }, notice: { at: nowTime(), text: 'Jadwal diundur ke ' + to + '.' } });
  decide(t, t.v, 'diundur ke ' + to, true);
  commit(id + ' diundur. ' + D(t.d).name + ' diberi tahu.');
}
function openCancel(id) {
  const t = T(id);
  modal('Batalkan Penugasan ' + id, D(t.d).name + ' · ' + tripTitle(t), field('Alasan *', `<textarea id="cc-why" rows="3" class="${FIELD} h-auto py-2">${esc('Mobil ' + t.v + ' rusak dan tidak ada pengganti')}</textarea>`) + '<div id="cc-error"></div>',
    btn('Kembali', `openTrip('${id}')`) + btn('Batalkan Penugasan', `saveCancel('${id}')`, 'danger', { icon: 'x' }));
}
function saveCancel(id) {
  const t = T(id), why = $('cc-why').value.trim();
  if (!why) return ($('cc-error').innerHTML = note('Isi alasan pembatalan.', 'r'));
  Object.assign(t, { stage: 'Dibatalkan', cancelled: { at: nowTime(), why }, notice: { at: nowTime(), text: 'Penugasan dibatalkan.' } });
  decide(t, t.v, 'dibatalkan: ' + why);
  commit(id + ' dibatalkan. ' + D(t.d).name + ' diberi tahu.');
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
  return `<div class="divide-y divide-[#f1f3f9]">${list.map((a) => `<div class="${stacked ? 'px-3 py-3 flex flex-col' : 'px-4 sm:px-5 py-3.5 flex flex-col 2xl:flex-row 2xl:items-center'} justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2">${badge(a.level)}<p class="text-[13px] font-bold text-[#111827]">${a.v ? `<span class="font-mono">${a.v}</span> · ` : ''}${esc(a.title)}</p></div><p class="text-[12px] text-[#9aa3bf] mt-1">${esc(a.detail)}</p>${a.response ? `<p class="text-[12px] text-blue-700 mt-1">Respons: ${esc(a.response)}</p>` : ''}</div><div class="flex flex-wrap gap-2 shrink-0">${a.state === 'Aktif' ? (a.kind === 'service' ? btn('Catat Servis Selesai', `openFinishService('${a.svc}')`, 'primary', { icon: 'wrench' }) : a.kind === 'driving' ? remindButton(a) : a.kind === 'damage' ? btn('Tangani', `openImpact('${a.order}')`, 'primary', { icon: 'arrow-right' }) : a.v ? btn('Laporan Perbaikan', `toWorkshop('${a.id}')`, 'primary', { icon: 'wrench' }) + btn('Ganti Unit', `replaceFromAlert('${a.id}')`, 'plain', { icon: 'repeat' }) : '') + (a.kind === 'damage' ? '' : btn('Catat Respons', `openResponse('${a.id}')`)) : badge('Ditindaklanjuti')}</div></div>`).join('') || '<p class="py-10 text-center text-sm text-[#9aa3bf]">Tidak ada peringatan.</p>'}</div>`;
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
        <span class="flex items-center gap-1.5 mt-0.5 text-[11.5px] text-[#52607a]">${driverAvatar(D(t.d), 'xs')}<span>${t.v} · ${esc(D(t.d).name)}${t.loan ? ' (Driver lain)' : ''}${t.date < TODAY ? ' · terlewat sejak ' + short(t.date) : ''}</span></span>
        ${flags ? `<span class="flex items-start gap-1.5 mt-1 text-[11.5px] font-semibold leading-snug text-rose-700">${icon('shield-alert', 'size-3.5 shrink-0 mt-px')}<span>${flags} tanda kecurigaan pada cek Driver</span></span>` : ''}
      </span>
    </button>
    <div class="shrink-0 pl-16 sm:pl-0">${st.action}</div>
  </li>`;
}
// Kartu di Dashboard hanya memuat beberapa baris; sisanya lewat tautan di kaki kartu.
const DASH_ROWS = 3;
function depPanel() {
  const ready = readyDepartures(), all = todayDepartures();
  const blocked = all.filter(([, s]) => s.tone === 'r').length, waiting = all.filter(([, s]) => s.label === 'Menunggu cek Driver').length;
  const body = ready.length
    ? `<ul class="divide-y divide-[#f1f3f9]">${ready.slice(0, DASH_ROWS).map(([t, st]) => depRow(t, st)).join('')}</ul>`
    : `<div class="py-10 text-center">${icon('circle-check', 'size-7 mx-auto text-emerald-500')}<p class="mt-2 text-[13px] font-bold text-[#1a1f36]">Belum ada yang siap diberangkatkan</p><p class="mt-0.5 text-[12px] text-[#9aa3bf]">Penugasan muncul di sini setelah Driver mengirim cek dan semua syarat terpenuhi.</p></div>`;
  const other = [ready.length > DASH_ROWS && `<b class="text-[#4b5675]">${ready.length - DASH_ROWS}</b> siap lainnya`, blocked && `<b class="text-rose-700">${blocked}</b> tertahan`, waiting && `<b class="text-[#4b5675]">${waiting}</b> menunggu cek Driver`].filter(Boolean).join(' · ');
  const footer = `<a href="#penugasan/hari-ini" class="flex flex-wrap items-center justify-center gap-x-1.5 px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] text-[12px] text-[#9aa3bf] hover:bg-[#f1f3f9]">${other ? other + ' ·' : ''}<span class="inline-flex items-center gap-1 font-semibold text-[#2563eb]">Lihat semua penugasan hari ini ${icon('arrow-right', 'size-3.5')}</span></a>`;
  return card('Siap Diberangkatkan (' + ready.length + ')', `<div class="flex-1">${body}</div>` + footer, { cls: 'h-full flex flex-col', sub: 'Hari ini · buka Detail untuk menolak, mengganti, atau memberangkatkan' });
}

// Kerusakan yang dilaporkan Driver saat pengembalian dan belum diteruskan ke Admin.
// Temuan dari cek sebelum berangkat sudah terlihat di Detail Keberangkatan dan tetap masuk ke Perbaikan.
function reportPanel() {
  const list = db.orders.filter((o) => o.status === 'report' && /pasca-trip/i.test(o.source)).sort((a, b) => isFatal(b) - isFatal(a));
  const rows = list.slice(0, DASH_ROWS).map((o) => `<li class="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5">
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2">${o.priority === 'Kritis' ? badge('Kritis') : ''}<p class="text-[13px] font-bold text-[#111827]"><span class="font-mono">${o.v}</span> · ${esc(o.issue)}</p></div>
        <p class="text-[12px] text-[#9aa3bf] mt-1">${esc(o.source)}</p>
        ${o.lastOk ? `<p class="text-[11.5px] font-semibold text-amber-700 mt-0.5">Terakhir ditandai baik: ${esc(o.lastOk)}</p>` : ''}
      </div>
      ${isFatal(o) ? btn('Tangani', `openImpact('${o.id}')`, 'primary', { icon: 'arrow-right' }) : btn('Teruskan ke Admin', `openRepair('${o.id}')`, 'primary', { icon: 'send' })}
    </li>`).join('');
  return card('Temuan Pasca-Trip (' + list.length + ')', `<div class="flex-1">${rows ? `<ul class="divide-y divide-[#f1f3f9]">${rows}</ul>` : emptyList('Tidak ada temuan baru dari pengembalian.')}</div>` + (list.length > DASH_ROWS ? `<a href="#perawatan/perbaikan" class="flex items-center justify-center gap-1 px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] text-[12px] font-semibold text-[#2563eb] hover:bg-[#f1f3f9]">Lihat semua temuan (${list.length}) ${icon('arrow-right', 'size-3.5')}</a>` : cardFooter('wrench', 'Kerusakan <b class="text-[#4b5675]">Kritis</b> langsung memblokir mobil, lainnya Siap dengan Catatan')),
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
          <span class="flex items-center gap-1.5 mt-0.5 text-[12px] text-[#4b5675]">${driverAvatar(d, 'xs')}<span class="truncate">${esc(d.name)}</span></span>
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
// Kaki kartu (bila ada) mengurangi tinggi daftar, jadi ukuran kedua tab tetap sama.
function fleetCard(title, sub, rows, onsearch, footer) {
  const tools = `<div class="px-3 py-2.5 border-b border-[#e4e8f0]">
      <label class="relative block">${icon('search', 'size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.fleetQ || '')}" oninput="ui.fleetQ=this.value;${onsearch}" placeholder="Cari plat, Driver, atau tujuan" aria-label="Cari armada" class="w-full h-8 pl-8 pr-2.5 text-[12.5px] border border-[#e4e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"></label>
    </div>`;
  // Tinggi daftar disamakan dengan kartu peta di sebelahnya.
  return card(title, tools + `<ul id="fleet-list" class="divide-y divide-[#f1f3f9] overflow-y-auto ${footer ? 'h-[351px] lg:h-[571px]' : 'h-[400px] lg:h-[620px]'}">${rows}</ul>${footer ? `<div class="h-[49px] border-t border-[#e4e8f0] bg-[#f8f9fc] px-3 py-[7px] [&>button]:w-full">${footer}</div>` : ''}`, { cls: 'h-full', sub });
}
const fleetPanel = () => fleetCard('Armada di Peta (' + onRoad().length + ')', 'Klik unit untuk lokasinya', fleetRows(fleetUnits()), 'refreshFleet()');
// Memperbesar peta ke unit dan membuka keterangannya.
function focusTrip(id) {
  const m = pinByTrip[id];
  if (!map || !m) return;
  map.setView(m.getLatLng(), 14, { animate: false }); // tanpa animasi, supaya popup digeser agar tampil utuh
  m.openPopup();
}
// ─── Tab Live Maps / Jadwal Kendaraan ───
// Kedua tab memakai susunan dan ukuran yang sama: peta atau kalender di kiri, daftar kendaraan di kanan.
// Klik tanggal untuk melihat; penugasan baru dibuat lewat tombol di daftar kendaraan.
const DASH_HEIGHT = 'h-[440px] lg:h-[640px]';
function dashTabs() {
  return `<div role="tablist" aria-label="Tampilan armada" class="inline-flex max-w-full overflow-x-auto p-1 rounded-lg bg-white border border-[#e4e8f0] mb-4">${[['peta', 'Live Maps', 'map'], ['kalender', 'Jadwal Kendaraan', 'calendar-days']].map(([key, label, ic]) => `<button type="button" role="tab" aria-selected="${key === ui.dashView}" onclick="setDashView('${key}')" class="flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold whitespace-nowrap ${key === ui.dashView ? 'bg-[#222845] text-white' : 'text-[#52607a] hover:bg-[#f5f7fb]'}">${icon(ic)}${label}</button>`).join('')}</div>`;
}
function setDashView(view) { ui.dashView = view; ui.fleetQ = ''; render(); }
function dashMove(n) { const d = day(ui.dashMonth); d.setMonth(d.getMonth() + n, 1); ui.dashMonth = iso(d); render(); }
function dashToday() { ui.dashMonth = ui.dashDate = TODAY; render(); }
// Hanya menandai ulang sel dan menggambar ulang daftar di kanan.
function dashPick(date) {
  ui.dashDate = date;
  $('dash-manage').href = '#penugasan/' + date;
  document.querySelectorAll('[data-dash-day]').forEach((cell) => SELECTED.forEach((c) => cell.classList.toggle(c, cell.dataset.dashDay === date)));
  $('dash-fleet').innerHTML = dashFleetPanel();
  icons();
}
function dashCalendar() {
  const ref = day(ui.dashMonth), begin = weekStart(iso(new Date(ref.getFullYear(), ref.getMonth(), 1, 12))), events = calEvents();
  const risky = (e) => tripRisky(T(e.ref));
  const chip = (e) => {
    const risk = risky(e);
    return `<span title="${esc(tripTime(T(e.ref)) + ' ' + e.title + ' · ' + e.v)}" class="block truncate rounded border-l-2 px-1 mt-0.5 text-[10px] font-semibold leading-4 ${risk ? 'bg-rose-50 border-rose-500 text-rose-800' : 'bg-blue-50 border-blue-500 text-blue-800'}">${risk ? '⚠ ' : ''}${e.day && e.start === '00:00' ? '' : e.start + ' '}${e.v}</span>`;
  };
  const cells = Array.from({ length: 42 }, (_, i) => addDays(begin, i)).map((d) => {
    const es = events.filter((e) => e.date === d).sort((a, b) => risky(b) - risky(a)), dim = day(d).getMonth() !== ref.getMonth();
    return `<div data-dash-day="${d}" tabindex="0" role="button" aria-label="${fmtDate(d)}, ${es.length} penugasan" onclick="dashPick('${d}')" onkeydown="if(event.key==='Enter')dashPick('${d}')" class="min-w-0 overflow-hidden px-1 pt-1 border-b border-r border-[#e4e8f0] cursor-pointer hover:bg-blue-50/40 focus:outline-none focus-visible:bg-blue-50 ${d === TODAY ? 'bg-blue-50/60' : dim ? 'bg-[#f8f9fc]' : ''} ${d === ui.dashDate ? SELECTED.join(' ') : ''}">
        <div class="flex items-center justify-between gap-1 leading-4"><span class="px-1 rounded text-[11px] font-bold ${d === TODAY ? 'bg-[#2563eb] text-white' : dim ? 'text-[#b4bccf]' : 'text-[#374151]'}">${day(d).getDate()}</span>${[[2, 'lg:hidden'], [4, 'hidden lg:inline']].map(([max, cls]) => (es.length > max ? `<span class="${cls} text-[10px] font-bold ${es.slice(max).some(risky) ? 'text-rose-700' : 'text-[#2563eb]'}" title="${es.length - max} penugasan lain${es.slice(max).some(risky) ? ', ada masalah safety' : ''}">${es.slice(max).some(risky) ? '⚠ ' : ''}+${es.length - max}</span>` : '')).join('')}</div>
        <div class="${dim ? 'opacity-55' : ''}">${es.slice(0, 4).map((e, i) => `<div class="${i > 1 ? 'hidden lg:block' : ''}">${chip(e)}</div>`).join('')}</div>
      </div>`;
  }).join('');
  const names = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => `<div class="flex items-center justify-center text-[11px] font-bold text-[#52607a] bg-[#f8f9fc] border-b border-r border-[#e4e8f0]">${x}</div>`).join('');
  const legend = [['bg-blue-500', 'Penugasan'], ['bg-rose-500', 'Masalah safety']].map(([c, l]) => `<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm ${c}"></span>${l}</span>`).join('');
  return card('Jadwal Kendaraan · ' + ref.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
    `<div class="overflow-x-auto overflow-y-hidden select-none ${DASH_HEIGHT}"><div class="grid grid-cols-7 h-full min-w-[560px]" style="grid-template-rows:28px repeat(6,minmax(0,1fr))">${names}${cells}</div></div><div class="px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] flex items-center gap-x-4 overflow-x-auto whitespace-nowrap text-[11.5px] text-[#52607a]">${legend}<a id="dash-manage" href="#penugasan/${ui.dashDate}" class="ml-auto inline-flex items-center gap-1 font-semibold text-[#2563eb] hover:underline" aria-label="Kelola di Penugasan"><span>Kelola<span class="hidden sm:inline"> di Penugasan</span></span>${icon('arrow-right', 'size-3.5')}</a></div>`,
    { cls: 'lg:col-span-2 xl:col-span-3', sub: 'Klik tanggal untuk melihat kendaraannya', actions: btn('‹', 'dashMove(-1)', 'plain', { title: 'Bulan sebelumnya' }) + btn('Hari Ini', 'dashToday()') + btn('›', 'dashMove(1)', 'plain', { title: 'Bulan berikutnya' }) });
}
// Kendaraan yang punya penugasan di tanggal terpilih, satu kendaraan satu baris.
function dashFleetRows() {
  const q = (ui.fleetQ || '').trim().toLowerCase();
  const trips = db.trips.filter((t) => t.stage !== 'Dibatalkan' && activeOn(t, ui.dashDate)).sort(riskFirst);
  const shown = trips.filter((t) => !q || [t.v, D(t.d).name, tripSearch(t)].join(' ').toLowerCase().includes(q));
  return [...new Set(shown.map((t) => t.v))].map((plate) => `<li class="px-4 py-3">
      <div class="flex items-center gap-3">${vehicleImage(V(plate), true)}<div class="min-w-0"><p class="font-mono text-[12.5px] font-bold text-[#111827] whitespace-nowrap">${plate}</p><p class="text-[11px] text-[#9aa3bf] truncate">${esc(V(plate).model)}</p></div></div>
      ${shown.filter((t) => t.v === plate).map((t) => { const st = tripLabel(t); return `<button type="button" onclick="openTrip('${t.id}')" title="Lihat penugasan" class="block w-full mt-2 rounded-lg border border-[#e4e8f0] px-2.5 py-2 text-left hover:bg-[#f8f9fc]">
        <span class="block font-mono text-[11px] font-semibold text-[#2563eb]">${tripTime(t)}</span>
        <span class="block text-[12px] font-semibold text-[#111827] truncate">${esc(tripTitle(t))}</span>
        <span class="flex items-center gap-1.5 mt-1 text-[11.5px] text-[#4b5675]">${driverAvatar(D(t.d), 'xs')}<span class="truncate">${esc(D(t.d).name)}</span></span>
        <span class="block mt-1 text-[11px] font-semibold leading-snug ${{ r: 'text-rose-700', y: 'text-amber-700', g: 'text-emerald-700', b: 'text-blue-700' }[st.tone] || 'text-[#52607a]'}">${esc(st.label)}</span>
      </button>`; }).join('')}
    </li>`).join('') || `<li class="px-4 py-10 text-center text-[12.5px] text-[#9aa3bf]">${q ? 'Tidak ada kendaraan yang cocok.' : 'Tidak ada kendaraan yang bertugas di tanggal ini.'}</li>`;
}
function dashFleetPanel() {
  const count = new Set(db.trips.filter((t) => t.stage !== 'Dibatalkan' && activeOn(t, ui.dashDate)).map((t) => t.v)).size;
  return fleetCard('Kendaraan (' + count + ')', fmtDate(ui.dashDate, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }), dashFleetRows(), "$('fleet-list').innerHTML=dashFleetRows();icons()",
    btn('Tambah Penugasan', `newOnDate('${ui.dashDate}')`, 'primary', { icon: 'plus', disabled: ui.dashDate < TODAY, title: ui.dashDate < TODAY ? 'Tanggal sudah lewat' : 'Buat penugasan di tanggal ini' }));
}
// ─── Kartu Mobil Bisa Ditugaskan dan Mobil Perlu Diganti ───
// Bisa ditugaskan: tidak diblokir dan tidak punya penugasan lagi hari ini.
const freeVehicles = () => poolVehicles().filter((v) => !isBlocked(v) && !db.trips.some((t) => t.v === v.plate && OPEN.includes(t.stage) && activeOn(t, TODAY)))
  .sort((a, b) => V_STATUS.indexOf(a.status) - V_STATUS.indexOf(b.status) || a.plate.localeCompare(b.plate));
// Perlu diganti: rusak kritis dari laporan pasca-trip dan masih dipakai penugasan yang belum diputuskan.
const replaceOrders = () => db.orders.filter((o) => isFatal(o) && /pasca-trip/i.test(o.source) && affectedTrips(o).length);
function freeCard() {
  return statCard('Mobil Bisa Ditugaskan', freeVehicles().length, 'unit', 'Kosong dan tidak diblokir hari ini', 'truck', '#16a34a', '#kesiapan/mobil/bisa-ditugaskan');
}
function replaceCard() {
  const list = replaceOrders(), trips = list.reduce((n, o) => n + affectedTrips(o).length, 0);
  return statCard('Mobil Perlu Diganti', list.length ? `<span class="text-[#dc2626]">${list.length}</span>` : 0, 'unit', trips ? `<b class="text-[#dc2626]">${trips}</b> penugasan terdampak` : 'Tidak ada kerusakan kritis', 'repeat', '#ea580c', '#kesiapan/mobil/perlu-diganti');
}
function pageDashboard() {
  const dispatch = readyDepartures(), todayAll = todayDepartures();
  const blocked = poolVehicles().filter((v) => isBlocked(v));
  const active = db.trips.filter((t) => t.stage === 'Berjalan');
  const returningTrips = db.trips.filter((t) => t.stage === 'Menunggu Pengembalian');
  const alerts = activeAlerts();

  const unitRows = [...active, ...returningTrips].map((t) => [t, unitAttention(t)]).sort((a, b) => b[1].level - a[1].level);
  const attention = unitRows.filter(([t, at]) => t.stage === 'Berjalan' && at.level).length;

  return `<div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5.5">
      <div><h1 class="text-xl sm:text-2xl font-bold text-[#111827]">Dashboard Operasional</h1><p class="text-xs sm:text-sm text-gray-500 mt-1">Pemantauan operasional dan prioritas keselamatan · ${fmtDate(TODAY)}</p></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
      ${statCard('Siap Diberangkatkan', dispatch.length, 'penugasan', `<b class="text-[#dc2626]">${todayAll.filter(([, x]) => x.tone === 'r').length}</b> tertahan · ${todayAll.filter(([, x]) => x.label === 'Menunggu cek Driver').length} menunggu cek`, 'send', '#7c3aed', '#dashboard/berangkat')}
      ${statCard('Mobil Tidak Siap Jalan', blocked.length, 'unit', '<b class="text-[#dc2626]">Diblokir</b> dari penugasan', 'shield-alert', '#dc2626', '#kesiapan/mobil/no')}
      ${freeCard()}
      ${replaceCard()}
    </div>
    ${dashTabs()}
    <div class="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-4">
      ${ui.dashView === 'kalender' ? dashCalendar() : card('Live Maps', `<div id="fleet-map" class="w-full z-0 ${DASH_HEIGHT}"></div>` + `<div class="px-5 py-2.5 border-t border-[#e4e8f0] bg-[#f8f9fc] flex items-center gap-x-4 overflow-x-auto whitespace-nowrap text-[11.5px] text-[#52607a]">${ATTN.map(([label, color]) => `<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-full" style="background:${color}"></span>${label}</span>`).join('')}<span class="hidden xl:inline ml-auto text-[#9aa3bf]">Posisi simulasi</span></div>`, { cls: 'lg:col-span-2 xl:col-span-3', sub: 'Posisi kendaraan yang bertugas', actions: '<div class="flex items-center h-8.5">' + (attention ? `<button type="button" onclick="focusAttention()" class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-rose-200 bg-rose-50 text-[12px] font-bold text-rose-700 hover:bg-rose-100">${icon('triangle-alert', 'size-3.5')}${attention} unit perlu perhatian</button>` : active.length ? '<span class="text-[12px] font-semibold text-emerald-700">Semua unit normal</span>' : '<span class="text-[12px] text-[#52607a]">Belum ada unit di jalan</span>') + '</div>' })}
      <div id="dash-fleet" class="min-w-0">${ui.dashView === 'kalender' ? dashFleetPanel() : fleetPanel()}</div>
    </div>
    <!-- Dua kartu bawah dibuat sama tinggi; footer keduanya sejajar di bawah. -->
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div id="dispatch-panel" class="min-w-0 scroll-mt-[4.5rem]">${depPanel()}</div>
      <div class="min-w-0">${reportPanel()}</div>
    </div>`;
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
  // Animasi zoom dihentikan dulu, supaya tidak berlanjut pada peta yang sudah dihapus.
  if (map) { map.stop(); map._animatingZoom = false; map.remove(); map = null; }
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
    const issues = at.issues.map((i) => `<div style="margin-top:4px;font-weight:600;color:${i.level === 2 ? '#be123c' : '#b45309'}">⚠ ${esc(i.text)}</div>`).join('');
    const firstAlert = (at.issues.find((i) => i.alert) || {}).alert || '';
    const remind = at.level ? `<button onclick="openRemind('${t.id}','${firstAlert}')" style="flex:1;padding:7px 8px;border-radius:7px;background:#2563eb;color:#fff;font-weight:600">Ingatkan Driver</button>` : '';
    pinByTrip[t.id] = L.marker(t.pos, { icon: pin }).addTo(map).bindPopup(`<div style="width:250px;font-family:'Plus Jakarta Sans',sans-serif;font-size:12.5px;line-height:1.45;color:#52607a"><div style="display:flex;align-items:center;gap:10px">${driverAvatar(d, true)}<div style="min-width:0"><div style="font-weight:700;color:#111827">${esc(d.name)}</div><div>${t.v} · ${fmtH(d.hos)} tanpa henti</div></div></div><div style="margin-top:8px;font-weight:600;color:#111827">${esc(tripTitle(t))}</div>${issues}${deviceLine(t.v)}<div style="display:flex;gap:8px;margin-top:10px">${remind}<button onclick="openTrip('${t.id}')" style="flex:1;padding:7px 8px;border-radius:7px;border:1px solid #d0d6e8;color:#374151;font-weight:600">Lihat penugasan</button></div></div>`, { autoPanPadding: [16, 24] });
  });
}

// ═══════════ HALAMAN: PENUGASAN & JADWAL ═══════════
// Satu halaman: kalender di kiri, daftar jadwal di kanan.
const V_STATUS = ['SIAP JALAN', 'SIAP DENGAN CATATAN', 'TIDAK SIAP JALAN', 'TIDAK DAPAT DIPAKAI'];
// Status kendaraan menjawab "boleh dijadwalkan atau tidak". Cek Driver adalah syarat berangkat, bukan status kendaraan.
const isBlocked = (v) => ['TIDAK SIAP JALAN', 'TIDAK DAPAT DIPAKAI'].includes(v.status);
const STATUS_HINT = {
  'SIAP JALAN': 'Boleh dijadwalkan. Driver tetap cek sebelum berangkat.',
  'SIAP DENGAN CATATAN': 'Boleh dijadwalkan, ada masalah ringan.',
  'TIDAK SIAP JALAN': 'Belum boleh dijadwalkan sampai masalahnya selesai.',
  'TIDAK DAPAT DIPAKAI': 'Tidak bisa dijadwalkan lagi.',
};
// Pemakaian terpisah dari kesiapan: mobil bisa Siap dengan Catatan sekaligus sedang dipakai.
const usedBy = (plate) => db.trips.find((t) => t.v === plate && ONGOING.includes(t.stage));
const usedBadge = (plate) => (usedBy(plate) ? badge('SEDANG DIPAKAI', 'b') : '');
const usedText = (plate) => { const t = usedBy(plate); return t ? 'Dipakai ' + D(t.d).name + ' · ' + t.id + (t.stage === 'Berjalan' ? ' · perkiraan kembali ' + (endOf(t) === TODAY ? '' : short(endOf(t)) + ' ') + t.end : ' · menunggu pengembalian') : ''; };
const D_STATUS = ['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'TIDAK SIAP BERTUGAS', 'BELUM CEK KESIAPAN'];
const SHORT_STATUS = {
  'SIAP JALAN': 'Siap', 'SIAP DENGAN CATATAN': 'Ada catatan', 'TIDAK SIAP JALAN': 'Tidak siap', 'TIDAK DAPAT DIPAKAI': 'Tidak dapat dipakai',
  'SIAP BERTUGAS': 'Siap', 'SIAP DENGAN PEMANTAUAN': 'Dipantau', 'TIDAK SIAP BERTUGAS': 'Tidak siap', 'BELUM CEK KESIAPAN': 'Belum cek',
};
const DOT = { g: ['bg-emerald-500', 'text-emerald-700'], y: ['bg-amber-500', 'text-amber-700'], r: ['bg-rose-500', 'text-rose-700'], n: ['bg-slate-400', 'text-slate-600'] };

const activeAlerts = () => db.alerts.filter((a) => a.state === 'Aktif');
const relatedAlerts = (plate, driverId) => activeAlerts().filter((a) => (a.v && a.v === plate) || (a.d && a.d === driverId));
// Hal yang perlu diperhatikan pada penugasan yang belum selesai.
function tripIssues(t) {
  if (!OPEN.includes(t.stage)) return [];
  const v = V(t.v), d = D(t.d), blocked = isBlocked(v), off = t.date === TODAY && dStatus(d)[0] === 'TIDAK SIAP BERTUGAS';
  // Peringatan yang isinya sudah disebut pada alasan mobil diblokir tidak ditulis dua kali.
  const alerts = relatedAlerts(t.v, t.d).filter((a) => !(blocked && a.v === t.v && (a.kind === 'damage' || v.reason.toLowerCase().includes(a.title.toLowerCase()))));
  const out = alerts.map((a) => ({ tone: a.level === 'Kritis' ? 'r' : 'y', text: a.title }));
  if (blocked) out.push({ tone: 'r', text: 'Mobil tidak siap: ' + v.reason });
  if (d.exp < t.date) out.push({ tone: 'r', text: 'SIM driver tidak berlaku' });
  else if (off || (t.date === TODAY && !alerts.some((a) => a.d === t.d))) {
    const s = dStatus(d);
    if (s[0] !== 'SIAP BERTUGAS') out.push({ tone: s[0] === 'TIDAK SIAP BERTUGAS' ? 'r' : 'y', text: 'Driver: ' + s[1] });
  }
  return out;
}
// Bermasalah: ada temuan merah, atau penugasannya tertahan. Dipakai kalender Dashboard dan Penugasan.
const tripRisky = (t) => tripIssues(t).some((i) => i.tone === 'r') || (t.stage === 'Terjadwal' && tripLabel(t).tone === 'r');
const riskFirst = (a, b) => tripRisky(b) - tripRisky(a) || byTime(a, b);
const issueLines = (issues) => issues.map((i) => `<span class="flex items-start gap-1.5 mt-1 text-[11px] font-semibold leading-snug ${DOT[i.tone][1]}">${icon('triangle-alert', 'size-3 shrink-0 mt-0.5')}<span>${esc(i.text)}</span></span>`).join('');
function readyLine(ic, name, status, face) {
  const tone = DOT[BADGES[status]];
  return `<span class="flex items-center gap-1.5 mt-1 text-[11.5px]" title="${status}">${face ? driverAvatar(face, 'xs') : `<span class="flex w-5 shrink-0 justify-center">${icon(ic, 'size-3.5 text-[#9aa3bf]')}</span>`}<span class="truncate font-semibold text-[#374151]">${esc(name)}</span><span class="ml-auto flex shrink-0 items-center gap-1 text-[10.5px] font-bold ${tone[1]}"><span class="size-1.5 rounded-full ${tone[0]}"></span>${SHORT_STATUS[status]}</span></span>`;
}
const unitLines = (plate, driverId) => readyLine('truck', plate, V(plate).status) + readyLine('user', D(driverId).name, dStatus(D(driverId))[0], D(driverId));

// ─── Keadaan keberangkatan ───
// Keadaan tiap penugasan yang perlu dipantau hari ini.
function departureState(t) {
  if (t.stage === 'Berjalan') return { group: 'road', label: 'Di jalan', tone: 'g' };
  if (t.stage === 'Menunggu Pengembalian') return { group: 'waiting', label: 'Menunggu pengembalian dari Driver', tone: 'y' };
  const v = V(t.v), d = D(t.d), failed = gateChecks(t).filter((c) => !c[1] && c[0] !== 'Cek sebelum berangkat diterima');
  const busy = db.trips.find((x) => x.id !== t.id && ONGOING.includes(x.stage) && (x.v === t.v || x.d === t.d || x.kernet === t.d));
  if (failed.length) {
    const reason = isBlocked(v) ? v.reason
      : !['SIAP BERTUGAS', 'SIAP DENGAN PEMANTAUAN', 'BELUM CEK KESIAPAN'].includes(dStatus(d)[0]) ? dStatus(d)[1]
      : !hasChecklist(v.type) ? 'Checklist ' + v.type + ' belum dibuat'
      : checkDone(t) && !iotOn(v) ? 'Perangkat IoT mati'
      : !d.types.includes(v.type) ? 'Kompetensi driver tidak sesuai'
      : busy ? 'Menunggu ' + busy.id + ' selesai'
      : needsKernet(t.v) && !t.kernet ? 'Kernet belum ditugaskan'
      : t.kernet && dStatus(D(t.kernet))[0] === 'TIDAK SIAP BERTUGAS' ? 'Kernet tidak siap bertugas'
      : t.kernet && dBusy(t.kernet, t.id) ? 'Kernet masih bertugas' : '';
    // Giliran berikutnya dari mobil atau Driver yang sama: wajar, bukan masalah safety.
    if (busy && reason === 'Menunggu ' + busy.id + ' selesai') return { group: 'waiting', label: reason, tone: 'n', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
    // Mobil yang belum dinilai dan Driver yang belum cek kesiapan dinilai lewat cek sebelum berangkat.
    if (reason) return { group: 'action', label: 'Tertahan: ' + reason, tone: 'r', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
  }
  if (!checkDone(t) || dStatus(d)[0] === 'BELUM CEK KESIAPAN') return { group: 'waiting', label: 'Menunggu cek Driver', tone: 'n', action: btn('Detail', `askDispatch('${t.id}')`, 'plain', { icon: 'chevron-right' }) };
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

// Kalender + Daftar Jadwal halaman Penugasan.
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
  const issues = tripIssues(t), st = tripLabel(t), held = st.label.startsWith('Tertahan: ');
  // Label cukup "Tertahan"; alasannya ditulis sebagai baris di bawah, bila belum ada.
  if (held && !issues.some((i) => i.tone === 'r')) issues.push({ tone: 'r', text: st.label.slice(10) });
  return `<div class="rounded-lg border border-[#e4e8f0] border-l-[3px] ${tripRisky(t) ? 'border-l-rose-500' : 'border-l-blue-500'} hover:bg-[#f8f9fc] transition-colors">
    <button type="button" onclick="openTrip('${t.id}')" class="block w-full text-left p-3 pb-2">
      <span class="flex items-center justify-between gap-2"><span class="font-mono text-[11.5px] font-semibold text-[#2563eb]">${tripTime(t)}</span>${badge(held ? 'Tertahan' : st.label, st.tone)}</span>
      <span class="block mt-1 text-[13px] font-bold text-[#111827]">${esc(tripTitle(t))}</span>
      ${unitLines(t.v, t.d)}${t.kernet && D(t.kernet) ? readyLine('user-plus', D(t.kernet).name + ' (kernet)', dStatus(D(t.kernet))[0], D(t.kernet)) : ''}${issueLines(issues)}
      <span class="block mt-2 font-mono text-[10.5px] text-[#9aa3bf]">${t.id}${t.stage === 'Selesai' ? ' · ' + num(t.km) + ' km' : ''}</span>
    </button>
    ${st.action ? `<div class="px-3 pb-3 flex justify-end">${st.action}</div>` : ''}
  </div>`;
}
const byTime = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);
function scheduleList() {
  const sel = ui.selected, q = ui.sideQ.trim().toLowerCase();
  const all = db.trips.filter((t) => activeOn(t, sel) && t.stage !== 'Dibatalkan').sort(riskFirst);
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
  const held = tripRisky(T(e.ref)), risk = held ? '⚠ ' : '';
  // Penugasan berhari-hari: hari pertama memakai jam berangkat, hari berikutnya label "Hari n/m".
  const when = e.day && e.start === '00:00' ? e.day : e.start;
  // Hanya penanda: klik dan klik dua kali diteruskan ke sel tanggal di bawahnya.
  return `<div title="${esc([tripTime(T(e.ref)) + ' ' + e.title + ' · ' + e.v, ...(issues.length ? issues.map((i) => i.text) : held ? [tripLabel(T(e.ref)).label] : [])].join('\n'))}" class="block w-full text-left rounded-md border-l-[3px] px-1.5 py-1 mb-1 ${risk ? 'bg-rose-50 border-rose-500 text-rose-800' : cls}"><span class="block text-[10.5px] font-bold leading-snug ${compact ? 'truncate' : ''}">${risk}${when} ${esc(e.title)}</span><span class="block font-mono text-[10px] opacity-80 truncate">${e.v}${e.day ? ' · ' + e.day : ''}</span></div>`;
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
    body = `<div class="overflow-x-auto select-none"><table class="w-full min-w-[760px] table-fixed border-collapse"><thead><tr class="bg-[#f8f9fc] border-b border-[#e4e8f0]"><th class="w-40 py-2.5 px-3 text-left text-[10.5px] font-bold uppercase text-[#9aa3bf]">Kendaraan</th>${days.map((d) => `<th class="py-2.5 px-1 text-[11px] font-bold ${d === TODAY ? 'text-[#2563eb]' : 'text-[#52607a]'}">${fmtDate(d, { weekday: 'short' })}<br>${short(d)}</th>`).join('')}</tr></thead><tbody>${res.map(([id, name, sub]) => `<tr class="border-b border-[#f1f3f9]"><th class="py-2 px-3 text-left align-top">${two(name, sub)}</th>${days.map((d) => { const es = visible.filter((e) => e.date === d && e.v === id); return `<td ${cellAttrs(d, id)} class="p-1 h-16 align-top border-l border-[#f1f3f9] cursor-pointer hover:bg-blue-50/40 ${ring(d)}">${es.map(calCard).join('') || '<span class="block text-center text-[11px] text-[#d0d6e8]">—</span>'}</td>`; }).join('')}</tr>`).join('') || '<tr><td colspan="8" class="py-10 text-center text-[12.5px] text-[#9aa3bf]">Belum ada kendaraan.</td></tr>'}</tbody></table></div><p class="px-5 py-2.5 text-[11.5px] text-[#9aa3bf]">Kosong berarti tidak ada agenda tercatat, bukan jaminan kendaraan atau driver siap.</p>`;
  } else {
    const max = mode === 'Bulan' ? 3 : 20;
    const cells = days.map((d) => {
      const es = visible.filter((e) => e.date === d);
      // Sel bulan hanya memuat beberapa agenda, jadi yang bermasalah didahulukan.
      if (mode === 'Bulan') es.sort((a, b) => tripRisky(T(b.ref)) - tripRisky(T(a.ref)));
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
// Belum ada foto asli: Driver memakai ilustrasi wajah (bukan orang sungguhan), kendaraan memakai ilustrasi sesuai tipe.
// Isi d.photo / v.photo dengan URL foto bila sudah tersedia.
const AVATAR_COLORS = ['#2563eb', '#7c3aed', '#0891b2', '#16a34a', '#d97706', '#db2777', '#4f46e5', '#0d9488'];
const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
// small: ukuran kecil untuk baris tabel.
// Ilustrasi tetap per Driver: warna kulit, rambut, dan baju diambil dari ID-nya.
function faceSvg(d) {
  const h = mixHash(d.id), pick = (list, n) => list[(h >>> n) % list.length];
  const skin = pick(['#f1c9a5', '#e0ac7e', '#c98f5f', '#a9713f'], 2), hair = pick(['#1c1917', '#292524', '#44342a', '#57534e'], 6), bg = AVATAR_COLORS[hashOf(d.id) % AVATAR_COLORS.length], shirt = pick(['#1e3a5f', '#334155', '#f8fafc', '#7c2d12', '#14532d'], 10);
  const top = pick([
    '<path d="M19 30c-1-13 5-19 13-19s14 6 13 19c-2-6-5-9-13-9s-11 3-13 9z"/>',
    '<path d="M18.5 31c-2-14 6-21 14-21 9 0 15 7 13 21-1-5-2-8-4-10-6 2-13 1-17-2-3 3-5 7-6 12z"/>',
    '<path d="M19.5 27c0-10 5-15 12.5-15s12.5 5 12.5 15c-3-5-6-6-12.5-6s-9.5 1-12.5 6z"/>',
    '<path d="M18 25c0-9 6-14 14-14s14 5 14 14z"/><rect x="17" y="24" width="33" height="3" rx="1.5"/>',
  ], 14);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}" opacity=".22"/><path d="M8 64c1-13 11-18 24-18s23 5 24 18z" fill="${shirt}"/><path d="M26 39h12v9c-3 4-9 4-12 0z" fill="${skin}"/><ellipse cx="32" cy="30" rx="12.5" ry="14.5" fill="${skin}"/><g fill="${hair}">${top}</g><circle cx="27" cy="31" r="1.6" fill="#1c1917"/><circle cx="37" cy="31" r="1.6" fill="#1c1917"/>${h & 1 ? '<g fill="none" stroke="#1c1917"><circle cx="27" cy="31" r="4"/><circle cx="37" cy="31" r="4"/><path d="M31 31h2"/></g>' : ''}${h & 2 ? `<path d="M27.5 36.5c3-1.5 6-1.5 9 0" stroke="${hair}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` : ''}<path d="M28.5 39c2 1.8 5 1.8 7 0" stroke="#7c2d12" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>`;
}
// small: true = baris daftar, 'xs' = keterangan satu baris.
function driverAvatar(d, small) {
  const size = small === 'xs' ? 'size-5 rounded-full' : small ? 'size-10 rounded-full' : 'size-20 sm:size-24 rounded-2xl';
  return `<img src="${d.photo ? esc(d.photo) : 'data:image/svg+xml;utf8,' + encodeURIComponent(faceSvg(d))}" alt="Foto ${esc(d.name)}" class="${size} shrink-0 object-cover bg-[#f5f7fb]">`;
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
const CAR_GROUP = { 'TIDAK SIAP JALAN': 'no', 'TIDAK DAPAT DIPAKAI': 'no', 'SIAP DENGAN CATATAN': 'ok', 'SIAP JALAN': 'ok' };
const DRIVER_GROUP = { 'TIDAK SIAP BERTUGAS': 'no', 'BELUM CEK KESIAPAN': 'unknown', 'SIAP DENGAN PEMANTAUAN': 'ok', 'SIAP BERTUGAS': 'ok' };
const READY_LABELS = {
  mobil: [['all', 'Semua'], ['ok', 'Bisa dipakai'], ['no', 'Tidak bisa dipakai'], ['sedang-dipakai', 'Sedang dipakai'], ['bisa-ditugaskan', 'Bisa ditugaskan'], ['perlu-diganti', 'Perlu diganti']],
  driver: [['all', 'Semua'], ['ok', 'Bisa bertugas'], ['no', 'Tidak bisa bertugas'], ['unknown', 'Belum cek kesiapan']],
};
const RANK = ['TIDAK SIAP JALAN', 'SIAP DENGAN CATATAN', 'SIAP JALAN', 'TIDAK DAPAT DIPAKAI', 'TIDAK SIAP BERTUGAS', 'BELUM CEK KESIAPAN', 'SIAP DENGAN PEMANTAUAN', 'SIAP BERTUGAS'];
const todayUse = (key, id) => { const used = timesOn(key, id, TODAY); return used ? 'Bertugas hari ini ' + used : 'Belum ada tugas hari ini'; };

// Kategori dari kartu Dashboard dihitung dengan aturan yang sama, jadi jumlahnya selalu cocok.
const READY_SPECIAL = {
  'sedang-dipakai': () => poolVehicles().filter((v) => usedBy(v.plate)).map((v) => v.plate),
  'bisa-ditugaskan': () => freeVehicles().map((v) => v.plate),
  'perlu-diganti': () => replaceOrders().map((o) => o.v),
};
function readyPick(items, key) {
  if (key === 'all') return items;
  const plates = READY_SPECIAL[key] && READY_SPECIAL[key]();
  return items.filter((x) => (plates ? plates.includes(x.id) : x.group === key));
}
function setReadyFilter(tab, key) {
  ui.readyFilter = key; ui.page.ready = 1;
  history.replaceState(null, '', '#' + tab + (key === 'all' ? '' : '/' + key));
  render();
}
function readyItems(tab) {
  if (tab === 'mobil') return poolVehicles().map((v) => ({ id: v.plate, status: v.status, group: CAR_GROUP[v.status], text: v.plate + ' ' + v.model + ' ' + teamOf(v.plate).map((d) => D(d).name).join(' ') }));
  return db.drivers.map((d) => ({ id: d.id, status: dStatus(d)[0], group: DRIVER_GROUP[dStatus(d)[0]], text: d.name + ' ' + (teamPlate(d.id) || '') }));
}
// Baris daftar: gambar besar di kiri, lalu judul, status, dan keterangan di kanan.
// open: aksi untuk membuka detail (tombol Detail; gambar dan judul juga bisa diklik).
const readyRow = (image, title, sub, action, body, open) => `<li class="flex items-start gap-4 sm:gap-5 px-4 sm:px-5 py-4">
    <button type="button" onclick="${open}" title="Lihat detail" class="shrink-0 rounded-2xl hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#2563eb]">${image}</button>
    <div class="flex-1 min-w-0">
      <div class="flex flex-col sm:flex-row items-start justify-between gap-3">
        <button type="button" onclick="${open}" class="min-w-0 text-left">${title}<p class="text-[12px] text-[#9aa3bf] mt-0.5">${sub}</p></button>
        <div class="sm:shrink-0 flex flex-wrap sm:justify-end gap-2">${btn('Detail', open, 'plain', { icon: 'eye' })}${action || ''}</div>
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
  const v = V(plate), fatal = fatalOrder(plate), affected = fatal ? affectedTrips(fatal).length : 0;
  const team = teamOf(plate).map((id, i) => { const d = D(id), tone = DOT[BADGES[dStatus(d)[0]]]; return `<span class="inline-flex items-center gap-1.5 text-[11.5px] ${i ? 'text-[#52607a]' : 'font-bold text-[#1a1f36]'}" title="${i ? 'Cadangan' : 'Driver utama'} · ${dStatus(d)[0]}"><span class="size-1.5 rounded-full ${tone[0]}"></span>${esc(d.name)}${i ? '' : ' ★'}</span>`; }).join('');
  return readyRow(vehicleImage(v),
    `<p class="font-mono text-[15px] font-bold text-[#111827]">${plate}</p>`, esc(v.model) + ' · ' + v.type,
    isBlocked(v) ? (affected ? btn('Tangani', `openImpact('${fatal.id}')`, 'primary', { icon: 'arrow-right', title: 'Ganti mobil dan kirim perbaikan' }) : '') + (v.status === 'TIDAK DAPAT DIPAKAI' ? '' : repairButton(plate)) : btn('Tugaskan', `openAssign('${plate}'${ui.readyFilter === 'bisa-ditugaskan' ? ',TODAY' : ''})`),
    `<div class="flex flex-wrap gap-1.5">${badge(v.status)}${usedBadge(plate)}</div><p class="mt-1.5 text-[12px] text-[#52607a]">${STATUS_HINT[v.status]}</p>${v.reason === 'Semua dimensi normal.' ? '' : `<p class="mt-0.5 text-[12.5px] font-semibold text-[#374151]">${esc(v.reason)}</p>`}${usedBy(plate) ? `<p class="mt-0.5 text-[12.5px] font-semibold text-blue-700">${esc(usedText(plate))}</p>` : ''}<p class="mt-2 flex flex-wrap gap-x-3 gap-y-1">${team}</p>${affected ? `<p class="mt-1 text-[12px] font-semibold text-rose-700">${affected} penugasan perlu mobil pengganti</p>` : ''}<p class="mt-1 text-[11px] text-[#9aa3bf]">${todayUse('v', plate)}</p>`, `openVehicle('${plate}')`);
}
function driverRow(id) {
  const d = D(id), s = dStatus(d), plate = teamPlate(id);
  return readyRow(driverAvatar(d),
    `<p class="text-[15px] font-bold text-[#111827]">${esc(d.name)}</p>`, plate ? teamRole(plate, id) + ' · ' + plate : 'Belum masuk tim',
    s[0] === 'TIDAK SIAP BERTUGAS' ? '' : btn('Tugaskan', `openAssign('','','${id}')`),
    `<span class="inline-flex flex-wrap gap-1.5">${badge(s[0])}${restBadge(d)}</span><p class="mt-1.5 text-[12.5px] text-[#4b5675]">${esc(s[1])}</p>${restLine(d, 'mt-1')}<p class="mt-1 text-[11px] text-[#9aa3bf]">Hari ini ${workText(d)} · minggu ini ${fmtH(d.week)} · SIM ${d.sim} s.d. ${fmtDate(d.exp)} · ${todayUse('d', id)}</p>${accLine(d)}`, `openDriver('${id}')`);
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
  const list = readyPick(readyItems(tab), ui.readyFilter).filter((x) => x.text.toLowerCase().includes(q))
    .sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status));
  const p = pageSlice('ready', list);
  return list.length ? `<ul class="divide-y divide-[#f1f3f9]">${p.rows.map((x) => (tab === 'mobil' ? carRow(x.id) : driverRow(x.id))).join('')}</ul>` + pager('ready', p, `$('ready-body').innerHTML=readyList('${tab}');icons()`) : emptyList(readyItems(tab).length ? (!q && { 'bisa-ditugaskan': 'Tidak ada mobil yang kosong hari ini.', 'perlu-diganti': 'Tidak ada mobil yang perlu diganti.' }[ui.readyFilter]) || 'Tidak ada yang cocok.' : tab === 'mobil' ? 'Belum ada kendaraan. Kendaraan didaftarkan oleh Admin.' : 'Belum ada Driver. Driver didaftarkan oleh Admin.');
}
// Kategori lalu pencarian; tampil di kanan baris tab.
function readyTools(tab) {
  const items = readyItems(tab);
  const kinds = READY_LABELS[tab].map(([key, label]) => [key, label + ' (' + readyPick(items, key).length + ')']);
  return `<div class="flex flex-col sm:flex-row gap-2">
      ${select(`aria-label="Kategori" onchange="setReadyFilter('${tab}',this.value)"`, kinds, ui.readyFilter)}
      <label class="relative block w-full sm:w-80">${icon('search', 'size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.readyQuery)}" oninput="ui.readyQuery=this.value;ui.page.ready=1;$('ready-body').innerHTML=readyList('${tab}');icons()" placeholder="${tab === 'mobil' ? 'Cari plat, mobil, Driver' : 'Cari nama atau plat'}" aria-label="Cari" class="w-full h-9 pl-8 pr-3 text-[12.5px] border border-[#e4e8f0] rounded-lg bg-white focus:outline-none focus:border-[#2563eb]"></label>
    </div>`;
}
function viewReady(tab) {
  const hint = tab === 'mobil' ? 'Titik warna di nama menunjukkan kesiapan Driver. ★ Driver utama.' : 'Rincian kesehatan tidak ditampilkan pada role Manager.';
  return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">${ui.readyFilter === 'perlu-diganti' && openDamage().length > 1 ? `<div class="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#e4e8f0] bg-[#f8f9fc]"><p class="text-[12.5px] text-[#52607a]">Ganti semua mobil dan kirim perbaikannya sekaligus.</p>${btn('Tangani semua (' + openDamage().length + ')', 'openImpactAll()', 'primary', { icon: 'list-checks' })}</div>` : ''}<div id="ready-body">${readyList(tab)}</div><p class="px-5 py-3 border-t border-[#e4e8f0] bg-[#f8f9fc] text-[11.5px] text-[#9aa3bf]">${hint}</p></section>`;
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
      ${statCard('Mobil Bisa Dipakai', count('mobil', 'ok'), 'dari ' + poolVehicles().length + ' unit', `<b class="text-[#dc2626]">${count('mobil', 'no')}</b> tidak bisa dipakai · ${readyPick(readyItems('mobil'), 'sedang-dipakai').length} sedang dipakai`, 'truck', '#16a34a', '#kesiapan/mobil')}
      ${statCard('Driver Bisa Bertugas', count('driver', 'ok'), 'dari ' + db.drivers.length + ' driver', `<b class="text-[#dc2626]">${count('driver', 'no')}</b> tidak bisa bertugas · ${count('driver', 'unknown')} belum cek kesiapan`, 'users', '#2563eb', '#kesiapan/driver')}
      ${statCard('Bertugas Hari Ini', today.length, 'penugasan', `<b class="text-[#111827]">${today.filter((t) => t.stage === 'Berjalan').length}</b> sedang di jalan`, 'route', '#7c3aed', '#dashboard/berangkat')}
      ${statCard('Peringatan Aktif', alerts.length, 'peringatan', `<b class="text-[#dc2626]">${alerts.filter((a) => a.level === 'Kritis').length}</b> kritis`, 'shield-alert', '#dc2626', '#kesiapan/safety')}
    </div>`;
  return head('Kesiapan &amp; Safety', 'Cek mobil dan Driver yang bisa dipakai hari ini, serta peringatan yang perlu ditangani.') + cards +
    // Tab di kiri, pencarian dan kategori di kanan dalam satu baris.
    `<div id="ready-top" class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5 scroll-mt-[4.5rem]">${tabs('kesiapan', [['mobil', 'Mobil', 'truck'], ['driver', 'Driver', 'users'], ['safety', 'Peringatan', 'shield-alert', activeAlerts().length]], tab).replace(' mb-5', '')}${tab === 'safety' ? '' : readyTools(tab)}</div>` +
    (tab === 'safety' ? viewAlerts() : viewReady(tab));
}

// ═══════════ HALAMAN: PERAWATAN ═══════════
const REC = { pending: ['Nota diperiksa Admin', 'b'], approved: ['Nota disetujui', 'g'], revision: ['Nota perlu diperbaiki', 'r'] };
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
  const s = SVC(id), v = V(s.v), st = serviceState(s), key = serviceKey(s), step = SVC_STEP[key];
  const box = (label, value) => `<div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">${label}</p><p class="mt-1 text-[12.5px] font-semibold text-[#111827]">${value}</p></div>`;
  const entry = (h, i) => `<div class="px-4 py-3.5 ${i ? 'border-t border-[#f1f3f9]' : ''}">
      <div class="flex flex-wrap items-center justify-between gap-2"><p class="text-[13px] font-bold text-[#111827]">${fmtDate(h.date)} · <span class="font-mono">${num(h.odo)} km</span></p>${badge(...REC[h.status])}</div>
      <p class="mt-0.5 text-[12px] text-[#52607a]">${esc(h.shop)} · <span class="font-mono">${rp(h.cost)}</span> · Nota v${h.version}${h.by ? ' · dicatat ' + h.by : ''}</p>
      <div class="mt-2 flex gap-2"><span class="block w-24 h-16 rounded-lg border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('nota')}');${h.status === 'revision' ? 'filter:blur(2px)' : ''}" title="Nota bengkel"></span><span class="block w-24 h-16 rounded-lg border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('work')}')" title="Foto pengerjaan"></span></div>
      ${h.note ? `<p class="mt-2 text-[12px] font-semibold text-rose-700">Revisi dari Admin: ${esc(h.note)}</p>` : ''}
      ${h.log && h.log.length ? `<p class="mt-1 text-[11px] text-[#9aa3bf]">Riwayat nota: ${h.log.map(esc).join(' → ')}</p>` : ''}
      <div class="mt-2 flex flex-wrap justify-end gap-2">${h.status === 'pending' ? btn('Simulasi Admin: Minta Revisi', `serviceDecide('${id}',${i},false)`, 'danger') + btn('Simulasi Admin: Sesuai', `serviceDecide('${id}',${i},true)`, 'green') : ''}${h.status === 'revision' && !(i === 0 && key === 'revision') ? btn('Perbaiki Nota', `openReupload('${id}',${i})`, 'plain', { icon: 'upload' }) : ''}</div>
    </div>`;
  const body = `<div class="flex flex-wrap items-center gap-2.5">${badge(step.label, step.tone)}<span class="text-[12.5px] text-[#52607a]">${step.hint}</span></div>
    ${st.key === 'late' ? note('<b>' + esc(st.text) + '.</b> Status mobil menjadi SIAP DENGAN CATATAN sampai servis selesai dicatat.', 'y') : ''}
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">${box('Mobil', s.v + '<span class="block text-[11px] font-normal text-[#9aa3bf]">' + esc(v.model) + '</span>')}${box('Jenis Servis', esc(s.type))}${box('Servis Berikutnya', dueText(s))}${box('Odometer Terakhir', '<span class="font-mono">' + num(v.odo) + ' km</span><span class="block text-[11px] font-normal text-[#9aa3bf]">dari laporan Driver</span>')}</div>
    <div><h4 class="text-[13px] font-bold text-[#111827] mb-2">Riwayat Servis</h4><div class="rounded-xl border border-[#e4e8f0] overflow-hidden">${s.history.map(entry).join('') || '<p class="py-6 text-center text-[12.5px] text-[#9aa3bf]">Belum ada riwayat.</p>'}</div></div>
    <p class="flex items-center gap-2 text-[11.5px] text-[#9aa3bf]">${icon('info', 'size-4')}Nota tidak pernah ditimpa. Unggah ulang menyimpan versi baru. Verifikasi Admin tidak mengubah status mobil.</p>`;
  modal(s.type + ' · ' + s.v, esc(s.shop || 'Bengkel belum ditentukan'), body, btn('Tutup', 'closeModal()') + (step.action ? step.action(s) : key === 'ok' ? btn('Catat Servis Lebih Awal', `openFinishService('${id}')`, 'plain', { icon: 'check' }) : ''), true);
}

// 1. Buat jadwal servis sekali, tanpa biaya.
function openService(preset) {
  if (!db.vehicles.length) return askAdmin();
  const cars = serviceCars(), first = V(preset) || cars[0];
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="sm:col-span-2">${faceField('Mobil Dinas *', `<select id="sv-v" onchange="$('sv-odo-now').textContent=num(V(this.value).odo)+' km'" class="hidden">${options(cars.map((v) => [v.plate, v.plate]), first.plate)}</select>`, 'car')}</div>
      ${field('Jenis Servis *', `<select id="sv-type" class="${FIELD}">${options(SERVICE_TYPES)}</select>`, 'sm:col-span-2')}
      ${field('Bengkel Langganan', `<input id="sv-shop" placeholder="Misal: Auto2000 Sudirman" class="${FIELD}">`, 'sm:col-span-2')}
      ${field('Servis Berikutnya (km)', `<input id="sv-next-km" type="number" min="0" placeholder="53500" class="${FIELD} font-mono">`)}
      ${field('Servis Berikutnya (tanggal)', `<input id="sv-next-date" type="date" min="${TODAY}" class="${FIELD}">`)}
    </div>
    <p class="mt-3 text-[12px] text-[#52607a]">Odometer terakhir dari Driver: <b id="sv-odo-now" class="font-mono">${num(first.odo)} km</b>. Isi salah satu atau keduanya. Mana yang tercapai lebih dulu menjadi batas servis.</p>`;
  formModal(preset ? 'Atur Servis ' + preset : 'Buat Jadwal Servis', 'Jadwal menetap dan diperbarui setiap kali servis selesai. Biaya diisi setelah servis.', body, 'Simpan Jadwal', 'saveService()');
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
  if (typeof next === 'string') return formError(next);
  if (db.services.some((s) => s.v === plate && s.type === type)) return formError('Jadwal ' + type + ' untuk ' + plate + ' sudah ada. Perbarui lewat Catat Servis Selesai.');
  const id = nextId(db.services, 'SV-', 2);
  db.services.unshift({ id, v: plate, type, shop: $('sv-shop').value.trim(), ...next, history: [] });
  commit('Jadwal ' + type + ' ' + plate + ' disimpan. Peringatan servis sudah aktif.');
}

// 2. Servis selesai: tanggal, odometer, biaya, nota, bukti, lalu batas berikutnya.
// Batas servis berikutnya dihitung dari servis yang baru selesai: +5.000 km dan +3 bulan, jaraknya bisa diatur.
const NEXT_KM = 5000, NEXT_MONTHS = 3;
// Jarak servis diatur dengan tombol naik-turun atau diketik. [terkecil, terbesar, langkah]
const KM_RANGE = [2000, 15000, 1000], MONTH_RANGE = [1, 12, 1];
const stepField = (label, id, value, unit, range, from) => `<div><label for="${id}" class="block text-xs font-semibold text-[#374151] mb-1.5">${label}</label>
    <div class="relative"><input id="${id}" type="number" min="1" value="${value}" data-range="${range}" autocomplete="off" oninput="nextService('${from}')" onkeydown="if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();stepValue('${id}',event.key==='ArrowUp'?1:-1)}" class="${FIELD} pr-24 font-mono [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none">
      <span class="pointer-events-none absolute right-12 top-1/2 -translate-y-1/2 text-[12px] text-[#52607a]">${unit}</span>
      <span class="absolute inset-y-px right-px flex w-9 flex-col overflow-hidden rounded-r-[7px] border-l border-[#e4e8f0]">${[[1, 'chevron-up', 'Tambah'], [-1, 'chevron-down', 'Kurangi']].map(([dir, ic, name]) => `<button type="button" aria-label="${name} ${label.toLowerCase()}" onclick="stepValue('${id}', ${dir})" class="flex flex-1 items-center justify-center text-[#4b5675] hover:bg-blue-50 hover:text-[#2563eb] disabled:opacity-30 ${dir > 0 ? 'border-b border-[#e4e8f0]' : ''}">${icon(ic, 'size-3.5')}</button>`).join('')}</span></div>
    <p id="${id}-hint" role="status" class="hidden mt-1 text-[12px] text-amber-700"></p></div>`;
// Angka yang diketik di antara dua langkah dibulatkan ke langkah terdekat searah tombol: 7.500 naik jadi 8.000, turun jadi 7.000.
function stepValue(id, dir) {
  const input = $(id), [min, max, step] = input.dataset.range.split(',').map(Number), now = Number(input.value) || min;
  input.value = Math.min(max, Math.max(min, dir > 0 ? (Math.floor(now / step) + 1) * step : (Math.ceil(now / step) - 1) * step));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function addMonths(date, n) {
  const d = day(date), target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  // 30 Nov + 3 bulan menjadi akhir Februari, bukan awal Maret.
  target.setDate(Math.min(d.getDate(), new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()));
  return iso(target);
}
// from: isian yang baru diubah. Hasil yang diketik sendiri tidak ditimpa sampai jaraknya diubah lagi.
function nextService(from) {
  const km = $('fs-next-km'), date = $('fs-next-date'), odo = Number($('fs-odo').value), done = $('fs-date').value;
  const everyKm = Number($('fs-every-km').value), months = Number($('fs-every-month').value);
  // Pengingat kalau angkanya tidak biasa, misalnya kelebihan nol. Tidak menghalangi penyimpanan.
  const odd = everyKm && (everyKm < KM_RANGE[0] || everyKm > KM_RANGE[1]);
  [['fs-every-km', KM_RANGE], ['fs-every-month', MONTH_RANGE]].forEach(([id, [min, max]]) => { const [up, down] = $(id).parentElement.querySelectorAll('button'); up.disabled = Number($(id).value) >= max; down.disabled = Number($(id).value) <= min; });
  $('fs-every-km-hint').textContent = odd ? 'Di luar jarak umum 2.000–15.000 km. Pastikan angkanya benar.' : '';
  $('fs-every-km-hint').classList.toggle('hidden', !odd);
  if (from === 'km') km.dataset.own = '1';
  if (from === 'date') date.dataset.own = '1';
  if (from === 'every-km') km.dataset.own = '';
  if (from === 'every-month') date.dataset.own = '';
  if (!km.dataset.own) km.value = odo && everyKm > 0 ? odo + everyKm : '';
  if (!date.dataset.own) date.value = done && months > 0 ? addMonths(done, Math.round(months)) : '';
}
function openFinishService(id) {
  const s = SVC(id), v = V(s.v);
  ui.up = { nota: '', work: '' };
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      ${field('Tanggal Servis *', `<input id="fs-date" type="date" oninput="nextService()" max="${TODAY}" value="${TODAY}" class="${FIELD}">`)}
      ${field('Odometer Saat Servis (km) *', `<input id="fs-odo" type="number" min="0" oninput="nextService()" value="${v.odo}" class="${FIELD} font-mono">`)}
      ${field('Nama Bengkel *', `<input id="fs-shop" value="${esc(s.shop || '')}" class="${FIELD}">`)}
      ${field('Biaya (Rp) *', `<input id="fs-cost" type="number" min="0" placeholder="1500000" class="${FIELD} font-mono">`)}
      <div id="zone-nota">${uploadZone('nota')}</div><div id="zone-work">${uploadZone('work')}</div>
      <div class="sm:col-span-2 pt-4 border-t border-[#e4e8f0]"><p class="text-[13px] font-bold text-[#111827]">Servis berikutnya</p><p class="mt-0.5 text-[12px] text-[#52607a]">Terisi otomatis dari odometer dan tanggal servis di atas. Yang tercapai lebih dulu menjadi batas servis.</p></div>
      ${stepField('Servis lagi setelah (km)', 'fs-every-km', s.everyKm || NEXT_KM, 'km', KM_RANGE, 'every-km')}
      ${field('Odometer servis berikutnya (km)', `<input id="fs-next-km" type="number" min="0" oninput="nextService('km')" class="${FIELD} font-mono">`)}
      ${stepField('Servis lagi setelah (bulan)', 'fs-every-month', s.everyMonths || NEXT_MONTHS, 'bulan', MONTH_RANGE, 'every-month')}
      ${field('Tanggal servis berikutnya', `<input id="fs-next-date" type="date" oninput="nextService('date')" class="${FIELD}">`)}
    </div>`;
  formModal('Catat Servis Selesai', s.type + ' · ' + s.v + ' · batas sebelumnya ' + dueText(s), body, 'Simpan &amp; Kirim ke Admin', `saveFinishService('${id}')`);
  nextService();
}
function saveFinishService(id) {
  const s = SVC(id), v = V(s.v), date = $('fs-date').value, odo = Number($('fs-odo').value), cost = Number($('fs-cost').value), shop = $('fs-shop').value.trim();
  if (!date || !odo || !cost || !shop) return formError('Lengkapi tanggal, odometer, bengkel, dan biaya.');
  if (!ui.up.nota || !ui.up.work) return formError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
  const next = readNext('fs-', odo, date);
  if (typeof next === 'string') return formError(next);
  s.history.unshift({ date, odo, cost, shop, status: 'pending', version: 1, note: '', by: 'Manager', log: [] });
  Object.assign(s, { shop, ...next, everyKm: Number($('fs-every-km').value) || null, everyMonths: Number($('fs-every-month').value) || null });
  v.odo = Math.max(v.odo, odo);
  commit('Servis ' + s.v + ' dicatat. Batas berikutnya ' + dueText(s) + '. Nota menunggu verifikasi Admin.');
}
function openReupload(id, i) {
  ui.up = { nota: '', work: '' };
  const h = SVC(id).history[i];
  formModal('Perbaiki Nota', fmtDate(h.date) + ' · versi lama tetap tersimpan', `${note('<b>Revisi dari Admin:</b> ' + esc(h.note), 'r')}<div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4"><div id="zone-nota">${uploadZone('nota')}</div><div id="zone-work">${uploadZone('work')}</div></div>`, 'Kirim ke Admin', `saveReupload('${id}',${i})`);
}
function saveReupload(id, i) {
  if (!ui.up.nota || !ui.up.work) return formError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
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

// Satu status dan satu tombol utama per kendaraan, sesuai hal yang harus dilakukan Manager sekarang.
const SVC_STEP = {
  late: { label: 'Terlambat servis', tone: 'r', hint: 'Bawa ke bengkel, lalu catat hasilnya', action: (s) => btn('Catat Selesai', `openFinishService('${s.id}')`, 'primary', { icon: 'check' }) },
  revision: { label: 'Nota perlu diperbaiki', tone: 'r', hint: 'Admin meminta foto nota yang baru', action: (s) => btn('Perbaiki Nota', `openReupload('${s.id}',0)`, 'primary', { icon: 'upload' }) },
  soon: { label: 'Segera servis', tone: 'y', hint: 'Batas servis sudah dekat', action: (s) => btn('Catat Selesai', `openFinishService('${s.id}')`, 'plain', { icon: 'check' }) },
  pending: { label: 'Nota diperiksa Admin', tone: 'b', hint: 'Servis selesai, tinggal menunggu Admin' },
  none: { label: 'Belum diatur', tone: 'n', hint: 'Peringatan belum aktif' },
  ok: { label: 'Terjadwal', tone: 'g', hint: 'Belum perlu servis' },
};
function serviceKey(s) {
  const due = serviceState(s).key, nota = (lastEntry(s) || {}).status;
  return due === 'late' ? 'late' : nota === 'revision' ? 'revision' : due === 'soon' ? 'soon' : nota === 'pending' ? 'pending' : 'ok';
}
// Semua kendaraan dari Admin tampil di sini. Yang belum punya jadwal belum mendapat peringatan servis.
const SVC_LABELS = [['all', 'Semua'], ...Object.entries(SVC_STEP).map(([key, x]) => [key, x.label])];
const serviceCars = () => db.vehicles.filter((v) => !v.retired && v.status !== 'TIDAK DAPAT DIPAKAI');
function serviceRows() {
  const ORDER = Object.keys(SVC_STEP);
  const unset = serviceCars().filter((v) => !db.services.some((s) => s.v === v.plate)).map((v) => ({ v, key: 'none' }));
  return [...db.services.map((s) => ({ v: V(s.v), s, key: serviceKey(s) })), ...unset]
    .sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key) || a.v.plate.localeCompare(b.v.plate));
}
function serviceBody() {
  const q = ui.svcQ.trim().toLowerCase();
  const list = serviceRows().filter((r) => (ui.svcFilter === 'all' || r.key === ui.svcFilter) && [r.v.plate, r.v.model, r.v.type, r.s ? r.s.type : ''].join(' ').toLowerCase().includes(q));
  const p = pageSlice('svc', list), km = (v) => `<span class="font-mono whitespace-nowrap">${num(v.odo)} km</span>`, none = (text) => `<span class="text-[#52607a]">${text}</span>`;
  const status = (key) => `${badge(SVC_STEP[key].label, SVC_STEP[key].tone)}<p class="mt-1 max-w-40 text-[11.5px] leading-snug text-[#52607a]">${SVC_STEP[key].hint}</p>`;
  const rows = p.rows.map(({ v, s, key }) => {
    const car = `<span class="flex items-center gap-3">${vehicleImage(v, 'xs')}<span>${two(v.plate, v.model, true)}</span></span>`;
    if (!s) return [car, none('–'), none('Belum diatur'), km(v), status('none'), none('Belum ada'), `<div class="flex justify-end">${btn('Atur Servis', `openService('${v.plate}')`, 'primary', { icon: 'bell-plus' })}</div>`];
    const h = lastEntry(s);
    return [car, two(s.type, s.shop || '-'), [s.nextKm ? num(s.nextKm) + ' km' : '', s.nextDate ? fmtDate(s.nextDate) : ''].filter(Boolean).map((x) => `<span class="block font-mono whitespace-nowrap">${x}</span>`).join(''), km(v), status(key), h ? `<span class="whitespace-nowrap">${fmtDate(h.date)}</span>` : none('Belum ada'),
      `<div class="flex flex-col items-end gap-1.5">${SVC_STEP[key].action ? SVC_STEP[key].action(s) : ''}${btn('Detail', `openRecord('${s.id}')`)}</div>`];
  });
  return table(['Mobil', 'Jenis Servis', 'Servis Berikutnya', 'Odometer Terakhir', 'Status', 'Servis Terakhir', 'Aksi'], rows, db.vehicles.length ? 'Tidak ada kendaraan yang cocok.' : 'Belum ada kendaraan. Kendaraan didaftarkan oleh Admin.')
    .replace(/ px-4/g, ' px-3') + pager('svc', p, "$('svc-body').innerHTML=serviceBody();icons()");
}
function serviceView() {
  const all = serviceRows(), unset = all.filter((r) => r.key === 'none').length;
  const kinds = SVC_LABELS.map(([key, label]) => [key, label + ' (' + (key === 'all' ? all.length : all.filter((r) => r.key === key).length) + ')']);
  return `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
    <div class="px-4 py-3 border-b border-[#e4e8f0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <p class="text-[12.5px] text-[#52607a]">${unset ? `<b class="text-[#111827]">${unset} kendaraan</b> belum diatur servisnya, jadi peringatannya belum aktif.` : 'Semua kendaraan sudah punya jadwal servis.'}</p>
      <div class="flex flex-col sm:flex-row gap-2">
        ${select(`aria-label="Status servis" onchange="ui.svcFilter=this.value;ui.page.svc=1;render()"`, kinds, ui.svcFilter)}
        <label class="relative block w-full sm:w-64">${icon('search', 'size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa3bf]')}<input type="search" value="${esc(ui.svcQ)}" oninput="ui.svcQ=this.value;ui.page.svc=1;$('svc-body').innerHTML=serviceBody();icons()" placeholder="Cari plat, model, atau tipe" aria-label="Cari kendaraan" class="w-full h-9 pl-8 pr-3 text-[12.5px] border border-[#e4e8f0] rounded-lg bg-white focus:outline-none focus:border-[#2563eb]"></label>
        <button type="button" onclick="openService()" class="h-9 px-3.5 text-[12.5px] font-semibold rounded-[7px] bg-[#2563eb] text-white hover:bg-[#1d4ed8] shadow-xs flex items-center justify-center gap-1.5 whitespace-nowrap">${icon('plus')} Buat Jadwal Servis</button>
      </div></div>
    <div id="svc-body">${serviceBody()}</div>
  </section>`;
}

// ═══════════ STATUS KENDARAAN (dihitung otomatis) ═══════════
// base: kondisi dari dokumen, cek Driver, atau penangguhan Manager. Perbaikan dan servis dihitung dari datanya.
const SEVERITY = ['TIDAK DAPAT DIPAKAI', 'TIDAK SIAP JALAN', 'SIAP DENGAN CATATAN', 'SIAP JALAN'];
const etaText = (o) => (o.eta ? (o.eta < TODAY ? ' · lewat dari perkiraan ' : ' · perkiraan selesai ') + short(o.eta) : '');
const REPAIR_STAGE = { review: 'Menunggu persetujuan Admin', info: 'Admin meminta info tambahan', approved: 'Sedang di bengkel', verify: 'Menunggu verifikasi Admin', revision: 'Bukti perbaikan perlu direvisi' };
function repairState(plate) {
  const list = db.orders.filter((o) => o.v === plate), fatal = fatalOrder(plate);
  if (fatal && fatal.status === 'report') return ['TIDAK SIAP JALAN', 'Kerusakan kritis: ' + fatal.issue];
  const working = fatal || list.find((o) => REPAIR_STAGE[o.status]);
  if (working) return ['TIDAK SIAP JALAN', REPAIR_STAGE[working.status] + ': ' + working.issue + (working.status === 'approved' ? etaText(working) : '')];
  const reported = list.find((o) => o.status === 'report');
  return reported ? ['SIAP DENGAN CATATAN', 'Laporan kerusakan: ' + reported.issue] : null;
}
function saveEta(id) {
  const o = db.orders.find((x) => x.id === id), date = $('wo-eta').value;
  if (!date || date < TODAY) return toast('Pilih tanggal hari ini atau setelahnya.');
  o.eta = date;
  addLog(o, 'Manager: perkiraan selesai ' + short(date));
  save(); render(); openOrderModal(id); toast('Perkiraan selesai disimpan.');
}
function syncVehicles() {
  syncServiceAlerts();
  syncDamageAlerts();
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
// Form di pop-up tengah, sama seperti Buat Penugasan.
function formModal(title, sub, body, submitLabel, onsubmit) {
  $('modal-root').innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center p-4"><div class="fixed inset-0 bg-black/50" onclick="closeModal()"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="form-title" class="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-[#e4e8f0]">
      <div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#e4e8f0]"><div><h3 id="form-title" class="text-lg font-bold text-[#111827]">${title}</h3><p class="text-xs text-[#52607a] mt-0.5">${sub}</p></div><button type="button" onclick="closeModal()" class="text-gray-400 hover:text-gray-600 p-1" title="Tutup">${icon('x', 'size-5')}</button></div>
      <div class="p-6 overflow-y-auto">${body}</div>
      <div class="px-6 py-4 border-t border-[#e4e8f0] flex flex-wrap items-center justify-end gap-2.5"><p id="form-error" role="alert" class="hidden mr-auto text-[12.5px] font-semibold text-rose-700"></p>${btn('Batal', 'closeModal()')}${btn(submitLabel, onsubmit, 'primary', { icon: 'send' })}</div>
    </div></div>`;
  icons();
}
const formError = (msg) => { $('form-error').textContent = msg; $('form-error').classList.remove('hidden'); };
// Simulasi unggah: klik mengisi foto contoh, klik lagi untuk menghapus.
SVG.odo = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#1a1f36"/><circle cx="160" cy="100" r="78" fill="#0b0f1f" stroke="#52607a" stroke-width="4"/><rect x="92" y="112" width="136" height="34" rx="5" fill="#000" stroke="#52607a"/><text x="160" y="137" font-family="monospace" font-size="24" fill="#a7f3d0" text-anchor="middle">ODO</text></svg>';
const UPLOAD = { extra: ['Tambah foto <span class="font-normal text-[#9aa3bf]">(opsional)</span>', 'camera', 'foto-manager', true], damage: ['Bukti (Foto kerusakan)', 'camera', 'kerusakan'], nota: ['Foto Nota Bengkel', 'receipt', 'nota-bengkel'], work: ['Foto Pengerjaan Fisik', 'camera', 'pengerjaan'] };
function uploadZone(k) {
  const [label, ic] = UPLOAD[k], done = ui.up[k];
  return `<p class="block text-xs font-semibold text-[#374151] mb-1.5">${label}${UPLOAD[k][3] ? '' : ' *'}</p>
    <div role="button" tabindex="0" title="${done ? 'Klik untuk menghapus' : 'Klik untuk unggah'}" onclick="pickUpload('${k}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pickUpload('${k}')}" class="relative flex flex-col items-center justify-center gap-1.5 h-32 rounded-lg border-2 ${done ? 'border-solid border-emerald-400' : 'border-dashed border-[#d0d6e8] bg-[#f8f9fc] hover:border-[#2563eb] hover:bg-blue-50/40'} cursor-pointer transition-colors text-center px-3 overflow-hidden bg-cover bg-center" style="${done ? `background-image:url('${svgImg(k)}')` : ''}">
      ${done ? `<span class="absolute left-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[10.5px] font-semibold text-white">${icon('check-circle-2', 'size-3 text-emerald-400')}${esc(done)}</span>` : `${icon(ic, 'size-6 text-[#9aa3bf]')}<span class="text-xs font-semibold text-[#4b5675]">Klik untuk unggah foto</span><span class="text-[10.5px] text-[#9aa3bf]">JPG / PNG, maks. 5 MB</span>`}
    </div>`;
}
function pickUpload(k) {
  ui.up[k] = ui.up[k] ? '' : UPLOAD[k][2] + '-' + TODAY.replace(/-/g, '') + '.jpg';
  $('zone-' + k).innerHTML = uploadZone(k);
  if ($('form-error')) $('form-error').classList.add('hidden');
  icons();
}

// Ajukan perbaikan: baru, atau dari laporan Driver/temuan yang masuk.
// preset: plat yang langsung terpilih (dari tombol Perbaikan di Kesiapan › Mobil).
// Driver pada laporan; untuk temuan Manager, Driver yang terakhir memakai mobilnya.
function orderDriver(o) {
  if (o.driver) return o.driver;
  const found = db.drivers.find((d) => (o.proof && o.proof.by === d.name) || o.source.endsWith('· ' + d.name));
  return found ? found.id : '';
}
const lastDriver = (plate) => { const now = usedBy(plate), last = now || historyOf((x) => x.v === plate)[0]; return last && D(last.d) ? last.d : ''; };
function repairDrivers(plate, selected) {
  const team = teamOf(plate), opt = (id) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(D(id).name)}</option>`;
  return `<option value="">-</option>${team.length ? `<optgroup label="Driver mobil ini">${team.map(opt).join('')}</optgroup>` : ''}<optgroup label="Driver dari tim lain">${db.drivers.filter((d) => !team.includes(d.id)).map((d) => opt(d.id)).join('')}</optgroup>`;
}
function repairPick(plate) {
  $('rp-d').innerHTML = repairDrivers(plate, lastDriver(plate));
  icons();
}
function openRepair(orderId, preset) {
  if (!db.vehicles.length) return askAdmin();
  const o = orderId ? db.orders.find((x) => x.id === orderId) : null;
  const cars = db.vehicles.filter((v) => !v.retired), plate = o ? o.v : preset || cars[0].plate, driver = o ? orderDriver(o) : '';
  ui.up = { damage: o && o.photos ? 'foto-dari-laporan.jpg' : '' };
  const body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="sm:col-span-2">${faceField('Mobil dinas *', `<select id="rp-v" onchange="repairPick(this.value)" class="hidden">${options(cars.map((v) => [v.plate, v.plate]), plate)}</select>`, 'car', !!o)}</div>
      <div class="sm:col-span-2">${faceField(o && driver ? 'Driver yang melapor' : 'Driver terakhir memakai mobil ini <span class="font-normal text-[#9aa3bf]">(bisa diganti)</span>', `<select id="rp-d" class="hidden">${repairDrivers(plate, driver || lastDriver(plate))}</select>`, 'driver', !!(o && driver))}</div>
      ${field('Masalah *', `<textarea id="rp-issue" rows="3" placeholder="Misal: Rem berdecit dan terasa dalam saat diinjak" class="${FIELD} h-auto py-2">${o ? esc(o.issue) : ''}</textarea>`, 'sm:col-span-2')}
      <div id="zone-damage" class="sm:col-span-2">${uploadZone('damage')}</div>
    </div>${o ? `<div class="mt-4">${note('Dari laporan: ' + esc(o.source), 'b')}</div>` : ''}`;
  formModal('Ajukan Perbaikan', 'Admin menyetujui dulu sebelum kendaraan dibawa ke bengkel. Biaya diisi setelah perbaikan selesai.', body, 'Ajukan ke Admin', `saveRepair('${orderId || ''}')`);
}
function saveRepair(orderId) {
  const issue = $('rp-issue').value.trim();
  if (!issue) return formError('Isi masalah yang ditemukan.');
  if (!ui.up.damage) return formError('Foto bukti kerusakan wajib diunggah.');
  let o = orderId && db.orders.find((x) => x.id === orderId);
  if (!o) { o = { id: nextId(db.orders, 'WO-', 3), v: $('rp-v').value, source: 'Temuan Manager · ' + fmtDate(TODAY), priority: 'Rendah' }; db.orders.unshift(o); }
  Object.assign(o, { issue, driver: $('rp-d').value, photos: Math.max(o.photos || 0, 1), status: 'review', date: TODAY, note: '' });
  addLog(o, 'Manager: mengajukan perbaikan ke Admin');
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
  formModal(o.status === 'revision' ? 'Unggah Ulang Nota &amp; Bukti' : 'Catat Hasil Perbaikan', o.id + ' · ' + esc(o.issue), body, 'Kirim ke Admin', `saveFinish('${id}')`);
}
function saveFinish(id) {
  const o = db.orders.find((x) => x.id === id), actual = Number($('fn-cost').value);
  if (!actual) return formError('Isi biaya sesuai nota.');
  if (!ui.up.nota || !ui.up.work) return formError('Foto nota bengkel dan foto pengerjaan fisik wajib diunggah.');
  Object.assign(o, { actual, nota: true, work: 2, status: 'verify', note: '', sentAt: TODAY });
  addLog(o, 'Manager: mengirim nota dan foto pengerjaan');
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
    ${note(...(o.status === 'done' ? ['Status mobil kembali <b>SIAP JALAN</b> bila tidak ada masalah lain. Driver tetap cek sebelum berangkat.', 'g'] : o.status === 'rejected' ? ['Laporan ini tidak lagi memengaruhi status mobil.', 'n'] : o.status === 'report' && !isFatal(o) ? ['Status mobil: <b>SIAP DENGAN CATATAN</b> sampai laporan diteruskan ke Admin.', 'y'] : ['Status mobil: <b>TIDAK SIAP JALAN</b> sampai Admin memverifikasi perbaikan.', 'r']))}
    ${o.status === 'approved' ? `<div class="flex flex-wrap items-end gap-2">${field('Perkiraan selesai di bengkel', `<input id="wo-eta" type="date" min="${TODAY}" value="${o.eta || ''}" class="${FIELD}">`, 'flex-1 min-w-40')}${btn('Simpan Perkiraan', `saveEta('${id}')`)}</div>` : ''}
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${tripCard('Mobil dinas', vehicleImage(v, 'xs'), `<span class="font-mono">${o.v}</span>`, esc(v.model) + ' · ' + v.type, badge(v.status) + usedBadge(o.v), [])}${D(orderDriver(o)) ? driverCard(/^Temuan Manager/.test(o.source) ? 'Driver terakhir memakai' : 'Driver yang melapor', D(orderDriver(o))) : ''}</div>
    <div class="grid grid-cols-2 gap-3">${box('Biaya', cost + `<span class="block text-[11px] font-normal text-[#9aa3bf] font-sans">${costNote}</span>`, true)}${box('Sumber', esc(o.source))}</div>
    ${o.answer ? info('Jawaban Manager', esc(o.answer)) : ''}
    ${o.status === 'info' ? field('Jawaban untuk Admin *', `<textarea id="wo-answer" rows="3" class="${FIELD} h-auto py-2"></textarea>`) : ''}
    ${o.photos ? `<div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Kerusakan</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${shots('damage', o.photos, 'Kerusakan')}</div></div>` : ''}
    ${o.nota ? `<div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Nota Bengkel</h4><div class="h-44 rounded-xl border border-[#e4e8f0] bg-cover bg-center" style="background-image:url('${svgImg('nota')}');${o.status === 'revision' ? 'filter:blur(2px)' : ''}"></div></div><div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Foto Pengerjaan Fisik</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${shots('work', o.work, 'Pengerjaan')}</div></div>` : ''}
    ${(o.log || []).length ? `<div><h4 class="text-[13px] font-bold text-[#111827] mb-2.5">Riwayat Penanganan</h4><ol class="rounded-lg border border-[#e4e8f0] divide-y divide-[#f1f3f9]">${o.log.map((x) => `<li class="flex gap-3 px-3.5 py-2.5 text-[12.5px]"><span class="w-24 shrink-0 text-[#52607a]">${x.at}</span><span class="text-[#111827]">${esc(x.text)}</span></li>`).join('')}</ol></div>` : ''}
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
  addLog(o, 'Admin: ' + REPAIR[o.status][0]);
  if (action === 'pass') {
    o.doneAt = TODAY;
  }
  // Setelah kerusakan kritis ditutup, mobil baru boleh jalan lagi dengan cek baru.
  if (o.priority === 'Kritis' && REPAIR_HISTORY.includes(o.status) && !fatalOrder(o.v)) {
    voidChecks(o.v, 'mobil baru selesai ditangani', o.v + ' sudah selesai ditangani. Kirim cek baru sebelum berangkat.');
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
      <tbody class="divide-y divide-[#f1f3f9] text-[13px]">${rows || `<tr><td colspan="7" class="py-10 text-center text-sm text-[#9aa3bf]">${history ? 'Belum ada riwayat perbaikan.' : 'Belum ada perbaikan.'}</td></tr>`}</tbody></table></div>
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
const opStatus = (v) => [v.status, BADGES[v.status]];

// ─── Data Driver ───
const ADDRESSES = ['Jl. Pandanaran No. 12, Semarang Tengah', 'Jl. Majapahit No. 88, Pedurungan', 'Perum Graha Taman Asri Blok C-4, Tembalang', 'Jl. Setiabudi No. 45, Banyumanik', 'Jl. Siliwangi No. 210, Semarang Barat', 'Jl. Fatmawati No. 7, Pedurungan'];
function dProfile(d) {
  const h = hashOf(d.id);
  const simNo = (s) => String(hashOf(d.id + s)).padStart(12, '3').slice(-12).replace(/(\d{4})(\d{4})(\d{4})/, '$1-$2-$3');
  const sims = [{ type: d.sim, no: simNo(d.sim), exp: d.exp }];
  if (d.sim !== 'A') sims.push({ type: 'A', no: simNo('A'), exp: addDays(d.exp, 200 + (h % 300)) });
  return {
    phone: '08' + String(hashOf(d.id + 'hp')).padStart(10, '1').slice(-10).replace(/(\d{2})(\d{4})(\d{4})/, '$1-$2-$3'),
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
// IoT melekat pada kendaraan, jadi statusnya ada di sini. Kendaraan jabatan tidak dilacak.
function iotDetail(v) {
  if (v.holder) return '<p class="text-[12.5px] text-[#4b5675]">Tidak dipasang. Hanya kendaraan pool yang dilacak.</p>';
  const on = iotOn(v);
  return dl([['Status', badge(on ? 'Nyala' : 'Mati', on ? 'g' : 'r')], ['Data terakhir', v.iot ? esc(v.iot.last) : 'Kurang dari 15 menit lalu']])
    + `<p class="mt-3 text-[12.5px] text-[#4b5675]">${on ? 'Mobil bisa dilacak selama perjalanan.' : 'Mobil tidak bisa dilacak. Boleh dijadwalkan, tapi belum bisa berangkat sampai perangkatnya nyala.'}</p>`;
}
function vehiclePage(tab, slug) {
  const plate = plateFromSlug(slug);
  if (!plate) return notFound('Kendaraan', '#kesiapan/mobil');
  tab = tab || 'data';
  const v = V(plate), p = vProfile(v), u = vehicleUsage(v), op = opStatus(v), team = teamOf(plate);
  const header = `<div class="flex items-start gap-4">${vehicleImage(v)}<div class="min-w-0"><p class="font-mono text-[17px] font-bold text-[#111827]">${plate}</p><p class="text-[12.5px] text-[#9aa3bf]">${esc(v.model)} · ${v.type} · ${esc(p.holder)}</p><div class="mt-2 flex flex-wrap gap-1.5">${badge(op[0], op[1])}${usedBadge(plate)}</div><p class="mt-1.5 text-[12px] text-[#52607a]">${esc(v.reason)}</p><p class="mt-0.5 text-[12px] text-[#52607a]">${esc(usedText(plate) || STATUS_HINT[v.status])}</p></div></div>`;
  let body;
  if (tab === 'data') {
    body = `${sectionTitle('Data Armada')}${dl([['Plat nomor', `<span class="font-mono">${plate}</span>`], ['Brand', esc(p.brand)], ['Model', esc(p.model)], ['Kategori', esc(p.category)], ['Unit kerja / pemegang', esc(p.holder)], ['Odometer', num(v.odo) + ' km'], ['Status', badge(op[0], op[1])], ['Tahun kendaraan', p.year], ['Jenis BBM', esc(p.fuel)], ['No. rangka', `<span class="font-mono text-[12px]">${p.chassis}</span>`], ['No. mesin', `<span class="font-mono text-[12px]">${p.engine}</span>`], ['Catatan', esc(p.note || v.reason)]])}
      <div class="mt-5 pt-4 border-t border-[#e4e8f0]">${sectionTitle('Perangkat IoT')}${iotDetail(v)}</div>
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
  const actions = v.status === 'TIDAK DAPAT DIPAKAI' ? '' : isBlocked(v) ? repairButton(plate) : btn('Tugaskan', `openAssign('${plate}')`, 'primary', { icon: 'plus' });
  return detailPage(['#kesiapan/mobil', 'Kembali ke daftar mobil'], header, actions, tabsHtml, body);
}

// ─── Detail Driver ───
function driverPage(tab, id) {
  if (!D(id)) return notFound('Driver', '#kesiapan/driver');
  tab = tab || 'profile';
  const d = D(id), p = dProfile(d), s = dStatus(d), plate = teamPlate(id), perf = driverPerf(d);
  const header = `<div class="flex items-start gap-4">${driverAvatar(d)}<div class="min-w-0"><p class="text-[17px] font-bold text-[#111827]">${esc(d.name)}</p><p class="text-[12.5px] text-[#9aa3bf]">${plate ? teamRole(plate, id) + ' · ' + plate : 'Belum masuk tim'} · ${d.id}</p><div class="mt-2 flex flex-wrap gap-1.5">${badge(s[0])}${restBadge(d)}</div><p class="mt-1.5 text-[12px] text-[#52607a]">${esc(s[1])}</p>${restLine(d, 'mt-0.5')}</div></div>`;
  let body;
  if (tab === 'profile') {
    body = `${sectionTitle('Data Driver')}${dl([['Nama lengkap', esc(d.name)], ['Nomor telepon', p.phone], ['Alamat domisili', esc(p.address)], ['Tanggal bergabung', fmtDate(p.joined)], ['Status akun', badge(p.account[0], p.account[1])], ['Kompetensi kendaraan', d.types.join(', ')]])}`;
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
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">${statBox('Perjalanan', perf.trips, num(perf.km) + ' km')}${statBox('Jam mengemudi', fmtH(perf.hours).replace(' 00 m', ''), 'total ' + HISTORY_DAYS + ' hari')}${statBox('Pelanggaran', perf.speeding + perf.offroute, perf.speeding + ' ngebut · ' + perf.offroute + ' keluar rute')}</div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">${weekBars(weekly(perf.list.filter((x) => x.pre !== 'Gagal'), () => 1), 'perjalanan', 'Perjalanan per minggu')}
        <div><p class="text-[12px] font-semibold text-[#374151] mb-2">Ketelitian cek</p><div class="rounded-xl border border-[#e4e8f0] divide-y divide-[#f1f3f9] text-[12.5px]">${[['Cek dikirim', a.checks], ['Rata-rata durasi', a.checks ? fmtDur(a.avg) : '–'], ['Cek terlalu cepat', a.fast + '×'], ['Cek ditolak Manager', a.rejected + '×'], ['Kerusakan terlewat', a.missed + '×']].map(([k, val]) => `<div class="flex justify-between px-3.5 py-2"><span class="text-[#4b5675]">${k}</span><b class="text-[#111827]">${val}</b></div>`).join('')}</div></div></div>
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
      sub(p.trips + 'x', num(p.km) + ' km'), p.trips ? `<b class="text-[#111827]">${p.onTime}%</b>` : '–',
      sub(bad, notes ? notes + ' catatan cek' : a.checks ? 'cek teliti' : 'belum cek', bad ? 'text-rose-700' : ''),
      // Skor berwarna sesuai predikat; nama predikat tampil sebagai keterangan kecil.
      !p.trips ? '–' : sub(`<span class="${{ g: 'text-emerald-700', y: 'text-amber-700', r: 'text-rose-700' }[t[1]]}" title="${t[0]}">${p.score}</span>`, t[0])];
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
  if (!db[type].length) return toast(type === 'alerts' ? 'Belum ada peringatan untuk diekspor.' : 'Belum ada perjalanan untuk diekspor.');
  const rows = type === 'alerts'
    ? [['ID', 'Prioritas', 'Mobil', 'Temuan', 'Status', 'Respons'], ...db.alerts.map((a) => [a.id, a.level, a.v, a.title, a.state, a.response || ''])]
    : [['ID', 'Tanggal Berangkat', 'Jam Berangkat', 'Tanggal Kembali', 'Jam Kembali', 'Mobil', 'Driver', 'Kernet', 'Jenis', 'Tujuan Utama', 'Titik Singgah', 'Keperluan', 'Status', 'Keterangan', 'KM'], ...db.trips.map((t) => [t.id, t.date, t.start, endOf(t), t.end, t.v, D(t.d).name, t.kernet && D(t.kernet) ? D(t.kernet).name : '', TRIP_TYPES[t.tripType] || '', t.dest, (t.stops || []).join(' > '), t.purpose || '', t.stage, tripLabel(t).label, t.km])];
  // Awalan kutip tunggal mencegah teks dibaca sebagai rumus oleh spreadsheet.
  const cell = (x) => '"' + String(x ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const url = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'manager_' + type + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  toast('File CSV dibuat.');
}

// ═══════════ HALAMAN: TEMPLATE CHECKLIST ═══════════
// Perubahan ditampung sebagai draf per tipe. Checklist yang dipakai Driver baru berubah setelah disimpan.
const CHECK_TYPES = { bus: 'Bus', hiace: 'Hiace', car: 'Mobil Dinas', motor: 'Motor', pickup: 'Pickup' };
const checkBase = () => ([
  { name: 'Kendali', icon: 'gauge', items: [['Rem utama', 1], ['Rem parkir', 1], ['Kemudi', 1]] },
  { name: 'Roda', icon: 'circle-dot', items: [['Kondisi ban', 1], ['Tekanan ban', 1], ['Mur roda', 1]] },
  { name: 'Visibilitas', icon: 'lightbulb', items: [['Lampu utama', 1], ['Lampu sein', 1], ['Wiper', 1], ['Spion', 1]] },
  { name: 'Keselamatan Umum', icon: 'shield-check', items: [['Sabuk pengaman', 1], ['APAR', 1], ['Kotak P3K', 1]] },
  { name: 'Khusus Bus / Hiace', icon: 'door-open', only: ['bus', 'hiace'], items: [['Pintu darurat', 1], ['Palu pemecah kaca', 1]] },
  { name: 'Eksterior & Kenyamanan', icon: 'armchair', items: [['AC', 0], ['Body baret', 0], ['Lampu kabut', 0]] },
]);
// Isi standar yang berbeda dari checkBase() untuk tipe tertentu.
const STANDARD_ITEMS = {
  motor: {
    Kendali: [['Rem depan', 1], ['Rem belakang', 1], ['Setang', 1]],
    Roda: [['Kondisi ban', 1], ['Tekanan ban', 1], ['Rantai', 1]],
    Visibilitas: [['Lampu utama', 1], ['Lampu sein', 1], ['Lampu rem', 1], ['Spion', 1]],
    'Keselamatan Umum': [['Helm', 1], ['Klakson', 1]],
    'Eksterior & Kenyamanan': [['Body baret', 0], ['Jok', 0]],
  },
  pickup: {
    'Keselamatan Umum': [['Sabuk pengaman', 1], ['APAR', 1], ['Kotak P3K', 1], ['Pengunci bak belakang', 1], ['Tali pengikat muatan', 1]],
  },
};
const allowedGroups = (type) => checkBase().filter((g) => !g.only || g.only.includes(type));
const makeTemplate = (type) => allowedGroups(type).map((g) => ({ name: g.name, icon: g.icon, items: ((STANDARD_ITEMS[type] || {})[g.name] || g.items).map(([name, c]) => ({ name, critical: !!c })) }));
// Dibuat saat pertama dipakai, jadi data demo lama di localStorage tetap terbaca. Motor dan Pickup belum punya checklist.
const templates = () => db.templates || (db.templates = { bus: makeTemplate('bus'), hiace: makeTemplate('hiace'), car: makeTemplate('car'), motor: [], pickup: [] });
const savedItems = (type) => templates()[type].flatMap((g) => g.items);
// Dipakai syarat keberangkatan: hanya checklist yang sudah disimpan yang dihitung.
const hasChecklist = (vehicleType) => { const key = TYPE_KEY[vehicleType]; return !!key && savedItems(key).length > 0; };

const copyGroups = (groups) => groups.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i })) }));
const draftOf = (type) => ui.drafts[type] || templates()[type];
const editDraft = (type) => ui.drafts[type] || (ui.drafts[type] = copyGroups(templates()[type]));
const itemsOf = (type) => draftOf(type).flatMap((g) => g.items);
const sameGroups = (a, b) => JSON.stringify(a.filter((g) => g.items.length)) === JSON.stringify(b.filter((g) => g.items.length));
const isDirty = (type) => !!ui.drafts[type] && !sameGroups(ui.drafts[type], templates()[type]);
const dirtyTypes = () => Object.keys(CHECK_TYPES).filter(isDirty);
const currentType = () => route()[1];

const TPL_BTN = 'h-9 px-3.5 text-[12.5px] font-semibold rounded-[7px] transition-colors flex items-center gap-1.5 whitespace-nowrap';
const TPL_PRIMARY = TPL_BTN + ' bg-[#2563eb] text-white hover:bg-[#1d4ed8] disabled:opacity-40 disabled:pointer-events-none shadow-xs';
const TPL_PLAIN = TPL_BTN + ' border border-[#d0d6e8] bg-white text-[#374151] hover:bg-[#f5f7fb]';
const LEVEL = {
  must: { label: 'Wajib lolos', text: 'Jika bermasalah, mobil tidak boleh jalan.' },
  note: { label: 'Boleh jalan dengan catatan', text: 'Jika bermasalah, mobil tetap boleh jalan dan masalahnya dicatat.' },
};

function typeList() {
  const q = ui.typeQuery.trim().toLowerCase();
  const tag = (text) => `<span class="text-[10.5px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap bg-amber-50 text-amber-700 border-amber-200">${text}</span>`;
  return Object.entries(CHECK_TYPES).filter(([, v]) => v.toLowerCase().includes(q)).map(([k, v]) => {
    const n = itemsOf(k).length, active = k === currentType();
    const count = isDirty(k) ? tag('Belum disimpan') : n ? `<span class="text-[11px] whitespace-nowrap ${active ? 'text-white/70' : 'text-[#9aa3bf]'}">${n} item</span>` : tag('Belum ada');
    return `<li><button type="button" onclick="setType('${k}')" aria-current="${active}" class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-[13px] font-semibold transition-colors ${active ? 'bg-[#222845] text-white' : 'text-[#1a1f36] hover:bg-[#f5f7fb]'}"><span class="truncate">${v}</span>${count}</button></li>`;
  }).join('') || '<li class="px-3 py-4 text-center text-[12px] text-[#9aa3bf]">Tipe tidak ditemukan.</li>';
}

// Panduan langkah, tampil selama tipe ini belum punya checklist tersimpan.
function tplSteps(filled) {
  const now = filled ? 2 : 1;
  return `<ol class="grid grid-cols-2 xl:grid-cols-4 gap-2 mb-5">${['Pilih tipe kendaraan', 'Isi daftar item', 'Tentukan yang wajib lolos', 'Simpan'].map((text, i) => {
    const done = i < now, active = i === now;
    return `<li ${active ? 'aria-current="step"' : ''} class="flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 ${active ? 'border-[#2563eb] bg-blue-50' : 'border-[#e4e8f0] bg-white'}">
      <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? 'bg-emerald-500 text-white' : active ? 'bg-[#2563eb] text-white' : 'bg-[#f1f3f9] text-[#52607a]'}">${done ? icon('check', 'size-3.5') : i + 1}</span>
      <span class="text-[12px] font-semibold leading-snug ${active ? 'text-[#1d4ed8]' : 'text-[#52607a]'}">${text}</span></li>`;
  }).join('')}</ol>`;
}

function tplEmpty(type) {
  const label = CHECK_TYPES[type], sources = Object.entries(CHECK_TYPES).filter(([k]) => k !== type && itemsOf(k).length);
  const total = makeTemplate(type).reduce((n, g) => n + g.items.length, 0);
  return `<div class="bg-white border border-dashed border-[#d0d6e8] rounded-[10px] px-5 py-10 text-center">
      ${icon('clipboard-list', 'size-8 mx-auto text-amber-500')}
      <h3 class="mt-3 text-[15px] font-bold text-[#1a1f36]">Belum ada checklist untuk ${label}</h3>
      <p class="mt-1 text-[12.5px] text-[#52607a] max-w-md mx-auto">Checklist ini diisi Driver sebelum berangkat. Mulai dari daftar standar, lalu sesuaikan dengan kebutuhan Anda.</p>
      <div class="mt-5 flex flex-col sm:flex-row justify-center gap-2">
        <button type="button" onclick="useStandard()" class="${TPL_PRIMARY} justify-center h-10">${icon('list-checks')} Gunakan template standar (${total} item)</button>
        <button type="button" onclick="openAddItem()" class="${TPL_PLAIN} justify-center h-10">${icon('plus')} Buat dari nol</button>
      </div>
      ${sources.length ? `<div class="mt-6 pt-5 border-t border-[#f1f3f9] max-w-sm mx-auto">
        <label for="copy-from" class="block text-[12px] text-[#52607a] mb-2">Atau salin dari tipe lain</label>
        <div class="flex gap-2"><select id="copy-from" class="${FIELD}">${options(sources.map(([k, v]) => [k, v + ' (' + itemsOf(k).length + ' item)']))}</select>
        <button type="button" onclick="copyTemplate()" class="${TPL_PLAIN} justify-center h-10">${icon('copy')} Salin</button></div>
      </div>` : ''}
    </div>`;
}

function pageTemplate(type) {
  const label = CHECK_TYPES[type], groups = draftOf(type), all = itemsOf(type), dirty = isDirty(type), isNew = !savedItems(type).length;
  const missing = Object.keys(CHECK_TYPES).filter((k) => !savedItems(k).length).length;
  const row = (it, gi, ii) => `<li class="flex items-center gap-3 px-4 sm:px-5 py-3">
      <span class="text-[13px] font-medium text-[#1a1f36] flex-1 min-w-0">${esc(it.name)}</span>
      <span class="text-[10.5px] font-bold px-2 py-1 rounded-md border text-center ${it.critical ? TONE.r : TONE.y}">${it.critical ? LEVEL.must.label : LEVEL.note.label}</span>
      <button type="button" role="switch" aria-checked="${it.critical}" aria-label="Wajib lolos: ${esc(it.name)}" title="${it.critical ? 'Ubah jadi boleh jalan dengan catatan' : 'Ubah jadi wajib lolos'}" onclick="toggleCritical(${gi}, ${ii})" class="relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${it.critical ? 'bg-rose-500' : 'bg-[#d0d6e8]'}"><span class="absolute top-0.5 left-0.5 size-4.5 rounded-full bg-white shadow transition-transform ${it.critical ? 'translate-x-4.5' : ''}"></span></button>
      <button type="button" onclick="removeItem(${gi}, ${ii})" aria-label="Hapus ${esc(it.name)}" class="w-8 h-8 shrink-0 flex items-center justify-center rounded-md text-[#9aa3bf] hover:bg-[#fef2f2] hover:text-[#dc2626] transition-colors" title="Hapus item">${icon('trash-2')}</button>
    </li>`;
  const dirtyBar = dirty ? `<div role="status" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-2.5 mb-5 text-[12.5px] text-amber-800">
      <p class="flex items-center gap-2">${icon('circle-alert', 'size-4 shrink-0')}<span><b>Belum disimpan.</b> ${isNew ? 'Checklist ini belum bisa dipakai Driver.' : 'Driver masih memakai checklist yang lama.'}</span></p>
      <button type="button" onclick="discardDraft()" class="font-semibold underline hover:no-underline">Batalkan perubahan</button>
    </div>` : '';
  const body = !all.length ? tplEmpty(type)
    : `<div class="rounded-[10px] border border-[#e4e8f0] bg-white px-4 py-3 mb-5 text-[12.5px] leading-relaxed text-[#52607a] space-y-1">
        <p><b class="text-rose-700">${LEVEL.must.label}:</b> ${LEVEL.must.text}</p>
        <p><b class="text-amber-700">${LEVEL.note.label}:</b> ${LEVEL.note.text}</p>
        <p>Geser sakelar di tiap item untuk mengubahnya.</p>
      </div>
      <div class="space-y-4">${groups.map((g, gi) => (!g.items.length ? '' : `<section class="bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
        <header class="px-5 py-3 border-b border-[#e4e8f0] bg-[#f8f9fc] flex items-center gap-2.5">${icon(g.icon, 'size-4 text-[#52607a]')}<h3 class="text-[13px] font-bold text-[#1a1f36]">${esc(g.name)}</h3><span class="ml-auto text-[11px] text-[#9aa3bf]">${g.items.length} item</span></header>
        <ul class="divide-y divide-[#f1f3f9]">${g.items.map((it, ii) => row(it, gi, ii)).join('')}</ul>
      </section>`)).join('')}</div>`;
  return head('Template Checklist', 'Atur daftar yang harus dicek Driver sebelum berangkat, untuk tiap tipe kendaraan.') +
    `<div class="flex flex-col lg:flex-row lg:items-start gap-5">
      <div class="lg:hidden">
        <label for="type-select" class="block text-xs font-semibold text-[#374151] mb-1.5">Tipe Kendaraan</label>
        <select id="type-select" onchange="setType(this.value)" class="${FIELD}">${options(Object.entries(CHECK_TYPES).map(([k, v]) => [k, v + (isDirty(k) ? ' (belum disimpan)' : itemsOf(k).length ? ' (' + itemsOf(k).length + ' item)' : ' (belum ada checklist)')]), type)}</select>
      </div>
      <aside class="hidden lg:flex flex-col w-64 shrink-0 sticky top-[4.5rem] max-h-[calc(100vh-9rem)] bg-white border border-[#e4e8f0] rounded-[10px] shadow-xs overflow-hidden">
        <div class="p-3 border-b border-[#e4e8f0]">
          <p class="text-[12px] font-semibold text-[#52607a] mb-2">Tipe Kendaraan</p>
          <input type="search" value="${esc(ui.typeQuery)}" oninput="ui.typeQuery=this.value;$('type-list').innerHTML=typeList()" placeholder="Cari tipe..." aria-label="Cari tipe kendaraan" class="w-full h-9 px-3 text-[13px] border border-[#d0d6e8] rounded-[7px] text-[#1a1f36] focus:outline-none focus:border-[#2563eb]">
        </div>
        <ul id="type-list" class="flex-1 overflow-y-auto p-2 space-y-1">${typeList()}</ul>
        ${missing ? `<p class="px-3 py-2.5 border-t border-[#e4e8f0] text-[11.5px] font-semibold text-amber-700">${missing} tipe belum punya checklist</p>` : ''}
      </aside>
      <div class="flex-1 min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 min-h-9">
          <h2 class="text-lg font-bold text-[#1a1f36]">${label}</h2>
          <div class="flex items-center gap-2">
            ${all.length ? `<button type="button" onclick="openAddItem()" class="${TPL_PLAIN}">${icon('plus')} Tambah Item</button>` : ''}
            ${all.length || dirty ? `<button type="button" onclick="saveTemplate()" ${dirty ? '' : 'disabled title="Belum ada perubahan"'} class="${TPL_PRIMARY}">${icon('save')} Simpan Template</button>` : ''}
          </div>
        </div>
        ${isNew ? tplSteps(all.length > 0) : ''}${dirtyBar}${body}
      </div>
    </div>`;
}
function setType(type) { history.replaceState(null, '', '#' + type); render(); }
function toggleCritical(gi, ii) { const it = editDraft(currentType())[gi].items[ii]; it.critical = !it.critical; render(); }
function removeItem(gi, ii) { editDraft(currentType())[gi].items.splice(ii, 1); render(); }
function discardDraft() { delete ui.drafts[currentType()]; render(); toast('Perubahan dibatalkan.'); }
// Template standar dan salin hanya dipakai saat checklist masih kosong, jadi tidak menimpa data.
function useStandard() {
  const type = currentType();
  if (itemsOf(type).length) return;
  ui.drafts[type] = makeTemplate(type);
  render();
  toast('Template standar dimuat. Sesuaikan itemnya, lalu simpan.');
}
function copyTemplate() {
  const type = currentType(), from = $('copy-from').value;
  if (!from || itemsOf(type).length) return;
  const names = allowedGroups(type).map((g) => g.name);
  ui.drafts[type] = copyGroups(draftOf(from).filter((g) => names.includes(g.name)));
  render();
  toast('Disalin dari ' + CHECK_TYPES[from] + '. Sesuaikan itemnya, lalu simpan.');
}
function openAddItem() {
  const level = (key, dot) => `<label class="flex items-start gap-3 rounded-lg border border-[#e4e8f0] px-3 py-2.5 cursor-pointer hover:bg-[#f8f9fc]">
      <input type="radio" name="n-level" value="${key}" required class="mt-0.5 size-4 shrink-0 ${dot}">
      <span><span class="block text-[13px] font-semibold text-[#111827]">${LEVEL[key].label}</span><span class="block text-[11.5px] text-[#52607a]">${LEVEL[key].text}</span></span>
    </label>`;
  $('modal-root').innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div class="fixed inset-0 bg-black/50" onclick="closeModal()"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="n-title" class="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-[#e4e8f0] p-6 z-10">
      <div class="flex items-center justify-between pb-3 border-b border-gray-100 mb-4"><h3 id="n-title" class="text-base font-bold text-[#111827]">Tambah Item untuk ${CHECK_TYPES[currentType()]}</h3><button type="button" onclick="closeModal()" title="Tutup" class="text-gray-400 hover:text-gray-600 p-1">${icon('x', 'size-5')}</button></div>
      <form onsubmit="addItem(event)">
        <div class="space-y-3.5">
          ${field('Apa yang harus dicek? *', `<input id="n-name" required placeholder="Misal: Kondisi wiper" class="${FIELD}">`)}
          ${field('Kelompok *', `<select id="n-group" class="${FIELD}">${options(allowedGroups(currentType()).map((g) => g.name))}</select>`)}
          <fieldset><legend class="text-xs font-semibold text-[#374151] mb-1.5">Jika item ini bermasalah? *</legend><div class="space-y-2">${level('must', 'accent-rose-600')}${level('note', 'accent-amber-500')}</div></fieldset>
          <p id="n-added" role="status" class="text-[12px] font-semibold text-emerald-700"></p>
        </div>
        <div class="mt-4 flex flex-wrap justify-end gap-2.5 pt-4 border-t border-gray-100">
          <button type="button" onclick="closeModal()" class="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg">Tutup</button>
          <button type="submit" value="more" class="px-4 py-2 text-xs font-semibold text-[#374151] border border-[#d0d6e8] hover:bg-[#f5f7fb] rounded-lg">Tambah &amp; isi lagi</button>
          <button type="submit" value="done" class="px-4 py-2 text-xs font-semibold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg shadow-xs">Tambah</button>
        </div>
      </form>
    </div>
  </div>`;
  icons();
  $('n-name').focus();
}
function addItem(e) {
  e.preventDefault();
  const type = currentType(), name = $('n-name').value.trim(), groupName = $('n-group').value;
  if (!name) return toast('Isi nama item.');
  const draft = editDraft(type), allowed = allowedGroups(type), order = allowed.map((g) => g.name);
  let group = draft.find((g) => g.name === groupName);
  if (!group) {
    group = { name: groupName, icon: allowed.find((g) => g.name === groupName).icon, items: [] };
    draft.push(group);
    draft.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  }
  group.items.push({ name, critical: document.querySelector('input[name="n-level"]:checked').value === 'must' });
  render();
  if (e.submitter && e.submitter.value === 'more') {
    $('n-added').textContent = '"' + name + '" ditambahkan. Total ' + itemsOf(type).length + ' item.';
    $('n-name').value = '';
    document.querySelectorAll('input[name="n-level"]').forEach((r) => { r.checked = false; });
    $('n-name').focus();
    return;
  }
  closeModal();
  toast('Item ditambahkan. Jangan lupa simpan template.');
}
function storeDrafts(types) {
  types.forEach((type) => { templates()[type] = ui.drafts[type].filter((g) => g.items.length); delete ui.drafts[type]; });
  save();
}
const emptyWarning = (types) => `Tipe <b>${types.map((k) => CHECK_TYPES[k]).join(', ')}</b> tidak akan punya checklist. Semua kendaraan tipe ini <b>tidak bisa diberangkatkan</b> sampai checklist diisi lagi.`;
function saveTemplate(sure) {
  const type = currentType();
  if (!isDirty(type)) return;
  if (!itemsOf(type).length && !sure) return modal('Kosongkan checklist?', CHECK_TYPES[type], note(emptyWarning([type]), 'r'), btn('Batal', 'closeModal()') + btn('Ya, kosongkan', 'saveTemplate(true)', 'danger', { icon: 'trash-2' }));
  storeDrafts([type]);
  commit('Template ' + CHECK_TYPES[type] + ' berhasil disimpan.');
}
// Pindah halaman saat masih ada draf: tahan dulu dan tanyakan. target adalah alamat file tujuan.
function askLeave(target) {
  const types = dirtyTypes(), emptied = types.filter((k) => !itemsOf(k).length);
  ui.leaveTo = target;
  modal('Simpan perubahan dulu?', 'Template Checklist', `<p class="text-[13px] text-[#374151]">Perubahan checklist <b>${types.map((k) => CHECK_TYPES[k]).join(', ')}</b> belum disimpan.</p>${emptied.length ? note(emptyWarning(emptied), 'r') : ''}`,
    btn('Tetap di sini', 'closeModal()') + btn('Buang perubahan', 'leaveTemplate(false)', 'danger') + btn('Simpan & lanjut', 'leaveTemplate(true)', 'primary', { icon: 'save' }));
}
function leaveTemplate(keep) {
  if (keep) storeDrafts(dirtyTypes());
  // Draf dikosongkan dulu supaya browser tidak bertanya lagi.
  ui.drafts = {};
  location.href = ui.leaveTo;
}
window.addEventListener('beforeunload', (e) => { if (dirtyTypes().length) { e.preventDefault(); e.returnValue = ''; } });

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
  if (file !== PAGE_FILES[CURRENT] && dirtyTypes().length) return askLeave(url);
  if (file === PAGE_FILES[CURRENT]) location.hash = tab ? '#' + tab : '';
  else location.href = url;
}
// Tautan "#halaman/..." di isi halaman diganti alamat file supaya bisa dibuka di tab baru juga.
function fixLinks(rootEl) {
  if (!rootEl || !rootEl.querySelectorAll) return;
  rootEl.querySelectorAll('a[href^="#"]').forEach((a) => { const h = a.getAttribute('href'); if (PAGE_FILES[h.slice(1).split('/')[0]]) a.setAttribute('href', toUrl(h)); });
}
// Tautan ke file lain (sidebar, isi halaman) ditahan bila checklist belum disimpan.
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href]'), url = a ? a.getAttribute('href') : '';
  if (!a || url.startsWith('#') || url.split('#')[0] === PAGE_FILES[CURRENT] || e.ctrlKey || e.metaKey || a.target === '_blank' || !dirtyTypes().length) return;
  e.preventDefault();
  askLeave(url);
});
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
  const tail = location.hash.slice(1), picked = CURRENT !== 'penugasan' ? '' : tail === 'hari-ini' ? TODAY : (tail.match(/^\d{4}-\d{2}-\d{2}$/) || [])[0];
  if (picked && !isNaN(day(picked))) ui.selected = ui.calDate = picked;
  // Alamat manager-kesiapan.html#mobil/perlu-diganti langsung memilih kategorinya.
  const [page, tab] = route(), key = tail.split('/')[1];
  ui.readyFilter = page === 'kesiapan' && (READY_LABELS[tab] || []).some(([k]) => k === key) ? key : 'all'; ui.readyQuery = '';
  // Alamat manager.html#jadwal langsung membuka tab Jadwal Kendaraan.
  if (page === 'dashboard' && tab === 'jadwal') ui.dashView = 'kalender';
  render();
  window.scrollTo(0, 0);
  // Di layar kecil daftar ada di bawah kartu, jadi langsung digeser ke kategori yang dipilih.
  if (ui.readyFilter !== 'all' && $('ready-body').getBoundingClientRect().top > window.innerHeight * 0.75) $('ready-top').scrollIntoView();
  if (route()[1] === 'berangkat' && $('dispatch-panel')) $('dispatch-panel').scrollIntoView({ behavior: 'smooth' });
}
window.addEventListener('hashchange', () => { setSidebar(false); closeModal(); openFromHash(); });
// Menunggu sidebar.js selesai memberi class pada menu sebelum render pertama.
document.addEventListener('DOMContentLoaded', openFromHash);
