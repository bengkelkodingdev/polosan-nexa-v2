/* Alur saran penjualan kendaraan: Auditor -> Admin -> Executive.
   Saran dan pengajuan Mutasi & Penghapusan disimpan bersama di localStorage supaya terbaca di tiga role.
   Butuh assets/fleet-master.js dimuat lebih dulu. */
(function (root) {
  var KEY = "nexa_sale_flow_v1";
  var FM = root.FleetMaster || (typeof require === "function" ? require("./fleet-master.js") : null);
  var APPROVER = "Direktur Utama (Executive)";
  var WAITING = "Menunggu Executive";
  var REASONS = { km: "Kilometer tinggi", usia: "Usia kendaraan", servis: "Servis terlalu sering", lain: "Lainnya" };
  // Saran Auditor berujung pada pelepasan aset, jadi hanya dua jenis pengajuan ini yang masuk akal.
  var SUG_TYPES = ["Penjualan", "Penghapusan"];
  var subs = [];

  function pad(n, w) { return String(n).padStart(w || 2, "0"); }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) return "-";
    return new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }
  function fail(msg) { return { ok: false, error: msg }; }
  function modelOf(plate) {
    var u = FM && FM.get(plate);
    return u ? u.brand + " " + u.model : plate;
  }
  function basisOf(plate) {
    var u = FM.get(plate), s = FM.serviceStats(plate);
    return { odo: u.odo, year: u.year, age: FM.age(plate), serviceCount: s.count, serviceCost: s.cost };
  }
  function reasonText(sug) {
    return "Saran Auditor " + sug.id + ": " + sug.reasons.map(function (k) { return REASONS[k]; }).join(", ") + ". " + sug.note;
  }

  function seed() {
    var S = [
      ["SAR-001", "B 5108 GTA", ["km", "usia"], "Bus 2020 sudah menempuh 118.320 km. Biaya ganti ban, rem, dan aki dalam setahun terakhir terus naik, sebaiknya dilepas sebelum nilai jualnya turun.", "2026-11-21", "Disetujui", "Layak diajukan. Unit sudah masuk daftar peremajaan.", "2026-11-22", 5, "Disetujui. Proses lelang aset mengikuti prosedur.", "2026-11-24"],
      ["SAR-002", "B 9014 PQR", ["servis"], "Honda CR-V ini servis empat kali dalam 12 bulan, termasuk ganti ban Rp 5,4 juta, dan masih ada temuan ringan lain.", "2026-11-21", "Ditolak Executive", "Diajukan sesuai saran Auditor.", "2026-11-22", 6, "Unit baru berusia 4 tahun dan masih layak. Biaya perbaikan lebih kecil daripada kerugian jual.", "2026-11-25"],
      ["SAR-003", "B 5521 NNO", ["servis"], "Hiace 2021 ini lima kali masuk bengkel dalam 12 bulan, biayanya terus berulang.", "2026-11-22", "Ditolak Admin", "Unit masih dibutuhkan Pool Operasional Regional 1 sampai unit pengganti tersedia.", "2026-11-23"],
      ["SAR-004", "B 1234 XY", ["km", "servis"], "Bus 2020 mendekati 106 ribu km dengan lima kali servis dan perbaikan dalam 12 bulan.", "2026-11-24", "Diajukan", "Masuk rencana peremajaan 2027.", "2026-11-25", 7],
      ["SAR-005", "B 4470 UVW", ["km", "usia", "servis"], "Bus 2019 sudah 132.400 km dan enam kali servis dalam 12 bulan dengan biaya sekitar Rp 20 juta. Layak dilepas sebelum biaya perawatan naik lagi.", "2026-11-28", "Terkirim"],
    ];
    var suggestions = S.map(function (r) {
      var s = { id: r[0], plate: r[1], reasons: r[2], note: r[3], auditor: "Auditor Internal", sentAt: r[4], basis: basisOf(r[1]), status: r[5] };
      if (r[6]) { s.adminNote = r[6]; s.adminAt = r[7]; }
      if (r[8]) s.requestId = r[8];
      if (r[9]) { s.execNote = r[9]; s.execAt = r[10]; }
      return s;
    });
    var byId = {};
    suggestions.forEach(function (s) { byId[s.id] = s; });
    function fromSug(id, code, date, to, status) {
      var s = byId[id];
      var r = { id: code, code: "MUT-" + pad(code, 3), date: date, plate: s.plate, model: modelOf(s.plate), type: "Penjualan",
        from: FM.get(s.plate).unit, to: to, reason: reasonText(s), status: status, approver: status === "Menunggu" ? WAITING : APPROVER, suggestionId: id };
      if (s.execNote) { r.execNote = s.execNote; r.decidedAt = s.execAt; }
      return r;
    }
    var requests = [
      { id: 1, code: "MUT-001", date: "2026-09-15", plate: "B 3381 OPA", model: "Toyota Avanza", type: "Penarikan", from: "Pool Operasional Regional 2", to: "Gudang aset", reason: "Menunggu perbaikan besar", status: "Ditolak", approver: APPROVER },
      { id: 2, code: "MUT-002", date: "2026-10-02", plate: "B 6614 RRA", model: "Mitsubishi Pajero Sport", type: "Mutasi Unit", from: "Pool Kantor Pusat", to: "Pool Operasional Regional 1", reason: "Kebutuhan operasional lapangan", status: "Disetujui", approver: APPROVER },
      { id: 3, code: "MUT-003", date: "2026-11-10", plate: "B 2290 PLM", model: "Toyota Innova Zenix", type: "Mutasi Unit", from: "Pool Transportasi VIP", to: "Pool Kantor Pusat", reason: "Penyesuaian distribusi unit kerja operasional", status: "Disetujui", approver: APPROVER },
      { id: 4, code: "MUT-004", date: "2026-11-20", plate: "B 1190 HJK", model: "Toyota Hiace Commuter", type: "Penghapusan", from: "Pool Operasional Regional 1", to: "Lelang aset", reason: "Umur 5 tahun, biaya perawatan tinggi", status: "Menunggu", approver: WAITING },
      fromSug("SAR-001", 5, "2026-11-22", "Lelang aset", "Disetujui"),
      fromSug("SAR-002", 6, "2026-11-22", "Pembeli langsung", "Ditolak"),
      fromSug("SAR-004", 7, "2026-11-26", "Lelang aset", "Menunggu"),
    ];
    return { suggestions: suggestions, requests: requests };
  }

  function read() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (!raw) return seed();
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.suggestions) || !Array.isArray(s.requests)) return seed();
      return s;
    } catch (e) {
      return seed();
    }
  }
  function notify() { subs.slice().forEach(function (fn) { try { fn(); } catch (e) {} }); }
  function write(s) {
    try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    notify();
  }

  function maxNum(list, pick) { return list.reduce(function (m, x) { return Math.max(m, pick(x)); }, 0); }
  function findSug(s, id) { return s.suggestions.filter(function (x) { return x.id === id; })[0]; }
  function findReq(s, id) { return s.requests.filter(function (x) { return x.id === Number(id); })[0]; }
  function latestOf(s, plate) {
    var list = s.suggestions.filter(function (x) { return x.plate === plate; });
    return list.length ? list.sort(function (a, b) { return a.id < b.id ? 1 : -1; })[0] : null;
  }
  function locked(sug) { return !!sug && (sug.status === "Terkirim" || sug.status === "Diajukan" || sug.status === "Disetujui"); }
  function blank(v) { return !String(v == null ? "" : v).trim(); }

  var api = {
    KEY: KEY,
    REASONS: REASONS,
    SUG_TYPES: SUG_TYPES,
    APPROVER: APPROVER,
    reasonText: reasonText,
    esc: esc,
    fmtDate: fmtDate,
    state: function () {
      var s = read();
      return { suggestions: s.suggestions.slice(), requests: s.requests.slice().sort(function (a, b) { return a.id - b.id; }) };
    },
    latestFor: function (plate) { return latestOf(read(), plate); },
    isLocked: function (plate) { return locked(latestOf(read(), plate)); },
    counts: function () {
      var s = read();
      return {
        adminNew: s.suggestions.filter(function (x) { return x.status === "Terkirim"; }).length,
        execPending: s.requests.filter(function (x) { return x.status === "Menunggu"; }).length,
        execRejectedByAdmin: s.suggestions.filter(function (x) { return x.status === "Ditolak Admin"; }).length,
      };
    },

    sendSuggestion: function (o) {
      o = o || {};
      var s = read(), plate = o.plate;
      if (!FM || !FM.get(plate)) return fail("Kendaraan tidak ditemukan di data induk.");
      var reasons = (Array.isArray(o.reasons) ? o.reasons : []).filter(function (k) { return REASONS[k]; });
      if (!reasons.length) return fail("Pilih minimal satu alasan.");
      if (blank(o.note)) return fail("Catatan wajib diisi.");
      var last = latestOf(s, plate);
      if (locked(last)) return fail(last.status === "Disetujui" ? "Kendaraan ini sudah disetujui untuk dijual." : "Kendaraan ini masih punya saran yang sedang berjalan.");
      var sug = { id: "SAR-" + pad(maxNum(s.suggestions, function (x) { return Number(x.id.slice(4)); }) + 1, 3), plate: plate, reasons: reasons,
        note: String(o.note).trim(), auditor: "Auditor Internal", sentAt: today(), basis: basisOf(plate), status: "Terkirim" };
      s.suggestions.push(sug);
      write(s);
      return { ok: true, suggestion: sug };
    },

    forward: function (sugId, o) {
      o = o || {};
      var s = read(), sug = findSug(s, sugId);
      if (!sug) return fail("Saran tidak ditemukan.");
      if (sug.status !== "Terkirim") return fail("Saran ini sudah diproses.");
      var type = o.type || "Penjualan";
      if (SUG_TYPES.indexOf(type) < 0) return fail("Saran Auditor hanya bisa diajukan sebagai Penjualan atau Penghapusan.");
      if (blank(o.to)) return fail("Isi tujuan atau tindak lanjut.");
      var id = maxNum(s.requests, function (x) { return x.id; }) + 1;
      var r = { id: id, code: "MUT-" + pad(id, 3), date: o.date || today(), plate: sug.plate, model: modelOf(sug.plate), type: type,
        from: FM.get(sug.plate).unit, to: String(o.to).trim(), reason: blank(o.reason) ? reasonText(sug) : String(o.reason).trim(),
        status: "Menunggu", approver: WAITING, suggestionId: sug.id };
      s.requests.push(r);
      sug.status = "Diajukan";
      sug.adminNote = blank(o.note) ? "" : String(o.note).trim();
      sug.adminAt = today();
      sug.requestId = id;
      write(s);
      return { ok: true, request: r };
    },

    rejectByAdmin: function (sugId, reason) {
      var s = read(), sug = findSug(s, sugId);
      if (!sug) return fail("Saran tidak ditemukan.");
      if (sug.status !== "Terkirim") return fail("Saran ini sudah diproses.");
      if (blank(reason)) return fail("Alasan penolakan wajib diisi.");
      sug.status = "Ditolak Admin";
      sug.adminNote = String(reason).trim();
      sug.adminAt = today();
      write(s);
      return { ok: true };
    },

    decide: function (reqId, decision, note) {
      var s = read(), r = findReq(s, reqId);
      if (!r) return fail("Pengajuan tidak ditemukan.");
      if (decision !== "Disetujui" && decision !== "Ditolak") return fail("Keputusan tidak dikenal.");
      if (r.status !== "Menunggu") return fail("Pengajuan ini sudah diputuskan.");
      if (decision === "Ditolak" && blank(note)) return fail("Catatan penolakan wajib diisi.");
      r.status = decision;
      r.approver = APPROVER;
      r.execNote = blank(note) ? "" : String(note).trim();
      r.decidedAt = today();
      var sug = r.suggestionId && findSug(s, r.suggestionId);
      if (sug) {
        sug.status = decision === "Disetujui" ? "Disetujui" : "Ditolak Executive";
        sug.execNote = r.execNote;
        sug.execAt = r.decidedAt;
      }
      write(s);
      return { ok: true };
    },

    addRequest: function (o) {
      o = o || {};
      if (blank(o.plate) || blank(o.type) || blank(o.reason)) return fail("Lengkapi kendaraan, jenis, dan alasan.");
      var s = read(), id = maxNum(s.requests, function (x) { return x.id; }) + 1;
      var r = { id: id, code: "MUT-" + pad(id, 3), date: o.date || today(), plate: o.plate, model: o.model || modelOf(o.plate), type: o.type,
        from: o.from || "-", to: o.to || "-", reason: String(o.reason).trim(), status: "Menunggu", approver: WAITING };
      s.requests.push(r);
      write(s);
      return { ok: true, request: r };
    },

    cancelRequest: function (reqId) {
      var s = read(), r = findReq(s, reqId);
      if (!r) return fail("Pengajuan tidak ditemukan.");
      if (r.status !== "Menunggu") return fail("Hanya pengajuan yang menunggu yang bisa dibatalkan.");
      s.requests = s.requests.filter(function (x) { return x.id !== r.id; });
      var sug = r.suggestionId && findSug(s, r.suggestionId);
      if (sug && sug.status === "Diajukan") {
        sug.status = "Terkirim";
        delete sug.requestId; delete sug.adminNote; delete sug.adminAt;
      }
      write(s);
      return { ok: true };
    },

    reset: function () { write(seed()); },
    subscribe: function (fn) { subs.push(fn); },
  };

  // Lencana sidebar: <span data-sale-badge="admin|exec"> diisi dengan jumlah, disembunyikan bila 0.
  function paintBadges() {
    if (typeof document === "undefined") return;
    var c = api.counts();
    Array.prototype.forEach.call(document.querySelectorAll("[data-sale-badge]"), function (el) {
      var n = el.getAttribute("data-sale-badge") === "admin" ? c.adminNew : c.execPending;
      el.textContent = n;
      el.classList.toggle("hidden", !n);
    });
  }
  if (typeof document !== "undefined") {
    api.subscribe(paintBadges);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintBadges);
    else paintBadges();
  }
  if (typeof root.addEventListener === "function") {
    root.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) notify(); });
  }

  root.SaleFlow = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
