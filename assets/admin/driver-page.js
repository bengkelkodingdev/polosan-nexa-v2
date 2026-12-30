/* Halaman Data Driver: kolom, filter, kartu, dan isi detail (#DRV-001).
   Data dari driver-data.js; daftar, pilih, hapus, dan alamatnya dari assets/ui/data-page.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { date } = NexaList;
  const { name, avatar, props, tile, panel } = NexaDataPage.parts;

  let page = null;

  const NO_VEHICLE = DriverData.FLEET[0];
  const plotted = (d) => d.vehicle && d.vehicle !== NO_VEHICLE.value;
  const check = (value) => NexaStatus.html(NexaStatus.check(value));
  const account = (d) => NexaStatus.html(NexaStatus.account(d.status));
  const plotLink = (label) => `<button type="button" class="btn-link" data-act="plot">${label}</button>`;
  const sub = (text) => `<span class="row-sub">${esc(text)}</span>`;
  // Isian yang boleh dikosongkan di formulir.
  const optional = (value) => esc(value || '—');
  const option = (value) => ({ value, label: value });

  // ─── Daftar ───
  const simState = (d) => DriverData.simState(DriverData.firstSim(d).exp);
  const simUntil = (d) => date(DriverData.firstSim(d).exp) + (d.sims.length > 1 ? ` · +${d.sims.length - 1} SIM` : '');
  const vehicleHtml = (d) => (plotted(d) ? `${esc(d.vehicle)}${sub(d.assign)}` : plotLink('Plot Armada'));

  // Jenis SIM dan MCU tidak punya kolom sendiri, tetapi tetap bisa dicari.
  function texts(d) {
    const health = DriverData.health(d);
    return [d.id, d.name, d.phone, ...d.sims.map((s) => s.type), d.mcu ? `MCU ${date(d.mcu)}` : 'MCU belum ada',
      NexaStatus.check(health.value).label, health.time, NexaStatus.check(simState(d)).label, simUntil(d), ...(plotted(d) ? [d.vehicle, d.assign] : []), d.status];
  }

  const FILTERS = [
    { key: 'license', label: 'Tipe SIM', options: () => [{ value: '', label: 'Semua Tipe SIM' }, ...DriverData.SIM_TYPES.map(option)], test: (d, type) => d.sims.some((s) => s.type === type) },
    {
      key: 'expiry', label: 'Masa SIM', test: (d, state) => simState(d) === state,
      options: () => [{ value: '', label: 'Semua Masa SIM' }, { value: 'BERLAKU', label: 'Berlaku' }, { value: '≤60 HARI', label: 'Hampir Kedaluwarsa (≤60 hari)' }, { value: 'KEDALUWARSA', label: 'Kedaluwarsa' }],
    },
  ];
  const COLUMNS = [
    { head: 'Driver', html: (d) => name(d.id, d.name, d.phone) },
    { head: 'Kesehatan Pra-Trip', html: (d) => check(DriverData.health(d).value) },
    { head: 'Masa Berlaku SIM', html: (d) => `${check(simState(d))}<span class="row-sub sim-until">${esc(simUntil(d))}</span>`, wide: 1 },
    { head: 'Armada Terplot', html: vehicleHtml, wide: 1 },
    { head: 'Status Akun', html: account, wide: 2 },
  ];

  const cardHtml = (d, checkbox) => `<header>${checkbox}<span class="card-type">Driver</span>${account(d)}</header>
      <div class="card-id">${avatar(d.name)}<div><h2>${name(d.id, d.name)}</h2>${sub(d.phone)}</div></div>
      <div class="chips">${d.sims.map((s) => `<span>${esc(s.type)}</span>`).join('')}</div>
      <div class="card-line">${icon('id-card')}<div>${check(simState(d))} <span class="quiet">${esc(simUntil(d))}</span></div></div>
      <div class="card-line">${icon('truck')}<div>${vehicleHtml(d)}</div></div>
      <div class="card-line">${icon('heart-pulse')}${check(DriverData.health(d).value)}</div>`;

  // ─── Detail ───
  function bodyHtml(d) {
    const health = DriverData.health(d);
    const mcu = NexaStatus.check(DriverData.simState(d.mcu));
    return panel({
      title: 'Status Akun', side: account(d), span: 3, className: 'driver-account',
      body: `<div class="driver-id">${avatar(d.name)}<h2>${esc(d.id)}</h2></div>
        ${props([['No. Pegawai', optional(d.nip)], ['Unit Kerja', esc(d.unit)], ['Tipe Penugasan', esc(d.assign)], ['Nomor Telepon', esc(d.phone)], ['Email', optional(d.email)], ['Alamat Domisili', optional(d.addr)]])}`,
    }) + panel({
      title: 'Armada Terplot', side: plotLink('Atur Plotting'), span: 1, className: 'driver-vehicle',
      body: `<p>${icon('truck')}${esc(plotted(d) ? d.vehicle : NO_VEHICLE.label)}</p>`,
    }) + `<dl class="tiles">${tile('heart-pulse', 'Kesehatan Pra-Trip', check(health.value) + (health.time ? sub(health.time) : ''))}
      ${tile(d.inc ? 'triangle-alert' : 'shield-check', 'Jumlah Insiden', `<span${d.inc ? ' class="status-bad"' : ''}>${esc(d.inc)} incidents</span>`)}
      ${tile('clipboard-check', 'Status MCU', `<span class="status-${mcu.tone}">${d.mcu ? `Berlaku s/d ${date(d.mcu)}` : mcu.label}</span>`)}
      ${tile('calendar', 'Tanggal Bergabung', date(d.join))}</dl>`;
  }

  const tabsOf = (d) => [
    {
      key: 'sims', label: 'Informasi SIM', heads: ['Tipe SIM', 'Nomor SIM', 'Berlaku s/d', 'Status'], empty: 'Belum ada',
      rows: d.sims.map((s) => [`<b>${esc(s.type)}</b>`, esc(s.num), date(s.exp), check(DriverData.docState(s.exp))]),
    },
    {
      key: 'docs', label: 'Dokumen', heads: ['Dokumen', 'Berlaku Sampai', 'Sumber', 'Status'],
      rows: DriverData.docs(d).map((x) => [`<b>${esc(x.name)}</b>`, esc(x.until), esc(x.source), check(x.state)]),
    },
    {
      key: 'trips', label: 'Riwayat Mobil yang Dipakai', heads: ['Tanggal', 'Kendaraan', 'Tujuan / Jarak', 'Temuan'], empty: 'Belum ada perjalanan.',
      rows: d.trips.map((t) => [date(t.date), `<b>${esc(t.plate)}</b>`, `${esc(t.dest)}<small>${esc(t.km)} km</small>`, t.finding === '-' ? '—' : `<b class="status-warn">${esc(t.finding)}</b>`]),
    },
    { key: 'performance', label: 'Performa & Keamanan', heads: [], rows: [], empty: 'Belum ada data performa untuk driver ini.', count: '' },
  ].map((t) => ({ count: t.rows.length, ...t }));

  const detail = (d) => ({
    title: d.name, crumb: d.id, body: bodyHtml(d), tabs: tabsOf(d),
    actions: `<button type="button" class="btn" data-act="suspend">${d.status === 'Suspended' ? `${icon('circle-check')}Aktifkan` : `${icon('ban')}Suspend`}</button>
      <button type="button" class="btn" data-act="edit">${icon('pencil')}Edit</button>
      <button type="button" class="btn btn-danger-quiet" data-act="remove">${icon('trash-2')}Hapus</button>`,
  });

  function verifyButton() {
    const waiting = DriverData.queue().filter((q) => !q.decision).length;
    return `<button type="button" class="btn list-verify" data-act="verify" aria-label="${`Verifikasi Dokumen ${waiting || ''}`.trim()}">${icon('file-check-2')}<span>Verifikasi Dokumen</span>${waiting ? `<b>${waiting}</b>` : ''}</button>`;
  }

  // { onAdd(), onEdit(id), onPlot(id), onQueue() }
  function start(handlers) {
    const names = (ids) => ids.map((id) => DriverData.get(id).name);
    const ACTIONS = {
      plot: handlers.onPlot,
      edit: handlers.onEdit,
      verify: () => handlers.onQueue(),
      suspend(id) {
        const status = DriverData.toggleSuspend(id);
        page.refresh();
        NexaUI.toast(`Status pengemudi "${DriverData.get(id).name}" diubah menjadi ${status}.`);
      },
    };
    page = NexaDataPage.start({
      key: 'driver', title: 'Driver', subtitle: 'SIM, kesehatan, dan armada setiap pengemudi',
      add: { label: 'Tambah', run: handlers.onAdd }, actions: verifyButton,
      noun: 'driver', empty: 'Tidak ada driver yang cocok. Ubah pencarian atau filter.',
      rows: DriverData.drivers, id: (d) => d.id, name: (d) => d.name, texts,
      filters: FILTERS, columns: COLUMNS, card: cardHtml, viewKey: 'nexa-driver-view',
      remove: {
        hint: 'Centang driver yang ingin dihapus dulu.',
        title: (ids) => (ids.length === 1 ? `Hapus ${names(ids)[0]}?` : `Hapus ${ids.length} driver?`),
        body: (ids) => (ids.length === 1 ? '' : names(ids).join(', ') + '. ') + 'Apakah Anda yakin ingin menghapus data pengemudi yang dipilih?',
        run: DriverData.remove,
        done: () => 'Data driver berhasil dihapus!',
      },
      detail,
      onAct: (act, id) => ACTIONS[act](id),
    });
  }

  root.DriverPage = { start, refresh: () => page.refresh(), show: (id) => page.show(id) };
})(window);
