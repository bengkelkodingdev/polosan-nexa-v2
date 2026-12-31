/* Riwayat dan draf audit kendaraan oleh Auditor, disimpan di localStorage. */
(function (root) {
  'use strict';
  const KEY = 'nexa_vehicle_audit_log_v1';
  const STEPS = [['dokumen', 'Dokumen'], ['pemakaian', 'Pemakaian'], ['perawatan', 'Perawatan'], ['checklist', 'Checklist'], ['kelayakan', 'Kelayakan']];

  const DOCS = ['KIR', 'STNK', 'Pajak Tahunan', 'Asuransi'];

  // Item checklist = sama dengan Template Checklist di admin-templates.html. Angka 1 = item kritis, wajib diaudit.
  const CHECKLIST = [
    ['Odometer', [['Odometer', 1]]],
    ['Roda', [['Kondisi ban', 1]]],
    ['Visibilitas', [['Lampu utama', 1], ['Lampu sein', 1], ['Wiper', 1], ['Spion', 1]]],
    ['Keselamatan Umum', [['Sabuk pengaman', 1], ['APAR', 1], ['Kotak P3K', 1]]],
    ['Khusus Bus / Hiace', [['Pintu darurat', 1], ['Palu pemecah kaca', 1]], ['Bus', 'Hiace']],
    ['Eksterior & Kenyamanan', [['AC', 0], ['Body baret', 0], ['Lampu kabut', 0]]],
  ];
  const groupsFor = type => CHECKLIST.filter(g => !g[2] || g[2].includes(type));
  const requiredFor = type => groupsFor(type).flatMap(g => g[1].filter(i => i[1]).map(i => i[0]));

  // Contoh riwayat. Saran penjualan merujuk ke data awal sale-flow.js.
  function seed() {
    const ok = { result: 'sesuai', note: '' };
    const catatan = note => ({ result: 'catatan', note });
    const S = [
      ['AK-001', 'B 7720 SDA', 'Bus', '2026-09-28', ok, catatan('Alur ban belakang mendekati batas, penggantian dijadwalkan Oktober'), {}, 'layak'],
      ['AK-002', 'B 7720 SDA', 'Bus', '2026-10-30', ok, ok, {}, 'layak'],
      ['AK-003', 'B 5108 GTA', 'Bus', '2026-11-21', ok, catatan('Biaya ganti ban, rem, dan aki terus naik dalam setahun terakhir'), {}, 'jual', 'SAR-001'],
      ['AK-004', 'B 9014 PQR', 'Sedan', '2026-11-21', ok, catatan('Empat kali servis dalam 12 bulan'), {}, 'jual', 'SAR-002'],
      ['AK-005', 'B 5521 NNO', 'Hiace', '2026-11-22', ok, catatan('Lima kali masuk bengkel dalam 12 bulan'), {}, 'jual', 'SAR-003'],
      ['AK-006', 'B 1234 XY', 'Bus', '2026-11-24', ok, catatan('Lima kali servis dan perbaikan dalam 12 bulan'), {}, 'jual', 'SAR-004'],
      ['AK-007', 'B 3307 KLM', 'Sedan', '2026-11-27', ok, ok, { 'Kondisi ban': 'Ban depan kanan gundul, alur < 1,6 mm', APAR: 'Kedaluwarsa sejak 08/2026' }, 'layak'],
      ['AK-008', 'B 4470 UVW', 'Bus', '2026-11-28', ok, catatan('Enam kali servis dalam 12 bulan dengan biaya sekitar Rp 20 juta'), {}, 'jual', 'SAR-005'],
    ];
    return {
      audits: S.map(([id, plate, type, date, pemakaian, perawatan, bad, result, saleId]) => ({
        id, plate, date, auditor: 'Auditor Internal', pemakaian, perawatan,
        dokumen: Object.fromEntries(DOCS.map(n => [n, { st: 'ok' }])),
        checklist: Object.fromEntries(requiredFor(type).map(n => [n, bad[n] ? { st: 'bad', img: '', note: bad[n] } : { st: 'ok' }])),
        kelayakan: { result, saleId: saleId || null }, findings: [],
      })),
      drafts: {},
    };
  }

  function read() {
    try {
      const s = JSON.parse(root.localStorage.getItem(KEY));
      if (s && Array.isArray(s.audits) && s.drafts && typeof s.drafts === 'object') return s;
    } catch { /* data rusak: pakai contoh awal */ }
    return seed();
  }
  function write(s) {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(s));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Audit gagal disimpan. Penyimpanan browser penuh atau tidak tersedia.' };
    }
  }
  function today() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  const blank = v => !String(v || '').trim();

  const newDraft = plate => ({
    plate, step: 0, dokumen: {},
    pemakaian: { result: '', note: '' }, perawatan: { result: '', note: '' },
    checklist: {}, kelayakan: { result: '', reasons: [], note: '' },
  });
  function draftFor(plate) {
    const d = read().drafts[plate];
    if (!d) return null;
    // Draf dari versi tanpa langkah Dokumen: mulai lagi dari langkah itu, isian lain tetap.
    return d.dokumen ? d : { ...d, dokumen: {}, step: 0 };
  }
  function saveDraft(draft) {
    const s = read();
    s.drafts[draft.plate] = draft;
    return write(s);
  }
  function discardDraft(plate) {
    const s = read();
    delete s.drafts[plate];
    return write(s);
  }
  const historyFor = plate => read().audits.filter(a => a.plate === plate)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, 'id', { numeric: true }));

  /* Pesan kekurangan satu langkah, atau '' jika sudah lengkap.
     ctx: { type, findings: temuan sistem di langkah itu, saleLocked: saran penjualan masih berjalan } */
  function problemOf(draft, step, ctx) {
    const findings = ctx.findings || [];
    if (findings.some(a => a.st === 'Perlu Keputusan')) return 'Putuskan temuan sistem di langkah ini dulu.';
    if (step === 'checklist') {
      const left = requiredFor(ctx.type).filter(n => !draft.checklist[n]);
      return left.length ? `${left.length} item wajib belum diperiksa: ${left.join(', ')}.` : '';
    }
    if (step === 'dokumen') {
      const left = DOCS.filter(n => !draft.dokumen[n]);
      return left.length ? `${left.length} dokumen belum diperiksa: ${left.join(', ')}.` : '';
    }
    const d = draft[step];
    if (step === 'kelayakan') {
      if (ctx.saleLocked) return '';
      if (!d.result) return 'Pilih Layak dipakai atau Sarankan dijual.';
      if (d.result === 'jual' && !d.reasons.length) return 'Pilih minimal satu alasan penjualan.';
      return d.result === 'jual' && blank(d.note) ? 'Isi catatan untuk Admin.' : '';
    }
    if (!d.result) return 'Pilih Sesuai atau Ada catatan.';
    if (d.result === 'sesuai' && findings.some(a => a.decision === 'Valid' && a.st !== 'Selesai')) return 'Ada temuan Valid di langkah ini. Pilih Ada catatan.';
    return d.result === 'catatan' && blank(d.note) ? 'Isi catatan pemeriksaan.' : '';
  }

  // Pindahkan draf ke riwayat. extra: { findings, saleId, saleLocked }
  function complete(draft, extra) {
    const s = read();
    const num = s.audits.reduce((m, a) => Math.max(m, Number(a.id.slice(3)) || 0), 0) + 1;
    const review = d => ({ result: d.result, note: d.result === 'catatan' ? d.note.trim() : '' });
    const audit = {
      id: 'AK-' + String(num).padStart(3, '0'), plate: draft.plate, date: today(), auditor: 'Auditor Internal',
      pemakaian: review(draft.pemakaian), perawatan: review(draft.perawatan), dokumen: draft.dokumen, checklist: draft.checklist,
      kelayakan: { result: extra.saleLocked ? 'berjalan' : draft.kelayakan.result, saleId: extra.saleId || null },
      findings: extra.findings || [],
    };
    s.audits.push(audit);
    delete s.drafts[draft.plate];
    const res = write(s);
    return res.ok ? { ok: true, audit } : res;
  }

  const badOf = items => Object.keys(items || {}).filter(n => items[n].st === 'bad');

  const api = { KEY, STEPS, DOCS, groupsFor, requiredFor, newDraft, draftFor, saveDraft, discardDraft, historyFor, problemOf, complete, badOf };
  root.NEXA_VEHICLE_LOG = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
