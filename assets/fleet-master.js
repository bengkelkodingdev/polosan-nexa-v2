/* Data induk kendaraan demo, dipakai bersama oleh halaman Auditor, Admin, dan Executive.
   Angka unit disalin dari master Admin (admin-fleet.html). Riwayat servis hanya contoh. */
(function (root) {
  var AS_OF = "2026-11-30";
  var WINDOW_START = "2025-11-30"; // servis 12 bulan = tanggal setelah ini sampai AS_OF

  // [plat, merek, model, tipe, tahun, odometer, unit kerja]
  var UNITS = [
    ["B 7720 SDA", "Mercedes-Benz", "OH 1626", "Bus", 2022, 68420, "Pool Bus Antar-Jemput"],
    ["B 1190 HJK", "Toyota", "Hiace Commuter", "Hiace", 2021, 91250, "Pool Operasional Regional 1"],
    ["B 6602 TRE", "Toyota", "Innova Zenix", "Mobil Dinas", 2023, 34880, "Pool Transportasi VIP"],
    ["B 1234 XY", "Mercedes-Benz", "OH 1626", "Bus", 2020, 105600, "Pool Kantor Pusat"],
    ["B 8812 FAD", "Toyota", "Hiace Premio", "Hiace", 2022, 61240, "Pool Operasional Regional 2"],
    ["B 3307 KLM", "Toyota", "Camry", "Mobil Dinas", 2023, 27510, "Pool Transportasi VIP"],
    ["B 5521 NNO", "Toyota", "Hiace Commuter", "Hiace", 2021, 88300, "Pool Operasional Regional 1"],
    ["B 9014 PQR", "Honda", "CR-V", "Mobil Dinas", 2022, 44120, "Pool Kantor Pusat"],
    ["B 4470 UVW", "Hino", "RK8", "Bus", 2019, 132400, "Pool Bus Antar-Jemput"],
    ["B 3381 OPA", "Toyota", "Avanza", "Mobil Dinas", 2021, 57430, "Pool Operasional Regional 2"],
    ["B 2045 WSX", "Toyota", "Hiace Premio", "Hiace", 2022, 72180, "Pool Operasional Regional 1"],
    ["B 1023 KJA", "Toyota", "Hiace Commuter", "Hiace", 2023, 39860, "Pool Operasional Regional 2"],
    ["B 7781 TQS", "Mercedes-Benz", "OH 1626", "Bus", 2021, 98750, "Pool Kantor Pusat"],
    ["B 2290 PLM", "Toyota", "Innova Zenix", "Mobil Dinas", 2023, 22470, "Pool Transportasi VIP"],
    ["B 6614 RRA", "Mitsubishi", "Pajero Sport", "Mobil Dinas", 2022, 51690, "Pool Operasional Regional 1"],
    ["B 5108 GTA", "Hino", "RK8", "Bus", 2020, 118320, "Pool Bus Antar-Jemput"],
    ["B 2207 GHT", "Toyota", "Camry", "Mobil Dinas", 2024, 19880, "Pool Kantor Pusat"],
  ];

  // plat -> [tanggal, jenis, odometer, biaya]; urutan lama ke baru, odometer naik
  var SERVICE = {
    "B 4470 UVW": [
      ["2026-01-14", "Servis Berkala", 124200, 2850000],
      ["2026-03-02", "Ganti Aki", 126100, 3400000],
      ["2026-05-19", "Perbaikan Rem", 127900, 3150000],
      ["2026-07-08", "Perbaikan Suspensi", 129300, 4200000],
      ["2026-09-16", "Ganti Ban", 130800, 4800000],
      ["2026-11-05", "Servis AC", 131900, 1950000],
    ],
    "B 1234 XY": [
      ["2026-01-22", "Servis Berkala", 98400, 2600000],
      ["2026-03-30", "Servis AC", 99900, 1700000],
      ["2026-06-11", "Perbaikan Rem", 101800, 2900000],
      ["2026-08-27", "Ganti Ban", 103600, 4600000],
      ["2026-11-18", "Servis Berkala", 105000, 2350000],
    ],
    "B 5521 NNO": [
      ["2026-02-09", "Servis Berkala", 76500, 2150000],
      ["2026-04-21", "Servis AC", 79800, 1450000],
      ["2026-06-30", "Ganti Aki", 82900, 2300000],
      ["2026-09-03", "Perbaikan Suspensi", 85600, 3300000],
      ["2026-11-05", "Perbaikan Rem", 87600, 1780000],
    ],
    "B 5108 GTA": [
      ["2026-02-03", "Servis Berkala", 109800, 2900000],
      ["2026-04-15", "Ganti Ban", 112000, 5200000],
      ["2026-07-01", "Perbaikan Rem", 114500, 3050000],
      ["2026-09-22", "Ganti Aki", 116400, 3350000],
      ["2026-11-12", "Servis AC", 117900, 1800000],
    ],
    "B 9014 PQR": [
      ["2026-02-16", "Servis Berkala", 36900, 1450000],
      ["2026-05-08", "Servis AC", 39200, 1250000],
      ["2026-08-12", "Perbaikan Suspensi", 41500, 2700000],
      ["2026-10-20", "Ganti Ban", 43300, 5400000],
    ],
    "B 7720 SDA": [
      ["2026-05-14", "Servis Berkala", 60200, 2450000],
      ["2026-10-22", "Ganti Ban", 67100, 6400000],
    ],
    "B 1190 HJK": [["2026-06-10", "Servis Berkala", 82300, 2400000]],
    "B 6602 TRE": [["2026-03-12", "Servis Berkala", 22800, 1900000]],
    "B 8812 FAD": [["2026-05-26", "Servis Berkala", 55400, 2650000]],
    "B 3307 KLM": [["2026-06-02", "Servis Berkala", 18900, 2100000]],
    "B 3381 OPA": [
      ["2026-04-09", "Servis Berkala", 50200, 1500000],
      ["2026-09-14", "Servis Berkala", 55800, 1600000],
    ],
    "B 2045 WSX": [["2026-07-21", "Servis Berkala", 66800, 2300000]],
    "B 1023 KJA": [["2026-08-05", "Servis Berkala", 34500, 1750000]],
    "B 7781 TQS": [
      ["2026-03-18", "Servis Berkala", 90100, 2700000],
      ["2026-09-09", "Servis Berkala", 96000, 2750000],
    ],
    "B 2290 PLM": [["2026-10-09", "Servis Berkala", 21900, 1250000]],
    "B 6614 RRA": [["2026-07-30", "Servis Berkala", 46200, 2900000]],
  };

  var byPlate = {};
  var units = UNITS.map(function (r) {
    var u = { plate: r[0], brand: r[1], model: r[2], type: r[3], year: r[4], odo: r[5], unit: r[6] };
    byPlate[u.plate] = u;
    return u;
  });

  function num(n) { return Number(n || 0).toLocaleString("id-ID"); }

  function service(plate) {
    return (SERVICE[plate] || [])
      .filter(function (r) { return r[0] > WINDOW_START && r[0] <= AS_OF; })
      .map(function (r) { return { date: r[0], kind: r[1], odo: r[2], cost: r[3] }; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }

  var api = {
    AS_OF: AS_OF,
    all: function () { return units.slice(); },
    get: function (plate) { return byPlate[plate] || null; },
    age: function (plate) {
      var u = byPlate[plate];
      return u ? Number(AS_OF.slice(0, 4)) - u.year : 0;
    },
    service: service,
    serviceStats: function (plate) {
      var list = service(plate);
      return {
        count: list.length,
        cost: list.reduce(function (t, r) { return t + r.cost; }, 0),
        last: list.length ? list[0].date : null,
      };
    },
    fmtKm: function (n) { return num(n) + " km"; },
    fmtRp: function (n) { return "Rp " + num(n); },
  };

  root.FleetMaster = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
