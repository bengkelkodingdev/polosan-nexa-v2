/* Label dan nada warna status, satu-satunya sumber untuk halaman bergaya baru.
   Nilai di data tidak berubah; tiap modul data menulisnya dengan kapital berbeda, jadi pencocokan mengabaikan kapital. */
(function (root) {
  var VEHICLE = {
    'TIDAK SIAP JALAN': ['Tidak siap', 'bad'],
    'SIAP DENGAN CATATAN': ['Ada catatan', 'warn'],
    'BELUM DINILAI': ['Belum dinilai', 'idle'],
    'SIAP JALAN': ['Siap', 'ok'],
  };
  var DRIVER = {
    'TIDAK SIAP BERTUGAS': ['Tidak siap', 'bad'],
    'SIAP DENGAN PEMANTAUAN': ['Dipantau', 'warn'],
    'BELUM DEKLARASI': ['Belum deklarasi', 'idle'],
    'SIAP BERTUGAS': ['Siap', 'ok'],
  };
  // Akun pengguna, driver, dan perangkat.
  var ACCOUNT = {
    'ACTIVE': ['Active', 'ok'], 'UNDER REVIEW': ['Under Review', 'warn'], 'PENDING': ['Pending', 'warn'],
    'SUSPENDED': ['Suspended', 'bad'], 'ON LEAVE': ['On Leave', 'idle'], 'INACTIVE': ['Inactive', 'idle'],
  };
  // Hasil cek, dokumen, SIM, dan kesehatan. Yang normal tidak diwarnai supaya masalah menonjol.
  var CHECK = {
    'LOLOS': ['Lolos', 'none'], 'CATATAN': ['Catatan', 'warn'], 'GAGAL': ['Gagal', 'bad'],
    'LENGKAP': ['Lengkap', 'none'], '≤60 HARI': ['≤60 hari', 'warn'], 'KEDALUWARSA': ['Kedaluwarsa', 'bad'],
    'LULUS': ['Lulus', 'none'], 'TIDAK LULUS': ['Tidak Lulus', 'bad'],
    'BERLAKU': ['Berlaku', 'none'], 'SEHAT': ['Sehat', 'none'], 'IZIN': ['Izin', 'warn'], 'TIDAK SEHAT': ['Tidak sehat', 'bad'],
    'BELUM PRA-TRIP': ['Belum Pra-Trip', 'idle'], 'BELUM ADA': ['Belum ada', 'idle'],
    'MENUNGGU VERIFIKASI': ['Menunggu verifikasi', 'warn'], 'DISETUJUI': ['Disetujui', 'ok'], 'DITOLAK': ['Ditolak', 'bad'],
    '-': ['—', 'none'],
  };
  // Alur persetujuan: perbaikan, servis, mutasi, dan saran Auditor.
  var FLOW = {
    'MENUNGGU APPROVAL': ['Menunggu Approval', 'warn'], 'MENUNGGU VERIFIKASI': ['Menunggu Verifikasi', 'warn'], 'MENUNGGU': ['Menunggu', 'warn'],
    'DITOLAK': ['Ditolak', 'bad'], 'DISETUJUI': ['Disetujui', 'ok'],
  };

  function lookup(map) {
    return function (value) {
      var text = String(value == null ? '' : value);
      var key = text.trim().replace(/\s+/g, ' ').toUpperCase();
      var found = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : [text, 'idle'];
      return { key: key, label: found[0], tone: found[1] };
    };
  }
  function esc(text) {
    return text.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var api = {
    VEHICLE_ORDER: Object.keys(VEHICLE),
    vehicle: lookup(VEHICLE),
    driver: lookup(DRIVER),
    account: lookup(ACCOUNT),
    check: lookup(CHECK),
    // Pekerjaan yang sedang dieksekusi memakai kesiapan kendaraannya sebagai status.
    flow: function (value) {
      var found = lookup(FLOW)(value);
      return Object.prototype.hasOwnProperty.call(FLOW, found.key) ? found : api.vehicle(value);
    },
    html: function (status) { return '<span class="status status-' + status.tone + '">' + esc(status.label) + '</span>'; },
  };

  root.NexaStatus = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
