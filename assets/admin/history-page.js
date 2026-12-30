/* Halaman Riwayat Perawatan: tab Perbaikan dan Servis (#servis) yang sudah selesai. Detailnya di maint-detail.js. */
(function (root) {
  const { esc } = NexaUI;
  const { rupiah } = MaintDetail;
  let page = null;

  const proofs = (item) => `${1 + (item.photos ? item.photos.length : 1)} bukti`;
  const view = (kind, label, more) => ({
    key: kind, label, count: () => MaintData.done(kind).length,
    rows: () => MaintData.done(kind), id: (item) => item.id, texts: (item) => [...MaintDetail.texts(item), proofs(item)],
    filters: [], ...more,
  });
  const DATE = { head: 'Tanggal', html: (item) => NexaList.date(item.date), wide: 1 };
  const COST = { head: 'Biaya', html: (item) => rupiah(item.cost), num: true };

  function start() {
    page = NexaDataPage.start({
      key: 'history', title: 'Riwayat Perawatan', subtitle: 'Perbaikan dan servis yang sudah selesai', sharedSearch: true,
      stats: () => {
        const [repair, service] = [MaintData.done('repair'), MaintData.done('service')];
        return [
          { label: 'Riwayat Perbaikan', value: repair.length }, { label: 'Riwayat Servis', value: service.length },
          { label: 'Total Biaya Selesai', value: rupiah([...repair, ...service].reduce((sum, item) => sum + Number(item.cost || 0), 0)) },
        ];
      },
      views: [
        view('repair', 'Riwayat Perbaikan', {
          noun: 'perbaikan', empty: 'Belum ada riwayat perbaikan selesai.',
          columns: [
            MaintDetail.vehicle,
            { head: 'Masalah', html: (item) => `${esc(NexaList.brief(item.issue))}<span class="row-sub">${esc(item.shop)}</span>`, wide: 1 },
            DATE, { head: 'Bukti', html: proofs, wide: 2 }, COST,
          ],
        }),
        view('service', 'Riwayat Servis', {
          hash: 'servis', noun: 'servis', empty: 'Belum ada riwayat servis selesai.',
          columns: [MaintDetail.vehicle, MaintDetail.service, DATE, { head: 'Servis Berikutnya (Km / Tanggal)', html: MaintDetail.next, wide: 2 }, COST],
        }),
      ],
      detail: MaintDetail.detail,
      onAct: (act, id) => MaintDetail.onAct(act, id, page),
    });
  }

  root.HistoryPage = { start, show: (id) => page.show(id) };
})(window);
