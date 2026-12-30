/* Halaman Perbaikan: kolom, filter, dan kartu angka. Detail dan persetujuannya di maint-detail.js. */
(function (root) {
  const { esc } = NexaUI;
  let page = null;

  function start() {
    page = NexaDataPage.start({
      key: 'repair', title: 'Perbaikan', subtitle: 'Permintaan dari Manager yang menunggu tindak lanjut',
      stats: () => MaintDetail.stats('repair'),
      noun: 'perbaikan', empty: 'Tidak ada permintaan perbaikan aktif.',
      rows: () => MaintData.active('repair'), id: (item) => item.id, texts: MaintDetail.texts,
      filters: [MaintDetail.statusFilter],
      columns: [
        MaintDetail.vehicle, MaintDetail.status,
        { head: 'Masalah', html: (item) => esc(NexaList.brief(item.issue)), wide: 1 },
        { head: 'Sumber Pengajuan', html: (item) => esc(item.requester), wide: 2 },
        { head: 'Biaya', html: (item) => MaintDetail.rupiah(item.cost), num: true, wide: 1 },
      ],
      detail: MaintDetail.detail,
      onAct: (act, id) => MaintDetail.onAct(act, id, page),
    });
  }

  root.RepairPage = { start, show: (id) => page.show(id) };
})(window);
