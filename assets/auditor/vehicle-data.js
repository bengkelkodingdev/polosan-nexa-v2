window.NEXA_VEHICLE_AUDIT = (() => {
  'use strict';
  const TODAY = '2026-11-30';

  function createVehicles() {
    return [
      { plate: 'B 7720 SDA', type: 'Bus', model: 'Mercedes-Benz OH 1626', pool: 'Pool Bus Antar-Jemput', mgr: 'Budi Santoso', ready: 'Tidak Siap Jalan', odo: '68.420 km', kir: 'Berlaku s.d. 03/2027', rank: 1,
        audits: [{ src: 'Otomatis', cat: 'Pemakaian', why: 'Kendaraan diblokir, tetapi tetap jalan 14 km', trig: 'Status blokir dibandingkan dengan GPS dan mesin', lv: 'Kritis', st: 'Perlu Keputusan', date: '30/11 09.50', view: 'detail-temuan' }],
        hist: [] },
      { plate: 'B 1190 HJK', type: 'Hiace', model: 'Toyota Hiace Commuter', pool: 'Pool Operasional Regional 1', mgr: 'Siti Rahmawati', ready: 'Tidak Siap Jalan', odo: '91.250 km', kir: '<span class="text-[#dc2626]">Habis 20/11/2026</span>', rank: 2,
        audits: [{ src: 'Otomatis', cat: 'Dokumen', why: 'KIR habis, tetap dipakai 2 trip', trig: 'Tanggal KIR dibandingkan dengan log perjalanan', lv: 'Kritis', st: 'Perlu Keputusan', date: '29/11 16.20', view: 'detail-temuan' }],
        hist: [] },
      { plate: 'B 3307 KLM', type: 'Sedan', model: 'Toyota Camry', pool: 'Pool Transportasi VIP', mgr: 'Budi Santoso', ready: 'Siap Jalan', odo: '27.510 km', kir: 'Berlaku s.d. 08/2027', rank: 3,
        audits: [],
        hist: [] },
      { plate: 'B 9014 PQR', type: 'Sedan', model: 'Toyota Corolla Altis', pool: 'Pool Kantor Pusat', mgr: 'Budi Santoso', ready: 'Siap Jalan', odo: '44.120 km', kir: 'Berlaku s.d. 05/2027', rank: 4,
        audits: [],
        hist: [] },
      { plate: 'B 6602 TRE', type: 'Sedan', model: 'Toyota Innova Zenix', pool: 'Pool Transportasi VIP', mgr: 'Dewi Anggraini', ready: 'Siap Jalan', odo: '34.880 km', kir: 'Berlaku s.d. 11/2027', rank: 5,
        audits: [{ src: 'Otomatis', cat: 'Perawatan', why: 'Odometer nota servis beda 880 km dari telemetri', trig: 'Nota servis dibandingkan dengan odometer telemetri', lv: 'Sedang', st: 'Menunggu Manajer', date: '28/11 11.30', view: 'detail-temuan' },
          { src: 'Otomatis', cat: 'Perawatan', why: 'Servis 40.000 km terlewat 1.200 km, tetap dinyatakan siap', trig: 'Jadwal servis dibandingkan dengan status siap', lv: 'Sedang', st: 'Perlu Keputusan', date: '30/11 06.30', view: 'detail-temuan' }],
        hist: [] },
      { plate: 'B 1234 XY', type: 'Bus', model: 'Mercedes-Benz OH 1626', pool: 'Pool Kantor Pusat', mgr: 'Budi Santoso', ready: 'Siap Jalan', odo: '105.600 km', kir: 'Berlaku s.d. 01/2027', rank: 6,
        audits: [
          { src: 'Otomatis', cat: 'Checklist', why: 'Dinyatakan siap tanpa checklist pagi', trig: 'Status siap dibandingkan dengan log checklist', lv: 'Tinggi', st: 'Perlu Keputusan', date: '30/11 06.05', view: 'detail-temuan' }], hist: [] },
      { plate: 'B 4470 UVW', type: 'Sedan', model: 'Toyota Innova Reborn', pool: 'Pool Transportasi VIP', mgr: 'Dewi Anggraini', ready: 'Siap Jalan', odo: '52.300 km', kir: 'Berlaku s.d. 07/2027', rank: 7,
        audits: [], hist: [] },
      { plate: 'B 5521 NNO', type: 'Hiace', model: 'Toyota Hiace Commuter', pool: 'Pool Operasional Regional 1', mgr: 'Siti Rahmawati', ready: 'Siap Jalan', odo: '88.300 km', kir: 'Berlaku s.d. 02/2027', rank: 8,
        audits: [], hist: [] },
      { plate: 'B 8812 FAD', type: 'Hiace', model: 'Toyota Hiace Premio', pool: 'Pool Operasional Regional 2', mgr: 'Siti Rahmawati', ready: 'Siap Jalan', odo: '61.240 km', kir: 'Berlaku s.d. 09/2027', rank: 9, audits: [], hist: [] },
      { plate: 'B 2207 GHT', type: 'Sedan', model: 'Toyota Camry', pool: 'Pool Kantor Pusat', mgr: 'Dewi Anggraini', ready: 'Siap Jalan', odo: '19.880 km', kir: 'Berlaku s.d. 12/2027', rank: 10, audits: [], hist: [] },
      { plate: 'B 5108 GTA', type: 'Bus', model: '', pool: '', mgr: 'Budi Santoso', ready: 'Siap Jalan', odo: '', kir: 'Berlaku s.d. 10/2027', rank: 11, audits: [], hist: [] },
    ];
  }

    const openOf = v => v.audits.filter(a => a.st !== 'Selesai');
    const ITEM_OF = a => /KIR/.test(a.why) ? 'kir' : /diblokir/.test(a.why) ? 'blokir'
      : /Servis/.test(a.why) ? 'servis' : /nota/.test(a.why) ? 'nota' : /checklist pagi/.test(a.why) ? 'precheck' : 'fisik';
    const auditKey = 'nexa_vehicle_decisions_v1';
    const gov = window.NEXA_DRIVER_AUDIT_GOV;
    const results = { confirm: 'Valid', reject: 'Tidak Valid', inconclusive: 'Tidak Dapat Disimpulkan', clarify: 'Menunggu klarifikasi' };
    const auditId = (vehicle, item) => [vehicle.plate, ITEM_OF(item), item.date].join('|');
    function applyDecision(v, a, result) {
      if (!result || !Object.hasOwn(results, result.key)) return;
      a.st = result.key === 'clarify' ? 'Menunggu Manajer' : 'Selesai';
      a.decision = results[result.key];
      a.note = String(result.note || '');
      if (result.key === 'confirm') {
        a.followUp = result.followUp || gov.startFollowUp({ unit: v.pool }, { assignee: v.mgr });
        a.st = a.followUp.stage === 'CLOSED' ? 'Selesai' : gov.stageMeta(a.followUp.stage).label;
      }
    }
    function loadDecisions() {
      const records = JSON.parse(localStorage.getItem(auditKey) || '{}');
      if (!records || typeof records !== 'object' || Array.isArray(records)) throw new Error();
      return records;
    }

  function readVehicles() {
    const records = loadDecisions();
    const vehicles = createVehicles();
    for (const v of vehicles) {
      for (const a of v.audits) applyDecision(v, a, records[auditId(v, a)]);
    }
    return vehicles;
  }

  // Gunakan tahapan dan validasi bukti yang sama tanpa memasukkan kendaraan ke Nilai Driver.
  function updateFollowUp(id, action, payload) {
    const records = loadDecisions();
    const record = records[id];
    if (record?.key !== 'confirm') return { ok: false, error: 'Keputusan Valid tidak ditemukan.' };
    const vehicle = readVehicles().find(v => v.audits.some(a => auditId(v, a) === id));
    const item = vehicle?.audits.find(a => auditId(vehicle, a) === id);
    if (!item) return { ok: false, error: 'Temuan kendaraan tidak ditemukan.' };
    const finding = { id, status: 'VALID', unit: vehicle.pool, followUp: item.followUp, history: record.history || [] };
    const store = {
      saveState() {
        record.followUp = finding.followUp;
        record.history = finding.history;
        try {
          localStorage.setItem(auditKey, JSON.stringify(records));
          return true;
        } catch { return false; }
      }
    };
    return action(store, { findings: [finding] }, id, payload);
  }

  return { TODAY, createVehicles, readVehicles, openOf, ITEM_OF, auditKey, auditId, applyDecision, loadDecisions, updateFollowUp };
})();
