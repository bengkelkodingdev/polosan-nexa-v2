/* ============================================================================
 * Nexa Fleet Tracker v2 — Driver Audit Data & Store (Polosan Integration)
 * Domain: Audit Driver ONLY (Lingkup A–F + Custom Scopes, Hybrid Verification)
 * Exposes: window.NEXA_DRIVER_AUDIT_STORE
 * ============================================================================ */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.NEXA_DRIVER_AUDIT_STORE = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const STORAGE_KEY = 'nexa_polosan_audit_driver_v5';

  const DRIVER_STATUS_META = {
    UNVERIFIED: {
      code: 'UNVERIFIED',
      label: 'Belum Diverifikasi',
      shortLabel: 'Belum Diverifikasi',
      icon: 'clock',
      badgeCls: 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]'
    },
    VALID: {
      code: 'VALID',
      label: 'Valid',
      shortLabel: 'Valid',
      icon: 'check-circle-2',
      badgeCls: 'bg-[#fef2f2] text-[#b91c1c] border-[#fca5a5]'
    },
    INVALID: {
      code: 'INVALID',
      label: 'Tidak Valid',
      shortLabel: 'Tidak Valid',
      icon: 'x-circle',
      badgeCls: 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]'
    },
    INCONCLUSIVE: {
      code: 'INCONCLUSIVE', label: 'Tidak Dapat Disimpulkan', shortLabel: 'Tidak Dapat Disimpulkan',
      badgeCls: 'bg-violet-50 text-violet-800 border-violet-200'
    },
    CONFORMING: {
      code: 'CONFORMING',
      label: 'Sesuai Lapangan',
      shortLabel: 'Sesuai Lapangan',
      icon: 'shield-check',
      badgeCls: 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]'
    }
  };

  const SEVERITY_META = {
    CRITICAL: { code: 'CRITICAL', label: 'Kritis', rank: 4, topBar: '#e11d48', badgeCls: 'bg-[#ffe4e6] text-[#9f1239] border-[#fda4af] font-extrabold' },
    HIGH: { code: 'HIGH', label: 'Tinggi', rank: 3, topBar: '#ea580c', badgeCls: 'bg-[#fff7ed] text-[#c2410c] border-[#fed7aa]' },
    MEDIUM: { code: 'MEDIUM', label: 'Sedang', rank: 2, topBar: '#f59e0b', badgeCls: 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]' },
    LOW: { code: 'LOW', label: 'Rendah', rank: 1, topBar: '#94a3b8', badgeCls: 'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]' }
  };

  /* Parameter mentah yang dikirim perangkat IoT. Hanya 7 ini yang tersedia:
   * tidak ada akselerometer (rem/gas mendadak), status kunci kontak, maupun odometer. */
  const IOT_PARAMETERS = [
    { key: 'speed', label: 'Kecepatan', unit: 'km/jam' },
    { key: 'coordinate', label: 'Koordinat', unit: 'lat, lng' },
    { key: 'fuel_level', label: 'Sisa BBM', unit: '%' },
    { key: 'avg_fuel_consumption', label: 'Rata-rata Konsumsi BBM', unit: 'km/L' },
    { key: 'battery_voltage', label: 'Tegangan Aki', unit: 'V' },
    { key: 'engine_temperature', label: 'Suhu Mesin', unit: '°C' },
    { key: 'check_engine', label: 'Lampu Check Engine', unit: 'on/off' }
  ];

  const METRIC_SOURCE_META = {
    IOT: { label: 'Langsung dari IoT' },
    DERIVED: { label: 'Turunan dari data IoT' },
    ADMIN: { label: 'Data Admin' },
    APP: { label: 'IoT + Data Aplikasi' }
  };

  /* Metrik yang bisa dipakai aturan. `params` = parameter IoT yang dibaca. */
  const DRIVER_SYSTEM_METRICS = [
    { key: 'speed', label: 'Kecepatan Puncak', unit: 'km/jam', defaultOperator: '>', defaultThreshold: 100, source: 'IOT', params: ['speed'], note: 'Nilai tertinggi yang bertahan minimal 30 detik.' },
    { key: 'avg_speed_trip', label: 'Rata-rata Kecepatan per Trip', unit: 'km/jam', defaultOperator: '>', defaultThreshold: 80, source: 'DERIVED', params: ['speed'], note: 'Rata-rata speed selama kendaraan bergerak.' },
    { key: 'moving_hours', label: 'Durasi Mengemudi Tanpa Istirahat', unit: 'jam', defaultOperator: '>', defaultThreshold: 4, source: 'DERIVED', params: ['speed'], note: 'moving_duration: speed > 5 km/jam berturut-turut tanpa berhenti ≥ 30 menit.' },
    { key: 'idle_minutes', label: 'Durasi Idle (perkiraan mesin hidup)', unit: 'menit', defaultOperator: '>', defaultThreshold: 15, source: 'DERIVED', params: ['speed', 'battery_voltage'], note: 'engine_on_est: speed = 0 dan battery_voltage ≥ 13,2 V. Perkiraan, karena tidak ada data kunci kontak.' },
    { key: 'unassigned_km', label: 'Jarak Bergerak Tanpa Penugasan', unit: 'km', defaultOperator: '>', defaultThreshold: 1, source: 'APP', params: ['speed', 'coordinate'], note: 'Dicocokkan dengan penugasan yang disetujui di aplikasi.' },
    { key: 'route_deviation_km', label: 'Jarak di Luar Area Operasional', unit: 'km', defaultOperator: '>', defaultThreshold: 0, source: 'DERIVED', params: ['coordinate'], note: 'Posisi coordinate di luar area operasional tanpa izin.' },
    { key: 'fuel_drop_pct', label: 'Penurunan BBM Tak Sebanding Jarak', unit: '%', defaultOperator: '>', defaultThreshold: 20, source: 'DERIVED', params: ['fuel_level', 'coordinate'], note: 'fuel_level turun saat distance_km < 10 km.' },
    { key: 'fuel_consumption_dev_pct', label: 'Konsumsi BBM di Atas Rata-rata Tipe', unit: '%', defaultOperator: '>', defaultThreshold: 25, source: 'IOT', params: ['avg_fuel_consumption'], note: 'Dibandingkan rata-rata armada dengan tipe yang sama.' },
    { key: 'check_engine_km', label: 'Jarak Tempuh saat Check Engine Menyala', unit: 'km', defaultOperator: '>', defaultThreshold: 20, source: 'DERIVED', params: ['check_engine', 'coordinate'], note: 'distance_km selama check_engine = on tanpa laporan.' },
    { key: 'engine_temperature', label: 'Suhu Mesin saat Bergerak', unit: '°C', defaultOperator: '>', defaultThreshold: 105, source: 'IOT', params: ['engine_temperature', 'speed'], note: 'Dihitung bila tetap bergerak lebih dari 5 menit.' },
    { key: 'checklist_km', label: 'Jarak Bergerak Sebelum Checklist Selesai', unit: 'km', defaultOperator: '>', defaultThreshold: 0, source: 'APP', params: ['speed'], note: 'Dicocokkan dengan status checklist pra-jalan di aplikasi driver.' },
    { key: 'sim_expiry_days', label: 'Sisa Masa Berlaku SIM', unit: 'hari', defaultOperator: '<=', defaultThreshold: 0, source: 'ADMIN', params: [], note: 'Dari master SIM driver: kedaluwarsa atau tidak sesuai jenis armada.' }
  ];

  /* Aturan risiko driver sesuai docs/konsep-auditor.html (R-11 Aki lemah menunjuk kendaraan, jadi tidak di sini). */
  const DRIVER_SCOPES = [
    { key: 'speeding', code: 'R-01', label: 'Kecepatan Puncak', shortLabel: 'Kecepatan Puncak', icon: 'gauge', color: '#dc2626', severity: 'HIGH', target: 'Driver' },
    { key: 'avg_speed', code: 'R-02', label: 'Rata-rata Kecepatan Trip', shortLabel: 'Rata-rata Kecepatan', icon: 'activity', color: '#ea580c', severity: 'MEDIUM', target: 'Driver' },
    { key: 'no_rest', code: 'R-03', label: 'Mengemudi Tanpa Istirahat', shortLabel: 'Tanpa Istirahat', icon: 'coffee', color: '#b45309', severity: 'MEDIUM', target: 'Driver' },
    { key: 'unusual_idle', code: 'R-04', label: 'Idle Berlebih', shortLabel: 'Idle Berlebih', icon: 'clock-alert', color: '#f59e0b', severity: 'LOW', target: 'Driver' },
    { key: 'assignment_change', code: 'R-05', label: 'Pemakaian Tanpa Penugasan', shortLabel: 'Tanpa Penugasan', icon: 'user-x', color: '#4f46e5', severity: 'HIGH', target: 'Driver' },
    { key: 'route_deviation', code: 'R-06', label: 'Keluar Area Operasional', shortLabel: 'Keluar Area', icon: 'map-pin', color: '#7c3aed', severity: 'HIGH', target: 'Driver' },
    { key: 'fuel_anomaly', code: 'R-07', label: 'BBM Turun Tidak Wajar', shortLabel: 'BBM Turun', icon: 'fuel', color: '#0891b2', severity: 'HIGH', target: 'Driver' },
    { key: 'fuel_consumption', code: 'R-08', label: 'Konsumsi BBM Boros', shortLabel: 'BBM Boros', icon: 'droplet', color: '#0e7490', severity: 'LOW', target: 'Driver' },
    { key: 'engine_condition', code: 'R-09', label: 'Tetap Jalan saat Check Engine', shortLabel: 'Check Engine', icon: 'triangle-alert', color: '#be123c', severity: 'MEDIUM', target: 'Driver + Kendaraan' },
    { key: 'overheat', code: 'R-10', label: 'Dipaksa Jalan saat Overheat', shortLabel: 'Overheat', icon: 'thermometer', color: '#9f1239', severity: 'HIGH', target: 'Driver + Kendaraan' },
    { key: 'checklist_skip', code: 'R-12', label: 'Checklist Tidak Diisi', shortLabel: 'Checklist', icon: 'clipboard-check', color: '#0d9488', severity: 'MEDIUM', target: 'Driver' },
    { key: 'sim_compliance', code: 'R-13', label: 'SIM Tidak Berlaku saat Trip', shortLabel: 'SIM', icon: 'id-card', color: '#2563eb', severity: 'HIGH', target: 'Driver' }
  ];
  const RULE_SEVERITY = DRIVER_SCOPES.reduce((m, s) => { m[s.key] = s.severity; return m; }, {});

  const DEFAULT_DRIVER_SCOPE_EXTRAS = {
    speeding: { ruleConfig: { metric: 'speed', operator: '>', threshold: 100, unit: 'km/jam' }, focus: 'Kondisi: speed > 100 km/jam selama ≥ 30 detik.' },
    avg_speed: { ruleConfig: { metric: 'avg_speed_trip', operator: '>', threshold: 80, unit: 'km/jam' }, focus: 'Kondisi: rata-rata speed saat bergerak > 80 km/jam dalam satu trip.' },
    no_rest: { ruleConfig: { metric: 'moving_hours', operator: '>', threshold: 4, unit: 'jam' }, focus: 'Kondisi: bergerak > 4 jam tanpa berhenti ≥ 30 menit.' },
    unusual_idle: { ruleConfig: { metric: 'idle_minutes', operator: '>', threshold: 15, unit: 'menit' }, focus: 'Kondisi: speed = 0 dan mesin diperkirakan hidup (battery_voltage ≥ 13,2 V) > 15 menit. Wajib uji coba lapangan karena ambang tegangan aki beda per kendaraan.' },
    assignment_change: { ruleConfig: { metric: 'unassigned_km', operator: '>', threshold: 1, unit: 'km' }, focus: 'Kondisi: unit bergerak > 1 km tanpa penugasan yang disetujui, termasuk dikemudikan driver yang bukan penugasnya.' },
    route_deviation: { ruleConfig: { metric: 'route_deviation_km', operator: '>', threshold: 0, unit: 'km' }, focus: 'Kondisi: coordinate di luar area operasional tanpa izin. Masih Draf di konsep sampai tabel geofence tersedia.' },
    fuel_anomaly: { ruleConfig: { metric: 'fuel_drop_pct', operator: '>', threshold: 20, unit: '%' }, focus: 'Kondisi: fuel_level turun > 20% saat jarak < 10 km. Cocokkan dengan struk pengisian sebelum memutuskan.' },
    fuel_consumption: { ruleConfig: { metric: 'fuel_consumption_dev_pct', operator: '>', threshold: 25, unit: '%' }, focus: 'Kondisi: avg_fuel_consumption lebih boros > 25% dari rata-rata tipe armada yang sama.' },
    engine_condition: { ruleConfig: { metric: 'check_engine_km', operator: '>', threshold: 20, unit: 'km' }, focus: 'Kondisi: check_engine on dan tetap dipakai > 20 km tanpa lapor. Kerusakannya urusan Admin; yang diaudit keputusan driver tetap jalan.' },
    overheat: { ruleConfig: { metric: 'engine_temperature', operator: '>', threshold: 105, unit: '°C' }, focus: 'Kondisi: engine_temperature > 105 °C dan tetap bergerak > 5 menit.' },
    checklist_skip: { ruleConfig: { metric: 'checklist_km', operator: '>', threshold: 0, unit: 'km' }, focus: 'Kondisi: unit bergerak sebelum checklist pra-jalan selesai.' },
    sim_compliance: { ruleConfig: { metric: 'sim_expiry_days', operator: '<=', threshold: 0, unit: 'hari' }, focus: 'Kondisi: SIM kedaluwarsa atau tidak sesuai jenis armada saat trip.' }
  };

  const SEED_MULTI_LICENSES = {
    'DRV-027': [
      { type: 'SIM A', status: 'BERLAKU', expiresAt: '08/2028' },
      { type: 'SIM B1 Umum', status: 'HAMPIR_KEDALUWARSA', expiresAt: '01/2027' }
    ],
    'DRV-019': [
      { type: 'SIM A', status: 'BERLAKU', expiresAt: '10/2028' },
      { type: 'SIM B1', status: 'BERLAKU', expiresAt: '05/2027' }
    ]
  };

  const VALID_READINESS_LEVELS = [
    'SIAP BERTUGAS',
    'SIAP DENGAN PEMANTAUAN',
    'TIDAK SIAP BERTUGAS',
    'BELUM DEKLARASI'
  ];

  const SEED_DATA = {
  "meta": {
    "tenantName": "PT Nusantara Mobility Dinas",
    "tenantUnitScope": "Operasional Jabodetabek (5 Pool)",
    "tenantCode": "NMD-JKT-01",
    "productMode": "dinas",
    "focusDomain": "AUDIT_DRIVER",
    "demoDate": "2026-12-03",
    "auditorProfile": {
      "id": "AUD-001",
      "name": "Auditor Internal",
      "fullName": "Rendra Pratama",
      "role": "Lead Fleet Auditor",
      "email": "auditor@nexa.id",
      "initials": "AU"
    },
    "lastSync": "03 Des 2026, 09:00 WIB"
  },
  "drivers": [
    {
      "driverId": "DRV-005",
      "name": "Slamet Riyadi",
      "fullName": "Slamet Riyadi",
      "unit": "Pool Operasional — Bekasi",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 Umum aktif s.d. 09/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "41,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat sebelum shift"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "1 sinyal idle di luar jadwal penugasan terbuka"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 26,
        "compliantTrips30d": 25,
        "complianceRatePercent": 96.2,
        "denominatorLabel": "25/26 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-007",
      "name": "Bambang Sutrisno",
      "fullName": "Bambang Sutrisno",
      "unit": "Pool Proyek — Tangerang",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 Umum aktif s.d. 07/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "44,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT sebelum keberangkatan"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "3 temuan speeding terkonfirmasi dalam 90 hari (rekomendasi pembinaan)"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 27,
        "compliantTrips30d": 24,
        "complianceRatePercent": 88.9,
        "denominatorLabel": "24/27 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-008",
      "name": "Fajar Nugroho",
      "fullName": "Fajar Nugroho",
      "unit": "Pool Pusat — Jakarta Selatan",
      "driverReadiness": "TIDAK SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 04/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "36,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TIDAK_TERSEDIA",
          "detail": "Tidak ada deklarasi tugas akhir pekan untuk trip non-SPJ"
        },
        "perilaku": {
          "status": "TINDAK_LANJUT",
          "detail": "Investigasi perjalanan luar geofence tanpa tujuan SPJ"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 19,
        "compliantTrips30d": 18,
        "complianceRatePercent": 94.7,
        "denominatorLabel": "18/19 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-011",
      "name": "Wahyu Saputra",
      "fullName": "Wahyu Saputra",
      "unit": "Pool Proyek — Tangerang",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 11/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "39,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Tidak ada temuan aktif (1 sinyal idle historis terjelaskan)"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 28,
        "compliantTrips30d": 28,
        "complianceRatePercent": 100,
        "denominatorLabel": "28/28 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-012",
      "name": "Hendra Wijaya",
      "fullName": "Hendra Wijaya",
      "unit": "Pool Pusat — Jakarta Selatan",
      "driverReadiness": "TIDAK SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 aktif s.d. 02/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "32,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TIDAK_FIT",
          "detail": "Deklarasi TIDAK_FIT jujur sebelum tugas (detail privat terproteksi)"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Pergantian penugasan disetujui Manager Ops sebelum berangkat"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 18,
        "compliantTrips30d": 18,
        "complianceRatePercent": 100,
        "denominatorLabel": "18/18 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-015",
      "name": "Dedi Kurniawan",
      "fullName": "Dedi Kurniawan",
      "unit": "Pool Pusat — Jakarta Selatan",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 12/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "38,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "1 sinyal kecepatan acuan internal dalam klarifikasi"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 25,
        "compliantTrips30d": 24,
        "complianceRatePercent": 96,
        "denominatorLabel": "24/25 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-018",
      "name": "Yusuf Maulana",
      "fullName": "Yusuf Maulana",
      "unit": "Pool Direksi — Sudirman",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 03/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "40,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "1 sinyal kecepatan acuan internal menunggu tinjauan"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 24,
        "compliantTrips30d": 23,
        "complianceRatePercent": 95.8,
        "denominatorLabel": "23/24 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-019",
      "name": "Surya Pratama",
      "fullName": "Surya Pratama",
      "unit": "Pool Operasional — Bekasi",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 aktif s.d. 10/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "37,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Catatan rute terjelaskan (pengalihan lalu lintas resmi)"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 23,
        "compliantTrips30d": 23,
        "complianceRatePercent": 100,
        "denominatorLabel": "23/23 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-022",
      "name": "Rizky Ramadhan",
      "fullName": "Rizky Ramadhan",
      "unit": "Pool Operasional — Bekasi",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 aktif s.d. 08/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "42,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "1 sinyal perbedaan tujuan terhadap SPJ menunggu konfirmasi"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 22,
        "compliantTrips30d": 21,
        "complianceRatePercent": 95.5,
        "denominatorLabel": "21/22 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-024",
      "name": "Agus Setiawan",
      "fullName": "Agus Setiawan",
      "unit": "Pool Operasional — Bekasi",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 06/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "29,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan harian memerlukan pemantauan konsistensi"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "3 temuan ketidakhadiran penugasan terkonfirmasi dalam 90 hari"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 14,
        "compliantTrips30d": 10,
        "complianceRatePercent": 71.4,
        "denominatorLabel": "10/14 tugas terlaksana (30 hari)"
      }
    },
    {
      "driverId": "DRV-027",
      "name": "Eko Prasetyo",
      "fullName": "Eko Prasetyo",
      "unit": "Pool Proyek — Tangerang",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 Umum aktif s.d. 05/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "43,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "1 sinyal idle menunggu konfirmasi konteks standby penugasan"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 20,
        "compliantTrips30d": 19,
        "complianceRatePercent": 95,
        "denominatorLabel": "19/20 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-029",
      "name": "Joko Susilo",
      "fullName": "Joko Susilo",
      "unit": "Pool Bus Antar-Jemput",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 Umum aktif s.d. 08/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "35,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Terkait temuan unit kendaraan; kepatuhan driver bersih"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 22,
        "compliantTrips30d": 22,
        "complianceRatePercent": 100,
        "denominatorLabel": "22/22 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-030",
      "name": "Rendi Saputra",
      "fullName": "Rendi Saputra",
      "unit": "Pool Transportasi VIP",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 06/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "34,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PEMANTAUAN",
          "detail": "Terkait tindak lanjut uji petik unit B 3307 KLM"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 21,
        "compliantTrips30d": 20,
        "complianceRatePercent": 95.2,
        "denominatorLabel": "20/21 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-031",
      "name": "Taufik Hidayat",
      "fullName": "Taufik Hidayat",
      "unit": "Pool Layanan — Depok",
      "driverReadiness": "BELUM DEKLARASI",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 01/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "31,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "BELUM_TERKIRIM",
          "detail": "Sinkronisasi aplikasi & perangkat offline saat jadwal tugas"
        },
        "perilaku": {
          "status": "PERLU_KLARIFIKASI",
          "detail": "Data perangkat offline; belum ada kesimpulan pelanggaran"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 21,
        "compliantTrips30d": 20,
        "complianceRatePercent": 95.2,
        "denominatorLabel": "20/21 trip terkonfirmasi (30 hari)"
      }
    },
    {
      "driverId": "DRV-033",
      "name": "Dimas Pratama-Syahputra",
      "fullName": "Dimas Pratama-Syahputra",
      "unit": "Pool Selatan",
      "driverReadiness": "TIDAK SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "TIDAK_SESUAI",
          "detail": "Tercatat SIM A untuk penugasan Microbus (wajib SIM B1)"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "36,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat sebelum keberangkatan"
        },
        "perilaku": {
          "status": "OTORISASI_TERTUNDA",
          "detail": "Menunggu klarifikasi otorisasi golongan SIM / penggantian driver"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 18,
        "compliantTrips30d": 17,
        "complianceRatePercent": 94.4,
        "denominatorLabel": "17/18 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-034",
      "name": "Arman Maulana",
      "fullName": "Arman Maulana",
      "unit": "Pool Kantor Pusat",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 07/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "33,0 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Tidak ada temuan perilaku mengemudi"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 23,
        "compliantTrips30d": 23,
        "complianceRatePercent": 100,
        "denominatorLabel": "23/23 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-035",
      "name": "Arif Budiman",
      "fullName": "Arif Budiman",
      "unit": "Pool Timur",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 10/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "35,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT sebagai driver pengganti"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Pergantian penugasan disetujui Manager Ops sebelum berangkat"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 24,
        "compliantTrips30d": 24,
        "complianceRatePercent": 100,
        "denominatorLabel": "24/24 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-036",
      "name": "Rizal Fauzi",
      "fullName": "Rizal Fauzi",
      "unit": "Pool Transportasi VIP",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM A aktif s.d. 09/2028"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "38,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Tidak ada temuan perilaku mengemudi"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 25,
        "compliantTrips30d": 25,
        "complianceRatePercent": 100,
        "denominatorLabel": "25/25 trip patuh (30 hari)"
      }
    },
    {
      "driverId": "DRV-037",
      "name": "Bagus Pratama",
      "fullName": "Bagus Pratama",
      "unit": "Pool Kantor Pusat",
      "driverReadiness": "SIAP BERTUGAS",
      "dimensions": {
        "izin": {
          "status": "SESUAI",
          "detail": "SIM B1 Umum aktif s.d. 11/2027"
        },
        "jam": {
          "status": "NORMAL",
          "detail": "40,5 jam / 7 hari (dalam batas HOS)"
        },
        "deklarasi": {
          "status": "TERISI",
          "detail": "Deklarasi kesiapan tercatat FIT"
        },
        "perilaku": {
          "status": "PATUH",
          "detail": "Tidak ada temuan perilaku mengemudi"
        }
      },
      "complianceDenominator": {
        "totalTrips30d": 24,
        "compliantTrips30d": 24,
        "complianceRatePercent": 100,
        "denominatorLabel": "24/24 trip patuh (30 hari)"
      }
    }
  ],
  "driverAudits": [
    {
      "id": "DA-2026-001",
      "driverId": "DRV-027",
      "driverName": "Eko Prasetyo",
      "photoUrl": "https://i.pravatar.cc/160?img=60",
      "initials": "EP",
      "totalTrips30d": 20,
      "driverStatus": "PERLU REVIEW",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7310 EFA",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "unusual_idle",
      "subcategoryLabel": "Unusual Idle",
      "cardTitle": "Perkiraan idle rata-rata 98 menit",
      "title": "Idle di luar jam tugas : > 95 menit berulang · penugasan proyek",
      "severity": "MEDIUM",
      "status": "REVIEW",
      "detectedAt": "01 Des 2026, 13:15 WIB",
      "timeTemplateId": "TT-04",
      "timeTemplateUsed": "Ambang Idle Mesin Statis",
      "linkedCaseId": "CASE-DRV-0401",
      "evidence": {
        "scheduleStatus": "Penugasan standby pengantaran tim lapangan proyek BSD (SPJ-2026-1201) — perlu konfirmasi apakah idle terjadi di luar penugasan aktif",
        "checkInStatus": "Check-in tepat waktu pukul 07:55 WIB di Pool Proyek Tangerang",
        "coordinate": [-6.2981, 106.6672],
        "location": "Area Standby Proyek BSD",
        "measurements": { "speed": 0, "battery_voltage": 13.9, "mean_idle_minutes": 98, "fuel_drop_pct": 3 },
        "driverHistoryNote": "Tercatat 3 kejadian idle > 90 menit dalam 7 hari; perlu konfirmasi kebutuhan standby resmi atau di luar penugasan."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-002",
      "driverId": "DRV-005",
      "driverName": "Slamet Riyadi",
      "photoUrl": "https://i.pravatar.cc/160?img=14",
      "initials": "SR",
      "totalTrips30d": 26,
      "driverStatus": "PERLU REVIEW",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 7091 BDA",
      "vehicleModel": "Hino Dutro Bus Medium 31 Seat 2020",
      "subcategory": "unusual_idle",
      "subcategoryLabel": "Unusual Idle",
      "cardTitle": "Perkiraan idle 115 menit",
      "title": "Idle di luar jadwal tugas : 115 menit",
      "severity": "HIGH",
      "status": "NEW",
      "detectedAt": "01 Des 2026, 05:40 WIB",
      "timeTemplateId": "TT-02",
      "timeTemplateUsed": "Shift Malam & Dini Hari",
      "linkedCaseId": "CASE-DRV-0402",
      "evidence": {
        "scheduleStatus": "Tidak ada penugasan aktif pada rentang 22:10–00:05 WIB",
        "checkInStatus": "Sesi dinas sebelumnya selesai pukul 20:30 WIB",
        "coordinate": [-6.2541, 107.0112],
        "location": "Rest Area KM 19 Tol Jakarta–Cikampek",
        "measurements": { "speed": 0, "min_voltage": 13.8, "idle_minutes": 115, "distance_km": 0 },
        "driverHistoryNote": "Melampaui ambang aturan RL-D03 (> 45 menit idle statis di luar penugasan)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-003",
      "driverId": "DRV-011",
      "driverName": "Wahyu Saputra",
      "photoUrl": "https://i.pravatar.cc/160?img=52",
      "initials": "WS",
      "totalTrips30d": 28,
      "driverStatus": "SIAP BERTUGAS",
      "driverReadiness": "SIAP BERTUGAS",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 1820 KOP",
      "vehicleModel": "Toyota Innova Reborn 2.4 V 2022",
      "subcategory": "unusual_idle",
      "subcategoryLabel": "Unusual Idle",
      "cardTitle": "Kendaraan berhenti 52 menit",
      "title": "Idle saat bertugas : 52 menit · Bandara Soekarno-Hatta",
      "severity": "LOW",
      "status": "DISMISSED",
      "detectedAt": "28 Nov 2026, 17:10 WIB",
      "timeTemplateId": "TT-04",
      "timeTemplateUsed": "Ambang Idle Mesin Statis",
      "linkedCaseId": "CASE-DRV-0408",
      "evidence": {
        "scheduleStatus": "SPJ-2026-1148 aktif (Penugasan standby penjemputan Tamu Direksi Terminal 3)",
        "checkInStatus": "Check-in tepat waktu sesuai jadwal penugasan",
        "coordinate": [-6.1229, 106.6634],
        "location": "Area Tunggu Terminal 3 Bandara Soekarno-Hatta",
        "measurements": { "speed": 0, "stopped_minutes": 52 },
        "driverHistoryNote": "Historical EXPLAINED — idle terjadi saat bertugas resmi menunggu keterlambatan pesawat 55 menit yang dikonfirmasi Manager."
      },
      "dismissReason": "Dikecualikan sebagai historical EXPLAINED — idle terjadi saat bertugas dalam penugasan penjemputan tamu resmi dengan keterlambatan penerbangan yang disetujui Manager."
    },
    {
      "id": "DA-2026-004",
      "driverId": "DRV-018",
      "driverName": "Yusuf Maulana",
      "photoUrl": "https://i.pravatar.cc/160?img=15",
      "initials": "YM",
      "totalTrips30d": 24,
      "driverStatus": "PERLU REVIEW",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Direksi — Sudirman",
      "plate": "B 1532 LMN",
      "vehicleModel": "Toyota Innova Zenix Hybrid 2024",
      "subcategory": "speeding",
      "subcategoryLabel": "Speeding",
      "cardTitle": "Kecepatan puncak 124 km/jam",
      "title": "Kecepatan melebihi batas : 124 km/jam · Tol Sedyatmo",
      "severity": "HIGH",
      "status": "NEW",
      "detectedAt": "01 Des 2026, 10:22 WIB",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": "CASE-DRV-0403",
      "evidence": {
        "scheduleStatus": "Pengantaran tamu direksi (SPJ-2026-1204) — kondisi lalu lintas lancar",
        "checkInStatus": "Check-in tepat waktu pukul 09:30 WIB di Pool Direksi Sudirman",
        "coordinate": [-6.1275, 106.6537],
        "location": "Tol Prof. Dr. Ir. Sedyatmo KM 14–28 · simulasi",
        "measurements": { "peak_speed": 124, "duration_minutes": 11 },
        "driverHistoryNote": "Acuan internal synthetic map-matching [Verifikasi PP tertunda] tanpa kesimpulan hukum; direkomendasikan pembinaan keselamatan berkendara."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-005",
      "driverId": "DRV-007",
      "driverName": "Bambang Sutrisno",
      "photoUrl": "https://i.pravatar.cc/160?img=33",
      "initials": "BS",
      "totalTrips30d": 27,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7315 EFB",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "speeding",
      "subcategoryLabel": "Speeding",
      "cardTitle": "Kecepatan puncak 108 km/jam",
      "title": "Kecepatan melebihi batas : 108 km/jam · 9 menit · Tol Dalam Kota",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "detectedAt": "01 Des 2026, 07:48 WIB",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": "CASE-DRV-0404",
      "evidence": {
        "scheduleStatus": "Shuttle pagi tim proyek Tangerang–Kuningan (SPJ-2026-1198)",
        "checkInStatus": "Check-in tepat waktu pukul 06:15 WIB di Pool Proyek Tangerang",
        "coordinate": [-6.2088, 106.8162],
        "location": "Tol Dalam Kota ruas Tomang–Semanggi · simulasi",
        "measurements": { "peak_speed": 108, "segment_speed": 99 },
        "driverHistoryNote": "Dikonfirmasi melampaui ambang internal RL-D05 [Verifikasi PP tertunda] tanpa kesimpulan hukum; diteruskan untuk pembinaan Manager Operasional."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-006",
      "driverId": "DRV-015",
      "driverName": "Dedi Kurniawan",
      "photoUrl": "https://i.pravatar.cc/160?img=59",
      "initials": "DK",
      "totalTrips30d": 25,
      "driverStatus": "SIAP BERTUGAS",
      "driverReadiness": "SIAP BERTUGAS",
      "unit": "Pool Pusat — Jakarta Selatan",
      "plate": "B 1602 NXA",
      "vehicleModel": "Mitsubishi Xpander Ultimate 2021",
      "subcategory": "avg_speed",
      "subcategoryLabel": "Speeding",
      "cardTitle": "Rata-rata trip belum tersedia · puncak 92 km/jam",
      "title": "Kecepatan puncak 92 km/jam · arteri Serpong",
      "severity": "MEDIUM",
      "status": "WATCH",
      "detectedAt": "30 Nov 2026, 14:18 WIB",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Kunjungan operasional kantor cabang Tangerang Selatan",
        "checkInStatus": "Check-in tepat waktu pukul 13:00 WIB",
        "coordinate": [-6.2889, 106.6661],
        "location": "Jl. Raya Serpong · simulasi",
        "measurements": { "peak_speed": 92, "speed_window": { "above": 60, "seconds": 45 } },
        "driverHistoryNote": "Kejadian pertama dalam 30 hari berdasarkan acuan internal [Verifikasi PP tertunda] tanpa kesimpulan hukum."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-015",
      "driverId": "DRV-007",
      "driverName": "Bambang Sutrisno",
      "photoUrl": "https://i.pravatar.cc/160?img=33",
      "initials": "BS",
      "totalTrips30d": 27,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7315 EFB",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "avg_speed",
      "subcategoryLabel": "Speeding",
      "cardTitle": "Rata-rata trip belum tersedia · puncak 99 km/jam",
      "title": "Kecepatan puncak 99 km/jam · Tol JORR",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "detectedAt": "18 Sep 2026, 08:15 WIB",
      "detectedDate": "2026-09-18",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Shuttle tim proyek Tangerang–BSD (SPJ-2026-0918)",
        "checkInStatus": "Check-in tepat waktu pukul 06:30 WIB di Pool Proyek Tangerang",
        "coordinate": [-6.2832, 106.7215],
        "location": "Tol JORR Serpong–Pondok Indah · simulasi",
        "measurements": { "peak_speed": 99, "duration_minutes": 7 },
        "driverHistoryNote": "Temuan terkonfirmasi dalam jendela 90 hari (acuan internal [Verifikasi PP tertunda], tanpa kesimpulan hukum)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-016",
      "driverId": "DRV-007",
      "driverName": "Bambang Sutrisno",
      "photoUrl": "https://i.pravatar.cc/160?img=33",
      "initials": "BS",
      "totalTrips30d": 27,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7315 EFB",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "speeding",
      "subcategoryLabel": "Speeding",
      "cardTitle": "Kecepatan puncak 103 km/jam",
      "title": "Kecepatan melebihi batas : 103 km/jam · Tol Jakarta–Tangerang",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "detectedAt": "24 Okt 2026, 15:40 WIB",
      "detectedDate": "2026-10-24",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Pengantaran tim proyek Kuningan–Tangerang (SPJ-2026-1024)",
        "checkInStatus": "Check-in tepat waktu pukul 14:45 WIB",
        "coordinate": [-6.2011, 106.6844],
        "location": "Tol Jakarta–Tangerang KM 12–20 · simulasi",
        "measurements": { "peak_speed": 103, "duration_minutes": 6 },
        "driverHistoryNote": "Temuan terkonfirmasi ke-2 dalam 90 hari (acuan internal [Verifikasi PP tertunda], tanpa kesimpulan hukum)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-007",
      "driverId": "DRV-008",
      "driverName": "Fajar Nugroho",
      "photoUrl": "https://i.pravatar.cc/160?img=13",
      "initials": "FN",
      "totalTrips30d": 19,
      "driverStatus": "TIDAK SIAP BERTUGAS",
      "driverReadiness": "TIDAK SIAP BERTUGAS",
      "unit": "Pool Pusat — Jakarta Selatan",
      "plate": "B 1945 PQR",
      "vehicleModel": "Toyota Innova Zenix 2.0 G 2024",
      "subcategory": "route_deviation",
      "subcategoryLabel": "Route Deviation / Anomaly",
      "cardTitle": "Jarak tempuh trip 92 km · tanpa SPJ",
      "title": "Jarak tempuh trip 92 km · Cisarua",
      "severity": "HIGH",
      "status": "REVIEW",
      "detectedAt": "29 Nov 2026, 08:15 WIB",
      "timeTemplateId": "TT-03",
      "timeTemplateUsed": "Weekend & Libur",
      "linkedCaseId": "CASE-DRV-0405",
      "evidence": {
        "scheduleStatus": "Tidak ada jadwal penugasan / tujuan SPJ pada hari Minggu, 29 Nov 2026",
        "checkInStatus": "Pergerakan di luar jadwal operasional (akses kunci pukul 08:05 WIB)",
        "coordinate": [-6.7024, 106.9938],
        "location": "Cisarua, Bogor",
        "measurements": { "distance_km": 92 },
        "driverHistoryNote": "Ketidaksesuaian tujuan perjalanan tanpa SPJ akhir pekan (aturan RL-D06)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-008",
      "driverId": "DRV-022",
      "driverName": "Rizky Ramadhan",
      "photoUrl": "https://i.pravatar.cc/160?img=51",
      "initials": "RR",
      "totalTrips30d": 22,
      "driverStatus": "PERLU REVIEW",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 2418 SXA",
      "vehicleModel": "Toyota Hiace Premio 2023",
      "subcategory": "route_deviation",
      "subcategoryLabel": "Route Deviation / Anomaly",
      "cardTitle": "Selisih jarak dengan rencana SPJ +22 km",
      "title": "Selisih jarak +22 km · Bekasi–Cikarang",
      "severity": "MEDIUM",
      "status": "NEW",
      "detectedAt": "01 Des 2026, 11:05 WIB",
      "timeTemplateId": "TT-05",
      "timeTemplateUsed": "Kesesuaian Tujuan SPJ & Geofence Operasional",
      "linkedCaseId": "CASE-DRV-0406",
      "evidence": {
        "scheduleStatus": "Tujuan SPJ resmi: Pool Bekasi → Kawasan Industri Cikarang (SPJ-2026-1202)",
        "checkInStatus": "Check-in tepat waktu pukul 08:45 WIB",
        "coordinate": [-6.3421, 107.3018],
        "location": "Karawang Timur",
        "measurements": { "distance_km": 64, "planned_km": 42 },
        "driverHistoryNote": "Belum ada catatan izin perubahan tujuan SPJ dari driver maupun Manager."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-009",
      "driverId": "DRV-019",
      "driverName": "Surya Pratama",
      "photoUrl": "https://i.pravatar.cc/160?img=57",
      "initials": "SP",
      "totalTrips30d": 23,
      "driverStatus": "SIAP BERTUGAS",
      "driverReadiness": "SIAP BERTUGAS",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 1190 HJK",
      "vehicleModel": "Toyota Hiace Commuter 2021",
      "subcategory": "route_deviation",
      "subcategoryLabel": "Route Deviation / Anomaly",
      "cardTitle": "Tambahan jarak ke tujuan SPJ : +9 km · pengalihan resmi",
      "title": "Tambahan jarak ke tujuan SPJ : +9 km · pengalihan lalu lintas resmi",
      "severity": "LOW",
      "status": "RESOLVED",
      "detectedAt": "29 Nov 2026, 15:20 WIB",
      "timeTemplateId": "TT-05",
      "timeTemplateUsed": "Kesesuaian Tujuan SPJ & Geofence Operasional",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "SPJ-2026-1174 aktif (Tujuan SPJ: Pool Bekasi → Kantor Pusat Gatot Subroto)",
        "checkInStatus": "Check-in tepat waktu pukul 13:50 WIB",
        "coordinate": [-6.2452, 106.8714],
        "location": "Jalur pengalihan Cawang–MT Haryono",
        "measurements": { "extra_km": 9 },
        "driverHistoryNote": "Selesai ditinjau — tujuan SPJ tercapai dan pengalihan jalan resmi terverifikasi; catatan driver bersih."
      },
      "dismissReason": "Selesai ditinjau — tujuan SPJ tercapai; pergeseran jalur terjadi karena rekayasa penutupan ruas jalan resmi."
    },
    {
      "id": "DA-2026-010",
      "driverId": "DRV-024",
      "driverName": "Agus Setiawan",
      "photoUrl": "https://i.pravatar.cc/160?img=11",
      "initials": "AS",
      "totalTrips30d": 14,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 1477 VBS",
      "vehicleModel": "Toyota Avanza Veloz 1.5 Q 2023",
      "subcategory": "driver_absence",
      "subcategoryLabel": "Kehadiran & Kesiapan Driver",
      "cardTitle": "Kehadiran tidak tercatat : 4 jadwal / 14 hari",
      "title": "Kehadiran tidak tercatat : 4 jadwal / 14 hari",
      "detail": "Driver tidak hadir pada 4 jadwal penugasan resmi di kalender Operasional tanpa deklarasi TIDAK_FIT maupun pemberitahuan minimal 2 jam sebelumnya, memaksa pengalihan mendadak ke driver cadangan.",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "detectedAt": "01 Des 2026, 07:35 WIB",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": "CASE-DRV-0407",
      "evidence": {
        "scheduleStatus": "No-Show pada 18 Nov, 21 Nov, 26 Nov, dan 01 Des 2026 (bukan deklarasi TIDAK_FIT)",
        "checkInStatus": "Tidak check-in (pengalihan mendadak ke driver cadangan +38 menit)",
        "gpsStatus": "Perangkat aplikasi driver tidak aktif di area Pool Bekasi",
        "telemetryMetrics": "Unit B 1477 VBS dijalankan driver pengganti pukul 07:38 WIB",
        "driverHistoryNote": "Melampaui ambang aturan RL-D01 (maksimal 3x no-show dalam 14 hari); diteruskan untuk pembinaan Manager."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-011",
      "driverId": "DRV-031",
      "driverName": "Taufik Hidayat",
      "photoUrl": "https://i.pravatar.cc/160?img=12",
      "initials": "TH",
      "totalTrips30d": 21,
      "driverStatus": "BELUM DEKLARASI",
      "driverReadiness": "BELUM DEKLARASI",
      "unit": "Pool Layanan — Depok",
      "plate": "B 2104 ZXA",
      "vehicleModel": "Toyota Avanza Veloz 1.5 Q 2023",
      "subcategory": "driver_absence",
      "subcategoryLabel": "Kehadiran & Kesiapan Driver",
      "dataInsufficient": true,
      "cardTitle": "Data tidak cukup : perangkat offline · GPS 0 km",
      "title": "Data tidak cukup : perangkat offline · 09:00–11:05 WIB",
      "detail": "Status tugas tercatat aktif 09:00–11:05 WIB, namun Perangkat offline sehingga sinyal GPS terputus dan data coordinate belum tersinkron. Data belum cukup untuk menyimpulkan pelanggaran dan perlu sumber tambahan.",
      "severity": "MEDIUM",
      "status": "NEW",
      "detectedAt": "30 Nov 2026, 11:12 WIB",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Tugas \"Pengantaran Dokumen Dinas\" 09:00–11:00 WIB (SPJ-2026-1195)",
        "checkInStatus": "Check-in aplikasi pukul 08:58 WIB; sinkronisasi tertunda saat perangkat offline",
        "gpsStatus": "Perangkat offline / sinyal GPS putus di sekitar Pool Layanan Depok (-6.3919, 106.8245)",
        "telemetryMetrics": "Data belum cukup: paket telemetri GPS terputus (terbaca 0 km sebelum sinkron ulang)",
        "driverHistoryNote": "Kualitas data belum cukup (dataInsufficient); wajib minta klarifikasi dan sumber tambahan (log serah terima kunci, bukti kedatangan, atau konfirmasi pemohon)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-017",
      "driverId": "DRV-024",
      "driverName": "Agus Setiawan",
      "photoUrl": "https://i.pravatar.cc/160?img=11",
      "initials": "AS",
      "totalTrips30d": 14,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 1477 VBS",
      "vehicleModel": "Toyota Avanza Veloz 1.5 Q 2023",
      "subcategory": "driver_absence",
      "subcategoryLabel": "Kehadiran & Kesiapan Driver",
      "cardTitle": "Tidak hadir penugasan pagi : terkonfirmasi · Pool Bekasi",
      "title": "Tidak hadir penugasan pagi : terkonfirmasi · SPJ-2026-0914",
      "detail": "Driver tidak hadir pada jadwal penugasan pukul 07:00 WIB dan tidak mengirimkan deklarasi TIDAK_FIT maupun pemberitahuan awal, sehingga penugasan dialihkan ke driver cadangan.",
      "severity": "MEDIUM",
      "status": "CONFIRMED",
      "detectedAt": "14 Sep 2026, 07:20 WIB",
      "detectedDate": "2026-09-14",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Penugasan resmi 14 Sep 2026 pukul 07:00 WIB (SPJ-2026-0914)",
        "checkInStatus": "Tidak check-in hingga +20 menit; bukan deklarasi TIDAK_FIT",
        "gpsStatus": "Perangkat aplikasi driver tidak aktif di area Pool Bekasi",
        "telemetryMetrics": "Pengalihan ke driver cadangan +28 menit",
        "driverHistoryNote": "Temuan terkonfirmasi dalam jendela 90 hari (14 Sep 2026)."
      },
      "dismissReason": null
    },
    {
      "id": "DA-2026-018",
      "driverId": "DRV-024",
      "driverName": "Agus Setiawan",
      "photoUrl": "https://i.pravatar.cc/160?img=11",
      "initials": "AS",
      "totalTrips30d": 14,
      "driverStatus": "SIAP DENGAN PEMANTAUAN",
      "driverReadiness": "SIAP DENGAN PEMANTAUAN",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 1477 VBS",
      "vehicleModel": "Toyota Avanza Veloz 1.5 Q 2023",
      "subcategory": "driver_absence",
      "subcategoryLabel": "Kehadiran & Kesiapan Driver",
      "cardTitle": "Tidak hadir penugasan pagi : berulang · tanpa konfirmasi Manager",
      "title": "Tidak hadir penugasan pagi : terkonfirmasi · SPJ-2026-1029",
      "detail": "Driver tercatat tidak hadir pada jadwal penugasan dinas pagi tanpa pengajuan izin/cuti maupun deklarasi TIDAK_FIT yang sah.",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "detectedAt": "29 Okt 2026, 06:50 WIB",
      "detectedDate": "2026-10-29",
      "timeTemplateId": "TT-01",
      "timeTemplateUsed": "Jam Dinas Normal",
      "linkedCaseId": null,
      "evidence": {
        "scheduleStatus": "Penugasan resmi 29 Okt 2026 pukul 06:30 WIB (SPJ-2026-1029)",
        "checkInStatus": "Tidak check-in (bukan deklarasi TIDAK_FIT)",
        "gpsStatus": "Tidak tercatat sesi check-in di Pool Operasional Bekasi",
        "telemetryMetrics": "Penugasan dialihkan ke driver cadangan +32 menit",
        "driverHistoryNote": "Temuan terkonfirmasi ke-2 dalam jendela 90 hari (29 Okt 2026)."
      },
      "dismissReason": null
    }
  ],
  "cases": [
    {
      "id": "CASE-DRV-0401",
      "driverId": "DRV-027",
      "driverName": "Eko Prasetyo",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=60",
      "driverInitials": "EP",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7310 EFA",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "unusual_idle",
      "category": "Unusual Idle",
      "title": "Idle di luar jam tugas : > 95 menit berulang · area standby proyek",
      "severity": "MEDIUM",
      "status": "REVIEW",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "02 Des 2026, 15:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 13:15 WIB",
      "createdAt": "01 Des 2026, 13:30 WIB",
      "linkedAuditId": "DA-2026-001",
      "summary": "Mesin Elf menyala statis rata-rata 98 menit per sesi tanpa pergerakan GPS di area proyek BSD selama 3 hari berturut-turut (perlu konfirmasi konteks standby penugasan).",
      "evidencePacket": {
        "facts": [
          {
            "label": "Durasi Idle Rata-rata",
            "value": "98 menit / sesi (ambang 45 menit di luar penugasan)"
          },
          {
            "label": "Frekuensi (7 Hari)",
            "value": "3 sesi berturut-turut"
          },
          {
            "label": "Lokasi GPS",
            "value": "Area Standby Proyek BSD, Tangerang"
          }
        ],
        "telemetrySnapshot": "speed 0 km/jam, battery_voltage 13,9 V (mesin diperkirakan hidup) tanpa pergerakan kendaraan.",
        "scheduleContext": "Driver berstatus standby penjemputan tim proyek; perlu klarifikasi apakah mesin menyala termasuk kebutuhan tugas."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 13:15 WIB",
          "actor": "Rule Engine (RL-D04)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Idle berulang > 90 menit terdeteksi pada DRV-027."
        },
        {
          "at": "01 Des 2026, 13:30 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Mulai Review",
          "note": "Menunggu konfirmasi kondisi standby lapangan dari Manajer Pool Tangerang."
        }
      ]
    },
    {
      "id": "CASE-DRV-0402",
      "driverId": "DRV-005",
      "driverName": "Slamet Riyadi",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=14",
      "driverInitials": "SR",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 7091 BDA",
      "vehicleModel": "Hino Dutro Bus Medium 31 Seat 2020",
      "subcategory": "unusual_idle",
      "category": "Unusual Idle",
      "title": "Idle di luar jadwal tugas : 115 menit",
      "severity": "HIGH",
      "status": "NEW",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "02 Des 2026, 12:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 05:40 WIB",
      "createdAt": "01 Des 2026, 07:00 WIB",
      "linkedAuditId": "DA-2026-002",
      "summary": "Bus Medium tercatat menyala statis 115 menit pada dini hari di rest area KM 19 tanpa tiket tugas aktif.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Durasi Idle Statis",
            "value": "115 menit (22:10–00:05 WIB)"
          },
          {
            "label": "Status Jadwal",
            "value": "Tidak ada tugas aktif"
          },
          {
            "label": "Lokasi GPS",
            "value": "Rest Area KM 19 Tol Jakarta–Cikampek"
          }
        ],
        "telemetrySnapshot": "battery_voltage ≥ 13,8 V selama 115 menit, jarak tempuh 0,0 km.",
        "scheduleContext": "Penugasan sebelumnya resmi selesai pukul 20:30 WIB."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 05:40 WIB",
          "actor": "Rule Engine (RL-D03)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Idle malam hari > 45 menit tanpa SPJ aktif."
        },
        {
          "at": "01 Des 2026, 07:00 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Buka Kasus",
          "note": "Dimintakan klarifikasi kepada driver dan Manajer Pool Bekasi."
        }
      ]
    },
    {
      "id": "CASE-DRV-0403",
      "driverId": "DRV-018",
      "driverName": "Yusuf Maulana",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=15",
      "driverInitials": "YM",
      "unit": "Pool Direksi — Sudirman",
      "plate": "B 1532 LMN",
      "vehicleModel": "Toyota Innova Zenix Hybrid 2024",
      "subcategory": "speeding",
      "category": "Speeding",
      "title": "Kecepatan melebihi batas : 124 km/jam · Tol Sedyatmo",
      "severity": "HIGH",
      "status": "NEW",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "03 Des 2026, 17:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 10:22 WIB",
      "createdAt": "01 Des 2026, 11:10 WIB",
      "linkedAuditId": "DA-2026-004",
      "summary": "Berdasarkan synthetic map-matching simulasi, kecepatan puncak mencapai 124 km/jam dan bertahan di atas ambang internal 100 km/jam selama 11 menit [Verifikasi PP tertunda], tanpa kesimpulan hukum.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Kecepatan Puncak",
            "value": "124 km/jam (ambang internal tol 100 km/jam · [Verifikasi PP tertunda])"
          },
          {
            "label": "Durasi Di Atas Ambang",
            "value": "11 menit di ruas Tol Sedyatmo (synthetic map-matching)"
          },
          {
            "label": "Frekuensi 30 Hari",
            "value": "Catatan internal ke-2 dalam 30 hari"
          }
        ],
        "telemetrySnapshot": "Ruas Tol Sedyatmo KM 14–28 (synthetic map-matching simulasi); lalu lintas lancar.",
        "scheduleContext": "Penugasan pengantaran tamu direksi tepat waktu tanpa urgensi darurat tercatat."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 10:22 WIB",
          "actor": "Rule Engine (RL-D05)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Kecepatan > 115 km/jam terdeteksi di Tol Sedyatmo."
        },
        {
          "at": "01 Des 2026, 11:10 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Buka Kasus",
          "note": "Direkomendasikan pembinaan batas kecepatan kepada driver."
        }
      ]
    },
    {
      "id": "CASE-DRV-0404",
      "driverId": "DRV-007",
      "driverName": "Bambang Sutrisno",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=33",
      "driverInitials": "BS",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 7315 EFB",
      "vehicleModel": "Isuzu Elf Long NLR 19 Seat 2021",
      "subcategory": "speeding",
      "category": "Speeding",
      "title": "Kecepatan melebihi batas : 108 km/jam · 9 menit · Tol Dalam Kota",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "02 Des 2026, 10:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 07:48 WIB",
      "createdAt": "01 Des 2026, 08:15 WIB",
      "linkedAuditId": "DA-2026-005",
      "summary": "Isuzu Elf berpenumpang tim proyek melaju hingga 108 km/jam (melebihi batas aman armada 80 km/jam) selama 9 menit.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Kecepatan Puncak",
            "value": "108 km/jam (batas Elf 80 km/jam)"
          },
          {
            "label": "Durasi Pelanggaran",
            "value": "9 menit di ruas Tomang–Semanggi"
          },
          {
            "label": "Status Penugasan",
            "value": "Shuttle pagi tim proyek berpenumpang"
          }
        ],
        "telemetrySnapshot": "Grafik telemetri menunjukkan kecepatan konstan 98–108 km/jam sepanjang 14 km.",
        "scheduleContext": "Keberangkatan sesuai jadwal; tidak ada alasan keterlambatan dari pool."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 07:48 WIB",
          "actor": "Rule Engine (RL-D05)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Kecepatan Elf melampaui batas 80 km/jam selama > 5 menit."
        },
        {
          "at": "01 Des 2026, 08:30 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Konfirmasi Temuan",
          "note": "Temuan dikonfirmasi dan diteruskan ke Manajer Pool Tangerang."
        }
      ]
    },
    {
      "id": "CASE-DRV-0405",
      "driverId": "DRV-008",
      "driverName": "Fajar Nugroho",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=13",
      "driverInitials": "FN",
      "unit": "Pool Pusat — Jakarta Selatan",
      "plate": "B 1945 PQR",
      "vehicleModel": "Toyota Innova Zenix 2.0 G 2024",
      "subcategory": "route_deviation",
      "category": "Route Deviation / Anomaly",
      "title": "Keluar area operasional : akhir pekan · tanpa SPJ",
      "severity": "HIGH",
      "status": "REVIEW",
      "escalatedTo": "Executive",
      "slaDeadline": "01 Des 2026, 18:00 WIB",
      "slaStatus": "DUE_SOON",
      "detectedAt": "29 Nov 2026, 08:15 WIB",
      "createdAt": "29 Nov 2026, 10:05 WIB",
      "linkedAuditId": "DA-2026-007",
      "summary": "Driver membawa mobil dinas B 1945 PQR pada hari Minggu sejauh 92 km ke Cisarua, Bogor tanpa SPJ dan keluar dari geofence Jabodetabek.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Template Waktu",
            "value": "Weekend & Libur (TT-03)"
          },
          {
            "label": "Durasi & Jarak",
            "value": "08:12–19:45 WIB (92 km ke Cisarua, Bogor)"
          },
          {
            "label": "Status SPJ / Kalender Ops",
            "value": "Tidak ada jadwal / 0 persetujuan"
          }
        ],
        "telemetrySnapshot": "Rute: Pool Jaksel → Tol Jagorawi → Cisarua → Pool Jaksel (keluar geofence Jabodetabek).",
        "scheduleContext": "Tidak tercatat izin pemakaian akhir pekan pada kalender Operasional."
      },
      "timeline": [
        {
          "at": "29 Nov 2026, 08:15 WIB",
          "actor": "Rule Engine (RL-D06)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Pergerakan > 1 km pada hari Minggu di luar geofence tanpa SPJ."
        },
        {
          "at": "30 Nov 2026, 09:15 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Mulai Review",
          "note": "Menunggu berita acara klarifikasi dari Manajer Operasional."
        }
      ]
    },
    {
      "id": "CASE-DRV-0406",
      "driverId": "DRV-022",
      "driverName": "Rizky Ramadhan",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=51",
      "driverInitials": "RR",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 2418 SXA",
      "vehicleModel": "Toyota Hiace Premio 2023",
      "subcategory": "route_deviation",
      "category": "Route Deviation / Anomaly",
      "title": "Tujuan bergeser dari SPJ : +22 km · Bekasi–Cikarang",
      "severity": "MEDIUM",
      "status": "NEW",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "02 Des 2026, 16:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 11:05 WIB",
      "createdAt": "01 Des 2026, 11:30 WIB",
      "linkedAuditId": "DA-2026-008",
      "summary": "Hiace bergerak menuju tujuan Karawang Timur (+22 km dari tujuan SPJ Bekasi–Cikarang yang dijadwalkan) tanpa catatan perubahan tujuan pada SPJ.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Tujuan SPJ Terjadwal",
            "value": "Pool Bekasi → Kawasan Industri Cikarang (42 km)"
          },
          {
            "label": "Jarak Tempuh Aktual",
            "value": "64 km (selisih +22 km ke tujuan Karawang Timur)"
          },
          {
            "label": "Durasi Berhenti Luar Tujuan",
            "value": "38 menit"
          }
        ],
        "telemetrySnapshot": "GPS keluar gerbang tol Cikarang Timur menuju tujuan Karawang Timur pukul 10:12 WIB.",
        "scheduleContext": "Tidak ada pembaruan tujuan SPJ maupun permintaan perubahan tujuan dari pemohon."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 11:05 WIB",
          "actor": "Rule Engine (RL-D07)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "Tujuan aktual bergeser > 5 km dari tujuan SPJ aktif."
        },
        {
          "at": "01 Des 2026, 11:30 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Buka Kasus",
          "note": "Menunggu penjelasan rute dari driver & Manajer Pool Bekasi."
        }
      ]
    },
    {
      "id": "CASE-DRV-0407",
      "driverId": "DRV-024",
      "driverName": "Agus Setiawan",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=11",
      "driverInitials": "AS",
      "unit": "Pool Operasional — Bekasi",
      "plate": "B 1477 VBS",
      "vehicleModel": "Toyota Avanza Veloz 1.5 Q 2023",
      "subcategory": "driver_absence",
      "category": "Driver Bolos / Sering Tidak Siap",
      "title": "Kehadiran tidak tercatat : 4 jadwal / 14 hari",
      "severity": "HIGH",
      "status": "CONFIRMED",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "02 Des 2026, 12:00 WIB",
      "slaStatus": "ON_TRACK",
      "detectedAt": "01 Des 2026, 07:35 WIB",
      "createdAt": "01 Des 2026, 08:05 WIB",
      "linkedAuditId": "DA-2026-010",
      "summary": "Pola ketidakhadiran berulang (4x no-show dalam 14 hari) mengakibatkan keterlambatan layanan dinas rata-rata 38 menit pada Pool Bekasi.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Jumlah No-Show (14 Hari)",
            "value": "4 kali (18, 21, 26 Nov & 01 Des 2026)"
          },
          {
            "label": "Ambang Aturan (RL-D01)",
            "value": "Maksimal 3 kali / 14 hari"
          },
          {
            "label": "Dampak Operasional",
            "value": "Rata-rata keterlambatan pengalihan 38 menit"
          }
        ],
        "telemetrySnapshot": "Tidak ada sesi driver aktif pada keempat jadwal; kendaraan dialihkan ke driver cadangan.",
        "scheduleContext": "Empat jadwal pagi tercatat di kalender Operasional tanpa pengajuan izin/cuti."
      },
      "timeline": [
        {
          "at": "01 Des 2026, 07:35 WIB",
          "actor": "Rule Engine (RL-D01)",
          "role": "Sistem",
          "action": "Deteksi Otomatis",
          "note": "No-show ke-4 dalam 14 hari terdeteksi pada DRV-024."
        },
        {
          "at": "01 Des 2026, 09:20 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Konfirmasi & Eskalasi",
          "note": "Diteruskan ke Manager Operasional untuk pembinaan kedisiplinan."
        }
      ]
    },
    {
      "id": "CASE-DRV-0408",
      "driverId": "DRV-011",
      "driverName": "Wahyu Saputra",
      "driverPhotoUrl": "https://i.pravatar.cc/160?img=52",
      "driverInitials": "WS",
      "unit": "Pool Proyek — Tangerang",
      "plate": "B 1820 KOP",
      "vehicleModel": "Toyota Innova Reborn 2.4 V 2022",
      "subcategory": "unusual_idle",
      "category": "Unusual Idle",
      "title": "Idle saat bertugas : 52 menit · Bandara Soekarno-Hatta",
      "severity": "LOW",
      "status": "RESOLVED",
      "escalatedTo": "Manager Operasional",
      "slaDeadline": "29 Nov 2026, 17:00 WIB",
      "slaStatus": "CLOSED",
      "detectedAt": "28 Nov 2026, 17:10 WIB",
      "createdAt": "28 Nov 2026, 17:30 WIB",
      "linkedAuditId": "DA-2026-003",
      "summary": "Verifikasi jadwal menunjukkan driver menunggu kedatangan tamu resmi yang mengalami keterlambatan pesawat 55 menit.",
      "evidencePacket": {
        "facts": [
          {
            "label": "Durasi Idle Terdeteksi",
            "value": "52 menit di Terminal 3"
          },
          {
            "label": "Status Penerbangan Tamu",
            "value": "Terlambat 55 menit (terkonfirmasi)"
          },
          {
            "label": "Resolusi",
            "value": "False Positive — Penugasan Sah"
          },
          {
            "label": "Waktu Penyelesaian",
            "value": "4 jam 15 menit (memenuhi SLA)"
          }
        ],
        "telemetrySnapshot": "Kendaraan berada di zona tunggu resmi Bandara Soekarno-Hatta.",
        "scheduleContext": "SPJ penjemputan tamu direksi aktif dan disetujui Manajer."
      },
      "timeline": [
        {
          "at": "28 Nov 2026, 17:30 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Buka Kasus",
          "note": "Pengecekan jadwal penjemputan Terminal 3."
        },
        {
          "at": "28 Nov 2026, 21:45 WIB",
          "actor": "Rendra Pratama",
          "role": "Auditor",
          "action": "Selesai (RESOLVED)",
          "note": "Ditutup sebagai False Positive; reputasi driver dipulihkan."
        }
      ]
    }
  ]
};

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nowWIB() {
    const d = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())} WIB`;
  }

  function getStorage(customStorage) {
    if (customStorage) return customStorage;
    try {
      if (typeof root !== 'undefined' && root.localStorage) return root.localStorage;
    } catch (_) {
      return null;
    }
    return null;
  }

  function mapLegacyReadiness(driverStatus) {
    if (VALID_READINESS_LEVELS.includes(driverStatus)) return driverStatus;
    if (driverStatus === 'DIBEKUKAN') return 'TIDAK SIAP BERTUGAS';
    if (driverStatus === 'PERLU REVIEW') return 'SIAP DENGAN PEMANTAUAN';
    if (driverStatus === 'TIDAK_SIAP' || driverStatus === 'TIDAK SIAP') return 'TIDAK SIAP BERTUGAS';
    return 'SIAP BERTUGAS';
  }

  function normalizeDriverStatus(rawStatus) {
    const s = String(rawStatus || '').trim().toUpperCase();
    if (s === 'UNVERIFIED' || s === 'NEW' || s === 'NEED_CLARIFICATION' || s === 'PENDING_VERIFICATION') {
      return 'UNVERIFIED';
    }
    if (s === 'VALID' || s === 'CONFIRMED' || s === 'FOLLOW_UP' || s === 'CLOSED') {
      return 'VALID';
    }
    if (s === 'INVALID' || s === 'TIDAK_VALID' || s === 'EXPLAINED' || s === 'DISMISSED' || s === 'RESOLVED') {
      return 'INVALID';
    }
    if (s === 'INCONCLUSIVE') return s;
    if (s === 'CONFORMING') {
      return 'CONFORMING';
    }
    return 'UNVERIFIED';
  }

  function getSystemMetricDef(metricKey) {
    return DRIVER_SYSTEM_METRICS.find((m) => m.key === metricKey) || DRIVER_SYSTEM_METRICS[0];
  }

  function queueState(finding) {
    if (normalizeDriverStatus(finding.status) === 'VALID') {
      if (finding.followUp?.stage === 'AWAITING_CLOSURE') return 'ACTION';
      return finding.followUp?.stage === 'CLOSED' ? null : 'MANAGER';
    }
    if (normalizeDriverStatus(finding.status) !== 'UNVERIFIED') return null;
    return finding.onsite?.active ? 'CLARIFICATION' : 'ACTION';
  }

  function normalizeRuleConfig(rawRule, sourceMode) {
    if (String(sourceMode || '').toUpperCase() === 'MANUAL') return null;
    const r = rawRule && typeof rawRule === 'object' ? rawRule : {};
    const metricDef = getSystemMetricDef(r.metric);
    const validOps = ['>', '>=', '<', '<='];
    const operator = validOps.includes(r.operator) ? r.operator : metricDef.defaultOperator;
    const numThreshold = Number(r.threshold);
    const threshold = Number.isFinite(numThreshold) ? numThreshold : metricDef.defaultThreshold;
    return {
      metric: metricDef.key,
      operator,
      threshold,
      unit: metricDef.unit
    };
  }

  function buildDefaultDriverScopes() {
    return DRIVER_SCOPES.map((s) => {
      const extra = DEFAULT_DRIVER_SCOPE_EXTRAS[s.key] || {};
      return {
        key: s.key,
        code: s.code,
        label: s.label,
        shortLabel: s.shortLabel || s.label,
        icon: s.icon,
        color: s.color,
        severity: s.severity,
        target: s.target,
        builtIn: true,
        sourceMode: 'SYSTEM_RULE',
        ruleConfig: normalizeRuleConfig(extra.ruleConfig, 'SYSTEM_RULE'),
        focus: extra.focus || '',
        archived: false
      };
    });
  }

  function buildDefaultSidebarPrefs(scopes) {
    return {
      order: (scopes || DRIVER_SCOPES).map((s) => s.key),
      hiddenKeys: []
    };
  }

  function mergeDriverScopesAndPrefs(rawScopes, rawPrefs) {
    const defaults = buildDefaultDriverScopes();
    const builtInKeys = new Set(defaults.map((s) => s.key));
    const savedByKey = new Map();
    if (Array.isArray(rawScopes)) {
      rawScopes.forEach((s) => {
        if (s && typeof s.key === 'string' && s.key.trim()) {
          savedByKey.set(s.key.trim(), s);
        }
      });
    }

    const mergedBuiltIns = defaults.map((def) => {
      const saved = savedByKey.get(def.key);
      if (!saved) return def;
      return {
        ...def,
        shortLabel: typeof saved.shortLabel === 'string' && saved.shortLabel.trim() ? saved.shortLabel.trim() : def.shortLabel,
        ruleConfig: saved.ruleConfig ? normalizeRuleConfig(saved.ruleConfig, 'SYSTEM_RULE') : def.ruleConfig,
        focus: typeof saved.focus === 'string' ? saved.focus : def.focus,
        builtIn: true,
        sourceMode: 'SYSTEM_RULE',
        archived: false
      };
    });

    const customScopes = [];
    savedByKey.forEach((saved, key) => {
      if (builtInKeys.has(key)) return;
      const label = String(saved.label || '').trim();
      if (label.length < 3) return;
      const sourceMode = String(saved.sourceMode || 'MANUAL').trim().toUpperCase() === 'SYSTEM_RULE' ? 'SYSTEM_RULE' : 'MANUAL';
      customScopes.push({
        key,
        code: String(saved.code || 'G').trim().toUpperCase(),
        label,
        shortLabel: typeof saved.shortLabel === 'string' ? saved.shortLabel.trim() : '',
        icon: saved.icon || (sourceMode === 'SYSTEM_RULE' ? 'sliders-horizontal' : 'clipboard-list'),
        color: saved.color || (sourceMode === 'SYSTEM_RULE' ? '#2563eb' : '#0d9488'),
        builtIn: false,
        sourceMode,
        ruleConfig: normalizeRuleConfig(saved.ruleConfig, sourceMode),
        focus: typeof saved.focus === 'string' ? saved.focus.trim() : '',
        archived: Boolean(saved.archived)
      });
    });

    const driverScopes = [...mergedBuiltIns, ...customScopes];
    const validKeySet = new Set(driverScopes.map((s) => s.key));

    const prefsObj = rawPrefs && typeof rawPrefs === 'object' ? rawPrefs : {};
    const orderSeen = new Set();
    const order = [];
    if (Array.isArray(prefsObj.order)) {
      prefsObj.order.forEach((k) => {
        if (typeof k === 'string' && validKeySet.has(k) && !orderSeen.has(k)) {
          orderSeen.add(k);
          order.push(k);
        }
      });
    }
    driverScopes.forEach((s) => {
      if (!orderSeen.has(s.key)) {
        orderSeen.add(s.key);
        order.push(s.key);
      }
    });

    const hiddenSeen = new Set();
    const hiddenKeys = [];
    if (Array.isArray(prefsObj.hiddenKeys)) {
      prefsObj.hiddenKeys.forEach((k) => {
        if (typeof k === 'string' && validKeySet.has(k) && !hiddenSeen.has(k)) {
          hiddenSeen.add(k);
          hiddenKeys.push(k);
        }
      });
    }

    return {
      driverScopes,
      auditorSidebarPrefs: { order, hiddenKeys }
    };
  }

  function ensureDriverScopesState(state) {
    if (!state || typeof state !== 'object') {
      const driverScopes = buildDefaultDriverScopes();
      return { driverScopes, auditorSidebarPrefs: buildDefaultSidebarPrefs(driverScopes) };
    }
    if (!Array.isArray(state.driverScopes) || !state.driverScopes.length || !state.auditorSidebarPrefs) {
      const merged = mergeDriverScopesAndPrefs(state.driverScopes, state.auditorSidebarPrefs);
      state.driverScopes = merged.driverScopes;
      state.auditorSidebarPrefs = merged.auditorSidebarPrefs;
    }
    return {
      driverScopes: state.driverScopes,
      auditorSidebarPrefs: state.auditorSidebarPrefs
    };
  }

  function buildSeedTrips() {
    return [
      { tripId: 'TRP-2026-1191', spjNumber: 'SPJ-2026-1201', plate: 'B 7310 EFA', vehicleType: 'Microbus', vehicleModel: 'Isuzu Elf Long NLR 19 Seat 2021', driverId: 'DRV-027', driverName: 'Eko Prasetyo', unit: 'Pool Proyek — Tangerang', managerName: 'Hendra Kusuma', routeSummary: 'Pool Tangerang → Proyek BSD (Standby)', actualWindow: '01 Des 2026, 07:55–15:40 WIB' },
      { tripId: 'TRP-2026-1192', spjNumber: 'Non-SPJ (Luar Jadwal)', plate: 'B 7091 BDA', vehicleType: 'Bus', vehicleModel: 'Hino Dutro Bus Medium 31 Seat 2020', driverId: 'DRV-005', driverName: 'Slamet Riyadi', unit: 'Pool Operasional — Bekasi', managerName: 'Siti Rahmawati', routeSummary: 'Rest Area KM 19 Tol Jakarta–Cikampek', actualWindow: '01 Des 2026, 22:10–00:05 WIB (Statis)' },
      { tripId: 'TRP-2026-1193', spjNumber: 'SPJ-2026-1148', plate: 'B 1820 KOP', vehicleType: 'MPV', vehicleModel: 'Toyota Innova Reborn 2.4 V 2022', driverId: 'DRV-011', driverName: 'Wahyu Saputra', unit: 'Pool Proyek — Tangerang', managerName: 'Hendra Kusuma', routeSummary: 'Pool Tangerang → Terminal 3 Bandara Soetta', actualWindow: '28 Nov 2026, 16:02–19:35 WIB' },
      { tripId: 'TRP-2026-1194', spjNumber: 'SPJ-2026-1204', plate: 'B 1532 LMN', vehicleType: 'MPV', vehicleModel: 'Toyota Innova Zenix Hybrid 2024', driverId: 'DRV-018', driverName: 'Yusuf Maulana', unit: 'Pool Direksi — Sudirman', managerName: 'Dewi Anggraini', routeSummary: 'Sudirman → Bandara Soekarno-Hatta (Tol Sedyatmo)', actualWindow: '01 Des 2026, 09:32–10:58 WIB' },
      { tripId: 'TRP-2026-1196', spjNumber: 'SPJ-2026-1190', plate: 'B 1602 NXA', vehicleType: 'MPV', vehicleModel: 'Mitsubishi Xpander Ultimate 2021', driverId: 'DRV-015', driverName: 'Dedi Kurniawan', unit: 'Pool Pusat — Jakarta Selatan', managerName: 'Budi Santoso', routeSummary: 'Pool Jaksel → Cabang Tangerang Selatan', actualWindow: '30 Nov 2026, 13:04–15:50 WIB' },
      { tripId: 'TRP-2026-1197', spjNumber: 'Non-SPJ (Akhir Pekan)', plate: 'B 1945 PQR', vehicleType: 'MPV', vehicleModel: 'Toyota Innova Zenix 2.0 G 2024', driverId: 'DRV-008', driverName: 'Fajar Nugroho', unit: 'Pool Pusat — Jakarta Selatan', managerName: 'Budi Santoso', routeSummary: 'Pool Jaksel → Tol Jagorawi → Cisarua, Bogor', actualWindow: '29 Nov 2026, 08:12–19:45 WIB' },
      { tripId: 'TRP-2026-1198', spjNumber: 'SPJ-2026-1202', plate: 'B 2418 SXA', vehicleType: 'Hiace', vehicleModel: 'Toyota Hiace Premio 2023', driverId: 'DRV-022', driverName: 'Rizky Ramadhan', unit: 'Pool Operasional — Bekasi', managerName: 'Siti Rahmawati', routeSummary: 'Pool Bekasi → Cikarang (menyimpang ke Karawang Timur)', actualWindow: '01 Des 2026, 08:48–13:10 WIB' },
      { tripId: 'TRP-2026-1199', spjNumber: 'SPJ-2026-1181', plate: 'B 1477 VBS', vehicleType: 'MPV', vehicleModel: 'Toyota Avanza Veloz 1.5 Q 2023', driverId: 'DRV-024', driverName: 'Agus Setiawan', unit: 'Pool Operasional — Bekasi', managerName: 'Siti Rahmawati', routeSummary: 'Pool Bekasi → Kantor Layanan Jakarta Timur (Dialihkan)', actualWindow: 'Dialihkan ke driver cadangan pukul 07:38 WIB' },
      { tripId: 'TRP-2026-1200', spjNumber: 'SPJ-2026-1195', plate: 'B 2104 ZXA', vehicleType: 'MPV', vehicleModel: 'Toyota Avanza Veloz 1.5 Q 2023', driverId: 'DRV-031', driverName: 'Taufik Hidayat', unit: 'Pool Layanan — Depok', managerName: 'Dewi Anggraini', routeSummary: 'Pool Depok (Unit statis, aplikasi driver sempat offline)', actualWindow: '30 Nov 2026, 09:00–11:05 WIB (GPS 0 km)' },
      { tripId: 'TRP-2026-1203', spjNumber: 'SPJ-2026-1174', plate: 'B 1190 HJK', vehicleType: 'Hiace', vehicleModel: 'Toyota Hiace Commuter 2021', driverId: 'DRV-019', driverName: 'Surya Pratama', unit: 'Pool Operasional — Bekasi', managerName: 'Siti Rahmawati', routeSummary: 'Pool Bekasi → Cawang MT Haryono → Gatot Subroto', actualWindow: '29 Nov 2026, 13:54–16:20 WIB' },
      { tripId: 'TRP-2026-1205', spjNumber: 'SPJ-2026-1198', plate: 'B 7315 EFB', vehicleType: 'Microbus', vehicleModel: 'Isuzu Elf Long NLR 19 Seat 2021', driverId: 'DRV-007', driverName: 'Bambang Sutrisno', unit: 'Pool Proyek — Tangerang', managerName: 'Hendra Kusuma', routeSummary: 'Pool Proyek Tangerang → Tomang → Kuningan', actualWindow: '01 Des 2026, 06:34–08:38 WIB' },
      { tripId: 'TRP-2026-1206', spjNumber: 'SPJ-2026-1205', plate: 'B 7014 TKA', vehicleType: 'Microbus', vehicleModel: 'Isuzu Elf Microbus 16 Seat', driverId: 'DRV-033', driverName: 'Dimas Pratama-Syahputra', unit: 'Pool Selatan', managerName: 'Dewi Anggraini', routeSummary: 'Pool Selatan → Kampus Pelatihan → Pool Selatan', actualWindow: '01 Des 2026, 07:34–10:45 WIB' },
      { tripId: 'TRP-2026-1207', spjNumber: 'SPJ-2026-1206', plate: 'B 1602 VBN', vehicleType: 'MPV', vehicleModel: 'Toyota Avanza Veloz 2023', driverId: 'DRV-035', driverName: 'Arif Budiman (Pengganti Hendra Wijaya)', unit: 'Pool Timur', managerName: 'Siti Rahmawati', routeSummary: 'Pool Timur → Kantor Wilayah Bekasi', actualWindow: '01 Des 2026, 07:02–09:50 WIB' }
    ];
  }

  function mapDriverScopeLabel(key) {
    const found = DRIVER_SCOPES.find((s) => s.key === key);
    return found ? found.label : key;
  }

  // Ringkasan pengukuran dan kronologi memakai nilai yang sama, tanpa membaca narasi kasus.
  const parameterLabels = new Map([...DRIVER_SYSTEM_METRICS, ...IOT_PARAMETERS]
    .map(metric => [metric.key, [metric.label, metric.unit]]));
  for (const [key, label, unit] of [
    ['peak_speed', 'Kecepatan puncak', 'km/jam'],
    ['segment_speed', 'Rata-rata segmen', 'km/jam'],
    ['duration_minutes', 'Durasi tercatat', 'menit'],
    ['stopped_minutes', 'Durasi berhenti', 'menit'],
    ['idle_minutes', 'Perkiraan idle', 'menit'],
    ['mean_idle_minutes', 'Perkiraan idle rata-rata', 'menit'],
    ['min_voltage', 'Tegangan aki ≥', 'V'],
    ['speed_above', 'Kecepatan >', 'km/jam'],
    ['battery_voltage', 'Tegangan aki', 'V'],
    ['distance_km', 'Jarak tempuh', 'km'],
    ['planned_km', 'Jarak rencana SPJ', 'km'],
    ['extra_km', 'Tambahan jarak', 'km'],
    ['check_engine_km', 'Jarak sejak indikator menyala', 'km'],
    ['engine_temperature', 'Suhu mesin', '°C'],
    ['fuel_drop_pct', 'Penurunan BBM', '%'],
    ['fuel_level', 'Sisa BBM', '%']
  ]) parameterLabels.set(key, [label, unit]);

  function formatParameters(values) {
    const number = n => n.toLocaleString('id-ID', { maximumFractionDigits: 4 });
    const parts = [];
    for (const [key, value] of Object.entries(values || {})) {
      if (key === 'coordinate') {
        if (Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)
          && Math.abs(value[0]) <= 90 && Math.abs(value[1]) <= 180) {
          parts.push(`Koordinat ${value.join(', ')}`);
        }
      } else if (key === 'check_engine' && typeof value === 'boolean') {
        parts.push('Indikator check engine ' + (value ? 'menyala' : 'padam'));
      } else if (key === 'speed_window' && Number.isFinite(value?.above) && Number.isFinite(value?.seconds)) {
        parts.push(`Kecepatan > ${number(value.above)} km/jam selama ${number(value.seconds)} detik`);
      } else if (parameterLabels.has(key) && Number.isFinite(value)) {
        const [label, unit] = parameterLabels.get(key);
        parts.push(`${label} ${number(value)}${unit === '%' ? '' : ' '}${unit}`);
      }
    }
    if (Number.isFinite(values?.distance_km) && Number.isFinite(values?.planned_km)) {
      const diff = values.distance_km - values.planned_km;
      parts.push(`Selisih ${diff > 0 ? '+' : ''}${number(diff)} km`);
    }
    return parts.join(' · ');
  }

  function tripObservations(audit, trip) {
    const { measurements, coordinate } = audit.evidence || {};
    const rows = [];
    // Waktu trip tersedia untuk sebagian temuan. Jangan pakai waktu deteksi sebagai waktu ukur.
    const period = trip?.actualWindow?.match(/^(.+), (\d\d:\d\d)–(\d\d:\d\d) WIB$/);
    const detected = audit.detectedAt?.match(/^(.+), (\d\d:\d\d) WIB$/);
    if (period && detected && detected[1] === period[1] && detected[2] >= period[2] && detected[2] <= period[3]) {
      rows.push({ at: `${period[1]}, ${period[2]} WIB`, source: 'Data trip', event: 'start', spj: trip.spjNumber });
      rows.push({ at: `${period[1]}, ${period[3]} WIB`, source: 'Data trip', event: 'end' });
    }
    if (measurements) rows.push({ source: measurements.planned_km != null || measurements.extra_km != null
      ? 'GPS dan SPJ' : 'Ringkasan IoT', values: measurements });
    if (audit.subcategory === 'route_deviation' && coordinate) {
      rows.push({ source: 'GPS', values: { coordinate } });
    }
    return rows;
  }

  function buildDriverFindings(tripsById) {
    const tripMapByDriverFinding = {
      'DA-2026-001': 'TRP-2026-1191',
      'DA-2026-002': 'TRP-2026-1192',
      'DA-2026-003': 'TRP-2026-1193',
      'DA-2026-004': 'TRP-2026-1194',
      'DA-2026-005': 'TRP-2026-1205',
      'DA-2026-006': 'TRP-2026-1196',
      'DA-2026-007': 'TRP-2026-1197',
      'DA-2026-008': 'TRP-2026-1198',
      'DA-2026-009': 'TRP-2026-1203',
      'DA-2026-010': 'TRP-2026-1199',
      'DA-2026-011': 'TRP-2026-1200'
    };

    const licenseByDriver = {
      'DRV-027': 'SIM B1 Umum · Aktif s.d. 05/2028',
      'DRV-005': 'SIM B1 Umum · Aktif s.d. 09/2027',
      'DRV-011': 'SIM A · Aktif s.d. 11/2028',
      'DRV-018': 'SIM A · Aktif s.d. 03/2028',
      'DRV-007': 'SIM B1 Umum · Aktif s.d. 07/2027',
      'DRV-015': 'SIM A · Aktif s.d. 12/2028',
      'DRV-008': 'SIM A · Aktif s.d. 04/2027',
      'DRV-022': 'SIM B1 · Aktif s.d. 08/2028',
      'DRV-019': 'SIM B1 · Aktif s.d. 10/2027',
      'DRV-024': 'SIM A · Aktif s.d. 06/2027',
      'DRV-031': 'SIM A · Aktif s.d. 01/2028'
    };

    const casesById = {};
    (SEED_DATA.cases || []).forEach((c) => {
      casesById[c.id] = c;
    });

    const baseFindings = (SEED_DATA.driverAudits || [])
      .filter((a) => a && a.id !== 'DA-2026-012' && a.subcategory !== 'driver_absence')
      .map((a) => {
        const candidate = tripsById[tripMapByDriverFinding[a.id]];
        const spj = (a.evidence?.scheduleStatus || '').match(/SPJ-\d{4}-\d+/)?.[0];
        const trip = candidate && candidate.plate === a.plate && candidate.driverId === a.driverId &&
          (!spj || candidate.spjNumber === spj) ? candidate : null;
        const tripId = trip?.tripId || '';
        const linkedCase = a.linkedCaseId ? casesById[a.linkedCaseId] : null;
        const ev = a.evidence || {};
        const status = normalizeDriverStatus(a.status);
        const isOfflineGps = a.id === 'DA-2026-011' || a.id === 'DA-2026-010';

        const IOT_SIGNAL_BY_SUB = {
          driver_absence: 'Kalender Penugasan + Log Deklarasi Kesiapan + IoT coordinate',
          unusual_idle: 'IoT speed + battery_voltage (perkiraan mesin hidup) + Kalender SPJ',
          speeding: 'IoT speed + coordinate + Kalender SPJ',
          avg_speed: 'IoT speed (rata-rata saat bergerak) + Kalender SPJ',
          route_deviation: 'IoT coordinate (jarak ke area & tujuan) + Kalender SPJ'
        };
        const signalSource = IOT_SIGNAL_BY_SUB[a.subcategory] || 'IoT speed + coordinate + Kalender SPJ Manager Ops';

        const evidenceBoundary = isOfflineGps
          ? 'Perangkat driver sempat offline / sinyal GPS terhenti; ketiadaan GPS saja tidak cukup untuk menyimpulkan pelanggaran tanpa verifikasi pemohon dan log kunci.'
          : 'Sinyal otomatis menunjukkan anomali angka mentah; perlu disandingkan dengan bukti izin rute, catatan kemacetan, atau konfirmasi Manager Ops.';

        const history = [];
        if (linkedCase && Array.isArray(linkedCase.timeline)) {
          linkedCase.timeline.forEach((t) => {
            history.push({
              at: t.at,
              actor: t.actor,
              role: t.role,
              action: t.action,
              fromStatus: 'UNVERIFIED',
              toStatus: status,
              note: t.note,
              reason: t.note
            });
          });
        } else {
          history.push({
            at: a.detectedAt,
            actor: 'Rule Engine',
            role: 'Sistem',
            action: 'Sinyal Terdeteksi',
            fromStatus: null,
            toStatus: 'UNVERIFIED',
            note: a.title,
            reason: a.title
          });
          if (a.dismissReason) {
            history.push({
              at: a.detectedAt,
              actor: 'Rendra Pratama',
              role: 'Auditor',
              action: 'Ditandai Tidak Valid',
              fromStatus: 'UNVERIFIED',
              toStatus: 'INVALID',
              note: a.dismissReason,
              reason: a.dismissReason
            });
          }
        }

        const records = [
          { label: 'Jadwal tugas', detail: ev.scheduleStatus, source: 'Manager Operasional · kalender tugas' },
          { label: 'Catatan kehadiran', detail: ev.checkInStatus, source: 'Aplikasi Driver' },
          { label: 'Catatan pengukuran', detail: formatParameters(ev.measurements) || ev.telemetryMetrics, source: 'Ringkasan operasional' },
          { label: 'Posisi kendaraan', detail: ev.coordinate ? [ev.coordinate.join(', '), ev.location].filter(Boolean).join(' · ') : ev.gpsStatus, source: 'Perangkat GPS' }
        ];
        const evidenceAvailable = records.filter((r) => typeof r.detail === 'string' && r.detail.trim() && r.detail.trim() !== '-');
        const evidenceMissing = [];
        if (!trip) evidenceMissing.push('Manager Operasional: cocokkan penugasan, waktu kejadian, dan unit.');
        if (status === 'UNVERIFIED') {
          const request = {
            driver_absence: 'Manager Operasional: periksa jadwal, izin, dan pergantian driver. Driver dapat melengkapi catatan kehadiran.',
            route_deviation: 'Manager Operasional: periksa tujuan pada SPJ dan izin pengalihan yang berlaku saat kejadian.',
            speeding: 'Manager Operasional: verifikasi batas kecepatan yang berlaku di lokasi dan waktu kejadian.',
            unusual_idle: 'Driver: jelaskan alasan berhenti. Manager Operasional dapat mencocokkannya dengan tugas saat itu.'
          };
          if (request[a.subcategory]) evidenceMissing.push(request[a.subcategory]);
        }

        return {
          id: a.id,
          domain: 'driver',
          sourceType: 'SYSTEM',
          categoryKey: a.subcategory,
          categoryLabel: mapDriverScopeLabel(a.subcategory),
          tripId,
          tripLabel: trip ? `${trip.tripId} · ${trip.routeSummary}` : a.unit,
          detectedAt: a.detectedAt,
          detectedDate: a.detectedDate || null,
          dataInsufficient: Boolean(a.dataInsufficient || a.id === 'DA-2026-011' || a.id === 'DA-011'),
          severity: RULE_SEVERITY[a.subcategory] || a.severity || 'MEDIUM',
          status,
          driverId: a.driverId,
          driverName: a.driverName,
          driverPhotoUrl: a.photoUrl || '',
          driverInitials: a.initials || 'DR',
          driverLicense: licenseByDriver[a.driverId] || 'Data SIM belum tersedia',
          driverReadiness: mapLegacyReadiness(a.driverReadiness || a.driverStatus),
          assignmentInfo: `Driver terjadwal: ${a.driverName} (${a.driverId}) · ${trip ? trip.spjNumber : '-'}`,
          plate: a.plate,
          vehicleType: trip ? trip.vehicleType : 'Armada Dinas',
          vehicleModel: a.vehicleModel,
          unit: a.unit,
          managerName: trip ? trip.managerName : 'Manager Operasional',
          cardTitle: a.cardTitle,
          title: a.title,
          signalSource,
          evidenceBoundary,
          timestamps: {
            inspectedAt: a.detectedAt,
            syncedAt: a.id === 'DA-2026-011' ? '30 Nov 2026, 12:40 WIB (Sinkron terlambat +95 mnt)' : a.detectedAt,
            departedAt: trip ? trip.actualWindow : a.detectedAt,
            unblockedAt: null
          },
          evidenceAvailable,
          evidenceMissing,
          observations: tripObservations(a, trip),
          owner: linkedCase ? `${linkedCase.escalatedTo} (${trip ? trip.managerName : 'Pool'})` : `${trip ? trip.managerName : 'Manager Operasional'}`,
          dueAt: linkedCase ? linkedCase.slaDeadline : '03 Des 2026, 17:00 WIB',
          linkedCaseId: a.linkedCaseId || null,
          auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
          history
        };
      });

    const extraDriverFindings = [
      {
        id: 'DA-2026-013',
        domain: 'driver',
        sourceType: 'SYSTEM',
        categoryKey: 'sim_compliance',
        categoryLabel: 'Cakupan SIM & Izin',
        tripId: 'TRP-2026-1206',
        tripLabel: 'TRP-2026-1206 · Pool Selatan → Kampus Pelatihan',
        detectedAt: '01 Des 2026, 07:34 WIB',
        detectedDate: '2026-12-01',
        dataInsufficient: false,
        severity: 'HIGH',
        status: 'UNVERIFIED',
        driverId: 'DRV-033',
        driverName: 'Dimas Pratama-Syahputra',
        driverPhotoUrl: '',
        driverInitials: 'DP',
        driverLicense: 'SIM A (Maks. JBB 3.500 kg — tidak mencakup Microbus > 3.500 kg)',
        driverReadiness: 'TIDAK SIAP BERTUGAS',
        assignmentInfo: 'Ditugaskan ke Isuzu Elf Microbus 16 Seat (wajib SIM B1) oleh Manager Dewi Anggraini.',
        plate: 'B 7014 TKA',
        vehicleType: 'Microbus',
        vehicleModel: 'Isuzu Elf Microbus 16 Seat',
        unit: 'Pool Selatan',
        managerName: 'Dewi Anggraini',
        cardTitle: 'SIM tidak sesuai jenis armada : SIM A · wajib B1',
        title: 'SIM tidak sesuai jenis armada : SIM A · Microbus wajib B1',
        signalSource: 'Master Golongan SIM Driver + Data Armada + Telemetri Start Trip',
        evidenceBoundary: 'Periksa apakah ada pembaruan kartu SIM B1 fisik yang belum diunggah Admin ke master sistem sebelum menyimpulkan pelanggaran.',
        timestamps: { inspectedAt: '01 Des 2026, 07:20 WIB', syncedAt: '01 Des 2026, 07:20 WIB', departedAt: '01 Des 2026, 07:34 WIB', unblockedAt: null },
        evidenceAvailable: [
          { label: 'Master SIM Driver', detail: 'Tercatat hanya SIM A aktif (berlaku s.d. 04/2028); belum ada SIM B1.', source: 'Master Admin', at: '01 Des 2026, 07:15 WIB' },
          { label: 'Spesifikasi Kendaraan', detail: 'Isuzu Elf Microbus 16 Seat (JBB 5.100 kg — golongan SIM B1).', source: 'Master Armada', at: '01 Des 2026, 07:15 WIB' },
          { label: 'Telemetri Pergerakan', detail: 'Unit bergerak (speed > 5 km/jam) keluar dari Pool Selatan pukul 07:34 WIB.', source: 'IoT GPS', at: '01 Des 2026, 07:34 WIB' }
        ],
        evidenceMissing: ['Unggahan foto SIM B1 terbaru atau berita acara penggantian driver dari Manager.'],
        observations: [
          { at: '01 Des 2026, 07:15 WIB', source: 'Data driver dan kendaraan', event: 'license', held: 'A', required: 'B1' },
          { at: '01 Des 2026, 07:34 WIB', source: 'IoT', values: { speed_above: 5 } }
        ],
        owner: 'Dewi Anggraini (Manager Ops) & Admin Armada',
        dueAt: '02 Des 2026, 12:00 WIB',
        linkedCaseId: 'CASE-DRV-0409',
        auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
        history: [{ at: '01 Des 2026, 07:35 WIB', actor: 'Rule Engine', role: 'Sistem', action: 'Sinyal Kritis Terdeteksi', fromStatus: null, toStatus: 'UNVERIFIED', reason: 'Driver ber-SIM A berangkat mengemudikan Microbus wajib SIM B1.' }]
      },
      {
        id: 'DA-2026-014',
        domain: 'driver',
        sourceType: 'SYSTEM',
        categoryKey: 'assignment_change',
        categoryLabel: 'Pergantian Penugasan',
        tripId: 'TRP-2026-1207',
        tripLabel: 'TRP-2026-1207 · Pool Timur → Kantor Wilayah Bekasi',
        detectedAt: '01 Des 2026, 07:10 WIB',
        detectedDate: '2026-12-01',
        dataInsufficient: false,
        severity: 'HIGH',
        status: 'UNVERIFIED',
        driverId: 'DRV-035',
        driverName: 'Arif Budiman',
        driverPhotoUrl: '',
        driverInitials: 'AB',
        driverLicense: 'SIM A · Aktif s.d. 10/2028',
        driverReadiness: 'SIAP BERTUGAS',
        assignmentInfo: 'Pergantian sah: Hendra Wijaya (cuti/tidak fit 06:25) → Arif Budiman (disetujui Manager Siti Rahmawati pukul 06:35).',
        plate: 'B 1602 VBN',
        vehicleType: 'MPV',
        vehicleModel: 'Toyota Avanza Veloz 2023',
        unit: 'Pool Timur',
        managerName: 'Siti Rahmawati',
        cardTitle: 'Driver trip Arif Budiman · jadwal awal Hendra Wijaya',
        title: 'Driver trip Arif Budiman · jadwal awal Hendra Wijaya',
        signalSource: 'Sesi Aplikasi Driver + Log Persetujuan Pergantian Manager Ops',
        evidenceBoundary: 'Perbedaan pengemudi bukan pelanggaran bila Manager mencatat pergantian sah dan driver pengganti memenuhi syarat SIM & deklarasi kesiapan.',
        timestamps: { inspectedAt: '01 Des 2026, 06:40 WIB', syncedAt: '01 Des 2026, 06:41 WIB', departedAt: '01 Des 2026, 07:02 WIB', unblockedAt: null },
        evidenceAvailable: [
          { label: 'Deklarasi Driver Awal', detail: 'Hendra Wijaya menyatakan TIDAK_FIT pukul 06:25 WIB.', source: 'Deklarasi Kesiapan', at: '01 Des 2026, 06:25 WIB' },
          { label: 'Persetujuan Pergantian Manager', detail: 'Siti Rahmawati menugaskan Arif Budiman pukul 06:35 WIB.', source: 'Log Manager Ops', at: '01 Des 2026, 06:35 WIB' },
          { label: 'Pre-Check Driver Pengganti', detail: 'Arif Budiman menyelesaikan pre-check 6/6 item & mulai trip pukul 07:02 WIB.', source: 'Aplikasi Driver', at: '01 Des 2026, 06:40 WIB' }
        ],
        evidenceMissing: [],
        observations: [
          { at: '01 Des 2026, 06:25 WIB', source: 'Deklarasi kesiapan', event: 'unfit', driver: 'Hendra Wijaya' },
          { at: '01 Des 2026, 06:35 WIB', source: 'Log penugasan', event: 'replacement', driver: 'Arif Budiman' },
          { at: '01 Des 2026, 07:02 WIB', source: 'Aplikasi driver', event: 'start', spj: 'SPJ-2026-1206' }
        ],
        owner: 'Siti Rahmawati (Manager Ops)',
        dueAt: '03 Des 2026, 17:00 WIB',
        linkedCaseId: null,
        auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
        history: [{ at: '01 Des 2026, 07:10 WIB', actor: 'Rule Engine', role: 'Sistem', action: 'Sinyal Terdeteksi', fromStatus: null, toStatus: 'UNVERIFIED', reason: 'Perbedaan driver jadwal awal vs sesi check-in.' }]
      },
      {
        id: 'DA-2026-019',
        domain: 'driver',
        sourceType: 'SYSTEM',
        categoryKey: 'fuel_anomaly',
        categoryLabel: 'BBM Tidak Wajar',
        tripId: 'TRP-2026-1192',
        tripLabel: 'TRP-2026-1192 · Rest Area KM 19 Tol Jakarta–Cikampek',
        detectedAt: '02 Des 2026, 00:20 WIB',
        detectedDate: '2026-12-02',
        dataInsufficient: false,
        severity: 'HIGH',
        status: 'UNVERIFIED',
        driverId: 'DRV-005',
        driverName: 'Slamet Riyadi',
        driverPhotoUrl: '',
        driverInitials: 'SR',
        driverLicense: 'SIM B1 Umum · Aktif s.d. 09/2027',
        driverReadiness: 'SIAP DENGAN PEMANTAUAN',
        assignmentInfo: 'Tidak ada penugasan aktif pada 22:10–00:05 WIB (di luar jadwal).',
        plate: 'B 7091 BDA',
        vehicleType: 'Bus',
        vehicleModel: 'Hino Dutro Bus Medium 31 Seat 2020',
        unit: 'Pool Operasional — Bekasi',
        managerName: 'Siti Rahmawati',
        cardTitle: 'BBM turun dari 62% ke 38% · jarak 3,1 km',
        title: 'Penurunan BBM tidak wajar : 24% (±24 L) · jarak 3,1 km',
        signalSource: 'IoT fuel_level + coordinate + Kalender SPJ',
        evidenceBoundary: 'Penurunan fuel_level bisa juga karena sensor goyang saat parkir miring atau kebocoran. Cek struk BBM, kondisi tangki, dan konfirmasi Manager sebelum menyimpulkan penyalahgunaan.',
        timestamps: { inspectedAt: '01 Des 2026, 22:05 WIB', syncedAt: '02 Des 2026, 00:10 WIB', departedAt: '01 Des 2026, 22:10 WIB', unblockedAt: null },
        evidenceAvailable: [
          { label: 'Grafik fuel_level', detail: '62% pukul 22:10 → 38% pukul 00:05 WIB (tangki 100 L, ±24 L).', source: 'IoT fuel_level', at: '02 Des 2026, 00:05 WIB' },
          { label: 'Jarak tempuh', detail: '3,1 km dari jejak coordinate, sebagian besar statis di Rest Area KM 19.', source: 'IoT coordinate', at: '02 Des 2026, 00:05 WIB' },
          { label: 'Rata-rata konsumsi', detail: 'avg_fuel_consumption tipe Bus Medium: 5,2 km/L. Untuk 3,1 km wajarnya ±0,6 L.', source: 'IoT avg_fuel_consumption', at: '02 Des 2026, 00:05 WIB' }
        ],
        evidenceMissing: ['Struk atau catatan pengisian BBM dari driver.', 'Konfirmasi Manager tentang alasan unit di rest area di luar jadwal.'],
        observations: [
          { at: '01 Des 2026, 22:10 WIB', source: 'IoT', values: { fuel_level: 62 } },
          { at: '02 Des 2026, 00:05 WIB', source: 'IoT dan GPS', values: { fuel_level: 38, distance_km: 3.1 } }
        ],
        owner: 'Siti Rahmawati (Manager Ops)',
        dueAt: '04 Des 2026, 15:00 WIB',
        linkedCaseId: null,
        auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
        history: [{ at: '02 Des 2026, 00:20 WIB', actor: 'Rule Engine', role: 'Sistem', action: 'Sinyal Terdeteksi', fromStatus: null, toStatus: 'UNVERIFIED', reason: 'fuel_level turun 24% dengan jarak 3,1 km.' }]
      },
      {
        id: 'DA-2026-020',
        domain: 'driver',
        sourceType: 'SYSTEM',
        categoryKey: 'engine_condition',
        categoryLabel: 'Kondisi Mesin Diabaikan',
        tripId: 'TRP-2026-1205',
        tripLabel: 'TRP-2026-1205 · Pool Proyek Tangerang → Kuningan',
        detectedAt: '01 Des 2026, 08:38 WIB',
        detectedDate: '2026-12-01',
        dataInsufficient: false,
        severity: 'MEDIUM',
        status: 'UNVERIFIED',
        driverId: 'DRV-007',
        driverName: 'Bambang Sutrisno',
        driverPhotoUrl: '',
        driverInitials: 'BS',
        driverLicense: 'SIM B1 Umum · Aktif s.d. 07/2027',
        driverReadiness: 'SIAP DENGAN PEMANTAUAN',
        assignmentInfo: 'Penugasan SPJ-2026-1198 antar tim proyek ke Kuningan.',
        plate: 'B 7315 EFB',
        vehicleType: 'Microbus',
        vehicleModel: 'Isuzu Elf Long NLR 19 Seat 2021',
        unit: 'Pool Proyek — Tangerang',
        managerName: 'Hendra Kusuma',
        cardTitle: 'Tetap jalan saat check engine : 38 km · suhu 108 °C',
        title: 'Tetap jalan saat check engine : 38 km · tanpa laporan',
        signalSource: 'IoT check_engine + engine_temperature + coordinate',
        evidenceBoundary: 'Yang diaudit adalah keputusan tetap jalan tanpa lapor, bukan kerusakan mesinnya. Bila driver sudah lapor dan Manager menyuruh lanjut, temuan beralih ke Manager.',
        timestamps: { inspectedAt: '01 Des 2026, 06:25 WIB', syncedAt: '01 Des 2026, 06:30 WIB', departedAt: '01 Des 2026, 06:34 WIB', unblockedAt: null },
        evidenceAvailable: [
          { label: 'Status check_engine', detail: 'Berubah on pukul 06:41 WIB dan tetap on sampai trip selesai 08:38 WIB.', source: 'IoT check_engine', at: '01 Des 2026, 08:38 WIB' },
          { label: 'Suhu mesin', detail: 'engine_temperature puncak 108 °C pukul 07:52–07:59 WIB di Tol Tomang (speed 40–60 km/jam).', source: 'IoT engine_temperature', at: '01 Des 2026, 07:59 WIB' },
          { label: 'Jarak tempuh', detail: '38 km dari jejak coordinate sejak check_engine menyala.', source: 'IoT coordinate', at: '01 Des 2026, 08:38 WIB' }
        ],
        evidenceMissing: ['Laporan kendala dari driver di aplikasi atau ke Manager.'],
        observations: [
          { at: '01 Des 2026, 06:41 WIB', source: 'IoT', values: { check_engine: true } },
          { at: '01 Des 2026, 07:52 WIB', source: 'IoT', values: { engine_temperature: 108 } },
          { at: '01 Des 2026, 08:38 WIB', source: 'Ringkasan GPS', values: { check_engine_km: 38 } }
        ],
        owner: 'Hendra Kusuma (Manager Ops) & Admin Armada',
        dueAt: '04 Des 2026, 10:00 WIB',
        linkedCaseId: null,
        auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
        history: [{ at: '01 Des 2026, 08:38 WIB', actor: 'Rule Engine', role: 'Sistem', action: 'Sinyal Terdeteksi', fromStatus: null, toStatus: 'UNVERIFIED', reason: 'Tetap dipakai 38 km saat check_engine menyala.' }]
      }
    ];

    return [...baseFindings, ...extraDriverFindings];
  }

  function parseLicensesFromText(driverLicenseText) {
    const raw = String(driverLicenseText || '').trim();
    if (!raw || /belum\s+tersedia/i.test(raw)) {
      return [{ type: 'SIM Belum Tercatat', status: 'TIDAK_TERCATAT', expiresAt: '-' }];
    }
    const typeMatch = raw.match(/\bSIM\s+(B2\s+Umum|B1\s+Umum|B2|B1|A|C)\b/i);
    let type = 'SIM Aktif';
    if (typeMatch) {
      const cls = typeMatch[1].replace(/\s+/g, ' ').trim();
      type = 'SIM ' + cls.replace(/\bumum\b/i, 'Umum').replace(/\b(a|b1|b2|c)\b/i, (m) => m.toUpperCase());
    }
    let status = 'BERLAKU';
    if (/hampir\s+kedaluwarsa/i.test(raw)) {
      status = 'HAMPIR_KEDALUWARSA';
    } else if (/kedaluwarsa|expired|tidak\s+aktif|mati/i.test(raw)) {
      status = 'KEDALUWARSA';
    }
    const expMatch = raw.match(/(\d{2}\/\d{4})/);
    const expiresAt = expMatch ? expMatch[1] : '-';
    return [{ type, status, expiresAt }];
  }

  function normalizeDriverLicenses(rawLicenses, driverId, fallbackText) {
    if (Array.isArray(rawLicenses) && rawLicenses.length > 0) {
      return rawLicenses
        .filter((l) => l && typeof l === 'object')
        .map((l) => ({
          type: String(l.type || 'SIM').trim(),
          status: String(l.status || 'BERLAKU').trim().toUpperCase(),
          expiresAt: String(l.expiresAt || '-').trim()
        }));
    }
    if (driverId && SEED_MULTI_LICENSES[driverId]) {
      return deepClone(SEED_MULTI_LICENSES[driverId]);
    }
    return parseLicensesFromText(fallbackText);
  }

  function getDriverLicenses(state, driverId, fallbackLicense) {
    const id = String(driverId || '').trim();
    const drivers = (state && Array.isArray(state.drivers)) ? state.drivers : [];
    const driver = id ? drivers.find((d) => d && d.driverId === id) : null;
    if (driver && Array.isArray(driver.licenses) && driver.licenses.length > 0) {
      return deepClone(driver.licenses);
    }
    if (id && SEED_MULTI_LICENSES[id]) {
      return deepClone(SEED_MULTI_LICENSES[id]);
    }
    let resolvedFallback = fallbackLicense;
    if (!resolvedFallback && id && state && Array.isArray(state.findings)) {
      const f = state.findings.find((item) => item && item.domain === 'driver' && item.driverId === id && item.driverLicense);
      if (f) resolvedFallback = f.driverLicense;
    }
    if (!resolvedFallback && driver && driver.dimensions && driver.dimensions.izin && driver.dimensions.izin.detail) {
      resolvedFallback = driver.dimensions.izin.detail;
    }
    return parseLicensesFromText(resolvedFallback);
  }

  function normalizeDriverDimensions(dims, f) {
    if (dims && typeof dims === 'object' && !Array.isArray(dims) && Object.keys(dims).length === 4) {
      return dims;
    }
    return {
      izin: { status: 'SESUAI', detail: (f && f.driverLicense) || 'SIM aktif tercatat' },
      jam: { status: 'NORMAL', detail: 'Jam kerja dalam batas HOS' },
      deklarasi: {
        status: (f && f.dataInsufficient) ? 'BELUM_TERKIRIM' : 'TERISI',
        detail: (f && f.dataInsufficient) ? 'Data deklarasi belum tersinkron' : 'Deklarasi kesiapan tercatat'
      },
      perilaku: { status: 'PEMANTAUAN', detail: (f && (f.cardTitle || f.title)) || 'Pemantauan operasional aktif' }
    };
  }

  function buildDriversRegistry(rawDrivers, findings) {
    const map = new Map();
    const findingLicenseByDriver = new Map();
    (Array.isArray(findings) ? findings : []).forEach((f) => {
      if (!f || f.domain !== 'driver' || !f.driverId || !f.driverLicense) return;
      if (!findingLicenseByDriver.has(f.driverId)) {
        findingLicenseByDriver.set(f.driverId, f.driverLicense);
      }
    });

    (Array.isArray(rawDrivers) ? rawDrivers : []).forEach((d) => {
      if (!d || !d.driverId || map.has(d.driverId)) return;
      const cloned = deepClone(d);
      cloned.driverReadiness = mapLegacyReadiness(cloned.driverReadiness || cloned.driverStatus);
      cloned.dimensions = normalizeDriverDimensions(cloned.dimensions, null);
      const fallbackText = cloned.driverLicense ||
        findingLicenseByDriver.get(cloned.driverId) ||
        (cloned.dimensions && cloned.dimensions.izin && cloned.dimensions.izin.detail) ||
        '';
      cloned.licenses = normalizeDriverLicenses(cloned.licenses, cloned.driverId, fallbackText);
      map.set(cloned.driverId, cloned);
    });

    (Array.isArray(findings) ? findings : []).forEach((f) => {
      if (!f || f.domain !== 'driver' || !f.driverId || map.has(f.driverId)) return;
      const dims = normalizeDriverDimensions(null, f);
      const fallbackText = f.driverLicense || (dims.izin && dims.izin.detail) || '';
      map.set(f.driverId, {
        driverId: f.driverId,
        name: f.driverName || f.driverId,
        fullName: f.driverName || f.driverId,
        unit: f.unit || 'Pool Operasional',
        driverReadiness: mapLegacyReadiness(f.driverReadiness),
        dimensions: dims,
        licenses: normalizeDriverLicenses(null, f.driverId, fallbackText)
      });
    });

    return Array.from(map.values());
  }

  function buildDriverQuickVerification(f, normalizedStatus) {
    const existing = f && f.quickVerification;
    if (existing && typeof existing === 'object' && ('verdict' in existing)) {
      const rawVerdict = existing.verdict ? String(existing.verdict).trim().toUpperCase() : null;
      const verdict = ['VALID', 'INVALID', 'INCONCLUSIVE', 'CONFORMING'].includes(rawVerdict) ? rawVerdict : null;
      return {
        ...existing,
        verdict,
        note: String(existing.note ?? ''),
        verifiedBy: String(existing.verifiedBy ?? ''),
        verifiedAt: String(existing.verifiedAt ?? '')
      };
    }
    if (normalizedStatus === 'CONFORMING') {
      return { verdict: 'CONFORMING', note: (f && f.auditorVerification && f.auditorVerification.note) || 'Uji petik lapangan terkonfirmasi sesuai.', verifiedBy: 'Auditor Operasional', verifiedAt: (f && f.detectedAt) || '' };
    }
    if (normalizedStatus === 'VALID') {
      return { verdict: 'VALID', note: (f && f.auditorVerification && f.auditorVerification.note) || '', verifiedBy: 'Auditor Operasional', verifiedAt: (f && f.detectedAt) || '' };
    }
    if (normalizedStatus === 'INVALID') {
      return { verdict: 'INVALID', note: 'Kondisi lapangan terkonfirmasi sesuai operasional, bukan pelanggaran.', verifiedBy: 'Auditor Operasional', verifiedAt: (f && f.detectedAt) || '' };
    }
    return { verdict: null, note: '', verifiedBy: '', verifiedAt: '' };
  }

  function normalizeFinding(raw) {
    const f = raw || {};
    const status = normalizeDriverStatus(f.status);
    return {
      ...f,
      domain: 'driver',
      sourceType: f.sourceType || 'SYSTEM',
      status,
      dataInsufficient: Boolean(f.dataInsufficient || f.id === 'DA-2026-011' || f.id === 'DA-011'),
      quickVerification: buildDriverQuickVerification(f, status)
    };
  }

  function dedupeFindings(findings) {
    const map = new Map();
    (findings || []).forEach((f) => {
      if (f && f.id && !map.has(f.id)) map.set(f.id, f);
    });
    return Array.from(map.values());
  }

  function createSeedState() {
    const trips = buildSeedTrips();
    const tripsById = Object.fromEntries(trips.map((t) => [t.tripId, t]));
    const findings = buildDriverFindings(tripsById).map(normalizeFinding);
    const drivers = buildDriversRegistry(SEED_DATA.drivers, findings);
    const driverScopes = buildDefaultDriverScopes();
    const auditorSidebarPrefs = buildDefaultSidebarPrefs(driverScopes);
    return {
      version: 2,
      meta: deepClone(SEED_DATA.meta || {
        tenantName: 'PT Nusantara Mobility Dinas',
        demoDate: '2026-12-03',
        auditorProfile: { fullName: 'Rendra Pratama', name: 'Auditor Internal', role: 'Lead Fleet Auditor', email: 'auditor@nexa.id', initials: 'AU' }
      }),
      drivers,
      driverScopes,
      auditorSidebarPrefs,
      activity_log: [],
      trips,
      findings
    };
  }

  function loadState(options) {
    const opts = options || {};
    const storage = getStorage(opts.storage);
    const seed = createSeedState();
    if (!storage && opts.readOnly) throw new Error('Penyimpanan audit tidak tersedia.');
    if (!storage) return seed;

    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        if (!opts.readOnly) storage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.findings)) {
        if (opts.readOnly) throw new Error('Daftar temuan driver tidak valid.');
        storage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }

      const savedById = new Map(
        parsed.findings
          .filter((f) => f && f.id && f.id !== 'DA-2026-012')
          .map((f) => [f.id, f])
      );
      const mergedSeedFindings = seed.findings.map((sf) => {
        const saved = savedById.get(sf.id);
        if (!saved) return normalizeFinding(sf);
        return normalizeFinding({
          ...saved,
          cardTitle: sf.cardTitle,
          tripId: sf.tripId,
          tripLabel: sf.tripLabel,
          observations: Array.isArray(saved.observations) ? saved.observations : sf.observations,
          dataInsufficient: Boolean(sf.dataInsufficient || saved.dataInsufficient),
          evidenceAvailable: sf.evidenceAvailable,
          evidenceMissing: sf.evidenceMissing
        });
      });

      const seedIds = new Set(seed.findings.map((f) => f.id));
      const userCreatedFindings = [];
      parsed.findings.forEach((pf) => {
        if (pf && pf.id && pf.id !== 'DA-2026-012' && !seedIds.has(pf.id)) {
          userCreatedFindings.push(normalizeFinding(pf));
        }
      });
      const finalFindings = [...userCreatedFindings, ...mergedSeedFindings];

      const drivers = buildDriversRegistry(
        Array.isArray(parsed.drivers) && parsed.drivers.length ? [...parsed.drivers, ...seed.drivers] : seed.drivers,
        finalFindings
      );

      const { driverScopes, auditorSidebarPrefs } = mergeDriverScopesAndPrefs(
        parsed.driverScopes,
        parsed.auditorSidebarPrefs
      );

      return {
        ...seed,
        drivers,
        driverScopes,
        auditorSidebarPrefs,
        activity_log: Array.isArray(parsed.activity_log) ? parsed.activity_log : [],
        trips: Array.isArray(parsed.trips) && parsed.trips.length ? parsed.trips : seed.trips,
        findings: finalFindings
      };
    } catch (error) {
      if (opts.readOnly) throw error;
      return seed;
    }
  }

  function saveState(state, options) {
    const storage = getStorage(options && options.storage);
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function resetState(options) {
    const opts = options || {};
    const storage = getStorage(opts.storage);
    const seed = createSeedState();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(seed));
      } catch (_) {}
    }
    return seed;
  }

  function getDriverScopes(state, opts) {
    const options = opts || {};
    const includeArchived = Boolean(options.includeArchived);
    const visibleOnly = Boolean(options.visibleOnly);
    const { driverScopes, auditorSidebarPrefs } = ensureDriverScopesState(state);
    const order = Array.isArray(auditorSidebarPrefs.order) ? auditorSidebarPrefs.order : [];
    const hiddenSet = new Set(Array.isArray(auditorSidebarPrefs.hiddenKeys) ? auditorSidebarPrefs.hiddenKeys : []);

    const orderIndex = new Map();
    order.forEach((k, idx) => orderIndex.set(k, idx));

    const ordered = [...driverScopes].sort((a, b) => {
      const ia = orderIndex.has(a.key) ? orderIndex.get(a.key) : Number.MAX_SAFE_INTEGER;
      const ib = orderIndex.has(b.key) ? orderIndex.get(b.key) : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });

    return ordered
      .filter((s) => {
        if (!includeArchived && s.archived) return false;
        if (visibleOnly && (s.archived || hiddenSet.has(s.key))) return false;
        return true;
      })
      .map((s) => ({
        ...s,
        ruleConfig: s.ruleConfig ? { ...s.ruleConfig } : null
      }));
  }

  function getVisibleDriverScopes(state) {
    return getDriverScopes(state, { includeArchived: false, visibleOnly: true });
  }

  function nextAvailableScopeCode(driverScopes) {
    const used = new Set((driverScopes || []).map((s) => String(s.code || '').toUpperCase()));
    for (let code = 71; code <= 90; code += 1) {
      const ch = String.fromCharCode(code);
      if (!used.has(ch)) return ch;
    }
    let idx = 1;
    while (used.has(`S${idx}`)) idx += 1;
    return `S${idx}`;
  }

  function createDriverScope(state, payload, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    ensureDriverScopesState(state);
    const p = payload || {};
    const label = String(p.label || '').trim();
    if (label.length < 3) {
      return { ok: false, error: 'Nama lingkup audit wajib diisi minimal 3 karakter.' };
    }

    const shortLabel = String(p.shortLabel || '').trim();
    const sourceMode = String(p.sourceMode || 'MANUAL').trim().toUpperCase() === 'SYSTEM_RULE' ? 'SYSTEM_RULE' : 'MANUAL';
    const focus = String(p.focus || '').trim();
    const ruleConfig = normalizeRuleConfig(p.ruleConfig, sourceMode);

    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'lingkup';
    const existingKeys = new Set(state.driverScopes.map((s) => s.key));
    let key = `custom_${slug}`;
    let suffix = 2;
    while (existingKeys.has(key)) {
      key = `custom_${slug}_${suffix}`;
      suffix += 1;
    }

    const code = nextAvailableScopeCode(state.driverScopes);
    const newScope = {
      key,
      code,
      label,
      shortLabel,
      icon: sourceMode === 'SYSTEM_RULE' ? 'sliders-horizontal' : 'clipboard-list',
      color: sourceMode === 'SYSTEM_RULE' ? '#2563eb' : '#0d9488',
      builtIn: false,
      sourceMode,
      ruleConfig,
      focus,
      archived: false
    };

    state.driverScopes.push(newScope);
    if (!state.auditorSidebarPrefs.order.includes(key)) {
      state.auditorSidebarPrefs.order.push(key);
    }

    if (!Array.isArray(state.activity_log)) state.activity_log = [];
    const actor = (state.meta && state.meta.auditorProfile && state.meta.auditorProfile.fullName) || 'Rendra Pratama';
    state.activity_log.push({ at: nowWIB(), actor, action: 'CREATE_DRIVER_SCOPE', scopeKey: key, code, label, sourceMode });

    saveState(state, options);
    return { ok: true, scope: { ...newScope, ruleConfig: newScope.ruleConfig ? { ...newScope.ruleConfig } : null } };
  }

  function updateDriverScope(state, key, patch, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    ensureDriverScopesState(state);
    const scope = state.driverScopes.find((s) => s.key === key);
    if (!scope) {
      return { ok: false, error: `Lingkup audit ${key} tidak ditemukan.` };
    }

    const p = patch || {};
    if (scope.builtIn) {
      if (p.shortLabel !== undefined) scope.shortLabel = String(p.shortLabel || '').trim() || scope.label;
      if (p.focus !== undefined) scope.focus = String(p.focus || '').trim();
      if (p.ruleConfig !== undefined) scope.ruleConfig = normalizeRuleConfig(p.ruleConfig, 'SYSTEM_RULE');
    } else {
      if (p.label !== undefined) {
        const nextLabel = String(p.label || '').trim();
        if (nextLabel.length < 3) {
          return { ok: false, error: 'Nama lingkup audit wajib diisi minimal 3 karakter.' };
        }
        scope.label = nextLabel;
      }
      if (p.shortLabel !== undefined) scope.shortLabel = String(p.shortLabel || '').trim();
      if (p.sourceMode !== undefined) {
        scope.sourceMode = String(p.sourceMode || '').trim().toUpperCase() === 'SYSTEM_RULE' ? 'SYSTEM_RULE' : 'MANUAL';
        scope.icon = scope.sourceMode === 'SYSTEM_RULE' ? 'sliders-horizontal' : 'clipboard-list';
        scope.color = scope.sourceMode === 'SYSTEM_RULE' ? '#2563eb' : '#0d9488';
      }
      if (p.ruleConfig !== undefined || p.sourceMode !== undefined) {
        scope.ruleConfig = normalizeRuleConfig(p.ruleConfig !== undefined ? p.ruleConfig : scope.ruleConfig, scope.sourceMode);
      }
      if (p.focus !== undefined) scope.focus = String(p.focus || '').trim();
    }

    saveState(state, options);
    return { ok: true, scope: { ...scope, ruleConfig: scope.ruleConfig ? { ...scope.ruleConfig } : null } };
  }

  function archiveDriverScope(state, key, archived, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    ensureDriverScopesState(state);
    const scope = state.driverScopes.find((s) => s.key === key);
    if (!scope) {
      return { ok: false, error: `Lingkup audit ${key} tidak ditemukan.` };
    }
    if (scope.builtIn) {
      return { ok: false, error: 'Lingkup bawaan (A–F) tidak dapat diarsipkan.' };
    }

    scope.archived = Boolean(archived);
    if (!scope.archived && !state.auditorSidebarPrefs.order.includes(scope.key)) {
      state.auditorSidebarPrefs.order.push(scope.key);
    }

    saveState(state, options);
    return { ok: true, scope: { ...scope, ruleConfig: scope.ruleConfig ? { ...scope.ruleConfig } : null } };
  }

  function updateAuditorSidebarPrefs(state, payload, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    ensureDriverScopesState(state);
    const p = payload || {};
    const validKeys = new Set(state.driverScopes.map((s) => s.key));

    const orderSeen = new Set();
    const nextOrder = [];
    const inputOrder = Array.isArray(p.order) ? p.order : state.auditorSidebarPrefs.order;
    inputOrder.forEach((k) => {
      if (typeof k === 'string' && validKeys.has(k) && !orderSeen.has(k)) {
        orderSeen.add(k);
        nextOrder.push(k);
      }
    });
    state.driverScopes.forEach((s) => {
      if (!orderSeen.has(s.key)) {
        orderSeen.add(s.key);
        nextOrder.push(s.key);
      }
    });

    const hiddenSeen = new Set();
    const nextHidden = [];
    const inputHidden = Array.isArray(p.hiddenKeys) ? p.hiddenKeys : state.auditorSidebarPrefs.hiddenKeys;
    inputHidden.forEach((k) => {
      if (typeof k === 'string' && validKeys.has(k) && !hiddenSeen.has(k)) {
        hiddenSeen.add(k);
        nextHidden.push(k);
      }
    });

    state.auditorSidebarPrefs = { order: nextOrder, hiddenKeys: nextHidden };
    saveState(state, options);
    return { ok: true, prefs: { order: [...nextOrder], hiddenKeys: [...nextHidden] } };
  }

  function verifyDriverFinding(state, findingId, payload, options) {
    const f = (state && Array.isArray(state.findings))
      ? state.findings.find((x) => x && x.id === findingId && x.domain === 'driver')
      : null;
    if (!f) {
      return { ok: false, error: `Temuan driver ${findingId} tidak ditemukan.` };
    }

    const p = payload || {};
    const verdict = String(p.verdict || '').trim().toUpperCase();
    if (!['VALID', 'INVALID', 'INCONCLUSIVE'].includes(verdict)) {
      return { ok: false, error: 'Pilih keputusan audit.' };
    }

    const trimmedNote = String(p.note || '').trim();
    if (trimmedNote.length < 5) {
      return {
        ok: false,
        error: 'Tulis alasan keputusan minimal 5 karakter.'
      };
    }

    const nowLabel = nowWIB();
    const actor = String(
      p.actor || (state && state.meta && state.meta.auditorProfile && state.meta.auditorProfile.fullName) || 'Auditor Operasional'
    ).trim() || 'Auditor Operasional';
    const prevStatus = f.status;

    f.status = verdict;
    f.quickVerification = {
      verdict,
      note: trimmedNote,
      verifiedBy: actor,
      verifiedAt: nowLabel,
      updatedAtIso: new Date().toISOString()
    };
    f.auditorVerification = {
      verified: true,
      verifiedBy: actor,
      verifiedAt: nowLabel,
      note: trimmedNote
    };
    if (!Array.isArray(f.history)) f.history = [];
    f.history.push({
      at: nowLabel,
      actor,
      fromStatus: prevStatus,
      toStatus: verdict,
      note: DRIVER_STATUS_META[verdict].label + ' · ' + trimmedNote,
      reason: trimmedNote
    });

    if (!options?.deferSave) saveState(state, options);
    return { ok: true, finding: f };
  }

  function createDriverFieldAudit(state, payload, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    if (!Array.isArray(state.findings)) state.findings = [];

    const p = payload || {};
    const driverId = String(p.driverId || '').trim();
    if (!driverId) {
      return { ok: false, error: 'Driver wajib dipilih untuk uji petik lapangan.' };
    }

    const categoryKey = String(p.categoryKey || '').trim();
    const scopeObj = getDriverScopes(state, { includeArchived: false }).find((s) => s.key === categoryKey);
    if (!scopeObj) {
      return { ok: false, error: 'Kategori uji petik driver tidak valid atau sudah diarsipkan.' };
    }

    const outcome = String(p.outcome || '').trim().toUpperCase();
    if (outcome !== 'MISMATCH' && outcome !== 'CONFORMING') {
      return { ok: false, error: 'Outcome uji petik harus MISMATCH atau CONFORMING.' };
    }

    const trimmedNote = String(p.note || '').trim();
    if (trimmedNote.length < 5) {
      return { ok: false, error: 'Catatan fakta lapangan wajib diisi minimal 5 karakter.' };
    }

    let maxSeq = 0;
    state.findings.forEach((f) => {
      if (!f || !f.id) return;
      const m = String(f.id).match(/^UP-DRV-2026-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    });
    const newId = `UP-DRV-2026-${String(maxSeq + 1).padStart(3, '0')}`;

    const driverRec = (Array.isArray(state.drivers) ? state.drivers : []).find((d) => d && d.driverId === driverId) || null;
    const existingFinding = state.findings.find((f) => f && f.domain === 'driver' && f.driverId === driverId) || null;
    const existingTrip = (Array.isArray(state.trips) ? state.trips : []).find((t) => t && t.driverId === driverId) || null;

    const driverName = String(
      p.driverName ||
      (driverRec && (driverRec.fullName || driverRec.name)) ||
      (existingFinding && existingFinding.driverName) ||
      (existingTrip && existingTrip.driverName) ||
      driverId
    ).trim();
    const unit = String(
      p.unit ||
      (driverRec && driverRec.unit) ||
      (existingFinding && existingFinding.unit) ||
      (existingTrip && existingTrip.unit) ||
      'Pool Operasional'
    ).trim();
    const managerName = String(
      p.managerName ||
      (existingFinding && existingFinding.managerName) ||
      (existingTrip && existingTrip.managerName) ||
      'Manager Operasional'
    ).trim();
    const driverReadiness = mapLegacyReadiness(
      p.driverReadiness ||
      (driverRec && driverRec.driverReadiness) ||
      (existingFinding && existingFinding.driverReadiness) ||
      'SIAP BERTUGAS'
    );
    const driverPhotoUrl = String(p.driverPhotoUrl || (existingFinding && existingFinding.driverPhotoUrl) || '').trim();
    const plate = String(p.plate || (existingFinding && existingFinding.plate) || (existingTrip && existingTrip.plate) || '-').trim();
    const vehicleModel = String(p.vehicleModel || (existingFinding && existingFinding.vehicleModel) || (existingTrip && existingTrip.vehicleModel) || 'Armada Dinas').trim();
    const vehicleType = String(p.vehicleType || (existingFinding && existingFinding.vehicleType) || (existingTrip && existingTrip.vehicleType) || 'Armada Dinas').trim();

    let driverLicense = String(p.driverLicense || (existingFinding && existingFinding.driverLicense) || '').trim();
    if (!driverLicense) {
      const licenses = getDriverLicenses(state, driverId);
      driverLicense = licenses.map((l) => (l.expiresAt && l.expiresAt !== '-' ? `${l.type} (${l.expiresAt})` : l.type)).join(', ') || 'SIM Aktif Terdaftar';
    }
    const driverInitials = driverName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'DR';

    const nowLabel = nowWIB();
    const nowDate = new Date();
    const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
    const defaultActor = (state.meta && state.meta.auditorProfile && state.meta.auditorProfile.fullName) || 'Rendra Pratama';
    const actor = String(p.actor || defaultActor).trim() || 'Rendra Pratama';
    const trimmedTitle = String(p.title || '').trim();
    const evidenceLabel = String(p.evidenceLabel || '').trim() || 'Catatan Inspeksi Lapangan Auditor';

    const isMismatch = outcome === 'MISMATCH';
    const status = isMismatch ? 'UNVERIFIED' : 'CONFORMING';
    const severity = p.rule?.severity || scopeObj.severity;
    const resolvedTitle = trimmedTitle || (
      isMismatch
        ? `Uji petik ${scopeObj.label} · Tidak sesuai`
        : `Uji petik ${scopeObj.label} · Sesuai`
    );

    const quickVerification = isMismatch
      ? { verdict: null, note: '', verifiedBy: '', verifiedAt: '', evidenceLabel }
      : { verdict: 'CONFORMING', note: trimmedNote, verifiedBy: actor, verifiedAt: nowLabel, evidenceLabel, managerNotified: false, managerName };

    const newFinding = {
      id: newId,
      domain: 'driver',
      sourceType: 'FIELD_AUDIT',
      fieldAuditOutcome: outcome,
      ruleSnapshot: p.rule ? `${p.rule.summary} (v${p.rule.version})` : null,
      categoryKey: scopeObj.key,
      categoryLabel: scopeObj.label,
      tripId: String(p.tripId || (existingTrip && existingTrip.tripId) || '').trim(),
      tripLabel: String(p.tripLabel || (existingTrip ? `${existingTrip.tripId} · ${existingTrip.routeSummary}` : unit)).trim(),
      detectedAt: nowLabel,
      detectedDate: todayIso,
      dataInsufficient: false,
      severity,
      status,
      driverId,
      driverName,
      driverPhotoUrl,
      driverInitials,
      driverLicense,
      driverReadiness,
      assignmentInfo: String(p.assignmentInfo || `Uji Petik Lapangan Auditor pada ${driverName} (${driverId}).`).trim(),
      plate,
      vehicleType,
      vehicleModel,
      unit,
      managerName,
      cardTitle: resolvedTitle,
      title: resolvedTitle,
      trigger: trimmedNote,
      signalSource: 'Uji Petik Lapangan Auditor',
      evidenceBoundary: 'Temuan dibuat langsung dari hasil uji petik lapangan Auditor.',
      timestamps: { inspectedAt: nowLabel, syncedAt: nowLabel, departedAt: (existingTrip && existingTrip.actualWindow) || nowLabel, unblockedAt: null },
      evidenceAvailable: [{ label: evidenceLabel, detail: trimmedNote, source: 'Uji Petik Lapangan', at: nowLabel }],
      evidenceMissing: [],
      owner: `${managerName} (Manager Ops)`,
      dueAt: isMismatch ? String(p.dueAt || nowLabel) : '—',
      linkedCaseId: null,
      quickVerification,
      auditorVerification: { verified: !isMismatch, verifiedBy: quickVerification.verifiedBy, verifiedAt: quickVerification.verifiedAt, note: quickVerification.note },
      history: [{
        at: nowLabel,
        actor,
        role: 'Auditor',
        action: isMismatch ? 'Uji Petik Lapangan (Ketidaksesuaian)' : 'Uji Petik Lapangan (Sesuai)',
        fromStatus: null,
        toStatus: status,
        note: trimmedNote,
        reason: trimmedNote
      }]
    };

    state.findings.unshift(newFinding);
    if (!Array.isArray(state.activity_log)) state.activity_log = [];
    state.activity_log.push({ at: nowLabel, actor, action: 'CREATE_DRIVER_FIELD_AUDIT', findingId: newId, driverId, categoryKey: scopeObj.key, outcome, status, note: trimmedNote });

    if (!saveState(state, options)) {
      state.findings.shift();
      state.activity_log.pop();
      return { ok: false, error: 'Uji petik belum tersimpan. Periksa penyimpanan browser.' };
    }
    return { ok: true, finding: newFinding };
  }

  function simulateSystemRuleSignal(state, payload, options) {
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'State audit tidak valid.' };
    }
    ensureDriverScopesState(state);
    if (!Array.isArray(state.findings)) state.findings = [];

    const p = payload || {};
    const scopeKey = String(p.scopeKey || '').trim();
    const scope = getDriverScopes(state, { includeArchived: false }).find((s) => s.key === scopeKey);
    if (!scope) {
      return { ok: false, error: 'Lingkup audit tidak ditemukan atau sudah diarsipkan.' };
    }
    if (scope.sourceMode !== 'SYSTEM_RULE') {
      return { ok: false, error: 'Simulasi sinyal hanya berlaku untuk lingkup Parameter Sistem.' };
    }

    const driversList = Array.isArray(state.drivers) ? state.drivers : [];
    const requestedDriverId = String(p.driverId || '').trim();
    const driverRec = (requestedDriverId
      ? driversList.find((d) => d && d.driverId === requestedDriverId)
      : driversList[0]) || null;
    const driverId = (driverRec && driverRec.driverId) || requestedDriverId || 'DRV-027';
    const existingFinding = state.findings.find((f) => f && f.domain === 'driver' && f.driverId === driverId) || null;
    const existingTrip = (Array.isArray(state.trips) ? state.trips : []).find((t) => t && t.driverId === driverId) || null;

    const driverName = (driverRec && (driverRec.fullName || driverRec.name)) ||
      (existingFinding && existingFinding.driverName) ||
      (existingTrip && existingTrip.driverName) ||
      driverId;
    const unit = (driverRec && driverRec.unit) ||
      (existingFinding && existingFinding.unit) ||
      (existingTrip && existingTrip.unit) ||
      'Pool Operasional';
    const managerName = (existingFinding && existingFinding.managerName) ||
      (existingTrip && existingTrip.managerName) ||
      'Manager Operasional';

    let maxSeq = 0;
    state.findings.forEach((f) => {
      if (!f || !f.id) return;
      const m = String(f.id).match(/^SIM-DRV-2026-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    });
    const newId = `SIM-DRV-2026-${String(maxSeq + 1).padStart(3, '0')}`;

    const rc = normalizeRuleConfig(scope.ruleConfig, 'SYSTEM_RULE');
    const metricDef = getSystemMetricDef(rc.metric);
    const sampleVal = rc.operator.startsWith('<')
      ? Math.max(0, Number((rc.threshold - 5).toFixed(1)))
      : Number((rc.threshold + 12).toFixed(1));

    const nowLabel = nowWIB();
    const nowDate = new Date();
    const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
    const driverInitials = driverName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'DR';
    const plate = (existingFinding && existingFinding.plate) || (existingTrip && existingTrip.plate) || 'B 1602 NXA';
    const vehicleType = (existingFinding && existingFinding.vehicleType) || (existingTrip && existingTrip.vehicleType) || 'MPV';
    const vehicleModel = (existingFinding && existingFinding.vehicleModel) || (existingTrip && existingTrip.vehicleModel) || 'Armada Dinas';

    const ruleSummary = `${metricDef.label} ${sampleVal} ${rc.unit} (ambang ${rc.operator} ${rc.threshold} ${rc.unit})`;
    const title = `${metricDef.label} : ${sampleVal} ${rc.unit} · batas ${rc.operator} ${rc.threshold} ${rc.unit}`;

    const newFinding = {
      id: newId,
      domain: 'driver',
      sourceType: 'SYSTEM',
      categoryKey: scope.key,
      categoryLabel: scope.label,
      tripId: (existingTrip && existingTrip.tripId) || '',
      tripLabel: existingTrip ? `${existingTrip.tripId} · ${existingTrip.routeSummary}` : unit,
      detectedAt: nowLabel,
      detectedDate: todayIso,
      dataInsufficient: false,
      severity: scope.severity || 'HIGH',
      status: 'UNVERIFIED',
      driverId,
      driverName,
      driverPhotoUrl: (existingFinding && existingFinding.driverPhotoUrl) || '',
      driverInitials,
      driverLicense: (existingFinding && existingFinding.driverLicense) || 'SIM Aktif Terdaftar',
      driverReadiness: mapLegacyReadiness((driverRec && driverRec.driverReadiness) || 'SIAP BERTUGAS'),
      assignmentInfo: `Sinyal otomatis (${scope.label}) untuk ${driverName} (${driverId}).`,
      plate,
      vehicleType,
      vehicleModel,
      unit,
      managerName,
      cardTitle: title,
      title,
      trigger: `Rule Engine mendeteksi ${ruleSummary}.`,
      signalSource: 'Simulasi Rule Engine Telemetri',
      evidenceBoundary: 'Sinyal simulasi parameter sistem; memerlukan verifikasi lapangan Auditor.',
      timestamps: { inspectedAt: nowLabel, syncedAt: nowLabel, departedAt: (existingTrip && existingTrip.actualWindow) || nowLabel, unblockedAt: null },
      evidenceAvailable: [{ label: metricDef.label, detail: `${sampleVal} ${rc.unit} (ambang: ${rc.operator} ${rc.threshold} ${rc.unit})`, source: 'Simulasi Rule Engine', at: nowLabel }],
      evidenceMissing: ['Verifikasi konteks operasional oleh Auditor / Manager Operasional.'],
      observations: [{ at: nowLabel, source: 'Simulasi', values: { [rc.metric]: sampleVal } }],
      owner: `${managerName} (Manager Ops)`,
      dueAt: '03 Des 2026, 17:00 WIB',
      linkedCaseId: null,
      quickVerification: { verdict: null, note: '', verifiedBy: '', verifiedAt: '' },
      auditorVerification: { verified: false, verifiedBy: null, verifiedAt: null, note: null },
      history: [{ at: nowLabel, actor: 'Rule Engine (Simulasi)', role: 'Sistem', action: 'Sinyal Terdeteksi', fromStatus: null, toStatus: 'UNVERIFIED', reason: title }]
    };

    state.findings.unshift(newFinding);
    if (!Array.isArray(state.activity_log)) state.activity_log = [];
    state.activity_log.push({ at: nowLabel, actor: 'Rule Engine (Simulasi)', action: 'SIMULATE_SYSTEM_RULE_SIGNAL', findingId: newId, scopeKey: scope.key, driverId });

    saveState(state, options);
    return { ok: true, finding: newFinding };
  }

  function getSummary(state) {
    const unique = dedupeFindings((state && state.findings) || []).filter((f) => f && f.domain === 'driver');
    const unverified = unique.filter((f) => normalizeDriverStatus(f.status) === 'UNVERIFIED').length;
    const valid = unique.filter((f) => normalizeDriverStatus(f.status) === 'VALID').length;
    const invalid = unique.filter((f) => normalizeDriverStatus(f.status) === 'INVALID').length;
    const conforming = unique.filter((f) => normalizeDriverStatus(f.status) === 'CONFORMING').length;
    return {
      totalFindings: unique.length,
      inconclusive: unique.filter(f => normalizeDriverStatus(f.status) === 'INCONCLUSIVE').length,
      unverified,
      valid,
      invalid,
      conforming,
      driverTotal: unique.length,
      driverOpen: unverified,
      driverValid: valid,
      driverInvalid: invalid,
      driverConforming: conforming
    };
  }

  return {
    STORAGE_KEY,
    DRIVER_STATUS_META,
    SEVERITY_META,
    DRIVER_SYSTEM_METRICS,
    IOT_PARAMETERS,
    formatParameters,
    METRIC_SOURCE_META,
    DRIVER_SCOPES,
    SEED_MULTI_LICENSES,
    loadState,
    saveState,
    resetState,
    normalizeDriverStatus,
    queueState,
    getDriverLicenses,
    getDriverScopes,
    getVisibleDriverScopes,
    createDriverScope,
    updateDriverScope,
    archiveDriverScope,
    updateAuditorSidebarPrefs,
    verifyDriverFinding,
    createDriverFieldAudit,
    simulateSystemRuleSignal,
    getSummary,
    dedupeFindings
  };
});

/* ============================================================================
 * Tata Kelola Audit Driver — cabang, cakupan auditor, aturan per cabang,
 * tenggat (SLA), tindak lanjut Manager, buka ulang, cek ulang SPI, uji petik acak.
 * Exposes: window.NEXA_DRIVER_AUDIT_GOV
 * ============================================================================ */
(function (root) {
  'use strict';

  const GOV_KEY = 'nexa_polosan_audit_driver_gov_v2';
  /* Waktu demo prototipe (jam WIB dikodekan sebagai UTC, sama seperti parseTimestamp di app). */
  const DEMO_NOW = Date.UTC(2026, 11, 3, 9, 0);
  const DEMO_NOW_LABEL = '03 Des 2026, 09:00 WIB';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const MONTH_MAP = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
  const HOUR = 3600 * 1000;
  const DAY = 24 * HOUR;

  /* Struktur organisasi: Pusat → Cabang → Pool */
  const ORG = {
    name: 'Kantor Pusat',
    branches: [
      { code: 'JKT', name: 'Cabang Jakarta', manager: 'Siti Rahmawati', pools: ['Pool Kantor Pusat', 'Pool Pusat — Jakarta Selatan', 'Pool Direksi — Sudirman', 'Pool Transportasi VIP', 'Pool Selatan'] },
      { code: 'BKS', name: 'Cabang Bekasi', manager: 'Hendra Gunawan', pools: ['Pool Operasional — Bekasi', 'Pool Bus Antar-Jemput', 'Pool Timur'] },
      { code: 'TGR', name: 'Cabang Tangerang', manager: 'Doni Saputra', pools: ['Pool Proyek — Tangerang'] },
      { code: 'DPK', name: 'Cabang Depok', manager: 'Rina Kusuma', pools: ['Pool Layanan — Depok'] }
    ]
  };
  /* Fitur cabang dimatikan sementara: semua driver diaudit dari satu cakupan, aturan tanpa penyesuaian cabang. */
  const BRANCH_ENABLED = false;
  const UNMAPPED = { code: 'LAIN', name: 'Belum Dipetakan', manager: 'Manager Operasional', pools: [] };

  const PERSONAS = [
    { id: 'AUD-001', name: 'Rendra Pratama', title: 'Auditor SPI Pusat', level: 'SPI', branch: null, cross: [] },
    { id: 'AUD-002', name: 'Anita Rahmawati', title: 'Auditor Cabang Bekasi', level: 'CABANG', branch: 'BKS', cross: [{ branch: 'DPK', label: 'Uji silang Des 2026' }] },
    { id: 'AUD-003', name: 'Maya Safitri', title: 'Auditor Cabang Tangerang', level: 'CABANG', branch: 'TGR', cross: [] }
  ];

  /* Aturan kritis dikunci pusat, cabang tidak boleh menyesuaikan. */
  const LOCKED_SCOPES = {
    sim_compliance: 'Kepatuhan SIM adalah kewajiban hukum',
    assignment_change: 'Batas jam mengemudi (HOS) adalah aturan keselamatan',
    driver_absence: 'Fit-to-drive & kesiapan adalah aturan keselamatan'
  };

  const SLA_RULES = {
    CRITICAL: { label: '4 jam', hours: 4 },
    HIGH: { label: '1 hari kerja', workDays: 1 },
    MEDIUM: { label: '3 hari kerja', workDays: 3 },
    LOW: { label: '3 hari kerja', workDays: 3 }
  };

  const FOLLOWUP_DAYS = 7;
  const CLARIFY_HOURS = 24;
  const RECURRING_DAYS = 30;
  const SAMPLE_RATE = 0.1;

  /* Data contoh tata kelola */
  const SEED_FOLLOWUPS = {
    'DA-2026-005': { stage: 'WITH_MANAGER', sentAt: '02 Des 2026, 10:30 WIB' },
    'DA-2026-010': {
      stage: 'AWAITING_CLOSURE', sentAt: '01 Des 2026, 15:00 WIB',
      managerReport: { note: 'Agus diberi teguran tertulis dan jadwal shift pagi diubah agar tidak bentrok dengan antar-jemput anak.', evidence: 'BA-Pembinaan-AGS-0212.pdf', at: '02 Des 2026, 16:10 WIB' }
    },
    'DA-2026-015': { stage: 'CLOSED', sentAt: '18 Sep 2026, 12:00 WIB', managerReport: { note: 'Pembinaan keselamatan berkendara.', evidence: 'BA-Pembinaan-BMB-0919.pdf', at: '20 Sep 2026, 09:00 WIB' }, closedAt: '22 Sep 2026, 10:00 WIB', closedBy: 'Maya Safitri' },
    'DA-2026-016': { stage: 'CLOSED', sentAt: '24 Okt 2026, 18:00 WIB', managerReport: { note: 'Teguran tertulis ke-1.', evidence: 'SP-BMB-1025.pdf', at: '26 Okt 2026, 09:00 WIB' }, closedAt: '27 Okt 2026, 11:00 WIB', closedBy: 'Maya Safitri' },
    'DA-2026-017': { stage: 'CLOSED', sentAt: '14 Sep 2026, 10:00 WIB', managerReport: { note: 'Konseling kehadiran.', evidence: 'BA-Konseling-AGS-0915.pdf', at: '16 Sep 2026, 13:00 WIB' }, closedAt: '17 Sep 2026, 09:00 WIB', closedBy: 'Anita Rahmawati' },
    'DA-2026-018': { stage: 'CLOSED', sentAt: '29 Okt 2026, 09:00 WIB', managerReport: { note: 'Shift disesuaikan.', evidence: 'Jadwal-Shift-Nov.pdf', at: '31 Okt 2026, 14:00 WIB' }, closedAt: '01 Nov 2026, 10:00 WIB', closedBy: 'Anita Rahmawati' }
  };

  const SEED_CLARIFICATIONS = {
    'DA-2026-001': { text: 'Saya menunggu pejabat proyek selesai rapat di lokasi. Mesin menyala karena AC untuk dokumen dan laptop di kabin. Ada surat tugas tunggu dari Kasubag.', attachment: 'Surat-Tugas-Tunggu-0112.jpg', at: '01 Des 2026, 19:40 WIB' },
    'DA-2026-008': { text: 'Tujuan dipindah mendadak oleh penumpang ke kantor cabang pembantu, sudah lapor via telepon ke Manager.', attachment: '', at: '02 Des 2026, 08:05 WIB' }
  };

  const SEED_DECIDERS = {
    'DA-2026-003': { id: 'AUD-003', name: 'Maya Safitri', level: 'CABANG', attachment: 'Izin-Tunggu-Proyek-2811.pdf' },
    'DA-2026-009': { id: 'AUD-002', name: 'Anita Rahmawati', level: 'CABANG', attachment: 'SPJ-Revisi-Tujuan-2911.pdf' }
  };

  /* ── util waktu ─────────────────────────────────────────────────────────── */
  const pad = (n) => String(n).padStart(2, '0');

  function parseWib(text) {
    const raw = String(text || '').trim();
    const m = raw.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:,\s*(\d{1,2}):(\d{2}))?/);
    if (m) {
      const idx = MONTH_MAP[m[2].toLowerCase()];
      if (idx !== undefined) return Date.UTC(Number(m[3]), idx, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0));
    }
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return 0;
  }

  function fmtWib(ms, withTime) {
    if (!ms) return '—';
    const d = new Date(ms);
    const base = `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    return withTime === false ? base : `${base}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} WIB`;
  }

  function isoDay(ms) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }

  /* Waktu "sekarang" prototipe: waktu demo, kecuali temuan dibuat setelahnya. */
  function realNowWib() { return Date.now() + 7 * HOUR; }
  function nowLabel() { return fmtWib(realNowWib()); }

  function addWorkDays(ms, days) {
    let t = ms;
    let left = days;
    while (left > 0) {
      t += DAY;
      const dow = new Date(t).getUTCDay();
      if (dow !== 0 && dow !== 6) left -= 1;
    }
    return t;
  }

  function detectedMs(f) {
    if (!f) return 0;
    return parseWib(f.detectedAt) || parseWib(f.detectedDate);
  }

  function referenceNow(f) {
    const d = detectedMs(f);
    return d > DEMO_NOW ? Math.max(d, realNowWib()) : DEMO_NOW;
  }

  /* ── state tata kelola (localStorage terpisah dari store utama) ─────────── */
  function getStorage() {
    try { return root.localStorage || null; } catch (_) { return null; }
  }

  function loadGov() {
    const storage = getStorage();
    let gov = null;
    if (storage) {
      try { gov = JSON.parse(storage.getItem(GOV_KEY) || 'null'); } catch (_) { gov = null; }
    }
    if (!gov || typeof gov !== 'object') gov = {};
    gov.personaId = gov.personaId || 'AUD-001';
    gov.ruleVersions = Array.isArray(gov.ruleVersions) ? gov.ruleVersions : [];
    gov.ruleRequests = Array.isArray(gov.ruleRequests) ? gov.ruleRequests : [];
    gov.samplingPlans = gov.samplingPlans && typeof gov.samplingPlans === 'object' ? gov.samplingPlans : {};
    gov.accessLog = Array.isArray(gov.accessLog) ? gov.accessLog : [];
    return gov;
  }

  let gov = loadGov();

  function saveGov() {
    const storage = getStorage();
    if (!storage) return;
    try { storage.setItem(GOV_KEY, JSON.stringify(gov)); } catch (_) {}
  }

  function resetGov() {
    const storage = getStorage();
    if (storage) { try { storage.removeItem(GOV_KEY); } catch (_) {} }
    gov = loadGov();
  }

  /* ── organisasi & persona ───────────────────────────────────────────────── */
  function getBranches() { return ORG.branches.slice(); }
  function getBranch(code) { return ORG.branches.find((b) => b.code === code) || UNMAPPED; }
  function branchOfUnit(unit) {
    const u = String(unit || '').trim();
    return ORG.branches.find((b) => b.pools.includes(u)) || UNMAPPED;
  }
  function branchOfFinding(f) { return branchOfUnit(f && f.unit); }

  function getPersonas() { return BRANCH_ENABLED ? PERSONAS.slice() : PERSONAS.filter((p) => p.level === 'SPI'); }
  function getPersona() { return getPersonas().find((p) => p.id === gov.personaId) || PERSONAS[0]; }
  function setPersona(id) {
    if (!PERSONAS.some((p) => p.id === id)) return;
    gov.personaId = id;
    saveGov();
  }
  function isSpi() { return getPersona().level === 'SPI'; }

  /* Kode cabang yang boleh dilihat persona aktif (null = semua). */
  function allowedBranchCodes(persona) {
    const p = persona || getPersona();
    if (p.level === 'SPI') return null;
    return [p.branch, ...(p.cross || []).map((c) => c.branch)];
  }

  function inScope(unitOrFinding, persona) {
    const allowed = allowedBranchCodes(persona);
    if (!allowed) return true;
    const unit = typeof unitOrFinding === 'string' ? unitOrFinding : (unitOrFinding && unitOrFinding.unit);
    return allowed.includes(branchOfUnit(unit).code);
  }

  function scopeLabel(persona) {
    const p = persona || getPersona();
    if (p.level === 'SPI') return BRANCH_ENABLED ? 'Semua cabang' : 'Semua driver';
    const own = getBranch(p.branch).name;
    const cross = (p.cross || []).map((c) => `${getBranch(c.branch).name} (${c.label})`);
    return cross.length ? `${own} + ${cross.join(', ')}` : own;
  }

  /* ── aturan per cabang (versi + tanggal berlaku) ────────────────────────── */
  function isLocked(scopeKey) { return Object.prototype.hasOwnProperty.call(LOCKED_SCOPES, scopeKey); }
  function lockReason(scopeKey) { return LOCKED_SCOPES[scopeKey] || ''; }

  function ensureRuleBaselines(scopes) {
    let changed = false;
    (scopes || []).forEach((s) => {
      if (!s || s.sourceMode !== 'SYSTEM_RULE' || !s.ruleConfig) return;
      const has = gov.ruleVersions.some((v) => v.scopeKey === s.key && !v.branch);
      if (has) return;
      gov.ruleVersions.push({
        id: `RV-${s.key}-PUSAT-1`, scopeKey: s.key, branch: null, version: 1,
        metric: s.ruleConfig.metric, operator: s.ruleConfig.operator, threshold: s.ruleConfig.threshold, unit: s.ruleConfig.unit || '',
        effectiveFrom: '2026-01-01', reason: 'Aturan dasar pusat', proposedBy: 'SPI Pusat', approvedBy: 'Rendra Pratama', approvedAt: '01 Jan 2026, 08:00 WIB'
      });
      changed = true;
    });
    if (!gov.seededRules) {
      const idle = gov.ruleVersions.find((v) => v.scopeKey === 'unusual_idle' && !v.branch);
      if (idle) {
        gov.ruleVersions.push({
          id: 'RV-unusual_idle-BKS-1', scopeKey: 'unusual_idle', branch: 'BKS', version: 1,
          metric: idle.metric, operator: idle.operator, threshold: 60, unit: idle.unit,
          effectiveFrom: '2026-11-25', reason: 'Banyak penugasan tunggu tamu di area proyek tol Bekasi; idle 45–60 menit masih wajar.',
          proposedBy: 'Anita Rahmawati', approvedBy: 'Rendra Pratama', approvedAt: '24 Nov 2026, 14:00 WIB'
        });
      }
      const speed = gov.ruleVersions.find((v) => v.scopeKey === 'speeding' && !v.branch);
      if (speed) {
        gov.ruleRequests.push({
          id: 'RQ-2026-001', scopeKey: 'speeding', branch: 'TGR', metric: speed.metric, operator: speed.operator,
          fromThreshold: speed.threshold, threshold: 90, unit: speed.unit, effectiveFrom: '2026-12-10',
          reason: 'Rute dominan tol Jakarta–Merak dengan batas resmi 100 km/jam; batas 80 memicu banyak positif palsu.',
          proposedBy: 'Maya Safitri', proposedAt: '02 Des 2026, 15:20 WIB', status: 'PENDING'
        });
      }
      gov.seededRules = true;
      changed = true;
    }
    if (changed) saveGov();
  }

  function versionsFor(scopeKey, branchCode) {
    return gov.ruleVersions
      .filter((v) => v.scopeKey === scopeKey && (branchCode ? v.branch === branchCode : !v.branch))
      .sort((a, b) => String(a.effectiveFrom).localeCompare(String(b.effectiveFrom)) || (a.version - b.version));
  }

  function pickEffective(list, atMs) {
    const day = isoDay(atMs || DEMO_NOW);
    const eligible = list.filter((v) => String(v.effectiveFrom) <= day);
    return eligible.length ? eligible[eligible.length - 1] : null;
  }

  /* Aturan yang berlaku untuk cabang pada tanggal tertentu (tidak berlaku mundur). */
  function effectiveRule(scopeKey, branchCode, atMs) {
    const base = pickEffective(versionsFor(scopeKey, null), atMs);
    if (BRANCH_ENABLED && !isLocked(scopeKey) && branchCode) {
      const ov = pickEffective(versionsFor(scopeKey, branchCode), atMs);
      if (ov) return { ...ov, isOverride: true, baseline: base };
    }
    return base ? { ...base, isOverride: false, baseline: base } : null;
  }

  function formatRule(v) {
    if (!v) return 'Tanpa parameter sistem';
    return `${v.operator} ${v.threshold}${v.unit ? ' ' + v.unit : ''}`;
  }

  function ruleOwnerLabel(v) {
    if (!v) return '';
    return v.branch ? getBranch(v.branch).name : (BRANCH_ENABLED ? 'Pusat' : 'Aturan');
  }

  function ruleForFinding(f) {
    const b = branchOfFinding(f);
    return effectiveRule(f.categoryKey, b.code, detectedMs(f));
  }

  function branchesWithOverrides(atMs) {
    const set = new Set();
    gov.ruleVersions.forEach((v) => {
      if (!v.branch || isLocked(v.scopeKey)) return;
      if (String(v.effectiveFrom) <= isoDay(atMs || DEMO_NOW)) set.add(v.branch);
    });
    return set;
  }

  function getRuleRequests(filter) {
    const p = getPersona();
    return gov.ruleRequests
      .filter((r) => (p.level === 'SPI' ? true : r.branch === p.branch))
      .filter((r) => (!filter || filter === 'ALL' ? true : r.status === filter))
      .sort((a, b) => parseWib(b.proposedAt) - parseWib(a.proposedAt));
  }

  function proposeRuleChange(payload) {
    const p = getPersona();
    const scopeKey = payload.scopeKey;
    const branch = p.level === 'SPI' ? (payload.branch || null) : p.branch;
    if (!scopeKey) return { ok: false, error: 'Pilih lingkup aturan.' };
    if (isLocked(scopeKey)) return { ok: false, error: `Aturan ini dikunci pusat: ${lockReason(scopeKey)}.` };
    if (!branch) return { ok: false, error: 'Pilih cabang tujuan perubahan.' };
    const threshold = Number(payload.threshold);
    if (!Number.isFinite(threshold)) return { ok: false, error: 'Ambang batas harus berupa angka.' };
    const reason = String(payload.reason || '').trim();
    if (reason.length < 10) return { ok: false, error: 'Alasan perubahan wajib diisi minimal 10 karakter.' };
    const effectiveFrom = String(payload.effectiveFrom || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) return { ok: false, error: 'Tanggal berlaku wajib diisi.' };
    if (effectiveFrom < isoDay(DEMO_NOW)) return { ok: false, error: 'Tanggal berlaku tidak boleh mundur ke belakang.' };
    const cur = effectiveRule(scopeKey, branch, DEMO_NOW);
    if (!cur) return { ok: false, error: 'Lingkup ini tidak memakai parameter sistem.' };
    if (gov.ruleRequests.some((r) => r.status === 'PENDING' && r.scopeKey === scopeKey && r.branch === branch)) {
      return { ok: false, error: 'Masih ada usulan yang menunggu persetujuan untuk lingkup & cabang ini.' };
    }
    const req = {
      id: `RQ-2026-${pad(gov.ruleRequests.length + 1).padStart(3, '0')}`,
      scopeKey, branch, metric: cur.metric, operator: cur.operator, fromThreshold: cur.threshold, threshold, unit: cur.unit,
      effectiveFrom, reason, proposedBy: p.name, proposedAt: nowLabel(), status: 'PENDING'
    };
    gov.ruleRequests.push(req);
    saveGov();
    return { ok: true, request: req };
  }

  function decideRuleRequest(id, approve, note) {
    const p = getPersona();
    if (p.level !== 'SPI') return { ok: false, error: 'Hanya SPI Pusat yang dapat menyetujui perubahan aturan.' };
    const req = gov.ruleRequests.find((r) => r.id === id);
    if (!req || req.status !== 'PENDING') return { ok: false, error: 'Usulan tidak ditemukan atau sudah diputuskan.' };
    if (req.proposedBy === p.name) return { ok: false, error: 'Pengusul tidak boleh menyetujui usulannya sendiri.' };
    const cleanNote = String(note || '').trim();
    if (!approve && cleanNote.length < 5) return { ok: false, error: 'Alasan penolakan wajib diisi minimal 5 karakter.' };
    req.status = approve ? 'APPROVED' : 'REJECTED';
    req.decidedBy = p.name;
    req.decidedAt = nowLabel();
    req.decisionNote = cleanNote;
    if (approve) {
      const prev = versionsFor(req.scopeKey, req.branch);
      gov.ruleVersions.push({
        id: `RV-${req.scopeKey}-${req.branch}-${prev.length + 1}`, scopeKey: req.scopeKey, branch: req.branch, version: prev.length + 1,
        metric: req.metric, operator: req.operator, threshold: req.threshold, unit: req.unit, effectiveFrom: req.effectiveFrom,
        reason: req.reason, proposedBy: req.proposedBy, approvedBy: p.name, approvedAt: req.decidedAt, requestId: req.id
      });
    }
    saveGov();
    return { ok: true, request: req };
  }

  /* Perubahan aturan dasar pusat oleh SPI: tetap berversi + alasan. */
  function recordBaselineChange(scopeKey, ruleConfig, reason, effectiveFrom) {
    const p = getPersona();
    if (p.level !== 'SPI') return { ok: false, error: 'Aturan dasar pusat hanya dapat diubah SPI Pusat.' };
    const r = String(reason || '').trim();
    if (r.length < 10) return { ok: false, error: 'Alasan perubahan aturan wajib diisi minimal 10 karakter.' };
    const eff = String(effectiveFrom || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eff) || eff < isoDay(DEMO_NOW)) return { ok: false, error: 'Tanggal berlaku wajib diisi dan tidak boleh mundur.' };
    const prev = versionsFor(scopeKey, null);
    const last = prev[prev.length - 1];
    if (last && last.operator === ruleConfig.operator && Number(last.threshold) === Number(ruleConfig.threshold) && last.metric === ruleConfig.metric) {
      return { ok: true, unchanged: true };
    }
    gov.ruleVersions.push({
      id: `RV-${scopeKey}-PUSAT-${prev.length + 1}`, scopeKey, branch: null, version: prev.length + 1,
      metric: ruleConfig.metric, operator: ruleConfig.operator, threshold: ruleConfig.threshold, unit: ruleConfig.unit || '',
      effectiveFrom: eff, reason: r, proposedBy: p.name, approvedBy: p.name, approvedAt: nowLabel()
    });
    saveGov();
    return { ok: true };
  }

  /* ── tenggat verifikasi (SLA) ───────────────────────────────────────────── */
  function slaInfo(f) {
    if (f.status !== 'UNVERIFIED') return null;
    const sev = String((f && f.severity) || 'MEDIUM').toUpperCase();
    const rule = SLA_RULES[sev] || SLA_RULES.MEDIUM;
    const start = detectedMs(f);
    if (!start) return null;
    const due = rule.hours ? start + rule.hours * HOUR : addWorkDays(start, rule.workDays);
    const pause = f.onsite;
    const waiting = pause?.active && Date.now() < pause.until;
    const elapsed = pause?.active ? Math.max(0, Math.min(Date.now(), pause.until) - pause.started) : 0;
    const deadline = due + (f.pausedMs || 0) + elapsed;
    const now = referenceNow(f);
    const overdue = now > deadline;
    const leftH = Math.round((deadline - now) / HOUR);
    let text;
    if (overdue) {
      const lateH = Math.round((now - deadline) / HOUR);
      text = lateH >= 24 ? `Lewat ${Math.floor(lateH / 24)} hari` : `Lewat ${Math.max(lateH, 1)} jam`;
    } else {
      text = leftH >= 24 ? `Sisa ${Math.floor(leftH / 24)} hari` : `Sisa ${Math.max(leftH, 0)} jam`;
    }
    if (waiting && !overdue) text = 'SLA dijeda';
    return { deadline, deadlineLabel: fmtWib(deadline), overdue, text, ruleLabel: rule.label };
  }

  /* ── penjelasan driver (maks 1×24 jam sejak terdeteksi) ─────────────────── */
  function clarificationInfo(f) {
    const start = detectedMs(f);
    const until = start + CLARIFY_HOURS * HOUR;
    const c = f && f.clarification;
    if (c && c.text) return { state: 'SUBMITTED', ...c, untilLabel: fmtWib(until) };
    if (f && f.sourceType === 'FIELD_AUDIT') return { state: 'NOT_APPLICABLE' };
    const now = referenceNow(f);
    return now < until
      ? { state: 'WAITING', untilLabel: fmtWib(until) }
      : { state: 'NONE', untilLabel: fmtWib(until) };
  }

  /* ── temuan berulang (≤ 30 hari dengan jenis & driver sama) ─────────────── */
  function recurringOf(f, all) {
    const t = detectedMs(f);
    if (!t) return null;
    return (all || []).find((x) =>
      x && x.id !== f.id && x.driverId === f.driverId && x.categoryKey === f.categoryKey &&
      String(x.status).toUpperCase() === 'VALID' && detectedMs(x) < t && t - detectedMs(x) <= RECURRING_DAYS * DAY
    ) || null;
  }

  /* ── tahap temuan ───────────────────────────────────────────────────────── */
  const STAGE_META = {
    AWAITING_DECISION: { label: 'Menunggu Keputusan Auditor', cls: 'is-warn' },
    WITH_MANAGER: { label: 'Tindak Lanjut Manager', cls: 'is-info' },
    AWAITING_CLOSURE: { label: 'Periksa tindak lanjut', cls: 'is-warn' },
    CLOSED: { label: 'Ditutup', cls: 'is-ok' },
    INVALID_DONE: { label: 'Selesai · Tidak Valid', cls: '' },
    CONFORMING_DONE: { label: 'Selesai · Sesuai Lapangan', cls: 'is-ok' }
  };

  function stageOf(f) {
    const st = String((f && f.status) || '').toUpperCase();
    if (st === 'UNVERIFIED' || !st) return 'AWAITING_DECISION';
    if (st === 'INVALID') return 'INVALID_DONE';
    if (st === 'CONFORMING') return 'CONFORMING_DONE';
    if (st === 'INCONCLUSIVE') return 'CLOSED';
    const fu = f.followUp;
    if (!fu) return 'WITH_MANAGER';
    return fu.stage === 'RETURNED' ? 'WITH_MANAGER' : fu.stage;
  }

  function stageMeta(key) { return STAGE_META[key] || { label: key, cls: '' }; }

  /* ── cek ulang SPI ──────────────────────────────────────────────────────── */
  function hashId(id) {
    let h = 0;
    String(id || '').split('').forEach((ch) => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    return h;
  }

  function needsSpiReview(f) {
    if (!BRANCH_ENABLED) return false;
    const qv = f && f.quickVerification;
    if (!qv || qv.verifiedByLevel !== 'CABANG') return false;
    const st = String(f.status).toUpperCase();
    if (st !== 'VALID' && st !== 'INVALID') return false;
    if (f.spiReview && f.spiReview.status) return false;
    return st === 'INVALID' || hashId(f.id) % 20 === 0;
  }

  function startFollowUp(f, seed = {}) {
    const branch = branchOfFinding(f);
    const sentAt = seed.sentAt || f.quickVerification?.verifiedAt || f.detectedAt || nowLabel();
    return {
      stage: 'WITH_MANAGER', assignee: branch.manager, branchName: branch.name, sentAt,
      dueAt: fmtWib(addWorkDays(parseWib(sentAt) || DEMO_NOW, FOLLOWUP_DAYS), false),
      managerReport: null, closedAt: '', closedBy: '', ...seed
    };
  }

  function ensureState(state) {
    if (!state || !Array.isArray(state.findings)) return false;
    let changed = false;
    state.findings.forEach((f) => {
      if (!f || f.domain !== 'driver') return;
      const st = String(f.status || '').toUpperCase();
      if (f.clarification === undefined) {
        f.clarification = SEED_CLARIFICATIONS[f.id] ? { ...SEED_CLARIFICATIONS[f.id] } : null;
        changed = true;
      }
      if (SEED_DECIDERS[f.id] && f.quickVerification && !f.quickVerification.verifiedByLevel && st === 'INVALID') {
        const d = SEED_DECIDERS[f.id];
        f.quickVerification.verifiedBy = d.name;
        f.quickVerification.verifiedById = d.id;
        f.quickVerification.verifiedByLevel = d.level;
        f.quickVerification.attachment = d.attachment;
        changed = true;
      }
      if (st === 'VALID' && !f.followUp) {
        // Null berasal dari keputusan tersimpan tanpa tindak lanjut. Jangan menyalin penutupan contoh.
        f.followUp = startFollowUp(f, f.followUp === undefined ? SEED_FOLLOWUPS[f.id] : undefined);
        changed = true;
      }
    });
    return changed;
  }

  function pushHistory(f, actor, fromStatus, toStatus, note) {
    if (!Array.isArray(f.history)) f.history = [];
    f.history.push({ at: nowLabel(), actor, fromStatus, toStatus, note, reason: note });
  }

  /* ── keputusan auditor ──────────────────────────────────────────────────── */
  function decide(store, state, findingId, payload) {
    const p = getPersona();
    const f = (state.findings || []).find((x) => x && x.id === findingId && x.domain === 'driver');
    if (!f) return { ok: false, error: `Temuan ${findingId} tidak ditemukan.` };
    if (!inScope(f, p)) return { ok: false, error: 'Temuan ini di luar cakupan cabang Anda.' };
    if (String(f.status).toUpperCase() !== 'UNVERIFIED') return { ok: false, error: 'Temuan sudah diputuskan. Gunakan Buka Ulang bila keputusan perlu dikoreksi.' };
    const verdict = String(payload.verdict || '').toUpperCase();
    const attachment = String(payload.attachment || '').trim();
    if (verdict === 'INVALID' && !attachment) {
      return { ok: false, error: 'Cantumkan rujukan bukti atau pilih lampiran untuk keputusan Tidak Valid.' };
    }
    if (f.onsite?.active) return { ok: false, error: 'Catat hasil klarifikasi terlebih dahulu.' };
    if (verdict === 'INCONCLUSIVE' && (!payload.checks || payload.checks.length !== 6 || payload.checks.some(v => !v))) {
      return { ok: false, error: 'Lengkapi pemeriksaan bukti.' };
    }
    const previous = structuredClone(f);
    const res = store.verifyDriverFinding(state, findingId, { verdict, note: payload.note, actor: p.name }, { deferSave: true });
    if (!res || !res.ok) return res || { ok: false, error: 'Gagal menyimpan keputusan.' };
    const rule = ruleForFinding(f);
    f.quickVerification.verifiedById = p.id;
    f.quickVerification.verifiedByLevel = p.level;
    f.quickVerification.attachment = attachment || null;
    f.ruleSnapshot ||= rule ? `${formatRule(rule)} (v${rule.version})` : null;
    if (verdict === 'INCONCLUSIVE') f.quickVerification.checks = payload.checks;
    f.spiReview = null;
    f.followUp = verdict === 'VALID' ? startFollowUp(f) : null;
    if (f.followUp) pushHistory(f, p.name, 'VALID', 'VALID', 'Masuk antrean Manager · ' + f.followUp.assignee);
    if (!store.saveState(state)) {
      state.findings[state.findings.indexOf(f)] = previous;
      return { ok: false, error: 'Keputusan gagal disimpan. Periksa penyimpanan browser.' };
    }
    return { ok: true, finding: f };
  }

  function reopen(store, state, findingId, reason, opts) {
    const p = getPersona();
    const f = (state.findings || []).find((x) => x && x.id === findingId && x.domain === 'driver');
    if (!f) return { ok: false, error: 'Temuan tidak ditemukan.' };
    if (!inScope(f, p)) return { ok: false, error: 'Temuan ini di luar cakupan cabang Anda.' };
    const r = String(reason || '').trim();
    if (r.length < 10) return { ok: false, error: 'Alasan buka ulang wajib diisi minimal 10 karakter.' };
    const previous = structuredClone(f);
    const prevStatus = f.status;
    f.reopenLog = Array.isArray(f.reopenLog) ? f.reopenLog : [];
    f.reopenLog.push({
      at: nowLabel(), actor: p.name, reason: r, byReview: Boolean(opts && opts.bySpiReview),
      previous: { status: prevStatus, quickVerification: f.quickVerification, followUp: f.followUp || null }
    });
    pushHistory(f, p.name, prevStatus, 'UNVERIFIED', `${opts && opts.bySpiReview ? 'Koreksi SPI — dibuka ulang' : 'Dibuka ulang'}: ${r}`);
    f.status = 'UNVERIFIED';
    f.quickVerification = { verdict: null, note: '', verifiedBy: '', verifiedAt: '' };
    f.auditorVerification = { verified: false, verifiedBy: '', verifiedAt: '', note: '' };
    f.followUp = null;
    f.spiReview = null;
    if (!store.saveState(state)) {
      state.findings[state.findings.indexOf(f)] = previous;
      return { ok: false, error: 'Koreksi gagal disimpan. Periksa penyimpanan browser.' };
    }
    return { ok: true, finding: f };
  }

  function saveFollowUp(store, state, f, next, actor, note) {
    const previous = structuredClone(f);
    Object.assign(f.followUp, next);
    pushHistory(f, actor, 'VALID', 'VALID', note);
    if (store.saveState(state)) return { ok: true, finding: f };
    Object.assign(f, previous);
    return { ok: false, error: 'Tindak lanjut gagal disimpan. Periksa penyimpanan browser.' };
  }

  function managerReport(store, state, findingId, payload) {
    const f = (state.findings || []).find((x) => x && x.id === findingId);
    if (f?.status !== 'VALID' || !f.followUp || stageOf(f) !== 'WITH_MANAGER') {
      return { ok: false, error: 'Temuan tidak dalam tahap tindak lanjut Manager.' };
    }
    const note = String(payload.note || '').trim();
    if (note.length < 5) return { ok: false, error: 'Isi laporan tindak lanjut minimal 5 karakter.' };
    if (!String(payload.evidence || '').trim()) return { ok: false, error: 'Lampirkan bukti tindak lanjut (mis. berita acara pembinaan).' };
    const evidence = String(payload.evidence).trim();
    return saveFollowUp(store, state, f, {
      stage: 'AWAITING_CLOSURE', managerReport: { note, evidence, at: nowLabel() }
    }, f.followUp.assignee, `Laporan Manager · ${note} · Bukti ${evidence}`);
  }

  function readyForReview(f) {
    return f?.status === 'VALID' && inScope(f) &&
      stageOf(f) === 'AWAITING_CLOSURE' && f.followUp.managerReport?.evidence;
  }

  function closeFinding(store, state, findingId, note) {
    const p = getPersona();
    const f = (state.findings || []).find((x) => x && x.id === findingId);
    if (!readyForReview(f)) return { ok: false, error: 'Temuan belum siap ditutup.' };
    const closeNote = String(note || '').trim();
    return saveFollowUp(store, state, f, {
      stage: 'CLOSED', closedAt: nowLabel(), closedBy: p.name, closeNote
    }, p.name, 'Bukti diperiksa dan temuan ditutup' + (closeNote ? ' · ' + closeNote : ''));
  }

  function returnToManager(store, state, findingId, reason) {
    const p = getPersona();
    const f = (state.findings || []).find((x) => x && x.id === findingId);
    if (!readyForReview(f)) return { ok: false, error: 'Temuan belum siap diperiksa.' };
    const r = String(reason || '').trim();
    if (r.length < 10) return { ok: false, error: 'Alasan pengembalian wajib diisi minimal 10 karakter.' };
    return saveFollowUp(store, state, f, {
      stage: 'WITH_MANAGER', returned: (f.followUp.returned || 0) + 1, returnNote: r
    }, p.name, 'Dikembalikan ke Manager · ' + r);
  }

  function spiReviewDecision(store, state, findingId, agree, note) {
    const p = getPersona();
    if (p.level !== 'SPI') return { ok: false, error: 'Hanya SPI Pusat yang melakukan cek ulang.' };
    const f = (state.findings || []).find((x) => x && x.id === findingId);
    if (!f) return { ok: false, error: 'Temuan tidak ditemukan.' };
    if (agree) {
      f.spiReview = { status: 'AGREED', by: p.name, at: nowLabel(), note: String(note || '').trim() };
      pushHistory(f, p.name, f.status, f.status, 'Cek ulang SPI: keputusan auditor cabang disetujui');
      store.saveState(state);
      return { ok: true, finding: f };
    }
    const res = reopen(store, state, findingId, note, { bySpiReview: true });
    if (res.ok) {
      f.spiReview = null;
      store.saveState(state);
    }
    return res;
  }

  const SCORE_DEDUCTION = { CRITICAL: 15, HIGH: 10, MEDIUM: 5, LOW: 2 };
  const PRIORITY_THRESHOLD = 85;

  function computeDriverScore(findings) {
    const valid = findings.filter(f => f.status === 'VALID');
    const deductions = valid.map(f => SCORE_DEDUCTION[f.severity] ?? SCORE_DEDUCTION.MEDIUM);
    const total = deductions.reduce((sum, points) => sum + points, 0);
    const score = Math.max(0, 100 - total);
    return { score, deductions, priority: score < PRIORITY_THRESHOLD };
  }

  /* Sampel acak tetap untuk bulan yang sama. Prioritas mengikuti keputusan terbaru. */
  function seededRandom(seedText) {
    let h = hashId(seedText) || 1;
    return () => {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17;
      h ^= h << 5; h >>>= 0;
      return (h % 100000) / 100000;
    };
  }

  function monthKey(ms) {
    const d = new Date(ms || DEMO_NOW);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
  }

  function monthLabel(key) {
    const [y, m] = String(key).split('-');
    const full = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${full[Number(m) - 1]} ${y}`;
  }

  function ensureSamplingPlan(state) {
    const key = monthKey(DEMO_NOW);
    const previous = gov.samplingPlans[key];
    const completed = new Set((previous?.items || []).filter(it => samplingDone(state, it, key)).map(it => it.driverId));
    const findings = (state.findings || []).filter((f) => f && f.domain === 'driver');
    const items = [];
    let rate = SAMPLE_RATE;
    try {
      const percent = JSON.parse(localStorage.getItem('nexa_audit_rule_settings_v1') || '{}')['uji-petik']?.fields?.[0];
      if (Number.isFinite(percent) && percent >= 0 && percent <= 100) rate = percent / 100;
    } catch { /* Gunakan persentase awal jika penyimpanan tidak tersedia. */ }
    const groups = BRANCH_ENABLED
      ? ORG.branches.map((b) => ({ b, drivers: (state.drivers || []).filter((d) => d && branchOfUnit(d.unit).code === b.code) }))
      : [{ b: { code: 'ALL' }, drivers: (state.drivers || []).filter(Boolean) }];
    groups.forEach(({ b, drivers }) => {
      if (!drivers.length) return;
      const size = Math.ceil(drivers.length * rate);
      const rnd = seededRandom(`${key}-${b.code}`);
      const pool = drivers.map(d => ({
        d, order: rnd(), done: completed.has(d.driverId),
        ...computeDriverScore(findings.filter(f => f.driverId === d.driverId))
      })).sort((a, b) => Number(b.priority) - Number(a.priority) || a.order - b.order);
      const remaining = Math.max(0, size - pool.filter(row => row.done).length);
      const selected = pool.filter(row => !row.done).slice(0, remaining);
      pool.filter(row => row.done || selected.includes(row)).forEach(({ d, score, priority }) => {
        items.push({
          driverId: d.driverId, driverName: d.fullName || d.name || d.driverId, unit: d.unit,
          score, priority,
          branch: BRANCH_ENABLED ? b.code : branchOfUnit(d.unit).code
        });
      });
    });
    if (previous?.rate === rate && JSON.stringify(previous.items) === JSON.stringify(items)) return previous;
    gov.samplingPlans[key] = { key, generatedAt: DEMO_NOW_LABEL, generatedBy: 'Sistem', rate, items };
    saveGov();
    return gov.samplingPlans[key];
  }

  function samplingDone(state, item, key) {
    return (state.findings || []).some((f) =>
      f && f.domain === 'driver' && f.sourceType === 'FIELD_AUDIT' && f.driverId === item.driverId &&
      monthKey(detectedMs(f)) === key
    );
  }

  /* ── jejak akses data driver ────────────────────────────────────────────── */
  function logAccess(driverId, purpose) {
    const p = getPersona();
    const last = gov.accessLog[gov.accessLog.length - 1];
    if (last && last.driverId === driverId && last.actor === p.name && Date.now() - (last.ts || 0) < 60 * 1000) return;
    gov.accessLog.push({ at: nowLabel(), ts: Date.now(), actor: p.name, role: p.title, driverId, purpose: purpose || 'Membuka detail audit driver' });
    if (gov.accessLog.length > 300) gov.accessLog = gov.accessLog.slice(-300);
    saveGov();
  }

  function accessLogFor(driverId) {
    return gov.accessLog.filter((x) => x.driverId === driverId).slice().reverse();
  }

  root.NEXA_DRIVER_AUDIT_GOV = {
    DEMO_NOW, DEMO_NOW_LABEL, SLA_RULES, FOLLOWUP_DAYS, CLARIFY_HOURS, RECURRING_DAYS, SAMPLE_RATE,
    parseWib, fmtWib, isoDay, detectedMs, monthKey, monthLabel, nowLabel,
    BRANCH_ENABLED, getBranches, getBranch, branchOfUnit, branchOfFinding,
    getPersonas, getPersona, setPersona, isSpi, allowedBranchCodes, inScope, scopeLabel,
    isLocked, lockReason, ensureRuleBaselines, versionsFor, effectiveRule, formatRule, ruleOwnerLabel, ruleForFinding,
    branchesWithOverrides, getRuleRequests, proposeRuleChange, decideRuleRequest, recordBaselineChange,
    slaInfo, clarificationInfo, recurringOf, stageOf, stageMeta, needsSpiReview,
    ensureState, decide, reopen, startFollowUp, managerReport, closeFinding, returnToManager, spiReviewDecision,
    computeDriverScore, SCORE_DEDUCTION, PRIORITY_THRESHOLD,
    ensureSamplingPlan, samplingDone, logAccess, accessLogFor, resetGov
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
