/* Halaman Mutasi & Penghapusan: tab Pengajuan dan tab Saran Auditor (#saran), beserta detailnya (#MUT-007, #SAR-005).
   Datanya dari SaleFlow (assets/sale-flow.js); dialognya di mutation-form.js. */
(function (root) {
  const { esc } = NexaUI;
  const { date } = NexaList;
  const { name, props, panel } = NexaDataPage.parts;
  const { MOVE, TYPES, model, reasons, basis } = MutationForm;
  let page = null;

  const option = (item) => ({ value: item, label: item });
  const status = (item) => NexaStatus.html(NexaStatus.flow(item.status));
  const requests = () => SaleFlow.state().requests.sort((a, b) => b.id - a.id);
  const allSuggestions = () => SaleFlow.state().suggestions;
  // Yang sudah diajukan pindah ke tab Pengajuan. Yang perlu ditinjau paling atas, lalu yang terbaru.
  const suggestions = () => allSuggestions().filter((s) => s.status === 'Terkirim' || s.status === 'Ditolak Admin')
    .sort((a, b) => (a.status === 'Terkirim' ? 0 : 1) - (b.status === 'Terkirim' ? 0 : 1) || (a.id < b.id ? 1 : -1));
  const pending = () => suggestions().filter((s) => s.status === 'Terkirim').length;
  const SUGGESTION_STATUS = { Terkirim: 'Menunggu', 'Ditolak Admin': 'Ditolak' };
  const suggestionStatus = (s) => status({ status: SUGGESTION_STATUS[s.status] });
  const source = (r) => (r.suggestionId ? `Saran Auditor ${r.suggestionId}` : 'Diajukan Admin');

  // ─── Detail ───
  const block = (title, html, side = '') => `<section class="text-block"><h4>${title}${side ? ` <span>${side}</span>` : ''}</h4>${html}</section>`;
  const vehicleHtml = (item) => `<h2>${esc(item.plate)}</h2><p class="detail-sub">${esc(item.model || model(item.plate))}</p>`;
  const basisHtml = ({ basis: b }) => block('Dasar saat saran dikirim', props([
    ['Odometer', FleetMaster.fmtKm(b.odo)], ['Tahun', `${esc(b.year)} · ${esc(b.age)} th`], ['Servis 12 bulan', `${esc(b.serviceCount)}× · ${FleetMaster.fmtRp(b.serviceCost)}`],
  ]));
  const notesHtml = (s) => block('Alasan Auditor', reasons(s))
    + block('Catatan Auditor', `<p>${esc(s.note)}</p>`, `· ${esc(s.auditor)} · ${date(s.sentAt)}`)
    + (s.adminAt ? block(s.status === 'Ditolak Admin' ? 'Alasan penolakan Admin' : 'Catatan Admin', `<p>${esc(s.adminNote || 'Tanpa catatan')}</p>`, `· ${date(s.adminAt)}`) : '');

  function requestDetail(r) {
    const sug = r.suggestionId && allSuggestions().find((s) => s.id === r.suggestionId);
    return {
      title: r.code,
      actions: r.status === 'Menunggu' ? '<button type="button" class="btn btn-danger-quiet" data-act="cancel">Batalkan</button>' : '',
      body: panel({
        title: 'Status Persetujuan', side: status(r), span: sug ? 2 : 4,
        body: vehicleHtml(r) + props([
          ['Jenis Pengajuan', esc(r.type)], ['Tanggal Efektif', date(r.date)], ['Perubahan', `${esc(r.from)} → ${esc(r.to)}`],
          ['Approver', esc(r.approver || 'Executive')], ['Sumber', esc(source(r))],
        ]) + block('Alasan Pengajuan', `<p>${esc(r.reason)}</p>`) + (r.execNote ? block('Catatan Executive', `<p>${esc(r.execNote)}</p>`) : ''),
      }) + (sug ? panel({ title: `Saran Auditor ${sug.id}`, span: 2, body: basisHtml(sug) + notesHtml(sug) }) : ''),
    };
  }

  const suggestionDetail = (s) => ({
    title: s.id,
    actions: s.status === 'Terkirim' ? '<button type="button" class="btn btn-danger-quiet" data-act="reject">Tolak Saran</button><button type="button" class="btn btn-primary" data-act="forward">Buat Pengajuan</button>' : '',
    body: panel({ title: 'Status', side: suggestionStatus(s), span: 2, body: vehicleHtml(s) + basisHtml(s) }) + panel({ title: 'Saran Auditor', span: 2, body: notesHtml(s) }),
  });

  async function cancel(code) {
    const r = requests().find((x) => x.code === code);
    const yes = await NexaUI.confirm({ title: 'Batalkan Pengajuan?', body: `Pengajuan untuk ${r.plate} akan dibatalkan.`, confirmLabel: 'Batalkan Pengajuan' });
    if (!yes) return;
    const result = SaleFlow.cancelRequest(r.id);
    NexaUI.toast(result.ok ? 'Pengajuan dibatalkan' : result.error);
  }
  const ACTIONS = {
    cancel,
    forward: MutationForm.openFrom,
    reject: MutationForm.openReject,
    reset() {
      SaleFlow.reset();
      NexaUI.toast('Data contoh dikembalikan');
    },
  };

  // ─── Daftar ───
  const filter = (key, label, all, options, test) => ({ key, label, options: () => [{ value: '', label: all }, ...options], test });
  const REQUESTS = {
    key: 'requests', label: 'Pengajuan', count: () => requests().length,
    noun: 'pengajuan', empty: 'Tidak ada pengajuan yang cocok.',
    rows: requests, id: (r) => r.code,
    texts: (r) => [r.code, `${r.plate} ${r.model}`, r.type, `${r.from} → ${r.to}`, r.reason, date(r.date), r.status, r.approver, source(r)],
    filters: [
      filter('type', 'Jenis', 'Semua Jenis', TYPES.map(option), (r, wanted) => r.type === wanted),
      filter('status', 'Status', 'Semua Status', ['Menunggu', 'Disetujui', 'Ditolak'].map(option), (r, wanted) => r.status === wanted),
      filter('source', 'Sumber', 'Semua Sumber', [{ value: 'manual', label: 'Diajukan Admin' }, { value: 'saran', label: 'Dari Saran Auditor' }], (r, wanted) => (wanted === 'saran') === Boolean(r.suggestionId)),
    ],
    columns: [
      { head: 'Mobil Dinas', html: (r) => name(r.code, r.plate, r.model) },
      { head: 'Status', html: status },
      { head: 'Jenis', html: (r) => esc(r.type) + (r.suggestionId ? '<span class="row-sub">Saran Auditor</span>' : ''), wide: 1 },
      { head: 'Dari → Ke', html: (r) => `${esc(r.from)} → ${esc(r.to)}`, wide: 1 },
      { head: 'Tanggal', html: (r) => date(r.date), wide: 2 },
    ],
  };
  const SUGGESTIONS = {
    key: 'suggestions', label: 'Saran Auditor', hash: 'saran', count: () => pending() || '',
    noun: 'saran', empty: 'Tidak ada saran yang perlu ditindaklanjuti.',
    rows: suggestions, id: (s) => s.id,
    texts: (s) => [s.id, `${s.plate} ${model(s.plate)}`, SUGGESTION_STATUS[s.status], ...s.reasons.map((key) => SaleFlow.REASONS[key]), s.auditor, date(s.sentAt), basis(s), s.note],
    filters: [filter('status', 'Status', 'Semua Saran', Object.entries(SUGGESTION_STATUS).map(([value, label]) => ({ value, label })), (s, wanted) => s.status === wanted)],
    columns: [
      { head: 'Kendaraan', html: (s) => name(s.id, s.plate, model(s.plate)) },
      { head: 'Status', html: suggestionStatus },
      { head: 'Alasan', html: (s) => esc(SaleFlow.REASONS[s.reasons[0]]) + (s.reasons.length > 1 ? ` +${s.reasons.length - 1}` : ''), wide: 1 },
      { head: 'Auditor', html: (s) => `${esc(s.auditor)}<span class="row-sub">${date(s.sentAt)}</span>`, wide: 1 },
      { head: 'Dasar', html: basis, wide: 2 },
    ],
    note: '<span>Saran yang sudah diajukan pindah ke tab Pengajuan.</span> <button type="button" class="btn-link" data-act="reset">Setel ulang contoh</button>',
  };

  function start() {
    page = NexaDataPage.start({
      key: 'mutation', title: 'Mutasi & Penghapusan', subtitle: 'Perpindahan dan pelepasan aset mobil dinas',
      add: { label: 'Ajukan Mutasi', run: MutationForm.openAdd },
      stats: () => {
        const list = requests();
        const moves = list.filter((r) => r.type === MOVE).length;
        return [
          { label: 'Saran perlu ditinjau', value: pending() }, { label: 'Menunggu Executive', value: list.filter((r) => r.status === 'Menunggu').length },
          { label: 'Mutasi Unit', value: moves }, { label: 'Penarikan & Pelepasan', value: list.length - moves },
        ];
      },
      views: [REQUESTS, SUGGESTIONS],
      detail: (row) => (row.code ? requestDetail(row) : suggestionDetail(row)),
      onAct: (act, id) => ACTIONS[act](id),
    });
  }

  // Setiap perubahan, termasuk dari Auditor atau Executive di tab lain, langsung tampil.
  SaleFlow.subscribe(() => page && page.refresh());
  root.MutationPage = { start, show: (id) => page.show(id), view: (key) => page.view(key) };
})(window);
