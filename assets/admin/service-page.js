/* Halaman Servis Berkala: kolom, filter, dan kartu angka. Detail dan persetujuannya di maint-detail.js. */
(function (root) {
  const { esc } = NexaUI;
  let page = null;

  function start() {
    page = NexaDataPage.start({
      key: 'service', title: 'Servis Berkala', subtitle: 'Jadwal dan pengajuan perawatan dari Manager',
      stats: () => MaintDetail.stats('service'),
      noun: 'servis', empty: 'Tidak ada jadwal atau pengajuan servis aktif.',
      rows: () => MaintData.active('service'), id: (item) => item.id, texts: MaintDetail.texts,
      filters: [
        { key: 'type', label: 'Jenis Servis', options: () => [{ value: '', label: 'Semua Jenis Servis' }, ...MaintData.SERVICE_TYPES.map((value) => ({ value, label: value }))], test: (item, wanted) => item.serviceType === wanted },
        MaintDetail.statusFilter,
      ],
      columns: [
        MaintDetail.vehicle, MaintDetail.status, MaintDetail.service,
        { head: 'Tanggal Servis', html: (item) => NexaList.date(item.date), wide: 2 },
        { head: 'Servis Berikutnya (Km)', html: (item) => (item.nextKm ? MaintDetail.km(item.nextKm) : '-'), num: true, wide: 1 },
      ],
      detail: MaintDetail.detail,
      onAct: (act, id) => MaintDetail.onAct(act, id, page),
    });
  }

  root.ServicePage = { start, show: (id) => page.show(id) };
})(window);
