(function () {
  'use strict';

  const REST_REMINDER = 4;
  const REST_MINUTES = 30;
  const CHECK_RULES = { secPerItem: 20, poolRadius: 200, mustPhoto: ['Kondisi ban', 'Lampu utama'], randomPhotos: 2 };
  const REJECT_REASONS = ['Kondisi mobil tidak sesuai laporan', 'Cek diisi terlalu cepat', 'Tidak dikirim dari pool', 'Foto tidak jelas', 'Lainnya'];
  const SIM_CLASSES = ['A', 'B1', 'B2'];
  const REQUIRED_SIM = { bus: 'B2', hiace: 'B1', mobil: 'A' };
  const SIM_WARN_DAYS = 60;
  const AUDIT_NOTICE = 'Auditor boleh membuka data terkait temuan yang masih aktif. Setiap akses dicatat.';
  const CONSENT_VERSION = 'v2.0-2026';
  const STORAGE_KEY = 'nexa_driver_webview_v2';
  const OFFLINE_QUEUE_ENABLED = false;
  const OFFLINE_MESSAGE = 'Tidak ada sinyal. Sambungkan internet untuk mengirim.';
  const SESSION_KEY = 'nexa_driver_session_v1';
  const REMEMBER_EMAIL_KEY = 'nexa_driver_remember_email_v1';
  const LEAFLET_CSS_HREF = 'assets/driver/vendor/leaflet/leaflet.css';
  const LEAFLET_JS_SRC = 'assets/driver/vendor/leaflet/leaflet.js';
  const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

  const PLACE_COORDS = {
    'Pool Kantor Pusat': [-6.1865, 106.8235],
    'Kantor Wilayah Jakarta Selatan, Jl. TB Simatupang No. 18': [-6.2923, 106.8098],
    'Gedung Kementerian Perhubungan, Jl. Medan Merdeka Barat No. 8': [-6.1745, 106.8228],
    'Balai Diklat Bandung, Jl. Soekarno-Hatta No. 456, Bandung': [-6.9478, 107.6378],
    'Bandara Soekarno-Hatta Terminal 3, Tangerang': [-6.1186, 106.6637],
    'Kantor Cabang Bekasi, Jl. Ahmad Yani No. 22': [-6.2416, 106.9924],
    'Kantor Pelayanan Pelabuhan Tanjung Priok, Jakarta Utara': [-6.1088, 106.8806]
  };
  const DEFAULT_COORD = [-6.2088, 106.8456];

  const PRE_CHECKLIST = [
    {
      group: 'Kendali',
      items: [
        { id: 'rem', name: 'Rem utama', critical: true, suggestion: 'Rem blong' },
        { id: 'parkir', name: 'Rem parkir', critical: true, suggestion: 'Tidak menahan' },
        { id: 'kemudi', name: 'Kemudi', critical: true, suggestion: 'Oblak / berat' }
      ]
    },
    {
      group: 'Roda',
      items: [
        { id: 'ban', name: 'Kondisi ban', critical: true, suggestion: 'Ban gundul' },
        { id: 'tekanan', name: 'Tekanan ban', critical: true, suggestion: 'Kurang angin' },
        { id: 'mur', name: 'Mur roda', critical: true, suggestion: 'Longgar' }
      ]
    },
    {
      group: 'Visibilitas',
      items: [
        { id: 'lampu', name: 'Lampu utama', critical: true, suggestion: 'Lampu kiri mati' },
        { id: 'sein', name: 'Lampu sein', critical: true, suggestion: 'Tidak berkedip' },
        { id: 'wiper', name: 'Wiper', critical: true, suggestion: 'Karet sobek' },
        { id: 'spion', name: 'Spion', critical: true, suggestion: 'Kaca retak' }
      ]
    },
    {
      group: 'Keselamatan Umum',
      items: [
        { id: 'sabuk', name: 'Sabuk pengaman', critical: true, suggestion: 'Tidak berfungsi' },
        { id: 'apar', name: 'APAR', critical: true, suggestion: 'Kedaluwarsa' },
        { id: 'p3k', name: 'Kotak P3K', critical: true, suggestion: 'Isi tidak lengkap' }
      ]
    },
    {
      group: 'Khusus Bus / Hiace',
      only: ['bus', 'hiace'],
      items: [
        { id: 'darurat', name: 'Pintu darurat', critical: true, suggestion: 'Macet' },
        { id: 'palu', name: 'Palu pemecah kaca', critical: true, suggestion: 'Tidak ada' }
      ]
    },
    {
      group: 'Eksterior & Kenyamanan',
      items: [
        { id: 'ac', name: 'AC', critical: false, suggestion: 'Tidak dingin' },
        { id: 'body', name: 'Body baret', critical: false, suggestion: 'Baret di pintu' },
        { id: 'kabut', name: 'Lampu kabut', critical: false, suggestion: 'Lampu mati' }
      ]
    }
  ];

  function checklistFor(vehicle) {
    return PRE_CHECKLIST.filter(group => !group.only || group.only.includes(vehicle.kind));
  }

  function pickRandomPhotos(items, previous = []) {
    const pool = items.filter(item => !CHECK_RULES.mustPhoto.includes(item.name));
    const ids = [];
    while (ids.length < CHECK_RULES.randomPhotos) {
      ids.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    }
    if (ids.every(id => previous.includes(id))) ids[0] = pool[0].id;
    return ids;
  }

  const POST_ITEMS = [
    { id: 'p-rem', name: 'Rem & kemudi', critical: true, suggestion: 'Rem kurang pakem' },
    { id: 'p-body', name: 'Body & kaca', suggestion: 'Ada kerusakan baru' },
    { id: 'p-ban', name: 'Ban', critical: true, suggestion: 'Aus / bocor' },
    { id: 'p-lampu', name: 'Lampu & kelistrikan', critical: true, suggestion: 'Bermasalah' },
    { id: 'p-mesin', name: 'Suara / getaran mesin', suggestion: 'Tidak normal' },
    { id: 'p-bersih', name: 'Kebersihan kabin', suggestion: 'Kotor' },
    { id: 'p-barang', name: 'Barang tertinggal', suggestion: 'Ada barang' }
  ];

  const REPORT_CATEGORIES = {
    kerusakan: [
      'Rem & Kemudi',
      'Ban & Roda',
      'Lampu & Kelistrikan',
      'Mesin',
      'AC & Kabin',
      'Body & Kaca',
      'Lainnya'
    ],
    insiden: [
      'Tabrakan / Senggolan',
      'Mogok di Jalan',
      'Ban Pecah',
      'Pelanggaran Lalu Lintas',
      'Kondisi Darurat Lainnya'
    ]
  };

  // In-memory only: health answers and photo data URLs are never persisted to localStorage
  const photoStore = new Map();
  let declDraft = { sleep: null, condition: '', drowsyMed: '' };
  const preDrafts = {};
  const postDrafts = {};
  let reportDraft = { type: 'kerusakan', category: '', description: '', injured: '', photoKey: '' };

  let scheduleSelectedDate = '';
  let scheduleLoadedOnce = false;
  let scheduleLoading = false;
  let scheduleTimerId = null;
  let toastTimerId = null;
  let pendingConfirmAction = null;
  let activeCorrectionTripId = null;
  let lastRoute = '#/beranda';
  let currentRoute = '#/beranda';
  let pendingPostLoginRoute = '';
  let pairingBusyTripId = null;
  let pairingTimerId = null;
  let leafletLoadPromise = null;
  let activeLeafletMap = null;

  // ---- WIB (Asia/Jakarta) Date & Time Helpers ----

  function formatWibDateKey(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    return map.year + '-' + map.month + '-' + map.day;
  }

  function getTodayWib(now) {
    return formatWibDateKey(now || new Date());
  }

  function addDaysToWibKey(dateKey, deltaDays) {
    const parts = dateKey.split('-').map(Number);
    const utc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays, 12, 0, 0));
    return formatWibDateKey(utc);
  }

  function diffDaysWib(targetKey, baseKey) {
    const a = targetKey.split('-').map(Number);
    const b = baseKey.split('-').map(Number);
    const msA = Date.UTC(a[0], a[1] - 1, a[2]);
    const msB = Date.UTC(b[0], b[1] - 1, b[2]);
    return Math.round((msA - msB) / 86400000);
  }

  function getNowTimeWib(now) {
    const d = now || new Date();
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d).replace('.', ':') + ' WIB';
  }

  function getNowStampWib(now) {
    const d = now || new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(d);
    const m = {};
    parts.forEach(function (p) { m[p.type] = p.value; });
    return m.day + '/' + m.month + '/' + m.year + ' ' + m.hour + ':' + m.minute + ' WIB';
  }

  function formatDateLongId(dateKey) {
    const parts = dateKey.split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d);
  }

  function formatDateShortId(dateKey) {
    const parts = dateKey.split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(d);
  }

  function getDayStripMeta(dateKey) {
    const parts = dateKey.split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    const weekday = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short'
    }).format(d);
    return { weekday: weekday.slice(0, 3), dayNum: String(parts[2]) };
  }

  function formatKm(num) {
    if (typeof num !== 'number' || !isFinite(num)) return '-';
    return num.toLocaleString('id-ID') + ' km';
  }

  function formatHoursMinutes(totalMinutes) {
    const safe = Math.max(0, Math.floor(totalMinutes || 0));
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return h ? h + ' jam' + (m ? ' ' + m + ' menit' : '') : m + ' menit';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---- Seed & Persistence ----

  function createSeedState(now) {
    const today = getTodayWib(now);
    const tomorrow = addDaysToWibKey(today, 1);
    const plus2 = addDaysToWibKey(today, 2);
    const plus3 = addDaysToWibKey(today, 3);
    const minus1 = addDaysToWibKey(today, -1);
    const minus3 = addDaysToWibKey(today, -3);

    return {
      version: 2,
      seedDateWib: today,
      rest: { atMs: 0, extraMinutes: 0 },
      simScheduleError: false,
      consentAcceptedVersion: null,
      lastSyncWib: getNowStampWib(now),
      driver: {
        name: 'Budi Santoso',
        driverId: 'DRV-0412',
        unit: 'Pool Kantor Pusat',
        licenses: [
          { type: 'B1', number: '8804-1209-004122', expiryWib: addDaysToWibKey(today, 135) },
          { type: 'A', number: '8804-1209-004123', expiryWib: addDaysToWibKey(today, 310) }
        ],
        renewals: [],
        mcuExpiryWib: addDaysToWibKey(today, 210)
      },
      declaration: null,
      vehicles: {
        'veh-1': {
          id: 'veh-1',
          kind: 'hiace',
          label: 'Hiace',
          model: 'Toyota Hiace Commuter',
          plate: 'B 5678 CD',
          pool: 'Pool Kantor Pusat',
          lastOdometer: 61200,
          status: 'BELUM DINILAI',
          statusReason: 'Belum diperiksa hari ini.',
          blockReason: null,
          minorFindings: [],
          repairEvidence: null
        },
        'veh-2': {
          id: 'veh-2',
          kind: 'hiace',
          label: 'Hiace',
          model: 'Toyota Hiace Premio',
          plate: 'B 9012 EF',
          pool: 'Pool Kantor Pusat',
          lastOdometer: 34850,
          status: 'BELUM DINILAI',
          statusReason: 'Unit pengganti siap untuk diperiksa.',
          blockReason: null,
          minorFindings: [],
          repairEvidence: null
        },
        'veh-4': {
          id: 'veh-4', kind: 'mobil', label: 'Mobil Dinas', model: 'Toyota Avanza',
          plate: 'B 4201 AB', pool: 'Pool Kantor Pusat', lastOdometer: 31700,
          status: 'BELUM DINILAI', statusReason: 'Belum diperiksa.',
          blockReason: null, minorFindings: [], repairEvidence: null
        },
        'veh-3': {
          id: 'veh-3',
          kind: 'bus',
          label: 'Bus',
          model: 'Mercedes-Benz OF 1623',
          plate: 'B 7120 XA',
          pool: 'Pool Kantor Pusat',
          lastOdometer: 89400,
          status: 'BELUM DINILAI',
          statusReason: 'Belum diperiksa.',
          blockReason: null,
          minorFindings: [],
          repairEvidence: null
        }
      },
      trips: [
        {
          id: 'trip-today-1',
          dateWib: today,
          returnDateWib: today,
          departTime: '07:30',
          returnTime: '11:30',
          tripType: 'Antar jemput',
          suratTugas: 'ST/2026/OPS/0412',
          vehicleId: 'veh-1',
          destinations: ['Kantor Wilayah Jakarta Selatan, Jl. TB Simatupang No. 18'],
          purpose: 'Antar jemput tim operasional rapat koordinasi triwulan',
          kernet: null,
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'scheduled',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: null,
          finishedAtWib: null,
          devicePairedAtWib: null,
          durationMinutes: 0,
          distanceKm: null,
          preCheck: null,
          postCheck: null,
          corrections: []
        },
        {
          id: 'trip-today-2',
          dateWib: today,
          returnDateWib: today,
          departTime: '14:00',
          returnTime: '17:30',
          tripType: 'Antar jemput',
          suratTugas: 'ST/2026/OPS/0415',
          vehicleId: 'veh-1',
          destinations: [
            'Gedung Kementerian Perhubungan, Jl. Medan Merdeka Barat No. 8',
            'Pool Kantor Pusat'
          ],
          purpose: 'Antar jemput staf pengiriman dokumen izin operasional',
          kernet: null,
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'scheduled',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: null,
          finishedAtWib: null,
          devicePairedAtWib: null,
          durationMinutes: 0,
          distanceKm: null,
          preCheck: null,
          postCheck: null,
          corrections: []
        },
        {
          id: 'trip-tomorrow',
          dateWib: tomorrow,
          returnDateWib: plus2,
          departTime: '06:00',
          returnTime: '17:00',
          tripType: 'Menginap',
          suratTugas: 'ST/2026/OPS/0420',
          vehicleId: 'veh-3',
          destinations: ['Balai Diklat Bandung, Jl. Soekarno-Hatta No. 456, Bandung'],
          purpose: 'Pengantaran peserta pelatihan keselamatan kerja (2 hari)',
          kernet: 'Hendro Wijaya',
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'scheduled',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: null,
          finishedAtWib: null,
          devicePairedAtWib: null,
          durationMinutes: 0,
          distanceKm: null,
          preCheck: null,
          postCheck: null,
          corrections: []
        },
        {
          id: 'trip-plus3',
          dateWib: plus3,
          returnDateWib: plus3,
          departTime: '08:30',
          returnTime: '13:00',
          tripType: 'Antar jemput',
          suratTugas: 'ST/2026/OPS/0428',
          vehicleId: 'veh-1',
          destinations: ['Bandara Soekarno-Hatta Terminal 3, Tangerang'],
          purpose: 'Penjemputan tamu dinas dari kantor cabang Surabaya',
          kernet: null,
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'scheduled',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: null,
          finishedAtWib: null,
          devicePairedAtWib: null,
          durationMinutes: 0,
          distanceKm: null,
          preCheck: null,
          postCheck: null,
          corrections: []
        },
        {
          id: 'trip-past-1',
          dateWib: minus1,
          returnDateWib: minus1,
          departTime: '08:00',
          returnTime: '12:15',
          tripType: 'Antar jemput',
          suratTugas: 'ST/2026/OPS/0401',
          vehicleId: 'veh-1',
          destinations: ['Kantor Cabang Bekasi, Jl. Ahmad Yani No. 22'],
          purpose: 'Kunjungan pengawasan rutin kantor cabang',
          kernet: null,
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'finished',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: '08:05 WIB',
          finishedAtWib: '12:20 WIB',
          durationMinutes: 255,
          distanceKm: 68,
          preCheck: {
            submittedAtWib: '07:45 WIB',
            odometer: 61132,
            result: 'SIAP JALAN',
            criticalFindings: [],
            minorFindings: [],
            synced: true
          },
          postCheck: {
            submittedAtWib: '12:20 WIB',
            odometer: 61200,
            result: 'KENDARAAN AMAN',
            findings: [],
            incident: false,
            incidentNote: '',
            note: 'Perjalanan lancar, kendaraan bersih.',
            synced: true
          },
          corrections: []
        },
        {
          id: 'trip-past-2',
          dateWib: minus3,
          returnDateWib: minus3,
          departTime: '07:00',
          returnTime: '12:10',
          tripType: 'Antar jemput',
          suratTugas: 'ST/2026/OPS/0394',
          vehicleId: 'veh-1',
          destinations: ['Kantor Pelayanan Pelabuhan Tanjung Priok, Jakarta Utara'],
          purpose: 'Antar jemput tim pemeriksa logistik',
          kernet: null,
          managerContact: 'Manager Pool - 0812-0000-0000 (nomor contoh)',
          status: 'finished',
          needsRecheck: false,
          swappedFromVehicleId: null,
          dispatchedAtMs: null,
          dispatchedAtWib: '07:10 WIB',
          finishedAtWib: '12:20 WIB',
          durationMinutes: 310,
          distanceKm: 94,
          preCheck: {
            submittedAtWib: '06:50 WIB',
            odometer: 61038,
            result: 'SIAP DENGAN CATATAN',
            criticalFindings: [],
            minorFindings: [{ id: 'ac', name: 'AC', note: 'Kurang dingin di baris belakang' }],
            synced: true
          },
          postCheck: {
            submittedAtWib: '12:20 WIB',
            odometer: 61132,
            result: 'PERLU TINDAK LANJUT',
            findings: [{ id: 'p-body', name: 'Body & kaca', note: 'Baret halus bumper belakang kiri' }],
            incident: false,
            incidentNote: '',
            note: 'Mohon dicek teknisi pool.',
            synced: true
          },
          corrections: []
        }
      ],
      reports: [],
      notifications: [
        {
          id: 'notif-seed-1',
          createdAtWib: '06:30 WIB',
          title: 'Penugasan hari ini tersedia',
          body: 'Dua tugas hari ini menggunakan Hiace B 5678 CD. Isi deklarasi lalu lakukan cek kendaraan sebelum keberangkatan 07:30.',
          targetRoute: '#/tugas/trip-today-1',
          read: false
        }
      ],
      offlineQueue: []
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedState();
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 2 || !parsed.vehicles?.['veh-1'] ||
          !Number.isFinite(parsed.rest?.atMs) || !Number.isFinite(parsed.rest.extraMinutes) ||
          !parsed.driver?.name || !parsed.driver.mcuExpiryWib ||
          ![parsed.driver.licenses, parsed.driver.renewals, parsed.offlineQueue,
            parsed.trips, parsed.reports, parsed.notifications].every(Array.isArray) ||
          !parsed.trips.every(t => parsed.vehicles[t.vehicleId]?.kind && t.dateWib && t.departTime &&
            Array.isArray(t.destinations) && Array.isArray(t.corrections) &&
            (t.status !== 'running' || t.preCheck))) {
        return createSeedState();
      }
      // Tugas contoh dibuat relatif terhadap hari ini, jadi data kemarin diganti
      // kecuali ada perjalanan yang menyentuh hari ini atau kiriman yang belum terkirim
      const today = getTodayWib();
      const stillUsable = parsed.offlineQueue.length > 0 || parsed.trips.some(function (t) {
        return t.status === 'running' ||
          (t.dateWib === today && t.id === 'trip-today-1') ||
          minutesOnDay(t, today, Date.now()) > 0;
      });
      if (!stillUsable) return createSeedState();
      return parsed;
    } catch (err) {
      return createSeedState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Abaikan jika penyimpanan browser penuh atau dibatasi
    }
  }

  // ---- Session & Helpers ----

  function isSignedIn() {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.signedIn === true);
    } catch (err) {
      return false;
    }
  }

  function setSignedIn(flag) {
    try {
      if (flag) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify({ signedIn: true }));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch (err) {
      // Abaikan jika penyimpanan browser dibatasi
    }
  }

  function getRememberedEmail() {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function setRememberedEmail(email) {
    try {
      const clean = String(email || '').trim();
      if (clean) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, clean);
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch (err) {
      // Abaikan jika penyimpanan browser dibatasi
    }
  }

  function getDriverInitials(name) {
    const parts = String(name || 'BS').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'BS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getPlaceCoords(placeName) {
    if (placeName && PLACE_COORDS[placeName]) {
      return PLACE_COORDS[placeName];
    }
    return DEFAULT_COORD;
  }

  function disposeActiveMap() {
    if (activeLeafletMap) {
      try {
        activeLeafletMap.remove();
      } catch (err) {
        // Abaikan galat pembersihan peta
      }
      activeLeafletMap = null;
    }
  }

  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletLoadPromise) return leafletLoadPromise;

    leafletLoadPromise = new Promise(function (resolve, reject) {
      if (!document.querySelector('link[data-leaflet-css="1"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = LEAFLET_CSS_HREF;
        link.setAttribute('data-leaflet-css', '1');
        document.head.appendChild(link);
      }

      const existingScript = document.querySelector('script[data-leaflet-js="1"]');
      if (existingScript) {
        if (window.L) {
          resolve(window.L);
          return;
        }
        existingScript.addEventListener('load', function () { resolve(window.L); });
        existingScript.addEventListener('error', function () {
          leafletLoadPromise = null;
          reject(new Error('Gagal memuat skrip peta'));
        });
        return;
      }

      const script = document.createElement('script');
      script.src = LEAFLET_JS_SRC;
      script.async = true;
      script.setAttribute('data-leaflet-js', '1');
      script.onload = function () {
        if (window.L) resolve(window.L);
        else {
          leafletLoadPromise = null;
          reject(new Error('Pustaka peta tidak tersedia'));
        }
      };
      script.onerror = function () {
        leafletLoadPromise = null;
        reject(new Error('Gagal memuat skrip peta'));
      };
      document.head.appendChild(script);
    });

    return leafletLoadPromise;
  }

  // ---- Pure Domain Functions ----

  function isAppOffline() {
    return navigator.onLine === false;
  }

  function cannotSend() {
    if (OFFLINE_QUEUE_ENABLED || !isAppOffline()) return false;
    updateConnectivityUI();
    return true;
  }

  function minutesSinceRest(st, now = Date.now()) {
    const trips = st.trips.filter(t => t.dispatchedAtMs && t.dispatchedAtMs <= now)
      .sort((a, b) => a.dispatchedAtMs - b.dispatchedAtMs);
    let end = st.rest.atMs;
    let minutes = st.rest.extraMinutes;
    for (const trip of trips) {
      const stop = trip.status === 'running' ? now : trip.dispatchedAtMs + trip.durationMinutes * 60000;
      if (stop <= end) continue;
      if (trip.dispatchedAtMs - end >= REST_MINUTES * 60000) minutes = 0;
      minutes += (stop - Math.max(end, trip.dispatchedAtMs)) / 60000;
      end = stop;
    }
    return now - end >= REST_MINUTES * 60000 ? 0 : Math.floor(minutes);
  }

  // Perjalanan yang melewati tengah malam hanya dihitung bagian yang jatuh pada hari itu
  function minutesOnDay(trip, dayKey, nowMs) {
    if (trip.status !== 'running' && trip.status !== 'finished') return 0;
    if (!trip.dispatchedAtMs) {
      return trip.dateWib === dayKey ? Number(trip.durationMinutes) || 0 : 0;
    }
    const dayStart = Date.parse(dayKey + 'T00:00:00+07:00');
    const tripEnd = trip.status === 'running'
      ? nowMs
      : trip.dispatchedAtMs + (Number(trip.durationMinutes) || 0) * 60000;
    const overlap = Math.min(tripEnd, dayStart + 86400000) - Math.max(trip.dispatchedAtMs, dayStart);
    return Math.max(0, Math.floor(overlap / 60000));
  }

  function parseOdometer(raw) {
    const text = String(raw || '').trim();
    return /^\d+$/.test(text) ? Number(text) : NaN;
  }

  // Evaluates declaration inputs in memory and returns only status and reason category
  function evaluateDeclaration(sleepHours, condition, drowsyMed) {
    if (condition === 'tidak_fit') {
      return {
        status: 'TIDAK SIAP BERTUGAS',
        reasonCategory: 'kondisi_tidak_fit',
        reasonText: 'Anda menyatakan kondisi badan tidak fit untuk bertugas.'
      };
    }
    if (typeof sleepHours === 'number' && sleepHours < 4) {
      return {
        status: 'TIDAK SIAP BERTUGAS',
        reasonCategory: 'istirahat_dibawah_batas',
        reasonText: 'Durasi tidur semalam di bawah batas minimum 4 jam.'
      };
    }
    const reasons = [];
    const cats = [];
    if (condition === 'ringan') {
      reasons.push('ada keluhan ringan');
      cats.push('keluhan_ringan');
    }
    if (typeof sleepHours === 'number' && sleepHours < 6) {
      reasons.push('tidur kurang dari 6 jam');
      cats.push('istirahat_kurang');
    }
    if (drowsyMed === 'ya') {
      reasons.push('konsumsi obat yang dapat menyebabkan kantuk');
      cats.push('obat_kantuk');
    }
    if (reasons.length > 0) {
      return {
        status: 'SIAP DENGAN PEMANTAUAN',
        reasonCategory: cats.join('+'),
        reasonText: 'Perlu pemantauan karena ' + reasons.join(', ') + '.'
      };
    }
    return {
      status: 'SIAP BERTUGAS',
      reasonCategory: 'memenuhi',
      reasonText: 'Deklarasi hari ini memenuhi syarat bertugas.'
    };
  }

  function licenseFor(st, vehicle, day) {
    const rank = SIM_CLASSES.indexOf(REQUIRED_SIM[vehicle.kind]);
    return st.driver.licenses.filter(sim => SIM_CLASSES.indexOf(sim.type) >= rank && sim.expiryWib >= day)
      .sort((a, b) => b.expiryWib.localeCompare(a.expiryWib))[0];
  }

  function evaluateDriverStatus(st, now, trip = getCurrentTrip(st, now)) {
    const today = getTodayWib(now);
    const vehicle = trip && st.vehicles[trip.vehicleId];
    const license = licenseFor(st, vehicle || { kind: 'mobil' }, trip && trip.dateWib > today ? trip.dateWib : today);
    const declToday = st.declaration && st.declaration.dateWib === today ? st.declaration : null;
    if (!license) {
      return {
        code: 'TIDAK SIAP BERTUGAS', tone: 'red',
        reason: vehicle ? vehicle.label + ' perlu SIM ' + REQUIRED_SIM[vehicle.kind] + ' yang masih berlaku. SIM Anda belum sesuai.' : 'Tidak ada SIM aktif.'
      };
    }
    const simDaysLeft = diffDaysWib(license.expiryWib, today);
    if (declToday && declToday.status === 'TIDAK SIAP BERTUGAS') {
      return {
        code: 'TIDAK SIAP BERTUGAS',
        tone: 'red',
        reason: declToday.reasonText + ' Menunggu Manager Pool mengganti pengemudi.'
      };
    }
    if (!declToday) {
      return {
        code: 'BELUM DEKLARASI',
        tone: 'grey',
        reason: 'Anda belum mengisi deklarasi kesiapan hari ini (berlaku sampai 23:59 WIB).'
      };
    }

    const monitorReasons = [];
    if (simDaysLeft <= SIM_WARN_DAYS) {
      monitorReasons.push('masa berlaku SIM tersisa ' + simDaysLeft + ' hari');
    }
    if (declToday.status === 'SIAP DENGAN PEMANTAUAN') {
      monitorReasons.push('isian deklarasi hari ini memuat catatan');
    }
    if (monitorReasons.length > 0) {
      return {
        code: 'SIAP DENGAN PEMANTAUAN',
        tone: 'amber',
        reason: 'Perlu pemantauan: ' + monitorReasons.join('; ') + '.'
      };
    }

    return {
      code: 'SIAP BERTUGAS',
      tone: 'green',
      reason: 'SIM aktif dan deklarasi hari ini memenuhi syarat.'
    };
  }

  function getVehicleStatus(st, vehicleId) {
    const v = st.vehicles[vehicleId];
    if (!v) {
      return { code: 'BELUM DINILAI', tone: 'grey', reason: 'Data kendaraan tidak ditemukan.' };
    }
    const toneMap = {
      'SIAP JALAN': 'green',
      'SIAP DENGAN CATATAN': 'amber',
      'TIDAK SIAP JALAN': 'red',
      'BELUM DINILAI': 'grey'
    };
    return {
      code: v.status,
      tone: toneMap[v.status] || 'grey',
      reason: v.statusReason || '',
      blockReason: v.blockReason || null,
      minorFindings: v.minorFindings || [],
      repairEvidence: v.repairEvidence || null
    };
  }

  function getDocumentStatus(expiryKey, now) {
    const days = diffDaysWib(expiryKey, getTodayWib(now));
    if (days < 0) return { code: 'KEDALUWARSA', tone: 'red', days: days };
    if (days <= SIM_WARN_DAYS) return { code: 'HAMPIR KEDALUWARSA', tone: 'amber', days: days };
    return { code: 'LENGKAP', tone: 'green', days: days };
  }

  function getTodayTrips(st, now) {
    const today = getTodayWib(now);
    return st.trips
      .filter(function (t) { return t.dateWib === today; })
      .sort(function (a, b) { return a.departTime.localeCompare(b.departTime); });
  }

  function getCurrentTrip(st, now) {
    // Tugas menginap tetap jadi tugas saat ini setelah tanggal berganti
    const running = st.trips.find(function (t) { return t.status === 'running'; });
    if (running) return running;
    const todayTrips = getTodayTrips(st, now);
    for (let i = 0; i < todayTrips.length; i++) {
      if (todayTrips[i].status !== 'finished') return todayTrips[i];
    }
    return null;
  }

  function getNextTripAfter(st, currentTrip, now) {
    const today = getTodayWib(now);
    const upcoming = st.trips
      .filter(function (t) {
        if (t.status === 'finished') return false;
        if (currentTrip && t.id === currentTrip.id) return false;
        return t.dateWib >= today;
      })
      .sort(function (a, b) {
        if (a.dateWib !== b.dateWib) return a.dateWib.localeCompare(b.dateWib);
        return a.departTime.localeCompare(b.departTime);
      });
    return upcoming[0] || null;
  }

  function hasUnfinishedEarlierTripToday(st, trip, now) {
    const today = getTodayWib(now);
    if (trip.dateWib !== today) return false;
    const todayTrips = getTodayTrips(st, now);
    for (let i = 0; i < todayTrips.length; i++) {
      const t = todayTrips[i];
      if (t.id === trip.id) return false;
      if (t.status !== 'finished') return true;
    }
    return false;
  }

  function evaluatePreCheck(answers, notes, vehicle = { kind: 'hiace' }) {
    const criticalFindings = [];
    const minorFindings = [];
    checklistFor(vehicle).flatMap(group => group.items).forEach(function (item) {
      if (answers[item.id] === 'bad') {
        const entry = { id: item.id, name: item.name, note: (notes[item.id] || '').trim() };
        if (item.critical) criticalFindings.push(entry);
        else minorFindings.push(entry);
      }
    });
    if (criticalFindings.length > 0) {
      return { result: 'TIDAK SIAP JALAN', criticalFindings: criticalFindings, minorFindings: minorFindings };
    }
    if (minorFindings.length > 0) {
      return { result: 'SIAP DENGAN CATATAN', criticalFindings: [], minorFindings: minorFindings };
    }
    return { result: 'SIAP JALAN', criticalFindings: [], minorFindings: [] };
  }

  function getTripStage(st, trip, now) {
    const today = getTodayWib(now);
    const vehicle = st.vehicles[trip.vehicleId];
    const driver = evaluateDriverStatus(st, now, trip);
    const labels = ['Deklarasi', 'Cek kendaraan', 'Hubungkan alat', 'Diberangkatkan Manager', 'Cek setelah pulang'];
    function stage(id, step, statusLabel, statusTone, explanation, whoActs, primaryAction = null) {
      const blocked = statusTone === 'red';
      const steps = labels.map((label, i) => {
        const state = i < step ? 'done' : i > step || step < 0 || id.startsWith('waiting_') ? 'pending'
          : blocked ? 'blocked' : 'current';
        return { label, state, note: { done: 'Selesai', pending: 'Menunggu', current: 'Sekarang', blocked: 'Terhenti' }[state] };
      });
      return { stage: id, primaryAction, statusLabel, statusTone, explanation, whoActs, steps };
    }

    if (trip.status === 'finished') return stage('finished', 5, 'SELESAI', 'green',
      'Perjalanan selesai.', 'Lihat laporan di Riwayat.');
    // Pergantian hari saat di jalan tidak boleh menghalangi laporan pulang.
    if (trip.status === 'running') return stage('running', 4, 'BERJALAN', 'green',
      'Manager memberangkatkan Anda pukul ' + trip.dispatchedAtWib + '.', 'Isi cek setelah kembali dan parkir aman.',
      { label: 'Selesaikan perjalanan', href: '#/cek/' + trip.id + '/pasca' });
    if (!licenseFor(st, vehicle, trip.dateWib > today ? trip.dateWib : today)) {
      return stage('driver_blocked', -1, 'SIM BELUM SESUAI', 'red', driver.reason, 'Tunggu Manager mengganti pengemudi atau unit.');
    }
    if (trip.dateWib > today) return stage('future', -1, 'TERJADWAL', 'grey',
      'Berangkat ' + formatDateLongId(trip.dateWib) + '.', 'Periksa kendaraan pada hari keberangkatan.');
    if (hasUnfinishedEarlierTripToday(st, trip, now)) return stage('locked_by_previous', -1, 'MENUNGGU TUGAS 1', 'grey',
      'Tugas sebelumnya belum selesai.', 'Selesaikan tugas pertama dahulu.');
    if (driver.code === 'BELUM DEKLARASI') return stage('need_declaration', 0, driver.code, 'grey',
      'Isi kondisi Anda hari ini.', 'Isi deklarasi sebelum cek kendaraan.', { label: 'Isi deklarasi', href: '#/deklarasi' });
    if (driver.tone === 'red') return stage('driver_blocked', 0, driver.code, 'red',
      driver.reason, 'Tunggu Manager mengatur pengemudi pengganti.');
    if (vehicle.status === 'TIDAK SIAP JALAN') {
      if (vehicle.repairEvidence && !vehicle.repairEvidence.verifiedAtWib) {
        return stage('waiting_admin', 1, 'Menunggu verifikasi Admin', 'grey',
          'Manager sudah mengunggah bukti perbaikan.', 'Menunggu verifikasi Admin');
      }
      return stage('vehicle_blocked', 1, vehicle.status, 'red', vehicle.blockReason,
        'Tunggu Manager mengganti mobil atau mengunggah bukti perbaikan.');
    }
    if (!trip.preCheck) {
      const reason = trip.rejected ? 'Manager menolak cek. ' + trip.rejected.reason + '. ' + trip.rejected.note
        : trip.needsRecheck ? 'Admin sudah memeriksa bukti perbaikan. Cek ulang semua bagian.'
        : trip.swappedFromVehicleId ? 'Manager mengganti mobil. Periksa unit baru dari awal.'
        : 'Periksa ' + checklistFor(vehicle).flatMap(group => group.items).length + ' bagian dan lengkapi foto.';
      return stage(trip.needsRecheck ? 'need_recheck' : 'need_precheck', 1, 'BELUM DINILAI', 'grey',
        reason, 'Periksa mobil sebelum berangkat.',
        { label: trip.needsRecheck ? 'Cek ulang kendaraan' : 'Cek kendaraan', href: '#/cek/' + trip.id + '/pra' });
    }
    if (!trip.preCheck.synced) return stage('waiting_sync', 1, 'MENUNGGU SINYAL', 'grey',
      'Hasil cek belum terkirim.', 'Sambungkan internet untuk mengirim.');
    if (![trip.preCheck.result, vehicle.status].every(value => ['SIAP JALAN', 'SIAP DENGAN CATATAN'].includes(value))) {
      return stage('vehicle_blocked', 1, 'CEK BELUM LOLOS', 'red', 'Cek belum lolos.', 'Tunggu Manager memeriksa mobil.');
    }
    if (!trip.devicePairedAtWib) return stage('need_pair', 2, 'ALAT BELUM TERHUBUNG', 'grey',
      'Cek sudah lolos.', 'Hubungkan alat agar Manager bisa memberangkatkan Anda.');
    return stage('waiting_dispatch', 3, 'MENUNGGU MANAGER', 'grey',
      'Cek lolos dan alat terhubung.', 'Tunggu Manager memberangkatkan Anda.');
  }

  // ---- Notifications & Offline Queue ----

  function addNotification(title, body, targetRoute) {
    state.notifications.unshift({
      id: 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      createdAtWib: getNowTimeWib(),
      title: title,
      body: body,
      targetRoute: targetRoute || '#/beranda',
      read: false
    });
  }

  function showToast(message) {
    const el = document.getElementById('sync-toast');
    if (!el) return;
    el.innerHTML = toneIcon('blue') + escapeHtml(message);
    el.hidden = false;
    clearTimeout(toastTimerId);
    toastTimerId = setTimeout(function () {
      el.hidden = true;
    }, 4500);
  }

  function flushOfflineQueue() {
    if (!OFFLINE_QUEUE_ENABLED || isAppOffline()) return;
    const count = state.offlineQueue.length;
    if (count === 0) {
      updateConnectivityUI();
      return;
    }

    state.offlineQueue.forEach(function (entry) {
      if (entry.type === 'declaration' && state.declaration) {
        state.declaration.synced = true;
      } else if (entry.type === 'pre_check') {
        const t = state.trips.find(function (x) { return x.id === entry.tripId; });
        if (t && t.preCheck) t.preCheck.synced = true;
      } else if (entry.type === 'post_check') {
        const t = state.trips.find(function (x) { return x.id === entry.tripId; });
        if (t && t.postCheck) t.postCheck.synced = true;
      } else if (entry.type === 'report') {
        const r = state.reports.find(function (x) { return x.id === entry.reportId; });
        if (r) {
          r.synced = true;
          r.status = 'Terkirim';
        }
      } else if (entry.type === 'correction') {
        const t = state.trips.find(function (x) { return x.id === entry.tripId; });
        if (t) {
          const c = t.corrections.find(function (x) { return x.id === entry.correctionId; });
          if (c) {
            c.synced = true;
            c.status = 'Terkirim';
          }
        }
      }
    });

    state.offlineQueue = [];
    state.lastSyncWib = getNowStampWib();
    saveState();
    updateConnectivityUI();
    showToast(count + ' kiriman terkirim');
    renderRoute(false);
  }

  function updateConnectivityUI() {
    const bar = document.getElementById('offline-bar');
    const txt = document.getElementById('offline-bar-text');
    if (!bar || !txt) return;
    const off = isAppOffline(state);
    bar.hidden = !off;
    if (off) txt.textContent = OFFLINE_MESSAGE;
  }

  // ---- Geolocation & Photo Helpers (In-Memory Only) ----

  function requestPhotoLocation() {
    return new Promise(function (resolve) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve('Lokasi tidak tersedia');
        return;
      }
      let settled = false;
      const timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve('Lokasi tidak tersedia');
        }
      }, 2500);

      try {
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            const lat = pos.coords.latitude.toFixed(5);
            const lng = pos.coords.longitude.toFixed(5);
            resolve(lat + ', ' + lng);
          },
          function () {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve('Lokasi tidak tersedia');
          },
          { enableHighAccuracy: false, timeout: 2200, maximumAge: 60000 }
        );
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve('Lokasi tidak tersedia');
        }
      }
    });
  }

  function drawSamplePhotoCanvas(label, plate, stampWib, locationText) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#e8edf6';
    ctx.fillRect(0, 0, 480, 300);

    ctx.strokeStyle = '#222845';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 460, 280);

    ctx.fillStyle = '#222845';
    ctx.fillRect(10, 10, 460, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('FOTO CONTOH', 26, 44);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(label, 26, 118, 428);

    ctx.fillStyle = '#454B66';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(plate || 'Unit Armada', 26, 156);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 214, 460, 76);
    ctx.fillStyle = '#14141E';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Waktu: ' + stampWib, 24, 244);
    ctx.font = '15px sans-serif';
    ctx.fillText('Lokasi: ' + locationText, 24, 272);

    return canvas.toDataURL('image/png');
  }

  function stampUploadedFile(file, stampWib, locationText) {
    return new Promise(function (resolve) {
      const reader = new FileReader();
      reader.onerror = function () {
        resolve(null);
      };
      reader.onload = function () {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onload = function () {
          try {
            const maxW = 640;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const w = Math.max(320, Math.round(img.width * scale));
            const h = Math.max(200, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const barH = 54;
            ctx.fillStyle = 'rgba(17, 24, 39, 0.82)';
            ctx.fillRect(0, h - barH, w, barH);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px sans-serif';
            ctx.fillText(stampWib, 12, h - 30);
            ctx.font = '13px sans-serif';
            ctx.fillText(locationText, 12, h - 10);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          } catch (err) {
            resolve(rawUrl);
          }
        };
        img.onerror = function () {
          resolve(null);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---- Shared HTML Component Helpers ----

  function toneIcon(tone, name = { green: 'check', amber: 'triangle-alert', red: 'x', grey: 'clock', blue: 'arrow-right' }[tone]) {
    if (!name) return '';
    return '<i data-lucide="' + name + '" class="icon-sm" aria-hidden="true"></i>';
  }

  function renderTag(text, tone, icon) {
    return '<span class="status-tag tag-' + escapeHtml(tone) + '">' + toneIcon(tone, icon) + escapeHtml(text) + '</span>';
  }

  function updateSubmit(button, gaps, tone, label) {
    const color = gaps.length ? 'blue' : tone;
    const title = gaps.length ? 'Lanjut, ' + gaps.length + ' belum diisi' : label;
    if (button.dataset.title === title && button.dataset.tone === color) return;
    button.dataset.title = title;
    button.dataset.tone = color;
    button.innerHTML = toneIcon(color) + '<span>' + escapeHtml(title) + '</span>';
    refreshIcons();
  }

  function focusGap(control) {
    control.focus({ preventScroll: true });
    (control.closest('.radio-option, .photo-slot') || control).scrollIntoView({ block: 'center' });
  }

  function renderPlate(plate, small) {
    return '<span class="plate' + (small ? ' plate-sm' : '') + '">' + escapeHtml(plate) + '</span>';
  }

  function renderLane(steps) {
    return '<ol class="lane-list" aria-label="Tahapan perjalanan">' +
      steps.map(function (st) {
        const dotIcon = toneIcon({ done: 'green', current: 'blue', blocked: 'red', pending: 'grey' }[st.state]);
        return '<li class="lane-step is-' + escapeHtml(st.state) + '">' +
          '<div class="lane-rail" aria-hidden="true">' +
            '<span class="lane-dot">' + dotIcon + '</span>' +
            '<span class="lane-line"></span>' +
          '</div>' +
          '<div class="lane-body">' +
            '<div class="lane-label">' + escapeHtml(st.label) + '</div>' +
            (st.note ? '<p class="lane-note">' + escapeHtml(st.note) + '</p>' : '') +
          '</div>' +
        '</li>';
      }).join('') +
    '</ol>';
  }

  function renderHeader(options) {
    const header = document.getElementById('app-header');
    const unreadCount = state.notifications.filter(function (n) { return !n.read; }).length;

    if (options.mode === 'none') {
      header.hidden = true;
      header.className = 'app-header';
      header.innerHTML = '';
      return;
    }

    header.hidden = false;

    if (options.mode === 'home') {
      header.className = 'app-header is-home';
      header.innerHTML =
        '<div class="home-hero-top">' +
          '<img src="assets/nexa-logo.png" alt="Logo Nexa" width="448" height="217" class="home-brand-logo">' +
          '<a href="#/notifikasi" class="header-icon-btn bell-btn" aria-label="Notifikasi, ' + unreadCount + ' belum dibaca">' +
            '<i data-lucide="bell" class="icon-md" aria-hidden="true"></i>' +
            (unreadCount > 0 ? '<span class="unread-count" aria-hidden="true">' + unreadCount + '</span>' : '') +
          '</a>' +
        '</div>' +
        '<div class="home-hero-greet">' +
          '<h1 class="page-title" tabindex="-1">Selamat datang, ' + escapeHtml(state.driver.name) + '</h1>' +
          '<p class="page-subtitle">' + escapeHtml(formatDateLongId(getTodayWib())) + '</p>' +
        '</div>';
      return;
    }

    if (options.mode === 'profile') {
      const driverSt = evaluateDriverStatus(state);
      const driverId = state.driver.driverId || 'DRV-0412';
      header.className = 'app-header is-profile';
      header.innerHTML =
        '<div class="profile-hero">' +
          '<div class="profile-avatar" aria-hidden="true">' + escapeHtml(getDriverInitials(state.driver.name)) + '</div>' +
          '<h1 class="page-title" tabindex="-1">' + escapeHtml(state.driver.name) + '</h1>' +
          '<div class="profile-meta-row">' +
            '<span class="profile-driver-id">' + escapeHtml(driverId) + '</span>' +
            renderTag(driverSt.code, driverSt.tone) +
          '</div>' +
        '</div>';
      return;
    }

    header.className = 'app-header';
    const leftHtml = options.backHref
      ? '<button type="button" class="header-icon-btn" id="btn-header-back" data-back="' + escapeHtml(options.backHref) + '" aria-label="Kembali">' +
          '<i data-lucide="arrow-left" class="icon-md" aria-hidden="true"></i>' +
        '</button>'
      : '';

    header.innerHTML =
      '<div class="header-bar">' +
        '<div class="header-side">' + leftHtml + '</div>' +
        '<div class="header-center">' +
          '<h1 class="page-title" tabindex="-1">' + escapeHtml(options.title) + '</h1>' +
          (options.subtitle ? '<p class="page-subtitle">' + escapeHtml(options.subtitle) + '</p>' : '') +
        '</div>' +
        '<div class="header-side header-side-right">' + (options.rightHtml || '') + '</div>' +
      '</div>';
  }

  function setChromeMode(mode, activeNav, flowBarHtml) {
    const shell = document.getElementById('app-shell');
    const nav = document.getElementById('bottom-nav');
    const flowBar = document.getElementById('flow-bar');
    const isLogin = mode === 'login';
    const isFlow = mode === true;

    shell.classList.toggle('is-login', isLogin);
    shell.classList.toggle('is-flow', isFlow);
    nav.hidden = isLogin || isFlow;

    if (isFlow && flowBarHtml) {
      flowBar.innerHTML = flowBarHtml;
      flowBar.hidden = false;
    } else {
      flowBar.innerHTML = '';
      flowBar.hidden = true;
    }

    nav.querySelectorAll('.nav-item').forEach(function (link) {
      if (link.dataset.nav === activeNav) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  // ---- Pair Device Component ----

  function renderPairDeviceBlock(trip) {
    const offline = isAppOffline(state);
    const isPaired = Boolean(trip.devicePairedAtWib);
    const isBusy = pairingBusyTripId === trip.id;

    if (isPaired) {
      return '<div class="pair-box">' +
        '<div class="pair-status" role="status">' +
          '<span class="pair-status-left">' +
            '<i data-lucide="check-circle-2" class="icon-sm" aria-hidden="true"></i>' +
            '<span>Alat terhubung</span>' +
          '</span>' +
          '<span class="pair-time">' + escapeHtml(trip.devicePairedAtWib) + '</span>' +
        '</div>' +
        '<p class="pair-note">Alat mengirim posisi mobil selama perjalanan.</p>' +
      '</div>';
    }

    return '<div class="pair-box">' +
      '<button type="button" class="btn-primary" id="btn-pair-device" data-trip-id="' + escapeHtml(trip.id) + '"' + (offline || isBusy ? ' disabled' : '') + '>' +
        '<i data-lucide="radio" class="icon-sm" aria-hidden="true"></i>' +
        '<span>' + (isBusy ? 'Menghubungkan...' : 'Hubungkan alat') + '</span>' +
      '</button>' +
      (offline ? '<p class="pair-offline-reason" role="status">Tidak dapat menghubungkan alat saat tanpa sinyal.</p>' : '') +
    '</div>';
  }

  function bindPairDeviceEvents(trip) {
    const btn = document.getElementById('btn-pair-device');
    if (!btn || !trip) return;
    btn.addEventListener('click', function () {
      if (isAppOffline(state) || pairingBusyTripId || trip.devicePairedAtWib) return;
      const targetTripId = trip.id;
      const targetVehId = trip.vehicleId;
      pairingBusyTripId = targetTripId;
      btn.disabled = true;
      const labelSpan = btn.querySelector('span');
      if (labelSpan) labelSpan.textContent = 'Menghubungkan...';

      clearTimeout(pairingTimerId);
      pairingTimerId = setTimeout(function () {
        pairingBusyTripId = null;
        if (isAppOffline(state)) {
          renderRoute(false);
          return;
        }
        const liveTrip = state.trips.find(function (t) { return t.id === targetTripId; });
        if (!liveTrip || getTripStage(state, liveTrip).stage !== 'need_pair' || liveTrip.vehicleId !== targetVehId) {
          renderRoute(false);
          return;
        }
        liveTrip.devicePairedAtWib = getNowTimeWib();
        saveState();
        // Driver bisa sudah pindah ke formulir; jangan gambar ulang isian yang sedang diketik
        if (!/^#\/(beranda|tugas)/.test(currentRoute)) return;
        renderRoute(false);
      }, 800);
    });
  }

  // ---- Screen 1: #/beranda ----

  function updateRestDisplay() {
    const value = document.getElementById('driving-hours-text');
    if (!value) return;
    const minutes = minutesSinceRest(state);
    value.textContent = formatHoursMinutes(minutes);
    document.getElementById('rest-reminder').hidden = minutes < REST_REMINDER * 60;
  }

  function renderBeranda() {
    document.title = 'Beranda - Nexa Driver';
    renderHeader({ mode: 'home' });
    setChromeMode(false, 'beranda');

    const driver = evaluateDriverStatus(state);
    const todayTrips = getTodayTrips(state);
    const currentTrip = getCurrentTrip(state);
    const nextTrip = getNextTripAfter(state, currentTrip);
    const trip = currentTrip || todayTrips.at(-1);
    const stage = trip && getTripStage(state, trip);
    const vehicle = trip && state.vehicles[trip.vehicleId];
    const status = vehicle && getVehicleStatus(state, vehicle.id);
    const action = stage && stage.primaryAction;
    const pair = stage && stage.stage === 'need_pair';
    const actionHtml = pair ? renderPairDeviceBlock(trip) : action
      ? '<a class="btn-primary" href="' + escapeHtml(action.href) + '">' + toneIcon('blue') + escapeHtml(action.label) + '</a>' : '';
    const hint = !trip ? 'Belum ada tugas hari ini.' : !currentTrip ? 'Semua tugas hari ini sudah selesai.'
      : stage.stage === 'driver_blocked' ? stage.explanation
      : stage.stage === 'need_recheck' ? (trip.rejected ? 'Manager meminta Anda cek ulang.' : stage.explanation)
      : stage.stage === 'need_precheck' ? stage.explanation : stage.whoActs;
    const result = !currentTrip && trip && trip.postCheck && status.tone !== 'red'
      ? { code: trip.postCheck.result, tone: trip.postCheck.findings.length ? 'amber' : 'green' } : status;
    const summaryCardHtml =
      '<section class="home-summary-card" aria-label="Kesiapan hari ini">' +
        '<div class="readiness"><strong>Anda</strong>' + renderTag(driver.code, driver.tone) + '</div>' +
        (vehicle ? '<div class="readiness"><strong>' + escapeHtml(vehicle.plate) + '</strong>' + renderTag(result.code, result.tone) + '</div>' : '') +
        '<p class="next-hint">' + escapeHtml(hint) + '</p>' + actionHtml +
        (trip && trip.rejected ? '<p class="body-copy"><strong>' + escapeHtml(trip.rejected.reason) + '.</strong> ' + escapeHtml(trip.rejected.note) + '</p>' : '') +
        (stage && stage.stage === 'vehicle_blocked' ? '<p class="body-copy">' + escapeHtml(stage.explanation) + '</p>' : '') +
        (stage && stage.stage === 'driver_blocked' && stage.statusLabel === 'SIM BELUM SESUAI' ? '<p class="body-copy">' + escapeHtml(stage.whoActs) + '</p>' : '') +
      '</section>';
    const focalHtml = trip ? '<section class="section-block">' +
      '<h2 class="section-heading">Tugas ' + (todayTrips.indexOf(trip) + 1 || 1) + ' · ' + escapeHtml(trip.departTime) + ' WIB</h2>' +
      '<div class="card"><p class="row-title">' + escapeHtml(trip.destinations.join(' / ')) + '</p>' +
        '<div class="trip-card-links"><a class="maps-link" href="#/tugas/' + trip.id + '">Rincian tugas</a>' +
        '<a class="maps-link" href="#/peta/' + trip.id + '">Lihat peta</a></div>' +
        renderLane(stage.steps) + '</div></section>' : '';

    let nextHtml = '';
    if (nextTrip) {
      const nextVeh = state.vehicles[nextTrip.vehicleId];
      const nextVehSt = getVehicleStatus(state, nextTrip.vehicleId);
      const isTodayNext = nextTrip.dateWib === getTodayWib();
      const lockedNote = isTodayNext && currentTrip
        ? 'Pemeriksaan dibuka setelah tugas 1 selesai.'
        : formatDateShortId(nextTrip.dateWib);

      nextHtml =
        '<section class="section-block" aria-labelledby="heading-next-trip">' +
          '<h2 id="heading-next-trip" class="section-heading">Tugas berikutnya</h2>' +
          '<div class="card" style="padding:4px 16px;">' +
            '<a href="#/tugas/' + escapeHtml(nextTrip.id) + '" class="row-link">' +
              '<div class="row-top">' +
                renderPlate(nextVeh.plate, true) +
                renderTag(nextVehSt.code, nextVehSt.tone) +
              '</div>' +
              '<p class="row-title"><span class="tabular">' + escapeHtml(nextTrip.departTime) + '</span> ' + escapeHtml(nextTrip.destinations[0]) + '</p>' +
              '<p class="row-sub">' + escapeHtml(nextTrip.tripType) + ' | ' + escapeHtml(lockedNote) + '</p>' +
            '</a>' +
          '</div>' +
        '</section>';
    }

    document.getElementById('main-content').innerHTML =
      summaryCardHtml +
      focalHtml +
      nextHtml;
    document.querySelector('.home-summary-card').insertAdjacentHTML('afterend',
      '<div id="rest-reminder" class="notice-box is-amber" role="status" hidden>' +
      toneIcon('amber') + ' Sudah 4 jam mengemudi. Berhenti di tempat aman dan istirahat minimal 30 menit.</div>' +
      '<p class="driving-time">Mengemudi sejak istirahat terakhir <strong id="driving-hours-text"></strong></p>');
    updateRestDisplay();
    if (pair) bindPairDeviceEvents(trip);
  }

  // ---- Screen 2: #/jadwal ----

  function renderJadwal() {
    document.title = 'Jadwal - Nexa Driver';
    renderHeader({ title: 'Jadwal Tugas', subtitle: state.driver.unit });
    setChromeMode(false, 'jadwal');

    const today = getTodayWib();
    if (!scheduleSelectedDate) scheduleSelectedDate = today;

    const days = [];
    for (let i = 0; i < 7; i++) {
      days.push(addDaysToWibKey(today, i));
    }

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!scheduleLoadedOnce && !scheduleLoading) {
      scheduleLoadedOnce = true;
      if (!reducedMotion) {
        scheduleLoading = true;
        clearTimeout(scheduleTimerId);
        scheduleTimerId = setTimeout(function () {
          scheduleLoading = false;
          if (currentRoute === '#/jadwal') renderJadwalContent(days);
        }, 300);
      }
    }

    renderJadwalContent(days);
  }

  function renderJadwalContent(days) {
    const stripHtml =
      '<div class="day-strip" role="group" aria-label="Pilih tanggal jadwal 7 hari">' +
        days.map(function (dk) {
          const meta = getDayStripMeta(dk);
          const hasTrips = state.trips.some(function (t) { return t.dateWib === dk; });
          const selected = dk === scheduleSelectedDate;
          return '<button type="button" class="day-btn" data-day="' + escapeHtml(dk) + '" aria-pressed="' + (selected ? 'true' : 'false') + '" aria-label="' + escapeHtml(formatDateLongId(dk)) + '">' +
            '<span class="day-name">' + escapeHtml(meta.weekday) + '</span>' +
            '<span class="day-num">' + escapeHtml(meta.dayNum) + '</span>' +
            '<span class="day-dot' + (hasTrips ? '' : ' is-empty') + '" aria-hidden="true"></span>' +
          '</button>';
        }).join('') +
      '</div>';

    let listBody = '';
    if (scheduleLoading) {
      listBody =
        '<div aria-busy="true" aria-label="Memuat jadwal">' +
          '<div class="skeleton-block"><div class="skeleton-line is-short"></div><div class="skeleton-line is-wide"></div></div>' +
          '<div class="skeleton-block"><div class="skeleton-line is-short"></div><div class="skeleton-line is-wide"></div></div>' +
        '</div>';
    } else if (state.simScheduleError) {
      listBody =
        '<div class="notice-box is-red" role="alert">' +
          '<p class="notice-title">Jadwal gagal dimuat</p>' +
          '<p class="notice-text">Data penugasan tidak dapat diambil saat ini. Coba muat ulang.</p>' +
        '</div>' +
        '<div class="action-stack">' +
          '<button type="button" class="btn-secondary" id="btn-retry-jadwal">Muat ulang jadwal</button>' +
        '</div>';
    } else {
      const dayTrips = state.trips
        .filter(function (t) { return t.dateWib === scheduleSelectedDate; })
        .sort(function (a, b) { return a.departTime.localeCompare(b.departTime); });

      if (dayTrips.length === 0) {
        listBody = '<div class="empty-state">Tidak ada tugas pada ' + escapeHtml(formatDateLongId(scheduleSelectedDate)) + '.</div>';
      } else {
        listBody = '<ul class="list-rows">' +
          dayTrips.map(function (t) {
            const veh = state.vehicles[t.vehicleId];
            const vehSt = getVehicleStatus(state, t.vehicleId);
            const stg = getTripStage(state, t);
            const target = t.status === 'finished' ? '#/riwayat/' + t.id : '#/tugas/' + t.id;
            return '<li class="list-row">' +
              '<a href="' + escapeHtml(target) + '" class="row-link">' +
                '<div class="row-top">' +
                  renderPlate(veh.plate, true) +
                  renderTag(stg.statusLabel, stg.statusTone) +
                '</div>' +
                '<p class="row-title"><span class="tabular">' + escapeHtml(t.departTime) + ' - ' + escapeHtml(t.returnTime) + '</span> ' + escapeHtml(t.destinations[0]) + '</p>' +
                '<p class="row-sub">' + escapeHtml(t.tripType) + ' | ' + escapeHtml(veh.model) + ' | Unit: ' + escapeHtml(vehSt.code) + '</p>' +
              '</a>' +
            '</li>';
          }).join('') +
        '</ul>';
      }
    }

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        stripHtml +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-jadwal-day">' +
        '<h2 id="heading-jadwal-day" class="section-heading">' + escapeHtml(formatDateLongId(scheduleSelectedDate)) + '</h2>' +
        '<div class="card" style="padding:4px 16px;">' + listBody + '</div>' +
      '</section>';

    const main = document.getElementById('main-content');
    main.querySelectorAll('.day-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        scheduleSelectedDate = btn.dataset.day;
        renderJadwalContent(days);
      });
    });

    const retryBtn = document.getElementById('btn-retry-jadwal');
    if (retryBtn) {
      retryBtn.addEventListener('click', function () {
        state.simScheduleError = false;
        saveState();
        scheduleLoading = true;
        renderJadwalContent(days);
        clearTimeout(scheduleTimerId);
        scheduleTimerId = setTimeout(function () {
          scheduleLoading = false;
          if (currentRoute === '#/jadwal') renderJadwalContent(days);
        }, 300);
      });
    }
    refreshIcons();
  }

  // ---- Screen 3: #/tugas/:id ----

  function renderTugasDetail(tripId) {
    const trip = state.trips.find(function (t) { return t.id === tripId; });
    document.title = 'Rincian Tugas - Nexa Driver';
    const backTarget = lastRoute && lastRoute.indexOf('#/jadwal') === 0 ? '#/jadwal' : '#/beranda';
    renderHeader({ title: 'Rincian Tugas', subtitle: trip ? trip.suratTugas : '', backHref: backTarget });
    setChromeMode(false, 'jadwal');

    if (!trip) {
      document.getElementById('main-content').innerHTML =
        '<div class="empty-state">Data tugas tidak ditemukan.</div>' +
        '<div class="action-stack"><a href="#/beranda" class="btn-secondary">Kembali ke Beranda</a></div>';
      return;
    }

    const veh = state.vehicles[trip.vehicleId];
    const vehSt = getVehicleStatus(state, trip.vehicleId);
    const stageInfo = getTripStage(state, trip);
    const mapsQuery = encodeURIComponent(trip.destinations[0]);
    const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + mapsQuery;

    let resultHtml = '';
    if (trip.preCheck || !stageInfo.primaryAction || trip.needsRecheck) {
      const boxTone = stageInfo.statusTone === 'red' ? 'is-red' : (stageInfo.statusTone === 'amber' ? 'is-amber' : (stageInfo.statusTone === 'green' ? 'is-green' : ''));
      let findingsDetail = '';
      if (trip.preCheck && stageInfo.stage !== 'vehicle_blocked') {
        const allF = (trip.preCheck.criticalFindings || []).concat(trip.preCheck.minorFindings || []);
        findingsDetail = allF.length > 0
          ? '<p class="notice-text" style="margin-top:4px;">Temuan: ' + escapeHtml(allF.map(function (f) { return f.name + ' (' + f.note + ')'; }).join(', ')) + '</p>'
          : '<p class="notice-text">Semua bagian mobil baik.</p>';
      }
      resultHtml =
        '<div class="notice-box ' + boxTone + '" role="status">' +
          (stageInfo.statusLabel === vehSt.code ? '' : renderTag(stageInfo.statusLabel, stageInfo.statusTone)) +
          '<p class="notice-text">' + escapeHtml(stageInfo.explanation) + '</p>' +
          findingsDetail +
          '<p class="notice-text" style="margin-top:6px;"><strong>Langkah berikutnya:</strong> ' + escapeHtml(stageInfo.whoActs) + '</p>' +
        '</div>';
    }

    let actionHtml = '';
    if (stageInfo.primaryAction) {
      actionHtml =
        '<div class="action-stack">' +
          '<a href="' + escapeHtml(stageInfo.primaryAction.href) + '" class="btn-primary">' + escapeHtml(stageInfo.primaryAction.label) + '</a>' +
        '</div>';
    }

    const timeDisplay = trip.tripType === 'Menginap'
      ? formatDateShortId(trip.dateWib) + ' ' + trip.departTime + ' s.d. ' + formatDateShortId(trip.returnDateWib) + ' ' + trip.returnTime + ' WIB'
      : formatDateShortId(trip.dateWib) + ', ' + trip.departTime + ' - ' + trip.returnTime + ' WIB';

    const kernetRow = veh.kind === 'bus' && trip.kernet
      ? '<div class="kv-row"><dt class="kv-key">Kernet (khusus bus)</dt><dd class="kv-val">' + escapeHtml(trip.kernet) + '</dd></div>'
      : '';

    const destListHtml = trip.destinations.map(function (d, idx) {
      return trip.destinations.length > 1
        ? (idx + 1) + '. ' + escapeHtml(d)
        : escapeHtml(d);
    }).join('<br>');

    const currentTrip = getCurrentTrip(state);
    // Unit baru pasti dipakai setelah lulus cek; sebelum itu Manager masih bisa menggantinya
    const canPairHere = currentTrip === trip && ['need_pair', 'waiting_dispatch'].includes(stageInfo.stage);
    const pairHtml = canPairHere ? renderPairDeviceBlock(trip) : '';

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        '<div class="card">' +
          '<div class="row-top">' +
            renderPlate(veh.plate, false) +
            renderTag(vehSt.code, vehSt.tone) +
          '</div>' +
          '<p class="body-copy" style="margin-top:8px;">' + escapeHtml(veh.model) + ' (' + escapeHtml(veh.pool) + ')</p>' +
          resultHtml +
          actionHtml +
          pairHtml +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-rincian">' +
        '<h2 id="heading-rincian" class="section-heading">Informasi penugasan</h2>' +
        '<div class="card">' +
          '<dl class="kv-list">' +
            '<div class="kv-row"><dt class="kv-key">Tujuan</dt><dd class="kv-val">' + destListHtml +
              '<div class="trip-card-links" style="margin-top:4px;">' +
                '<a href="#/peta/' + escapeHtml(trip.id) + '" class="maps-link">' +
                  '<i data-lucide="map" class="icon-sm" aria-hidden="true"></i>' +
                  '<span>Lihat peta</span>' +
                '</a>' +
                '<a href="' + escapeHtml(mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="maps-link">' +
                  '<i data-lucide="map-pin" class="icon-sm" aria-hidden="true"></i>' +
                  '<span>Buka tujuan di Google Maps</span>' +
                '</a>' +
              '</div>' +
            '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Keperluan</dt><dd class="kv-val">' + escapeHtml(trip.purpose) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Waktu berangkat & kembali</dt><dd class="kv-val tabular">' + escapeHtml(timeDisplay) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Jenis perjalanan</dt><dd class="kv-val">' + escapeHtml(trip.tripType) + '</dd></div>' +
            kernetRow +
            '<div class="kv-row"><dt class="kv-key">Nomor surat tugas</dt><dd class="kv-val tabular">' + escapeHtml(trip.suratTugas) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Kontak Manager</dt><dd class="kv-val">' + escapeHtml(trip.managerContact) + '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-tahap">' +
        '<h2 id="heading-tahap" class="section-heading">Alur perjalanan</h2>' +
        '<div class="lane-wrap" style="margin-top:0;">' + renderLane(stageInfo.steps) + '</div>' +
      '</section>';

    if (canPairHere) {
      bindPairDeviceEvents(trip);
    }
  }

  // ---- Screen 4: #/deklarasi ----

  function renderDeklarasi() {
    document.title = 'Deklarasi Harian - Nexa Driver';
    const today = getTodayWib();
    const alreadyDone = state.declaration && state.declaration.dateWib === today;

    renderHeader({ title: 'Deklarasi Harian', subtitle: formatDateLongId(today), backHref: '#/beranda' });

    if (alreadyDone) {
      const tone = state.declaration.status === 'SIAP BERTUGAS'
        ? 'green'
        : (state.declaration.status === 'SIAP DENGAN PEMANTAUAN' ? 'amber' : 'red');
      setChromeMode(true, null, tone === 'red'
        ? '<a href="#/beranda" class="btn-secondary">Kembali ke Beranda</a>'
        : '<a href="#/beranda" class="btn-primary">' + toneIcon('blue') + 'Lihat langkah berikutnya</a>');
      document.getElementById('main-content').innerHTML =
        '<section class="section-block">' +
          '<div class="card">' +
            renderTag(state.declaration.status, tone) +
            '<p class="body-copy">' + escapeHtml(state.declaration.reasonText) + '</p>' +
            '<p class="body-copy">' + (tone === 'red' ? 'Tunggu Manager mengatur pengemudi pengganti.' : 'Lanjutkan ke Beranda untuk melihat tugas Anda.') + '</p>' +
            '<p class="muted-copy" style="margin-top:8px;">Diisi pukul <span class="tabular">' + escapeHtml(state.declaration.submittedAtWib) + '</span>. Deklarasi berlaku satu kali per hari dan diatur ulang pada 00:00 WIB.</p>' +
          '</div>' +
        '</section>';
      return;
    }

    // First-time consent step
    if (state.consentAcceptedVersion !== CONSENT_VERSION) {
      setChromeMode(true, null, '<button type="button" class="btn-primary" id="btn-consent-next">Lanjutkan ke deklarasi</button>');
      document.getElementById('main-content').innerHTML =
        '<div id="consent-error" class="error-summary" role="alert" aria-live="assertive" hidden></div>' +
        '<section class="section-block" aria-labelledby="heading-consent">' +
          '<div class="card">' +
            '<h2 id="heading-consent" class="section-heading">Persetujuan pengumpulan data deklarasi</h2>' +
            '<p class="body-copy">Sebelum mengisi deklarasi pertama kali, pahami bagaimana data Anda digunakan:</p>' +
            '<ul class="consent-list">' +
              '<li><strong>Data yang dikumpulkan:</strong> jam tidur semalam, kondisi badan hari ini, dan konsumsi obat yang dapat menyebabkan kantuk.</li>' +
              '<li>Anda dan Manager Pool dapat melihat data. Pimpinan melihat jumlah tanpa nama.</li>' +
              '<li>' + AUDIT_NOTICE + '</li>' +
              '<li><strong>Usulan masa simpan:</strong> 12 bulan untuk keperluan keselamatan operasional.</li>' +
              '<li><strong>Versi persetujuan:</strong> <span class="tabular">' + escapeHtml(CONSENT_VERSION) + '</span></li>' +
            '</ul>' +
            '<label class="check-label is-interactive">' +
              '<input type="checkbox" id="chk-consent">' +
              '<span>Saya memahami informasi di atas dan menyetujui pengumpulan data deklarasi untuk keselamatan tugas.</span>' +
            '</label>' +
          '</div>' +
        '</section>';

      document.getElementById('btn-consent-next').addEventListener('click', function () {
        const chk = document.getElementById('chk-consent');
        const err = document.getElementById('consent-error');
        if (!chk.checked) {
          err.innerHTML = '<p class="error-summary-title">Centang persetujuan terlebih dahulu untuk melanjutkan.</p>';
          err.hidden = false;
          chk.focus();
          return;
        }
        if (cannotSend()) return;
        state.consentAcceptedVersion = CONSENT_VERSION;
        saveState();
        renderDeklarasi();
        refreshIcons();
        focusMainHeading();
      });
      return;
    }

    // Declaration form (in-memory only until submitted, nothing preselected)
    setChromeMode(true, null, '<button type="button" class="btn-primary" id="btn-submit-decl">Kirim deklarasi</button>');

    document.getElementById('main-content').innerHTML =
      '<div class="notice-box" style="margin-top:0;margin-bottom:16px;">' +
        '<p class="notice-title">Jujur demi keselamatan bersama</p>' +
        '<p class="notice-text">Tidak fit bukan pelanggaran. Jawaban rinci tidak disimpan di HP ini.</p>' +
      '</div>' +
      '<form id="form-deklarasi" novalidate>' +
        '<div class="form-group">' +
          '<label class="field-label" id="lbl-sleep">Jam tidur semalam</label>' +
          '<p class="field-hint">Tekan + atau - untuk mengubah ½ jam.</p>' +
          '<div class="stepper" role="group" aria-labelledby="lbl-sleep">' +
            '<button type="button" class="stepper-btn" id="sleep-minus" aria-label="Kurangi jam tidur 0,5 jam">-</button>' +
            '<div class="stepper-val" id="sleep-display" aria-live="polite"></div>' +
            '<button type="button" class="stepper-btn" id="sleep-plus" aria-label="Tambah jam tidur 0,5 jam">+</button>' +
          '</div>' +
        '</div>' +

        '<fieldset class="fieldset-reset">' +
          '<legend class="fieldset-legend">Kondisi badan hari ini</legend>' +
          '<div class="radio-stack">' +
            renderDeclRadio('decl-condition', 'prima', 'Prima', 'Tidak ada keluhan', declDraft.condition === 'prima', false) +
            renderDeclRadio('decl-condition', 'ringan', 'Ada keluhan ringan', 'Pusing ringan, pegal, atau kurang fokus', declDraft.condition === 'ringan', false) +
            renderDeclRadio('decl-condition', 'tidak_fit', 'Tidak fit', 'Sakit, mengantuk berat, atau tidak sanggup mengemudi', declDraft.condition === 'tidak_fit', true) +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="fieldset-reset">' +
          '<legend class="fieldset-legend">Minum obat yang menyebabkan kantuk?</legend>' +
          '<div class="radio-grid">' +
            renderDeclRadio('decl-med', 'tidak', 'Tidak', '', declDraft.drowsyMed === 'tidak', false) +
            renderDeclRadio('decl-med', 'ya', 'Ya', '', declDraft.drowsyMed === 'ya', false) +
          '</div>' +
        '</fieldset>' +
      '</form>';

    const submit = document.getElementById('btn-submit-decl');
    function updateDeclaration() {
      const { sleep, condition, drowsyMed } = declDraft;
      const gaps = [];
      if (sleep === null) gaps.push(document.getElementById('sleep-plus'));
      if (!condition) gaps.push(document.querySelector('[name="decl-condition"]'));
      if (!drowsyMed) gaps.push(document.querySelector('[name="decl-med"]'));
      const sleepTone = sleep === null ? 'grey' : sleep < 4 ? 'red' : sleep < 6 ? 'amber' : 'green';
      const sleepLabel = { grey: 'Belum dipilih', red: 'Belum boleh bertugas', amber: 'Perlu dipantau', green: 'Cukup' }[sleepTone];
      const display = document.getElementById('sleep-display');
      document.getElementById('sleep-minus').disabled = sleep === 0;
      document.getElementById('sleep-plus').disabled = sleep === 12;
      display.className = 'stepper-val tag-' + sleepTone;
      display.innerHTML = (sleep === null ? '' : sleep.toLocaleString('id-ID') + ' jam') +
        '<span>' + toneIcon(sleepTone) + sleepLabel + '</span>';
      const result = evaluateDeclaration(sleep, condition, drowsyMed);
      const tone = result.status === 'TIDAK SIAP BERTUGAS' ? 'red' : result.status === 'SIAP BERTUGAS' ? 'green' : 'amber';
      const label = { green: 'Kirim: siap bertugas', amber: 'Kirim: perlu dipantau', red: 'Kirim: belum siap bertugas' }[tone];
      updateSubmit(submit, gaps, tone, label);
      refreshIcons();
      return { gaps, tone, label, result };
    }
    updateDeclaration();

    document.getElementById('sleep-minus').addEventListener('click', function () {
      declDraft.sleep = declDraft.sleep === null ? 5.5 : Math.max(0, Math.round((declDraft.sleep - 0.5) * 10) / 10);
      updateDeclaration();
    });

    document.getElementById('sleep-plus').addEventListener('click', function () {
      declDraft.sleep = declDraft.sleep === null ? 6.0 : Math.min(12, Math.round((declDraft.sleep + 0.5) * 10) / 10);
      updateDeclaration();
    });

    document.querySelectorAll('input[name="decl-condition"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        declDraft.condition = radio.value;
        updateDeclaration();
      });
    });

    document.querySelectorAll('input[name="decl-med"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        declDraft.drowsyMed = radio.value;
        updateDeclaration();
      });
    });

    submit.addEventListener('click', function () {
      const { gaps, tone, label, result } = updateDeclaration();
      if (gaps.length) return focusGap(gaps[0]);
      if (cannotSend()) return;
      openConfirmDialog('Kirim deklarasi hari ini?', 'Isi sesuai keadaan Anda. Tidak fit bukan pelanggaran. Setelah dikirim, jawaban tidak bisa diubah.',
        label.replace(':', ','), () => saveDeclaration(result), tone);
    });

    function saveDeclaration(evaluated) {
      if (cannotSend()) return;
      const offline = isAppOffline(state);

      // Alasan rinci memuat data kondisi badan, jadi yang disimpan di HP hanya kalimat umum
      const storedReason = {
        'TIDAK SIAP BERTUGAS': 'Isian deklarasi Anda belum memenuhi syarat bertugas hari ini.',
        'SIAP DENGAN PEMANTAUAN': 'Isian deklarasi Anda perlu dipantau Manager.',
        'SIAP BERTUGAS': 'Deklarasi hari ini memenuhi syarat bertugas.'
      }[evaluated.status];
      state.declaration = {
        dateWib: getTodayWib(),
        submittedAtWib: getNowTimeWib(),
        status: evaluated.status,
        reasonText: storedReason,
        consentVersion: state.consentAcceptedVersion,
        synced: !offline
      };

      // Clear in-memory health inputs immediately
      declDraft = { sleep: null, condition: '', drowsyMed: '' };

      if (offline) {
        state.offlineQueue.push({
          id: 'q-decl-' + Date.now(),
          type: 'declaration',
          label: 'Deklarasi harian'
        });
      } else {
        state.lastSyncWib = getNowStampWib();
      }

      if (evaluated.status === 'TIDAK SIAP BERTUGAS') {
        addNotification(
          'Status Anda: TIDAK SIAP BERTUGAS',
          storedReason + ' Manager Pool akan mengatur pengemudi pengganti.',
          '#/beranda'
        );
      }

      saveState();
      updateConnectivityUI();
      navigate('#/deklarasi');
    }
  }

  function renderDeclRadio(name, value, title, desc, checked, isBad) {
    const tone = isBad ? 'red' : ['ringan', 'ya', 'bad'].includes(value) ? 'amber' : 'green';
    return '<label class="radio-option is-interactive" data-tone="' + tone + '">' +
      '<span class="choice-icon">' + toneIcon(tone) + '</span>' +
      '<input type="radio" name="' + escapeHtml(name) + '" value="' + escapeHtml(value) + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="radio-text">' +
        '<span class="radio-title">' + escapeHtml(title) + '</span>' +
        (desc ? '<span class="radio-desc">' + escapeHtml(desc) + '</span>' : '') +
      '</span>' +
    '</label>';
  }

  // ---- Photo Slot UI Component ----

  function renderPhotoSlotHtml(slotId, label, photoKey, required, reason = '') {
    const photo = photoKey ? photoStore.get(photoKey) : null;
    const reqText = reason ? ' · ' + reason : required ? ' (wajib)' : ' (opsional)';
    return '<div class="photo-slot" id="slot-' + escapeHtml(slotId) + '">' +
      '<div class="field-label" style="margin-bottom:4px;">' + escapeHtml(label + reqText) + '</div>' +
      (photo
        ? '<div class="photo-preview-wrap">' +
            '<img src="' + escapeHtml(photo.dataUrl) + '" alt="Pratinjau ' + escapeHtml(label) + '" width="480" height="300" class="photo-preview">' +
            '<p class="photo-stamp tabular">' + escapeHtml(photo.stampWib) + ' | ' + escapeHtml(photo.location) + '</p>' +
          '</div>'
        : '<p class="field-hint">Belum ada foto.</p>') +
      '<input type="file" id="file-' + escapeHtml(slotId) + '" class="file-input-hidden" accept="image/*" capture="environment">' +
      '<div class="photo-actions">' +
        '<button type="button" class="btn-secondary" id="btn-cam-' + escapeHtml(slotId) + '">' +
          '<i data-lucide="camera" class="icon-sm" aria-hidden="true"></i>' +
          '<span>' + (photo ? 'Ambil ulang foto' : 'Ambil foto') + '</span>' +
        '</button>' +
        '<button type="button" class="btn-ghost" id="btn-sample-' + escapeHtml(slotId) + '">Pakai foto contoh</button>' +
      '</div>' +
    '</div>';
  }

  function photoMetadata(keys) {
    return keys.filter(key => photoStore.has(key)).map(key => {
      const { slot, stampWib, coordinates, source } = photoStore.get(key);
      return { slot, stampWib, coordinates, source };
    });
  }

  function bindPhotoSlotEvents(slotId, label, plate, onCaptured) {
    const fileInput = document.getElementById('file-' + slotId);
    const camBtn = document.getElementById('btn-cam-' + slotId);
    const sampleBtn = document.getElementById('btn-sample-' + slotId);
    fileInput.setAttribute('aria-label', label);
    fileInput.tabIndex = -1;
    camBtn.onclick = () => fileInput.click();
    fileInput.onchange = () => {
      if (fileInput.files.length) capture(fileInput.files[0]);
    };
    sampleBtn.onclick = () => capture(null);

    async function capture(file) {
      camBtn.disabled = sampleBtn.disabled = true;
      const stampWib = getNowStampWib();
      const location = file ? await requestPhotoLocation() : PLACE_COORDS['Pool Kantor Pusat'].join(', ');
      const coordinates = location.includes(',') ? location.split(',').map(Number) : null;
      const dataUrl = file ? await stampUploadedFile(file, stampWib, location)
        : drawSamplePhotoCanvas(label, plate, stampWib, location);
      if (!camBtn.isConnected) return;
      if (!dataUrl) {
        camBtn.disabled = sampleBtn.disabled = false;
        fileInput.value = '';
        camBtn.textContent = 'Foto gagal. Coba lagi';
        return;
      }
      const key = 'ph-' + slotId + '-' + Date.now();
      photoStore.set(key, { dataUrl, stampWib, location, coordinates, slot: slotId, source: file ? 'kamera' : 'contoh' });
      onCaptured(key);
    }
  }

  function renderPreCheck(tripId) {
    const trip = state.trips.find(function (t) { return t.id === tripId; });
    const title = trip && trip.needsRecheck ? 'Cek Ulang Kendaraan' : 'Cek Sebelum Berangkat';
    document.title = title + ' - Nexa Driver';
    renderHeader({ title: title, subtitle: trip ? trip.suratTugas : '', backHref: '#/beranda' });

    if (!trip) {
      setChromeMode(true, null, '<a href="#/beranda" class="btn-secondary">Kembali ke Beranda</a>');
      document.getElementById('main-content').innerHTML = '<div class="empty-state">Tugas tidak ditemukan.</div>';
      return;
    }

    const stageInfo = getTripStage(state, trip);
    if (stageInfo.stage !== 'need_precheck' && stageInfo.stage !== 'need_recheck') {
      setChromeMode(true, null, '<a href="#/tugas/' + escapeHtml(trip.id) + '" class="btn-secondary">Lihat rincian tugas</a>');
      document.getElementById('main-content').innerHTML =
        '<div class="notice-box ' + (stageInfo.statusTone === 'red' ? 'is-red' : '') + '">' +
          '<p class="notice-title">Cek kendaraan tidak dapat dibuka saat ini</p>' +
          '<p class="notice-text">' + escapeHtml(stageInfo.explanation) + '</p>' +
        '</div>';
      return;
    }

    renderCheckForm(trip, false);
  }

  function poolDistance(coords, pool) {
    const rad = Math.PI / 180;
    const lat = (coords[0] - pool[0]) * rad;
    const lon = (coords[1] - pool[1]) * rad;
    const a = Math.sin(lat / 2) ** 2 + Math.cos(coords[0] * rad) * Math.cos(pool[0] * rad) * Math.sin(lon / 2) ** 2;
    return Math.round(12742000 * Math.asin(Math.sqrt(a)));
  }

  function renderCheckForm(trip, post) {
    const veh = state.vehicles[trip.vehicleId];
    const prefix = post ? 'post-' : 'pre-';
    const groups = post ? [{ group: 'Kondisi setelah pulang', items: POST_ITEMS }] : checklistFor(veh);
    const items = groups.flatMap(group => group.items);
    const drafts = post ? postDrafts : preDrafts;
    const minOdo = post ? trip.preCheck.odometer : veh.lastOdometer;
    if (drafts[trip.id]?.vehicleId !== veh.id) {
      drafts[trip.id] = {
        vehicleId: veh.id, startedAt: Date.now(), answers: {}, notes: {}, photos: {}, location: null,
        random: post ? [] : pickRandomPhotos(items, trip.previousRandom),
        odo: '', incident: '', incidentNote: '', note: ''
      };
    }
    const draft = drafts[trip.id];
    const byId = id => document.getElementById(id);
    const main = byId('main-content');
    setChromeMode(true, null, '<button class="btn-primary" id="' + prefix + 'submit" type="button"></button>');
    const submit = byId(prefix + 'submit');

    function itemHtml(item) {
      const id = item.id;
      const name = prefix + id;
      const answer = draft.answers[id];
      const tone = item.critical ? 'red' : 'amber';
      const consequence = item.critical ? 'Mobil tidak boleh jalan sampai diperbaiki'
        : post ? 'Manager akan memeriksa catatan ini.' : 'Mobil tetap boleh jalan, masalah ini dicatat';
      return '<div class="check-item" data-item-id="' + id + '">' +
        '<div class="check-item-head"><span class="check-item-name">' + item.name + '</span>' +
        (item.critical ? renderTag('Wajib lolos', 'grey', null) : '') + '</div>' +
        '<div class="radio-grid" role="radiogroup" aria-label="' + item.name + '">' +
          renderDeclRadio(name, 'ok', 'Baik', '', answer === 'ok', false) +
          renderDeclRadio(name, 'bad', 'Bermasalah', '', answer === 'bad', item.critical) +
        '</div><div class="problem-box tag-' + tone + '" id="problem-' + id + '" hidden>' +
          '<p class="consequence">' + toneIcon(tone) + consequence + '</p>' +
          '<label class="field-label" for="pnote-' + id + '">Catatan masalah (wajib)</label>' +
          '<textarea class="textarea-input" id="pnote-' + id + '" rows="2">' + escapeHtml(draft.notes[id] || '') + '</textarea>' +
          '<button type="button" class="suggest-btn" data-suggest-for="' + id + '">Pakai saran: ' + item.suggestion + '</button>' +
        '</div><div id="photo-' + id + '"></div></div>';
    }

    const incidentHtml = '<section class="check-group"><fieldset class="fieldset-reset">' +
      '<legend class="fieldset-legend">Ada insiden selama perjalanan?</legend><div class="radio-grid">' +
      renderDeclRadio('post-incident', 'no', 'Tidak ada', '', draft.incident === 'no', false) +
      renderDeclRadio('post-incident', 'yes', 'Ada insiden', '', draft.incident === 'yes', true) +
      '</div></fieldset><div id="post-incident-box" hidden>' +
      '<label class="field-label" for="post-incident-note">Keterangan insiden (wajib)</label>' +
      '<textarea id="post-incident-note" class="textarea-input">' + escapeHtml(draft.incidentNote) + '</textarea></div></section>';
    const locationHtml = '<section class="check-group"><h2 class="section-heading">Lokasi cek</h2>' +
      '<div id="location-state" role="status"></div>' +
      '<button type="button" id="read-location" class="btn-secondary">Baca lokasi</button>' +
      '<button type="button" id="sample-location" class="btn-ghost">Pakai lokasi contoh</button></section>';
    main.innerHTML = '<div class="progress-strip">' + renderPlate(veh.plate, true) +
      '<span id="' + prefix + 'progress-text" aria-live="polite"></span></div>' +
      (trip.needsRecheck ? '<p class="notice-box">' + escapeHtml(getTripStage(state, trip).explanation) + '</p>' : '') +
      groups.map(group => '<section class="check-group"><h2 class="section-heading">' + group.group +
        '</h2>' + group.items.map(itemHtml).join('') + '</section>').join('') +
      (post ? incidentHtml : '') +
      '<section class="check-group"><label class="field-label" for="' + prefix + 'odo">Odometer ' + (post ? 'akhir' : 'saat ini') + ' (km)</label>' +
        '<p class="field-hint">Minimal ' + formatKm(minOdo) + '</p>' +
        '<input class="text-input" inputmode="numeric" type="number" min="' + minOdo + '" id="' + prefix + 'odo" value="' + escapeHtml(draft.odo) + '">' +
        '<p id="odo-error" class="field-error" role="alert" hidden>Isi angka bulat minimal ' + formatKm(minOdo) + '.</p>' +
        '<div id="photo-odo"></div><div id="photo-unit"></div>' +
        (post ? '<label class="field-label" for="post-note">Catatan tambahan (opsional)</label>' +
          '<textarea class="textarea-input" id="post-note">' + escapeHtml(draft.note) + '</textarea>' : '') +
      '</section>' + (post ? '' : locationHtml);

    function showPhoto(id, title, reason) {
      const wrap = byId('photo-' + id);
      const slot = prefix + id;
      wrap.innerHTML = renderPhotoSlotHtml(slot, title, draft.photos[id], true, reason);
      bindPhotoSlotEvents(slot, title, veh.plate, key => {
        photoStore.delete(draft.photos[id]);
        draft.photos[id] = key;
        showPhoto(id, title, reason);
        update();
        refreshIcons();
        byId('btn-cam-' + slot).focus({ preventScroll: true });
      });
    }

    function showProblem(item) {
      const id = item.id;
      const bad = draft.answers[id] === 'bad';
      byId('problem-' + id).hidden = !bad;
      if (post) return;
      const reason = CHECK_RULES.mustPhoto.includes(item.name) ? 'Wajib difoto'
        : draft.random.includes(id) ? 'Terpilih acak hari ini' : bad ? 'Foto masalah ini' : '';
      if (reason) showPhoto(id, item.name, reason);
      else {
        byId('photo-' + id).replaceChildren();
        photoStore.delete(draft.photos[id]);
        delete draft.photos[id];
      }
    }

    items.forEach(item => {
      const id = item.id;
      showProblem(item);
      main.querySelectorAll('[name="' + prefix + id + '"]').forEach(radio => {
        radio.onchange = () => {
          draft.answers[id] = radio.value;
          showProblem(item);
          update();
          refreshIcons();
        };
      });
      const note = byId('pnote-' + id);
      note.oninput = () => { draft.notes[id] = note.value; update(); };
      main.querySelector('[data-suggest-for="' + id + '"]').onclick = () => {
        note.value = item.suggestion;
        note.oninput();
      };
    });
    showPhoto('odo', 'Foto odometer');
    showPhoto('unit', 'Foto seluruh mobil');
    const odo = byId(prefix + 'odo');
    odo.oninput = () => { draft.odo = odo.value; update(); };
    if (post) {
      main.querySelectorAll('[name="post-incident"]').forEach(radio => {
        radio.onchange = () => { draft.incident = radio.value; update(); };
      });
      byId('post-incident-note').oninput = e => { draft.incidentNote = e.target.value; update(); };
      byId('post-note').oninput = e => { draft.note = e.target.value; };
    } else {
      const pool = getPlaceCoords(veh.pool);
      const read = byId('read-location');
      const sample = byId('sample-location');
      const row = byId('location-state');
      function showLocation(error) {
        const loc = draft.location;
        row.innerHTML = !loc ? renderTag(error || 'Lokasi belum terbaca', 'grey')
          : renderTag((loc.outside ? 'Di luar pool' : 'Di dalam pool') + ' · ' + loc.distanceM + ' m' +
            (loc.source === 'contoh' ? ' (contoh)' : ''), loc.outside ? 'amber' : 'green');
        refreshIcons();
      }
      function record(coords, source) {
        const distanceM = poolDistance(coords, pool);
        draft.location = { coordinates: coords, distanceM, source, outside: distanceM > CHECK_RULES.poolRadius };
        showLocation();
        update();
      }
      read.onclick = async () => {
        read.disabled = sample.disabled = true;
        row.textContent = 'Membaca lokasi...';
        draft.location = null;
        update();
        const result = await requestPhotoLocation();
        if (!read.isConnected) return;
        read.disabled = sample.disabled = false;
        if (result.includes(',')) record(result.split(',').map(Number), 'gps');
        else showLocation('Lokasi gagal dibaca. Coba lagi.');
      };
      sample.onclick = () => record(pool, 'contoh');
      showLocation();
    }

    function update() {
      const gaps = [];
      function requirePhoto(id) {
        if (!photoStore.has(draft.photos[id])) gaps.push(byId('btn-cam-' + prefix + id));
      }
      const problems = items.filter(item => draft.answers[item.id] === 'bad');
      items.forEach(({ id }) => {
        if (!draft.answers[id]) gaps.push(main.querySelector('[name="' + prefix + id + '"]'));
        if (draft.answers[id] === 'bad' && !draft.notes[id]?.trim()) gaps.push(byId('pnote-' + id));
        if (byId('slot-' + prefix + id)) requirePhoto(id);
      });
      if (post) {
        byId('post-incident-box').hidden = draft.incident !== 'yes';
        if (!draft.incident) gaps.push(main.querySelector('[name="post-incident"]'));
        if (draft.incident === 'yes' && !draft.incidentNote.trim()) gaps.push(byId('post-incident-note'));
      }
      const value = parseOdometer(draft.odo);
      const valid = Number.isSafeInteger(value) && value >= minOdo;
      byId('odo-error').hidden = !draft.odo || valid;
      if (!valid) gaps.push(odo);
      requirePhoto('odo');
      requirePhoto('unit');
      if (!post && !draft.location) gaps.push(byId('read-location'));
      byId(prefix + 'progress-text').textContent = Object.keys(draft.answers).length + ' dari ' + items.length + ' diperiksa';
      const blocked = draft.incident === 'yes' || problems.some(item => item.critical);
      const tone = blocked ? 'red' : problems.length ? 'amber' : 'green';
      const label = blocked ? 'Kirim: mobil tidak boleh jalan' : problems.length ? 'Kirim dengan catatan'
        : post ? 'Kirim: kendaraan aman' : 'Kirim: mobil siap jalan';
      updateSubmit(submit, gaps, tone, label);
      return { gaps, value, tone, label };
    }
    update();
    submit.onclick = () => {
      const { gaps, value, tone, label } = update();
      if (gaps.length) return focusGap(gaps[0]);
      if (cannotSend()) return;
      const risks = [];
      if (!post && draft.location.outside) risks.push('di luar pool');
      if (!post && Date.now() - draft.startedAt < items.length * CHECK_RULES.secPerItem * 1000) risks.push('terlalu cepat');
      const warning = risks.length ? ' Cek ' + risks.join(' dan ') + '. Manager mungkin meminta Anda cek ulang.' : '';
      openConfirmDialog(post ? 'Selesaikan perjalanan?' : 'Kirim hasil cek?', 'Isian yang dikirim tidak bisa diubah.' + warning,
        label.replace(':', ','), () => {
          if (cannotSend()) return;
          if (post) finalizePostCheck(trip, veh, draft, minOdo, value);
          else finalizePreCheck(trip, veh, draft, value);
        }, tone);
    };
  }

  function finalizePreCheck(trip, veh, draft, odoNum) {
    const evalRes = evaluatePreCheck(draft.answers, draft.notes, veh);
    const offline = isAppOffline(state);
    const nowTime = getNowTimeWib();
    const nowStamp = getNowStampWib();

    const previousOdometer = veh.lastOdometer;
    if (evalRes.result !== 'TIDAK SIAP JALAN') veh.lastOdometer = odoNum;
    veh.status = evalRes.result;
    veh.minorFindings = evalRes.minorFindings;
    trip.rejected = null;
    trip.preCheck = {
      previousOdometer,
      answers: { ...draft.answers }, randomPhotos: draft.random,
      photos: photoMetadata(Object.values(draft.photos)), location: draft.location,
      distanceM: draft.location.distanceM,
      durationSec: Math.floor((Date.now() - draft.startedAt) / 1000),
      submittedAtWib: nowTime,
      odometer: odoNum,
      result: evalRes.result,
      criticalFindings: evalRes.criticalFindings,
      minorFindings: evalRes.minorFindings,
      synced: !offline
    };
    trip.needsRecheck = false;

    if (evalRes.result === 'TIDAK SIAP JALAN') {
      const critText = evalRes.criticalFindings.map(function (f) { return f.name + ' (' + f.note + ')'; }).join('; ');
      veh.blockReason = 'Temuan kritis: ' + critText;
      veh.statusReason = veh.blockReason;
      veh.repairEvidence = null;

      const repId = 'rep-' + Date.now();
      trip.preCheck.reportId = repId;
      state.reports.unshift({
        id: repId,
        type: 'kerusakan',
        vehiclePlate: veh.plate,
        vehicleModel: veh.model,
        category: 'Temuan kritis saat cek sebelum berangkat',
        photos: trip.preCheck.photos,
        description: critText,
        injured: null,
        createdAtWib: nowStamp,
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });
      if (offline) {
        state.offlineQueue.push({ id: 'q-rep-' + Date.now(), type: 'report', reportId: repId });
      }
      addNotification(
        veh.plate + ' berstatus TIDAK SIAP JALAN',
        veh.blockReason + '. Menunggu Manager Pool mengganti unit atau mengunggah bukti perbaikan.',
        '#/tugas/' + trip.id
      );
    } else if (evalRes.result === 'SIAP DENGAN CATATAN') {
      const minText = evalRes.minorFindings.map(function (f) { return f.name + ' (' + f.note + ')'; }).join('; ');
      veh.blockReason = null;
      veh.statusReason = 'Temuan minor: ' + minText;

      const repId = 'rep-' + Date.now();
      trip.preCheck.reportId = repId;
      state.reports.unshift({
        id: repId,
        type: 'kerusakan',
        vehiclePlate: veh.plate,
        vehicleModel: veh.model,
        category: 'Temuan ringan saat cek sebelum berangkat',
        photos: trip.preCheck.photos,
        description: minText,
        injured: null,
        createdAtWib: nowStamp,
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });
      if (offline) {
        state.offlineQueue.push({ id: 'q-rep-' + Date.now(), type: 'report', reportId: repId });
      }
      addNotification(
        'Cek kendaraan selesai: SIAP DENGAN CATATAN',
        'Masalah dicatat (' + minText + '). Hubungkan alat sebelum berangkat.',
        '#/tugas/' + trip.id
      );
    } else {
      veh.blockReason = null;
      veh.statusReason = 'Semua bagian mobil baik.';
      addNotification(
        'Cek kendaraan selesai: SIAP JALAN',
        'Hubungkan alat untuk tugas ' + trip.suratTugas + '.',
        '#/tugas/' + trip.id
      );
    }

    if (offline) {
      state.offlineQueue.push({
        id: 'q-pre-' + Date.now(),
        type: 'pre_check',
        tripId: trip.id,
        label: 'Cek sebelum berangkat ' + veh.plate
      });
    } else {
      state.lastSyncWib = nowStamp;
    }

    delete preDrafts[trip.id];
    saveState();
    updateConnectivityUI();
    navigate('#/tugas/' + trip.id);
  }

  // ---- Screen 6: #/cek/:tripId/pasca ----

  function renderPostCheck(tripId) {
    const trip = state.trips.find(function (t) { return t.id === tripId; });
    document.title = 'Cek Setelah Pulang - Nexa Driver';
    renderHeader({ title: 'Cek Setelah Pulang', subtitle: trip ? trip.suratTugas : '', backHref: '#/beranda' });

    if (!trip || trip.status !== 'running') {
      setChromeMode(true, null, '<a href="#/beranda" class="btn-secondary">Kembali ke Beranda</a>');
      document.getElementById('main-content').innerHTML =
        '<div class="notice-box">' +
          '<p class="notice-title">Cek setelah pulang hanya tersedia saat perjalanan berstatus Berjalan.</p>' +
        '</div>';
      return;
    }

    renderCheckForm(trip, true);
  }

  function finalizePostCheck(trip, veh, draft, startOdo, endOdo) {
    const offline = isAppOffline(state);
    const nowTime = getNowTimeWib();
    const nowStamp = getNowStampWib();
    const findings = POST_ITEMS
      .filter(function (it) { return draft.answers[it.id] === 'bad'; })
      .map(it => ({ id: it.id, name: it.name, critical: !!it.critical, note: (draft.notes[it.id] || '').trim() }));
    const critical = findings.filter(f => f.critical);
    const hasIncident = draft.incident === 'yes';
    const resultLabel = critical.length ? 'TIDAK SIAP JALAN' : hasIncident ? 'INSIDEN DILAPORKAN'
      : findings.length ? 'PERLU TINDAK LANJUT' : 'KENDARAAN AMAN';

    const elapsedMin = trip.dispatchedAtMs
      ? Math.max(1, Math.round((Date.now() - trip.dispatchedAtMs) / 60000))
      : 15;

    trip.status = 'finished';
    trip.finishedAtWib = nowTime;
    trip.durationMinutes = elapsedMin;
    trip.distanceKm = endOdo - startOdo;
    trip.postCheck = {
      submittedAtWib: nowTime,
      photos: photoMetadata(Object.values(draft.photos)),
      odometer: endOdo,
      result: resultLabel,
      findings: findings,
      incident: hasIncident,
      incidentNote: hasIncident ? draft.incidentNote.trim() : '',
      note: (draft.note || '').trim(),
      synced: !offline
    };

    veh.lastOdometer = endOdo;
    if (critical.length || hasIncident) {
      veh.status = 'TIDAK SIAP JALAN';
      veh.blockReason = critical.length
        ? 'Temuan kritis: ' + critical.map(f => f.name + ' (' + f.note + ')').join('; ')
        : 'Insiden dilaporkan pada perjalanan sebelumnya';
      veh.statusReason = veh.blockReason;
      veh.repairEvidence = null;
    } else if (veh.status !== 'TIDAK SIAP JALAN') {
      veh.status = 'BELUM DINILAI';
      veh.statusReason = 'Perlu cek sebelum berangkat untuk tugas berikutnya.';
    }

    if (findings.length > 0) {
      const findingRepId = 'rep-post-' + Date.now();
      state.reports.unshift({
        id: findingRepId,
        type: 'kerusakan',
        vehiclePlate: veh.plate,
        vehicleModel: veh.model,
        category: 'Temuan saat cek setelah pulang',
        photos: trip.postCheck.photos,
        description: findings.map(function (f) { return f.name + ' (' + f.note + ')'; }).join('; '),
        injured: null,
        createdAtWib: nowStamp,
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });
      if (offline) {
        state.offlineQueue.push({ id: 'q-' + findingRepId, type: 'report', reportId: findingRepId });
      }
    }

    if (hasIncident) {
      const repId = 'rep-' + Date.now();
      state.reports.unshift({
        id: repId,
        type: 'insiden',
        vehiclePlate: veh.plate,
        vehicleModel: veh.model,
        category: 'Insiden saat cek setelah pulang',
        photos: trip.postCheck.photos,
        description: draft.incidentNote.trim(),
        injured: null,
        createdAtWib: nowStamp,
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });
      if (offline) {
        state.offlineQueue.push({ id: 'q-rep-' + Date.now(), type: 'report', reportId: repId });
      }
    }

    if (offline) {
      state.offlineQueue.push({
        id: 'q-post-' + Date.now(),
        type: 'post_check',
        tripId: trip.id,
        label: 'Cek setelah pulang ' + veh.plate
      });
    } else {
      state.lastSyncWib = nowStamp;
    }

    addNotification(
      'Perjalanan selesai (' + veh.plate + ')',
      'Jarak ' + formatKm(trip.distanceKm) + ', durasi ' + formatHoursMinutes(trip.durationMinutes) + '. Ringkasan tersedia di Riwayat.',
      '#/riwayat/' + trip.id
    );

    delete postDrafts[trip.id];
    saveState();
    updateConnectivityUI();
    navigate('#/riwayat/' + trip.id);
  }

  // ---- Screen 7: #/lapor ----

  function renderLapor() {
    document.title = 'Lapor - Nexa Driver';
    renderHeader({ title: 'Lapor Kerusakan & Insiden', subtitle: 'Dikirim ke Manager Pool' });
    setChromeMode(false, 'lapor');

    const curTrip = getCurrentTrip(state);
    const activeVeh = curTrip ? state.vehicles[curTrip.vehicleId] : state.vehicles['veh-1'];
    const categories = REPORT_CATEGORIES[reportDraft.type] || REPORT_CATEGORIES.kerusakan;
    if (categories.indexOf(reportDraft.category) === -1) {
      reportDraft.category = '';
    }

    const injuredHtml = reportDraft.type === 'insiden'
      ? '<fieldset class="fieldset-reset">' +
          '<legend class="fieldset-legend">Ada yang terluka?</legend>' +
          '<div class="radio-grid">' +
            renderDeclRadio('rep-injured', 'tidak', 'Tidak', '', reportDraft.injured === 'tidak', false) +
            renderDeclRadio('rep-injured', 'ya', 'Ya', '', reportDraft.injured === 'ya', true) +
          '</div>' +
          '<p id="injury-help" role="alert" class="notice-box is-red"' + (reportDraft.injured === 'ya' ? '' : ' hidden') + '>' +
            toneIcon('red') + ' Hubungi layanan darurat dan Manager dulu. Kirim laporan setelah aman.</p></fieldset>'
      : '';

    const reportsListHtml = state.reports.length === 0
      ? '<div class="empty-state">Belum ada laporan kerusakan atau insiden.</div>'
      : '<ul class="list-rows">' +
          state.reports.map(function (r) {
            const tone = r.status === 'Cek ditolak' ? 'red' : r.status === 'Terkirim' ? 'green' : 'grey';
            const typeLabel = r.type === 'insiden' ? 'INSIDEN' : 'KERUSAKAN';
            const typeTone = r.type === 'insiden' ? 'red' : 'grey';
            return '<li class="list-row" style="padding:14px 0;">' +
              '<div class="row-top">' +
                '<div>' + renderTag(typeLabel, typeTone, r.type === 'insiden' ? 'triangle-alert' : 'wrench') + ' ' + renderPlate(r.vehiclePlate, true) + '</div>' +
                renderTag(r.status, tone) +
              '</div>' +
              '<p class="row-title">' + escapeHtml(r.category) + '</p>' +
              '<p class="body-copy">' + escapeHtml(r.description) + '</p>' +
              (r.injured !== null && r.injured !== undefined
                ? '<p class="row-sub" style="margin-top:4px;">Ada yang terluka: <strong>' + (r.injured ? 'Ya' : 'Tidak') + '</strong></p>'
                : '') +
              '<p class="muted-copy" style="margin-top:4px;">' + escapeHtml(r.createdAtWib) + '</p>' +
            '</li>';
          }).join('') +
        '</ul>';

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        '<div class="card">' +
          '<div id="lapor-errors" class="error-summary" role="alert" aria-live="assertive" hidden></div>' +
          '<div class="segmented" role="group" aria-label="Jenis laporan">' +
            '<button type="button" class="seg-btn" id="seg-kerusakan" aria-pressed="' + (reportDraft.type === 'kerusakan' ? 'true' : 'false') + '">Kerusakan</button>' +
            '<button type="button" class="seg-btn" id="seg-insiden" aria-pressed="' + (reportDraft.type === 'insiden' ? 'true' : 'false') + '">Insiden</button>' +
          '</div>' +
          '<div class="form-group">' +
            '<span class="field-label">Kendaraan saat ini</span>' +
            '<div class="row-top" style="padding:8px 0;">' +
              renderPlate(activeVeh.plate, true) +
              '<span class="body-copy">' + escapeHtml(activeVeh.model) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="field-label" for="rep-category">Kategori</label>' +
            '<select id="rep-category" class="select-input">' +
              '<option value=""' + (reportDraft.category ? '' : ' selected') + '>Pilih kategori</option>' +
              categories.map(function (c) {
                return '<option value="' + escapeHtml(c) + '"' + (c === reportDraft.category ? ' selected' : '') + '>' + escapeHtml(c) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          injuredHtml +
          '<div class="form-group">' +
            '<label class="field-label" for="rep-desc">Uraian ' + (reportDraft.type === 'insiden' ? 'insiden' : 'kerusakan') + '</label>' +
            '<textarea id="rep-desc" class="textarea-input" rows="3" placeholder="Tuliskan kondisi yang Anda temui">' + escapeHtml(reportDraft.description) + '</textarea>' +
          '</div>' +
          '<div id="lapor-photo-wrap">' + renderPhotoSlotHtml('lapor-photo', 'Foto pendukung', reportDraft.photoKey, false) + '</div>' +
          '<div class="action-stack">' +
            '<button type="button" class="btn-primary" id="btn-submit-lapor">Kirim laporan</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-lapor-list">' +
        '<h2 id="heading-lapor-list" class="section-heading">Daftar laporan (' + state.reports.length + ')</h2>' +
        '<div class="card" style="padding:4px 16px;">' + reportsListHtml + '</div>' +
      '</section>';

    document.getElementById('seg-kerusakan').addEventListener('click', function () {
      if (reportDraft.type === 'kerusakan') return;
      reportDraft.type = 'kerusakan';
      reportDraft.category = '';
      reportDraft.injured = '';
      renderLapor();
      refreshIcons();
    });

    document.getElementById('seg-insiden').addEventListener('click', function () {
      if (reportDraft.type === 'insiden') return;
      reportDraft.type = 'insiden';
      reportDraft.category = '';
      renderLapor();
      refreshIcons();
    });

    document.getElementById('rep-category').addEventListener('change', function (e) {
      reportDraft.category = e.target.value;
    });

    document.getElementById('rep-desc').addEventListener('input', function (e) {
      reportDraft.description = e.target.value;
    });

    document.querySelectorAll('input[name="rep-injured"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        reportDraft.injured = radio.value;
        document.getElementById('injury-help').hidden = radio.value !== 'ya';
        updateReportButton();
      });
    });

    function rebindLaporPhoto() {
      bindPhotoSlotEvents('lapor-photo', 'Foto laporan', activeVeh.plate, function (key) {
        reportDraft.photoKey = key;
        const wrap = document.getElementById('lapor-photo-wrap');
        if (wrap) {
          wrap.innerHTML = renderPhotoSlotHtml('lapor-photo', 'Foto pendukung', key, false);
          rebindLaporPhoto();
          refreshIcons();
        }
      });
    }
    rebindLaporPhoto();

    const sendReport = document.getElementById('btn-submit-lapor');
    function updateReportButton() {
      const urgent = reportDraft.injured === 'ya';
      updateSubmit(sendReport, [], urgent ? 'red' : 'blue', urgent ? 'Kirim laporan cedera' : 'Kirim laporan');
    }
    updateReportButton();
    sendReport.addEventListener('click', function () {
      const gaps = [];
      let firstEl = null;

      if (!reportDraft.category) {
        gaps.push('Pilih kategori laporan.');
        firstEl = document.getElementById('rep-category');
      }
      if (reportDraft.type === 'insiden' && !reportDraft.injured) {
        gaps.push('Jawab apakah ada yang terluka.');
        if (!firstEl) firstEl = document.querySelector('input[name="rep-injured"]');
      }
      if (!reportDraft.description.trim()) {
        gaps.push('Uraian laporan wajib diisi.');
        if (!firstEl) firstEl = document.getElementById('rep-desc');
      }

      const errBox = document.getElementById('lapor-errors');
      if (gaps.length > 0) {
        errBox.innerHTML = '<p class="error-summary-title">Lengkapi laporan:</p><ul>' +
          gaps.map(function (g) { return '<li>' + escapeHtml(g) + '</li>'; }).join('') +
        '</ul>';
        errBox.hidden = false;
        if (firstEl) firstEl.focus();
        return;
      }

      if (cannotSend()) return;
      openConfirmDialog('Kirim laporan?', reportDraft.injured === 'ya' ? 'Pastikan bantuan sudah dihubungi.' : 'Manager akan menerima laporan ini.',
        sendReport.dataset.title, submitReport, sendReport.dataset.tone);
    });

    function submitReport() {
      if (cannotSend()) return;
      const offline = isAppOffline(state);
      const repId = 'rep-' + Date.now();
      state.reports.unshift({
        id: repId,
        type: reportDraft.type,
        vehiclePlate: activeVeh.plate,
        vehicleModel: activeVeh.model,
        category: reportDraft.category,
        photos: photoMetadata([reportDraft.photoKey]),
        description: reportDraft.description.trim(),
        injured: reportDraft.type === 'insiden' ? reportDraft.injured === 'ya' : null,
        createdAtWib: getNowStampWib(),
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });

      if (offline) {
        state.offlineQueue.push({ id: 'q-rep-' + Date.now(), type: 'report', reportId: repId });
      } else {
        state.lastSyncWib = getNowStampWib();
      }

      reportDraft = { type: reportDraft.type, category: '', description: '', injured: '', photoKey: '' };
      saveState();
      updateConnectivityUI();
      renderLapor();
      document.getElementById('main-content').insertAdjacentHTML('afterbegin',
        '<section class="card section-block" role="status">' + renderTag('Laporan terkirim', 'green') +
        '<p class="body-copy">Manager akan memeriksa laporan Anda.</p></section>');
      document.getElementById('app-scroll').scrollTop = 0;
      refreshIcons();
    }
  }

  // ---- Screen 8: #/riwayat & #/riwayat/:id ----

  function renderRiwayat() {
    document.title = 'Riwayat - Nexa Driver';
    renderHeader({ title: 'Riwayat Perjalanan', subtitle: state.driver.name });
    setChromeMode(false, 'riwayat');

    const finished = state.trips
      .filter(function (t) { return t.status === 'finished'; })
      .sort(function (a, b) {
        if (a.dateWib !== b.dateWib) return b.dateWib.localeCompare(a.dateWib);
        return b.departTime.localeCompare(a.departTime);
      });

    if (finished.length === 0) {
      document.getElementById('main-content').innerHTML = '<div class="empty-state">Belum ada perjalanan selesai.</div>';
      return;
    }

    document.getElementById('main-content').innerHTML =
      '<div class="card" style="padding:4px 16px;">' +
        '<ul class="list-rows">' +
          finished.map(function (t) {
            const veh = state.vehicles[t.vehicleId];
            const preRes = t.preCheck ? t.preCheck.result : 'SIAP JALAN';
            const postRes = t.postCheck ? t.postCheck.result : 'KENDARAAN AMAN';
            const postTone = postRes === 'KENDARAAN AMAN' ? 'green' : (postRes === 'PERLU TINDAK LANJUT' ? 'amber' : 'red');
            return '<li class="list-row">' +
              '<a href="#/riwayat/' + escapeHtml(t.id) + '" class="row-link">' +
                '<div class="row-top">' +
                  renderPlate(veh.plate, true) +
                  renderTag(postRes, postTone) +
                '</div>' +
                '<p class="row-title">' + escapeHtml(t.destinations[0]) + '</p>' +
                '<p class="row-sub">' + escapeHtml(formatDateShortId(t.dateWib)) + ' | <span class="tabular">' + escapeHtml(formatKm(t.distanceKm)) + '</span> | <span class="tabular">' + escapeHtml(formatHoursMinutes(t.durationMinutes)) + '</span></p>' +
                '<p class="muted-copy" style="margin-top:4px;">Cek sebelum berangkat: ' + escapeHtml(preRes) + (t.corrections && t.corrections.length ? ' | ' + t.corrections.length + ' koreksi diajukan' : '') + '</p>' +
              '</a>' +
            '</li>';
          }).join('') +
        '</ul>' +
      '</div>';
  }

  function renderRiwayatDetail(tripId) {
    const trip = state.trips.find(function (t) { return t.id === tripId && t.status === 'finished'; });
    document.title = 'Ringkasan Perjalanan - Nexa Driver';
    renderHeader({ title: 'Ringkasan Perjalanan', subtitle: trip ? trip.suratTugas : '', backHref: '#/riwayat' });
    setChromeMode(false, 'riwayat');

    if (!trip) {
      document.getElementById('main-content').innerHTML =
        '<div class="empty-state">Data riwayat perjalanan tidak ditemukan.</div>' +
        '<div class="action-stack"><a href="#/riwayat" class="btn-secondary">Kembali ke Riwayat</a></div>';
      return;
    }

    const veh = state.vehicles[trip.vehicleId];
    const pre = trip.preCheck || { result: '-', odometer: 0, minorFindings: [], criticalFindings: [] };
    const post = trip.postCheck || { result: '-', odometer: 0, findings: [], incident: false, incidentNote: '', note: '' };
    const preTone = pre.result === 'SIAP JALAN' ? 'green' : (pre.result === 'SIAP DENGAN CATATAN' ? 'amber' : 'red');
    const postTone = post.result === 'KENDARAAN AMAN' ? 'green' : (post.result === 'PERLU TINDAK LANJUT' ? 'amber' : 'red');

    const preFindings = (pre.criticalFindings || []).concat(pre.minorFindings || []);
    const postFindings = post.findings || [];

    const correctionsHtml = trip.corrections && trip.corrections.length > 0
      ? '<ul class="list-rows">' +
          trip.corrections.map(function (c) {
            return '<li class="list-row" style="padding:12px 0;">' +
              '<div class="row-top">' +
                '<span class="muted-copy">' + escapeHtml(c.createdAtWib) + '</span>' +
                renderTag(c.status, c.status === 'Terkirim' ? 'green' : 'amber') +
              '</div>' +
              '<p class="body-copy" style="margin-top:6px;">' + escapeHtml(c.reason) + '</p>' +
            '</li>';
          }).join('') +
        '</ul>'
      : '<p class="muted-copy">Belum ada pengajuan koreksi.</p>';

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        '<div class="card">' +
          '<div class="row-top">' +
            renderPlate(veh.plate, false) +
            renderTag(post.result, postTone) +
          '</div>' +
          '<p class="body-copy">' + (post.incident ? 'Mobil tidak boleh jalan. Tunggu Manager menangani insiden.' :
            postFindings.length ? 'Manager akan memeriksa masalah yang Anda laporkan.' : 'Perjalanan selesai. Lihat tugas berikutnya di Beranda.') + '</p>' +
          '<p class="row-title" style="margin-top:10px;">' + escapeHtml(trip.destinations.join(' / ')) + '</p>' +
          '<p class="muted-copy">' + escapeHtml(formatDateLongId(trip.dateWib)) + ' | ' + escapeHtml(veh.model) + '</p>' +
          '<dl class="kv-list" style="margin-top:12px;">' +
            '<div class="kv-row"><dt class="kv-key">Jarak tempuh</dt><dd class="kv-val tabular">' + escapeHtml(formatKm(trip.distanceKm)) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Durasi mengemudi</dt><dd class="kv-val tabular">' + escapeHtml(formatHoursMinutes(trip.durationMinutes)) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Odometer awal / akhir</dt><dd class="kv-val tabular">' + escapeHtml(formatKm(pre.odometer)) + ' / ' + escapeHtml(formatKm(post.odometer)) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Waktu berangkat / selesai</dt><dd class="kv-val tabular">' + escapeHtml((trip.dispatchedAtWib || '-') + ' / ' + (trip.finishedAtWib || '-')) + '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-hasil-cek">' +
        '<h2 id="heading-hasil-cek" class="section-heading">Catatan pemeriksaan asli</h2>' +
        '<div class="card">' +
          '<p class="muted-copy" style="margin-bottom:12px;">Data pemeriksaan asli tidak dapat diubah. Gunakan Ajukan koreksi jika ada kekeliruan pencatatan.</p>' +
          '<dl class="kv-list">' +
            '<div class="kv-row"><dt class="kv-key">Hasil cek sebelum berangkat</dt><dd class="kv-val">' + renderTag(pre.result, preTone) +
              '<p class="body-copy" style="margin-top:6px;">' + (preFindings.length ? escapeHtml(preFindings.map(function (f) { return f.name + ' (' + f.note + ')'; }).join('; ')) : 'Tidak ada temuan.') + '</p>' +
            '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Hasil cek setelah pulang</dt><dd class="kv-val">' + renderTag(post.result, postTone) +
              '<p class="body-copy" style="margin-top:6px;">' + (postFindings.length ? escapeHtml(postFindings.map(function (f) { return f.name + ' (' + f.note + ')'; }).join('; ')) : 'Tidak ada temuan.') + '</p>' +
              (post.incident ? '<p class="body-copy incident-note"><strong>Insiden:</strong> ' + escapeHtml(post.incidentNote) + '</p>' : '') +
              (post.note ? '<p class="muted-copy" style="margin-top:4px;">Catatan: ' + escapeHtml(post.note) + '</p>' : '') +
            '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-koreksi">' +
        '<h2 id="heading-koreksi" class="section-heading">Riwayat pengajuan koreksi</h2>' +
        '<div class="card">' +
          correctionsHtml +
          '<div class="action-stack">' +
            '<button type="button" class="btn-secondary" id="btn-open-correction">Ajukan koreksi</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    document.getElementById('btn-open-correction').addEventListener('click', function () {
      openCorrectionDialog(trip.id);
    });
  }

  // ---- Screen 9: #/notifikasi ----

  function renderNotifikasi() {
    document.title = 'Notifikasi - Nexa Driver';
    const unread = state.notifications.filter(function (n) { return !n.read; }).length;
    renderHeader({
      title: 'Notifikasi',
      subtitle: unread > 0 ? unread + ' belum dibaca' : 'Semua sudah dibaca',
      backHref: '#/beranda',
      rightHtml: '<button type="button" class="header-text-btn" id="btn-mark-all-read" aria-label="Tandai semua dibaca"' + (unread === 0 ? ' disabled' : '') + '>Tandai dibaca</button>'
    });
    setChromeMode(false, 'beranda');

    if (state.notifications.length === 0) {
      document.getElementById('main-content').innerHTML = '<div class="card"><div class="empty-state">Belum ada notifikasi.</div></div>';
    } else {
      document.getElementById('main-content').innerHTML =
        '<div class="card" style="padding:4px 16px;">' +
          '<ul class="list-rows">' +
            state.notifications.map(function (n) {
              return '<li class="list-row">' +
                '<button type="button" class="notif-row' + (n.read ? ' is-read' : '') + '" data-notif-id="' + escapeHtml(n.id) + '">' +
                  '<span class="notif-dot' + (n.read ? ' is-read' : '') + '" aria-hidden="true"></span>' +
                  '<span class="notif-body">' +
                    '<span class="notif-title">' + escapeHtml(n.title) + '</span>' +
                    '<span class="row-sub" style="display:block;">' + escapeHtml(n.body) + '</span>' +
                    '<span class="muted-copy tabular" style="display:block;margin-top:4px;">' + escapeHtml(n.createdAtWib) + '</span>' +
                  '</span>' +
                '</button>' +
              '</li>';
            }).join('') +
          '</ul>' +
        '</div>';

      document.querySelectorAll('.notif-row').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const item = state.notifications.find(function (x) { return x.id === btn.dataset.notifId; });
          if (!item) return;
          item.read = true;
          saveState();
          navigate(item.targetRoute || '#/beranda');
        });
      });
    }

    const markAllBtn = document.getElementById('btn-mark-all-read');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', function () {
        state.notifications.forEach(function (n) { n.read = true; });
        saveState();
        renderNotifikasi();
        refreshIcons();
      });
    }
  }

  // ---- Screen 10: #/profil ----

  function renderProfil() {
    document.title = 'Profil - Nexa Driver';
    renderHeader({ mode: 'profile' });
    setChromeMode(false, 'profil');

    const available = state.driver.licenses.filter(sim => !state.driver.renewals.some(r => r.type === sim.type));
    const licensesHtml = state.driver.licenses.map(sim => {
      const status = getDocumentStatus(sim.expiryWib);
      const pending = state.driver.renewals.find(r => r.type === sim.type);
      return '<div class="kv-row"><dt class="kv-key">SIM ' + escapeHtml(sim.type) + '</dt><dd class="kv-val">' +
        renderTag(status.code, status.tone) + '<p class="body-copy">Nomor contoh ' + escapeHtml(sim.number) + '</p>' +
        '<p class="muted-copy">Berlaku sampai ' + formatDateShortId(sim.expiryWib) + '</p>' +
        (pending ? '<p>Pengajuan sampai ' + formatDateShortId(pending.expiryWib) + '</p>' + renderTag('Menunggu verifikasi Admin', 'grey') : '') +
        '</dd></div>';
    }).join('');
    const renewalHtml = available.length ? '<details class="renewal"><summary>Unggah perpanjangan SIM</summary>' +
      '<label class="field-label" for="renew-type">Jenis SIM</label><select class="select-input" id="renew-type">' +
      available.map(sim => '<option>' + escapeHtml(sim.type) + '</option>').join('') + '</select>' +
      '<label class="field-label" for="renew-expiry">Berlaku sampai tanggal baru</label>' +
      '<input class="text-input" id="renew-expiry" type="date"><div id="renew-photo"></div>' +
      '<p id="renew-error" role="alert" class="field-error"></p>' +
      '<button class="btn-primary" id="renew-submit" type="button">Kirim ke Admin</button></details>' : '';
    const mcuSt = getDocumentStatus(state.driver.mcuExpiryWib);
    const driverId = state.driver.driverId || 'DRV-0412';

    document.getElementById('main-content').innerHTML =
      '<section class="section-block" aria-labelledby="heading-identitas">' +
        '<h2 id="heading-identitas" class="section-heading">Data pengemudi</h2>' +
        '<div class="card">' +
          '<dl class="kv-list">' +
            '<div class="kv-row"><dt class="kv-key">Nama</dt><dd class="kv-val">' + escapeHtml(state.driver.name) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">ID pengemudi</dt><dd class="kv-val tabular">' + escapeHtml(driverId) + '</dd></div>' +
            '<div class="kv-row"><dt class="kv-key">Unit kerja</dt><dd class="kv-val">' + escapeHtml(state.driver.unit) + '</dd></div>' +
          '</dl>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-dokumen">' +
        '<h2 id="heading-dokumen" class="section-heading">Dokumen dan pemeriksaan berkala</h2>' +
        '<div class="card">' +
          '<dl class="kv-list">' +
            licensesHtml +
            '<div class="kv-row">' +
              '<dt class="kv-key">MCU (Pemeriksaan Medis Berkala)</dt>' +
              '<dd class="kv-val">' +
                '<div class="row-top">' +
                  '<span>Terdaftar</span>' +
                  renderTag(mcuSt.code, mcuSt.tone) +
                '</div>' +
                '<p class="muted-copy tabular" style="margin-top:4px;">Berlaku sampai ' + escapeHtml(formatDateShortId(state.driver.mcuExpiryWib)) + '</p>' +
              '</dd>' +
            '</div>' +
          '</dl>' + renewalHtml +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-privasi">' +
        '<h2 id="heading-privasi" class="section-heading">Persetujuan</h2>' +
        '<div class="card">' +
          '<dl class="kv-list">' +
            '<div class="kv-row">' +
              '<dt class="kv-key">Persetujuan deklarasi harian</dt>' +
              '<dd class="kv-val">' +
                '<span class="tabular">' + escapeHtml(state.consentAcceptedVersion || 'Belum disetujui') + '</span>' +
                '<p class="muted-copy">Anda dan Manager Pool dapat melihat status. Jawaban rinci tidak disimpan di HP ini. ' + AUDIT_NOTICE + '</p>' +
              '</dd>' +
            '</div>' +
          '</dl>' +
        '</div>' +
      '</section>' +
      '<section class="section-block" aria-labelledby="heading-akun">' +
        '<h2 id="heading-akun" class="section-heading">Akun</h2>' +
        '<div class="action-stack" style="margin-top:0;">' +
          '<a href="#/profil/password" class="btn-primary">Ubah password</a>' +
          '<button type="button" class="btn-danger" id="btn-logout">Keluar</button>' +
        '</div>' +
      '</section>';

    if (available.length) {
      const type = document.getElementById('renew-type');
      const expiry = document.getElementById('renew-expiry');
      const error = document.getElementById('renew-error');
      let photoKey;
      function renewalPhoto() {
        document.getElementById('renew-photo').innerHTML = renderPhotoSlotHtml('sim', 'Foto SIM baru', photoKey, true);
        bindPhotoSlotEvents('sim', 'Foto SIM baru', 'SIM ' + type.value, key => {
          photoKey = key;
          renewalPhoto();
        });
        refreshIcons();
      }
      type.onchange = () => {
        photoKey = null;
        expiry.value = '';
        renewalPhoto();
      };
      renewalPhoto();
      document.getElementById('renew-submit').onclick = () => {
        const old = available.find(sim => sim.type === type.value);
        if (expiry.value <= old.expiryWib || expiry.value <= getTodayWib()) {
          error.textContent = 'Pilih tanggal setelah hari ini dan masa berlaku SIM lama.';
          return focusGap(expiry);
        }
        if (!photoKey) {
          error.textContent = 'Tambahkan foto SIM baru.';
          return focusGap(document.getElementById('btn-cam-sim'));
        }
        if (cannotSend()) return;
        state.driver.renewals.push({ type: type.value, expiryWib: expiry.value, photos: photoMetadata([photoKey]),
          status: 'Menunggu verifikasi Admin', submittedAtWib: getNowStampWib() });
        saveState();
        renderProfil();
        refreshIcons();
        document.getElementById('heading-dokumen').scrollIntoView();
      };
    }
    document.getElementById('btn-logout').addEventListener('click', function () {
      openConfirmDialog(
        'Keluar dari akun?',
        'Anda perlu masuk kembali untuk membuka aplikasi.',
        'Keluar dari akun',
        function () {
          setSignedIn(false);
          pendingPostLoginRoute = '';
          navigate('#/login');
          showToast('Anda telah keluar.');
        }
      );
    });
  }

  // ---- Screen 11: #/login ----

  function bindPasswordToggle(btnId, inputId) {
    const btn = document.getElementById(btnId);
    const inp = document.getElementById(inputId);
    if (!btn || !inp) return;
    btn.addEventListener('click', function () {
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-pressed', showing ? 'false' : 'true');
      btn.setAttribute('aria-label', showing ? 'Tampilkan password' : 'Sembunyikan password');
      btn.innerHTML = '<i data-lucide="' + (showing ? 'eye' : 'eye-off') + '" class="icon-sm" aria-hidden="true"></i>';
      refreshIcons();
    });
  }

  function renderLogin() {
    document.title = 'Masuk - Nexa Driver';
    renderHeader({ mode: 'none' });
    setChromeMode('login', null);

    const savedEmail = getRememberedEmail();

    document.getElementById('main-content').innerHTML =
      '<div class="login-brand">' +
        '<img src="assets/nexa-logo.png" alt="Logo Nexa" width="448" height="217" class="login-logo">' +
        '<h1 class="login-brand-title" tabindex="-1">Fleet Track</h1>' +
      '</div>' +
      '<section class="login-card" aria-labelledby="heading-login">' +
        '<h2 id="heading-login" class="login-card-title">Masuk</h2>' +
        '<p class="login-hint">Prototipe: isi bebas, jangan pakai password asli.</p>' +
        '<form id="form-login" novalidate>' +
          '<div class="form-group">' +
            '<label class="field-label" for="login-email">Email</label>' +
            '<input type="email" id="login-email" class="text-input" autocomplete="username" value="' + escapeHtml(savedEmail) + '" placeholder="nama@perusahaan.co.id" aria-describedby="login-email-err">' +
            '<p id="login-email-err" class="field-error" role="alert" hidden></p>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="field-label" for="login-password">Password</label>' +
            '<div class="password-wrap">' +
              '<input type="password" id="login-password" class="text-input password-input" autocomplete="current-password" placeholder="Minimal 6 karakter" aria-describedby="login-password-err">' +
              '<button type="button" class="password-toggle" id="btn-toggle-login-pw" aria-label="Tampilkan password" aria-pressed="false">' +
                '<i data-lucide="eye" class="icon-sm" aria-hidden="true"></i>' +
              '</button>' +
            '</div>' +
            '<p id="login-password-err" class="field-error" role="alert" hidden></p>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="check-label is-interactive">' +
              '<input type="checkbox" id="login-remember"' + (savedEmail ? ' checked' : '') + '>' +
              '<span>Ingat email saya</span>' +
            '</label>' +
          '</div>' +
          '<button type="submit" class="btn-primary" id="btn-login-submit">Masuk</button>' +
        '</form>' +
      '</section>';

    bindPasswordToggle('btn-toggle-login-pw', 'login-password');

    const emailEl = document.getElementById('login-email');
    const emailErr = document.getElementById('login-email-err');
    const passEl = document.getElementById('login-password');
    const passErr = document.getElementById('login-password-err');
    const rememberEl = document.getElementById('login-remember');

    function setFieldErr(inputEl, errEl, msg) {
      if (msg) {
        errEl.textContent = msg;
        errEl.hidden = false;
        inputEl.setAttribute('aria-invalid', 'true');
      } else {
        errEl.textContent = '';
        errEl.hidden = true;
        inputEl.removeAttribute('aria-invalid');
      }
    }

    emailEl.addEventListener('input', function () { setFieldErr(emailEl, emailErr, ''); });
    passEl.addEventListener('input', function () { setFieldErr(passEl, passErr, ''); });

    document.getElementById('form-login').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (cannotSend()) return;
      const emailVal = emailEl.value.trim();
      const passVal = passEl.value;
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
      let firstInvalid = null;

      if (!emailVal) {
        setFieldErr(emailEl, emailErr, 'Email wajib diisi.');
        firstInvalid = emailEl;
      } else if (!emailOk) {
        setFieldErr(emailEl, emailErr, 'Format email tidak valid.');
        firstInvalid = emailEl;
      } else {
        setFieldErr(emailEl, emailErr, '');
      }

      if (!passVal || passVal.length < 6) {
        setFieldErr(passEl, passErr, 'Password minimal 6 karakter.');
        if (!firstInvalid) firstInvalid = passEl;
      } else {
        setFieldErr(passEl, passErr, '');
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      // Password tidak pernah disimpan atau dicatat
      passEl.value = '';
      setRememberedEmail(rememberEl.checked ? emailVal : '');
      setSignedIn(true);

      const target = pendingPostLoginRoute && pendingPostLoginRoute !== '#/login'
        ? pendingPostLoginRoute
        : '#/beranda';
      pendingPostLoginRoute = '';
      navigate(target);
    });
  }

  // ---- Screen 12: #/profil/password ----

  function renderUbahPassword() {
    document.title = 'Ubah Password - Nexa Driver';
    renderHeader({ title: 'Ubah Password', backHref: '#/profil' });
    setChromeMode(true, null, '<button type="button" class="btn-primary" id="btn-pw-submit">Simpan password</button>');

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        '<div class="card">' +
          '<p class="login-hint">Prototipe: password tidak disimpan di perangkat ini.</p>' +
          '<form id="form-change-pw" novalidate>' +
            '<div class="form-group">' +
              '<label class="field-label" for="pw-old">Password lama</label>' +
              '<div class="password-wrap">' +
                '<input type="password" id="pw-old" class="text-input password-input" autocomplete="current-password" placeholder="Minimal 6 karakter" aria-describedby="pw-old-err">' +
                '<button type="button" class="password-toggle" id="btn-toggle-pw-old" aria-label="Tampilkan password" aria-pressed="false">' +
                  '<i data-lucide="eye" class="icon-sm" aria-hidden="true"></i>' +
                '</button>' +
              '</div>' +
              '<p id="pw-old-err" class="field-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="field-label" for="pw-new">Password baru</label>' +
              '<div class="password-wrap">' +
                '<input type="password" id="pw-new" class="text-input password-input" autocomplete="new-password" placeholder="Minimal 6 karakter" aria-describedby="pw-new-err">' +
                '<button type="button" class="password-toggle" id="btn-toggle-pw-new" aria-label="Tampilkan password" aria-pressed="false">' +
                  '<i data-lucide="eye" class="icon-sm" aria-hidden="true"></i>' +
                '</button>' +
              '</div>' +
              '<p id="pw-new-err" class="field-error" role="alert" hidden></p>' +
            '</div>' +
            '<div class="form-group" style="margin-bottom:0;">' +
              '<label class="field-label" for="pw-confirm">Konfirmasi password baru</label>' +
              '<div class="password-wrap">' +
                '<input type="password" id="pw-confirm" class="text-input password-input" autocomplete="new-password" placeholder="Ulangi password baru" aria-describedby="pw-confirm-err">' +
                '<button type="button" class="password-toggle" id="btn-toggle-pw-confirm" aria-label="Tampilkan password" aria-pressed="false">' +
                  '<i data-lucide="eye" class="icon-sm" aria-hidden="true"></i>' +
                '</button>' +
              '</div>' +
              '<p id="pw-confirm-err" class="field-error" role="alert" hidden></p>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</section>';

    bindPasswordToggle('btn-toggle-pw-old', 'pw-old');
    bindPasswordToggle('btn-toggle-pw-new', 'pw-new');
    bindPasswordToggle('btn-toggle-pw-confirm', 'pw-confirm');

    const oldEl = document.getElementById('pw-old');
    const oldErr = document.getElementById('pw-old-err');
    const newEl = document.getElementById('pw-new');
    const newErr = document.getElementById('pw-new-err');
    const confEl = document.getElementById('pw-confirm');
    const confErr = document.getElementById('pw-confirm-err');

    function setErr(inp, err, msg) {
      if (msg) {
        err.textContent = msg;
        err.hidden = false;
        inp.setAttribute('aria-invalid', 'true');
      } else {
        err.textContent = '';
        err.hidden = true;
        inp.removeAttribute('aria-invalid');
      }
    }

    oldEl.addEventListener('input', function () { setErr(oldEl, oldErr, ''); });
    newEl.addEventListener('input', function () { setErr(newEl, newErr, ''); });
    confEl.addEventListener('input', function () { setErr(confEl, confErr, ''); });

    function submitChangePassword() {
      if (cannotSend()) return;
      const oldVal = oldEl.value;
      const newVal = newEl.value;
      const confVal = confEl.value;
      let firstInvalid = null;

      if (!oldVal || oldVal.length < 6) {
        setErr(oldEl, oldErr, 'Password lama minimal 6 karakter.');
        firstInvalid = oldEl;
      } else {
        setErr(oldEl, oldErr, '');
      }

      if (!newVal || newVal.length < 6) {
        setErr(newEl, newErr, 'Password baru minimal 6 karakter.');
        if (!firstInvalid) firstInvalid = newEl;
      } else if (newVal === oldVal) {
        setErr(newEl, newErr, 'Password baru harus berbeda dari password lama.');
        if (!firstInvalid) firstInvalid = newEl;
      } else {
        setErr(newEl, newErr, '');
      }

      if (!confVal || confVal.length < 6) {
        setErr(confEl, confErr, 'Konfirmasi password minimal 6 karakter.');
        if (!firstInvalid) firstInvalid = confEl;
      } else if (confVal !== newVal) {
        setErr(confEl, confErr, 'Konfirmasi password tidak cocok.');
        if (!firstInvalid) firstInvalid = confEl;
      } else {
        setErr(confEl, confErr, '');
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      oldEl.value = '';
      newEl.value = '';
      confEl.value = '';
      showToast('Password berhasil diperbarui.');
      navigate('#/profil');
    }

    document.getElementById('btn-pw-submit').addEventListener('click', submitChangePassword);
    document.getElementById('form-change-pw').addEventListener('submit', function (ev) {
      ev.preventDefault();
      submitChangePassword();
    });
  }

  // ---- Screen 13: #/peta/:tripId ----

  function createMapDivIcon(L, label, variant, ariaLabel, offsetY = 0) {
    return L.divIcon({
      className: 'map-marker',
      html: '<span class="map-pin map-pin-' + variant + '" role="img" aria-label="' + escapeHtml(ariaLabel) + '">' + escapeHtml(label) + '</span>',
      iconSize: [64, 44],
      iconAnchor: [32, 22 - offsetY]
    });
  }

  function renderPeta(tripId) {
    const trip = state.trips.find(function (t) { return t.id === tripId; });
    document.title = 'Peta Perjalanan - Nexa Driver';
    const backTarget = lastRoute && lastRoute.indexOf('#/tugas/') === 0 ? lastRoute : '#/beranda';
    renderHeader({ title: 'Peta Perjalanan', subtitle: trip ? trip.suratTugas : '', backHref: backTarget });
    setChromeMode(false, lastRoute && lastRoute.indexOf('#/jadwal') === 0 ? 'jadwal' : 'beranda');

    if (!trip) {
      document.getElementById('main-content').innerHTML =
        '<div class="card"><div class="empty-state">Data perjalanan tidak ditemukan.</div>' +
        '<div class="action-stack"><a href="#/beranda" class="btn-secondary">Kembali ke Beranda</a></div></div>';
      return;
    }

    const veh = state.vehicles[trip.vehicleId];
    const stageInfo = getTripStage(state, trip);
    const offline = isAppOffline(state);
    const mapsQuery = encodeURIComponent(trip.destinations[0]);
    const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + mapsQuery;
    const isRunning = trip.status === 'running';
    const isPaired = Boolean(trip.devicePairedAtWib);

    let elapsedRowHtml = '';
    if (isRunning && trip.dispatchedAtMs) {
      const mins = Math.max(0, Math.floor((Date.now() - trip.dispatchedAtMs) / 60000));
      elapsedRowHtml =
        '<div class="kv-row">' +
          '<dt class="kv-key">Waktu berjalan</dt>' +
          '<dd class="kv-val"><span class="running-live" id="map-running-timer">Berjalan ' + escapeHtml(formatHoursMinutes(mins)) + '</span></dd>' +
        '</div>';
    }

    const unpairedNoticeHtml = isRunning && !isPaired
      ? '<div class="notice-box is-amber" role="status">' +
          '<p class="notice-title">Posisi mobil tidak tersedia, alat belum terhubung</p>' +
          '<p class="notice-text">Peta tetap menampilkan titik asal dan tujuan perjalanan.</p>' +
        '</div>'
      : '';

    const destItemsHtml = trip.destinations.map(function (d, idx) {
      const prefix = trip.destinations.length > 1 ? (idx + 1) + '. ' : '';
      return '<div class="route-point">' +
        '<span class="route-dot route-dot-dest" aria-hidden="true"></span>' +
        '<div>' +
          '<div class="kv-key">' + (trip.destinations.length > 1 ? 'Tujuan ' + (idx + 1) : 'Tujuan') + '</div>' +
          '<div class="kv-val">' + escapeHtml(prefix + d) + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    const mapStageInner = offline
      ? '<div class="map-state-box" role="status">' +
          '<i data-lucide="wifi-off" class="icon-md" aria-hidden="true"></i>' +
          '<p class="notice-title">Tidak ada sinyal</p>' +
          '<p class="muted-copy">Peta tidak dapat dimuat saat tanpa sinyal. Alamat asal dan tujuan tetap dapat dibaca di bawah.</p>' +
        '</div>'
      : '<div id="map-loading-box" class="map-state-box" role="status" aria-live="polite">' +
          '<p class="notice-title">Memuat peta...</p>' +
        '</div>' +
        '<div id="trip-map-canvas" class="map-canvas" role="region" aria-label="Peta titik asal dan tujuan perjalanan" hidden></div>';

    document.getElementById('main-content').innerHTML =
      '<section class="section-block">' +
        '<div class="map-stage">' + mapStageInner + '</div>' +
        '<p class="map-honest-note">Garis lurus antar titik, bukan rute jalan</p>' +
        '<div id="map-tile-error" class="notice-box is-red" role="alert" hidden>' +
          '<p class="notice-title">Peta tidak dapat dimuat</p>' +
        '</div>' +
        unpairedNoticeHtml +
      '</section>' +
      '<section class="section-block map-panel" aria-labelledby="heading-map-info">' +
        '<div class="card">' +
          '<div class="row-top" style="margin-bottom:12px;">' +
            renderPlate(veh.plate, true) +
            renderTag(stageInfo.statusLabel, stageInfo.statusTone) +
          '</div>' +
          '<h2 id="heading-map-info" class="section-heading">Rincian rute</h2>' +
          '<div class="route-points">' +
            '<div class="route-point">' +
              '<span class="route-dot route-dot-origin" aria-hidden="true"></span>' +
              '<div>' +
                '<div class="kv-key">Asal</div>' +
                '<div class="kv-val">' + escapeHtml(veh.pool) + '</div>' +
              '</div>' +
            '</div>' +
            destItemsHtml +
          '</div>' +
          (elapsedRowHtml ? '<dl class="kv-list" style="margin-bottom:12px;">' + elapsedRowHtml + '</dl>' : '') +
          '<div class="action-stack">' +
            (isRunning ? '<a href="#/cek/' + escapeHtml(trip.id) + '/pasca" class="btn-primary">Selesaikan perjalanan</a>' : '') +
            '<a href="' + escapeHtml(mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="btn-secondary">' +
              '<i data-lucide="map-pin" class="icon-sm" aria-hidden="true"></i>' +
              '<span>Buka di Google Maps</span>' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</section>';

    if (offline) return;

    const expectedRoute = currentRoute;
    loadLeaflet().then(function (L) {
      if (currentRoute !== expectedRoute) return;
      const loadingBox = document.getElementById('map-loading-box');
      const canvasEl = document.getElementById('trip-map-canvas');
      if (!canvasEl) return;

      if (loadingBox) loadingBox.hidden = true;
      canvasEl.hidden = false;

      disposeActiveMap();

      const originCoord = getPlaceCoords(veh.pool);
      const destCoords = trip.destinations.map(getPlaceCoords);
      const allPoints = [originCoord].concat(destCoords);

      const map = L.map(canvasEl, {
        // Animasi zoom bisa selesai setelah halaman peta sudah ditutup.
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
        zoomControl: false,
        attributionControl: false
      });
      activeLeafletMap = map;

      L.control.zoom({ position: 'bottomright', zoomInTitle: 'Perbesar peta', zoomOutTitle: 'Perkecil peta' }).addTo(map);
      L.control.attribution({ prefix: false }).addTo(map);

      const tileLayer = L.tileLayer(OSM_TILE_URL, {
        maxZoom: 18,
        attribution: '&copy; <a href="' + OSM_COPYRIGHT_URL + '" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
      });

      let tileErrorShown = false;
      tileLayer.on('tileerror', function () {
        if (tileErrorShown) return;
        tileErrorShown = true;
        const errBox = document.getElementById('map-tile-error');
        if (errBox) errBox.hidden = false;
      });
      tileLayer.addTo(map);

      L.polyline(allPoints, {
        color: '#1C6FE0',
        weight: 4,
        dashArray: '8, 8'
      }).addTo(map);

      L.marker(originCoord, {
        icon: createMapDivIcon(L, 'Asal', 'origin', 'Titik asal: ' + veh.pool, trip.destinations.includes(veh.pool) ? 42 : 0),
        alt: 'Titik asal: ' + veh.pool,
        title: 'Asal: ' + veh.pool
      }).addTo(map).bindPopup('<strong>Asal</strong><br>' + escapeHtml(veh.pool));

      trip.destinations.forEach(function (destAddr, idx) {
        const pt = destCoords[idx];
        const shortLbl = trip.destinations.length > 1 ? 'Tujuan ' + (idx + 1) : 'Tujuan';
        L.marker(pt, {
          icon: createMapDivIcon(L, shortLbl, 'dest', shortLbl + ': ' + destAddr),
          alt: shortLbl + ': ' + destAddr,
          title: shortLbl + ': ' + destAddr
        }).addTo(map).bindPopup('<strong>' + escapeHtml(shortLbl) + '</strong><br>' + escapeHtml(destAddr));
      });

      if (isRunning && isPaired && destCoords.length > 0) {
        const d0 = destCoords[0];
        const vehCoord = [
          originCoord[0] + (d0[0] - originCoord[0]) * 0.4,
          originCoord[1] + (d0[1] - originCoord[1]) * 0.4
        ];
        L.marker(vehCoord, {
          icon: createMapDivIcon(L, 'Posisi contoh', 'veh', 'Posisi contoh mobil ' + veh.plate),
          alt: 'Posisi contoh mobil ' + veh.plate,
          title: 'Posisi contoh: ' + veh.plate
        }).addTo(map).bindPopup('<strong>' + escapeHtml(veh.plate) + '</strong><br>Posisi contoh');
      }

      const bounds = L.latLngBounds(allPoints);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      } else {
        map.setView(originCoord, 13);
      }
    }).catch(function () {
      if (currentRoute !== expectedRoute) return;
      const loadingBox = document.getElementById('map-loading-box');
      if (loadingBox) {
        loadingBox.innerHTML = '<p class="notice-title">Peta tidak dapat dimuat</p>';
      }
    });
  }

  // ---- Dialogs: Simulation, Confirm, Correction ----

  function openSimDialog() {
    const dialog = document.getElementById('sim-dialog');
    const body = document.getElementById('sim-dialog-body');
    const trip = getCurrentTrip(state);
    const stageInfo = trip ? getTripStage(state, trip) : null;
    const offline = isAppOffline(state);
    const stage = stageInfo?.stage;
    const vehicle = trip && state.vehicles[trip.vehicleId];
    const allowed = !offline && trip && trip.status === 'scheduled';
    const canReject = allowed && ['need_pair', 'waiting_dispatch'].includes(stage);
    const alternatives = Object.values(state.vehicles).filter(v => v !== vehicle && v.status !== 'TIDAK SIAP JALAN');
    const byId = id => document.getElementById(id);
    function control(id, label, enabled, help = '') {
      return '<li class="sim-action-item"><button type="button" class="sim-btn" id="sim-' + id + '"' +
        (enabled ? '' : ' disabled') + '>' + label + toneIcon(enabled ? 'blue' : 'grey') + '</button>' +
        (help ? '<p class="sim-reason">' + escapeHtml(help) + '</p>' : '') + '</li>';
    }
    body.innerHTML = '<div class="dialog-head"><h2 id="sim-dialog-title" class="dialog-title">Simulasi</h2>' +
      '<button type="button" class="icon-btn" id="btn-close-sim" aria-label="Tutup simulasi"><i data-lucide="x" class="icon-sm" aria-hidden="true"></i></button></div>' +
      '<p class="muted-copy">Aksi contoh Manager dan Admin</p><ul class="sim-action-list">' +
      control('dispatch', 'Manager memberangkatkan', allowed && stage === 'waiting_dispatch',
        'Cek harus lolos dan alat harus terhubung.') +
      (canReject ? '<li class="sim-action-item"><label for="reject-reason" class="field-label">Alasan penolakan</label>' +
        '<select id="reject-reason" class="select-input">' + REJECT_REASONS.map(r => '<option>' + r + '</option>').join('') + '</select>' +
        '<label for="reject-note" class="field-label">Catatan Manager (wajib)</label>' +
        '<textarea id="reject-note" class="textarea-input" required></textarea>' +
        '<button type="button" id="sim-reject" class="btn-danger">Tolak cek dan minta cek ulang</button></li>' : '') +
      control('repair', 'Manager mengunggah bukti perbaikan', allowed && stage === 'vehicle_blocked') +
      control('verify', 'Admin memverifikasi perbaikan', allowed && stage === 'waiting_admin') +
      '<li class="sim-action-item"><label class="field-label" for="swap-unit">Unit pengganti</label>' +
      '<select id="swap-unit" class="select-input">' + alternatives.map(v =>
        '<option value="' + v.id + '">' + v.label + ' · ' + v.plate + '</option>').join('') + '</select></li>' +
      control('swap', 'Manager mengganti unit', allowed && alternatives.length) +
      control('drive', 'Mengemudi 4 jam tanpa istirahat', true) +
      control('rest', 'Istirahat 30 menit', true) +
      control('toggle-sched-err', state.simScheduleError ? 'Pulihkan jadwal' : 'Buat jadwal gagal dimuat', true) +
      '<li class="sim-action-item"><button type="button" class="btn-danger" id="sim-reset">Ulangi dari awal</button></li></ul>';

    function finish(title, message) {
      if (title) addNotification(title, message, '#/tugas/' + trip.id);
      saveState();
      dialog.close();
      if (title) navigate('#/beranda');
      else renderRoute(false);
    }
    function resetCheck(unit, recheck) {
      clearTimeout(pairingTimerId);
      pairingBusyTripId = null;
      trip.previousRandom = trip.preCheck?.randomPhotos || [];
      trip.preCheck = null;
      trip.devicePairedAtWib = null;
      trip.needsRecheck = recheck;
      unit.status = 'BELUM DINILAI';
      unit.statusReason = 'Periksa mobil dari awal.';
      unit.blockReason = null;
      unit.minorFindings = [];
      delete preDrafts[trip.id];
    }
    byId('btn-close-sim').onclick = () => dialog.close();
    byId('sim-dispatch').onclick = () => {
      if (cannotSend() || getTripStage(state, trip).stage !== 'waiting_dispatch') return;
      trip.status = 'running';
      trip.dispatchedAtMs = Date.now();
      trip.dispatchedAtWib = getNowTimeWib();
      finish('Perjalanan diberangkatkan', 'Manager memberangkatkan ' + vehicle.plate + ' pukul ' + trip.dispatchedAtWib + '.');
    };
    if (canReject) byId('sim-reject').onclick = () => {
      const note = byId('reject-note');
      note.setCustomValidity(note.value.trim() ? '' : 'Isi catatan untuk pengemudi.');
      if (!note.reportValidity() || cannotSend()) return;
      trip.rejected = { reason: byId('reject-reason').value, note: note.value.trim(), atWib: getNowStampWib() };
      const report = state.reports.find(r => r.id === trip.preCheck.reportId);
      if (report) report.status = 'Cek ditolak';
      vehicle.lastOdometer = trip.preCheck.previousOdometer;
      resetCheck(vehicle, true);
      finish('Manager meminta cek ulang', trip.rejected.reason + '. ' + trip.rejected.note);
    };
    byId('sim-swap').onclick = () => {
      if (cannotSend()) return;
      const unit = state.vehicles[byId('swap-unit').value];
      trip.swappedFromVehicleId = vehicle.id;
      trip.vehicleId = unit.id;
      trip.rejected = null;
      resetCheck(unit, false);
      finish('Unit diganti ke ' + unit.plate, 'Periksa unit baru dari awal. Pastikan SIM sesuai.');
    };
    byId('sim-repair').onclick = () => {
      if (cannotSend()) return;
      vehicle.repairEvidence = { uploadedAtWib: getNowStampWib(), note: 'Bukti perbaikan contoh dari Manager.' };
      finish('Bukti perbaikan diunggah', 'Menunggu verifikasi Admin untuk ' + vehicle.plate + '.');
    };
    byId('sim-verify').onclick = () => {
      if (cannotSend()) return;
      vehicle.repairEvidence.verifiedAtWib = getNowStampWib();
      resetCheck(vehicle, true);
      finish('Admin memverifikasi perbaikan', 'Cek ulang seluruh bagian ' + vehicle.plate + '.');
    };
    byId('sim-drive').onclick = () => {
      state.rest = { atMs: Date.now(), extraMinutes: REST_REMINDER * 60 };
      finish();
    };
    byId('sim-rest').onclick = () => {
      state.rest = { atMs: Date.now(), extraMinutes: 0 };
      finish();
    };

    document.getElementById('sim-toggle-sched-err').addEventListener('click', function () {
      state.simScheduleError = !state.simScheduleError;
      saveState();
      dialog.close();
      if (currentRoute === '#/jadwal') renderRoute(false);
    });

    document.getElementById('sim-reset').addEventListener('click', function () {
      dialog.close();
      openConfirmDialog(
        'Ulangi simulasi dari awal?',
        'Seluruh isian deklarasi, cek kendaraan, laporan, dan riwayat percobaan akan dikembalikan ke data awal.',
        'Ulangi simulasi',
        function () {
          resetAll();
        }
      );
    });

    refreshIcons();
    showDialog(dialog);
  }

  function showDialog(dialog) {
    dialog.showModal();
    dialog.dataset.backdropAfter = performance.now() + 400;
  }

  function openConfirmDialog(title, message, confirmLabel, onConfirm, tone = 'red') {
    const dialog = document.getElementById('confirm-dialog');
    const body = document.getElementById('confirm-dialog-body');
    pendingConfirmAction = onConfirm;

    body.innerHTML =
      '<h2 id="confirm-dialog-title" class="dialog-title">' + escapeHtml(title) + '</h2>' +
      '<p class="body-copy" style="margin-top:8px;">' + escapeHtml(message) + '</p>' +
      '<div class="action-row" style="margin-top:16px;">' +
        '<button type="button" class="btn-secondary" id="btn-confirm-cancel">Batal</button>' +
        '<button type="button" data-tone="' + tone + '" class="btn-primary" id="btn-confirm-ok">' + toneIcon(tone) + escapeHtml(confirmLabel) + '</button>' +
      '</div>';

    document.getElementById('btn-confirm-cancel').addEventListener('click', function () {
      pendingConfirmAction = null;
      dialog.close();
    });

    document.getElementById('btn-confirm-ok').addEventListener('click', function () {
      const fn = pendingConfirmAction;
      pendingConfirmAction = null;
      dialog.close();
      if (typeof fn === 'function') fn();
    });

    refreshIcons();
    showDialog(dialog);
  }

  function openCorrectionDialog(tripId) {
    activeCorrectionTripId = tripId;
    const dialog = document.getElementById('correction-dialog');
    const body = document.getElementById('correction-dialog-body');

    body.innerHTML =
      '<div class="dialog-head">' +
        '<h2 id="correction-dialog-title" class="dialog-title">Ajukan koreksi catatan</h2>' +
        '<button type="button" class="icon-btn" id="btn-close-corr" aria-label="Tutup dialog koreksi">' +
          '<i data-lucide="x" class="icon-md" aria-hidden="true"></i>' +
        '</button>' +
      '</div>' +
      '<p class="muted-copy" style="margin-bottom:12px;">Catatan perjalanan asli tidak diubah. Pengajuan koreksi disimpan sebagai catatan terpisah untuk ditinjau Manager Pool.</p>' +
      '<div id="corr-error" class="error-summary" role="alert" aria-live="assertive" hidden></div>' +
      '<div class="form-group">' +
        '<label class="field-label" for="corr-reason">Alasan koreksi (wajib)</label>' +
        '<textarea id="corr-reason" class="textarea-input" rows="3" placeholder="Tuliskan bagian yang perlu dikoreksi dan alasannya"></textarea>' +
      '</div>' +
      '<div class="action-row">' +
        '<button type="button" class="btn-secondary" id="btn-corr-cancel">Batal</button>' +
        '<button type="button" class="btn-primary" id="btn-corr-submit">Kirim koreksi</button>' +
      '</div>';

    document.getElementById('btn-close-corr').addEventListener('click', function () { dialog.close(); });
    document.getElementById('btn-corr-cancel').addEventListener('click', function () { dialog.close(); });

    document.getElementById('btn-corr-submit').addEventListener('click', function () {
      if (cannotSend()) {
        document.getElementById('corr-error').hidden = false;
        document.getElementById('corr-error').textContent = OFFLINE_MESSAGE;
        return;
      }
      const reasonEl = document.getElementById('corr-reason');
      const errEl = document.getElementById('corr-error');
      const text = reasonEl.value.trim();
      if (!text) {
        errEl.innerHTML = '<p class="error-summary-title">Alasan koreksi wajib diisi.</p>';
        errEl.hidden = false;
        reasonEl.focus();
        return;
      }

      const trip = state.trips.find(function (t) { return t.id === activeCorrectionTripId; });
      if (!trip) {
        dialog.close();
        return;
      }

      const offline = isAppOffline(state);
      const corrId = 'corr-' + Date.now();
      trip.corrections.unshift({
        id: corrId,
        createdAtWib: getNowStampWib(),
        reason: text,
        status: offline ? 'Menunggu sinyal' : 'Terkirim',
        synced: !offline
      });

      if (offline) {
        state.offlineQueue.push({ id: 'q-corr-' + Date.now(), type: 'correction', tripId: trip.id, correctionId: corrId });
      } else {
        state.lastSyncWib = getNowStampWib();
      }

      saveState();
      updateConnectivityUI();
      dialog.close();
      showToast(offline ? OFFLINE_MESSAGE : 'Pengajuan koreksi terkirim.');
      renderRiwayatDetail(trip.id);
      refreshIcons();
    });

    refreshIcons();
    showDialog(dialog);
  }

  function resetAll() {
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    pendingConfirmAction = null;
    activeCorrectionTripId = null;
    clearTimeout(pairingTimerId);
    pairingBusyTripId = null;
    disposeActiveMap();
    photoStore.clear();
    declDraft = { sleep: null, condition: '', drowsyMed: '' };
    Object.keys(preDrafts).forEach(function (k) { delete preDrafts[k]; });
    Object.keys(postDrafts).forEach(function (k) { delete postDrafts[k]; });
    reportDraft = { type: 'kerusakan', category: '', description: '', injured: '', photoKey: '' };
    scheduleSelectedDate = getTodayWib();
    scheduleLoadedOnce = false;
    state = createSeedState();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      // Abaikan jika penyimpanan dibatasi
    }
    saveState();
    updateConnectivityUI();
    navigate(isSignedIn() ? '#/beranda' : '#/login');
  }

  // ---- Router & Rendering ----

  function navigate(hash) {
    if (window.location.hash === hash) {
      renderRoute(true);
    } else {
      window.location.hash = hash;
    }
  }

  function focusMainHeading() {
    const h1 = document.querySelector('#app-header:not([hidden]) h1') || document.querySelector('#main-content h1');
    if (h1) h1.focus();
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function renderRoute(shouldFocusHeading) {
    disposeActiveMap();

    const rawHash = window.location.hash || '#/beranda';
    const parts = rawHash.replace(/^#\/?/, '').split('/');
    const head = parts[0] || 'beranda';
    const signedIn = isSignedIn();

    if (!signedIn && head !== 'login') {
      if (rawHash && rawHash !== '#/login') {
        pendingPostLoginRoute = rawHash;
      }
      if (window.location.hash !== '#/login') {
        window.location.replace('#/login');
      }
      currentRoute = '#/login';
      renderLogin();
      refreshIcons();
      if (shouldFocusHeading) {
        document.getElementById('app-scroll').scrollTop = 0;
        focusMainHeading();
      }
      return;
    }

    if (signedIn && head === 'login') {
      if (window.location.hash !== '#/beranda') {
        window.location.replace('#/beranda');
      }
      currentRoute = '#/beranda';
      renderBeranda();
      refreshIcons();
      if (shouldFocusHeading) {
        document.getElementById('app-scroll').scrollTop = 0;
        focusMainHeading();
      }
      return;
    }

    if (rawHash !== currentRoute) {
      lastRoute = currentRoute;
      currentRoute = rawHash;
    }

    if (head === 'login') {
      renderLogin();
    } else if (head === 'beranda') {
      renderBeranda();
    } else if (head === 'jadwal') {
      renderJadwal();
    } else if (head === 'tugas' && parts[1]) {
      renderTugasDetail(decodeURIComponent(parts[1]));
    } else if (head === 'peta' && parts[1]) {
      renderPeta(decodeURIComponent(parts[1]));
    } else if (head === 'deklarasi') {
      renderDeklarasi();
    } else if (head === 'cek' && parts[1] && parts[2] === 'pra') {
      renderPreCheck(decodeURIComponent(parts[1]));
    } else if (head === 'cek' && parts[1] && parts[2] === 'pasca') {
      renderPostCheck(decodeURIComponent(parts[1]));
    } else if (head === 'lapor') {
      renderLapor();
    } else if (head === 'riwayat' && parts[1]) {
      renderRiwayatDetail(decodeURIComponent(parts[1]));
    } else if (head === 'riwayat') {
      renderRiwayat();
    } else if (head === 'notifikasi') {
      renderNotifikasi();
    } else if (head === 'profil' && parts[1] === 'password') {
      renderUbahPassword();
    } else if (head === 'profil') {
      renderProfil();
    } else {
      renderBeranda();
    }

    const backBtn = document.getElementById('btn-header-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        const fallback = backBtn.dataset.back || '#/beranda';
        const cameFromFlow = lastRoute && (
          lastRoute.indexOf('#/cek/') === 0 ||
          lastRoute.indexOf('#/deklarasi') === 0 ||
          lastRoute.indexOf('#/profil/password') === 0 ||
          lastRoute.indexOf('#/login') === 0
        );
        if (!cameFromFlow && window.history.length > 1 && lastRoute && lastRoute !== currentRoute) {
          window.history.back();
        } else {
          navigate(fallback);
        }
      });
    }

    refreshIcons();
    if (shouldFocusHeading) {
      document.getElementById('app-scroll').scrollTop = 0;
      focusMainHeading();
    }
  }

  function tickRunningTripDisplay() {
    updateRestDisplay();
    const trip = getCurrentTrip(state);
    if (!trip || trip.status !== 'running' || !trip.dispatchedAtMs) return;
    const elapsedMin = Math.max(0, Math.floor((Date.now() - trip.dispatchedAtMs) / 60000));
    const mapTimerEl = document.getElementById('map-running-timer');
    if (mapTimerEl) {
      mapTimerEl.textContent = 'Berjalan ' + formatHoursMinutes(elapsedMin);
    }
  }

  function init() {
    scheduleSelectedDate = getTodayWib();
    updateConnectivityUI();

    document.getElementById('btn-open-sim').addEventListener('click', openSimDialog);

    window.addEventListener('hashchange', function () {
      renderRoute(true);
    });

    function connectionChanged() {
      updateConnectivityUI();
      if (!isAppOffline()) flushOfflineQueue();
      if (currentRoute === '#/beranda' || /^#\/(tugas|peta)\//.test(currentRoute)) renderRoute(false);
    }
    window.addEventListener('online', connectionChanged);
    window.addEventListener('offline', connectionChanged);

    // Backdrop tap closes native dialogs
    ['sim-dialog', 'confirm-dialog', 'correction-dialog'].forEach(function (id) {
      const dlg = document.getElementById(id);
      if (!dlg) return;
      dlg.addEventListener('click', function (ev) {
        if (ev.target === dlg && performance.now() >= Number(dlg.dataset.backdropAfter)) dlg.close();
      });
    });

    if (!window.location.hash) {
      window.location.replace(isSignedIn() ? '#/beranda' : '#/login');
    }
    renderRoute(false);

    // Sinyal bisa kembali saat halaman tertutup, jadi antrean lama dikirim saat dibuka
    if (state.offlineQueue.length > 0) flushOfflineQueue();

    setInterval(tickRunningTripDisplay, 15000);
  }

  window.NEXA_DRIVER_APP = {
    REST_REMINDER, CHECK_RULES, minutesSinceRest,
    CONSENT_VERSION: CONSENT_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    SESSION_KEY: SESSION_KEY,
    getState: function () { return state; },
    evaluateDeclaration: evaluateDeclaration,
    evaluateDriverStatus: evaluateDriverStatus,
    getVehicleStatus: getVehicleStatus,
    getTripStage: getTripStage,
    evaluatePreCheck: evaluatePreCheck,
    navigate: navigate,
    resetAll: resetAll
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
