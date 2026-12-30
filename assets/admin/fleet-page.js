/* Halaman Data Mobil Dinas: kolom, filter, kartu, dan isi detail (#B-7720-SDA).
   Data dari fleet-data.js; daftar, pilih, hapus, dan alamatnya dari assets/ui/data-page.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { date } = NexaList;
  const { name, props, tile, panel } = NexaDataPage.parts;

  // Ilustrasi per tipe, sama dengan halaman Manager (assets/manager.js).
  const WHEELS = (y) => `<circle cx="16" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="16" cy="${y}" r="1.8" fill="#9aa3bf"/><circle cx="48" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="48" cy="${y}" r="1.8" fill="#9aa3bf"/>`;
  const VEH_SVG = {
    Bus: `<rect x="3" y="5" width="58" height="20" rx="4" fill="#2563eb"/><rect x="7" y="9" width="44" height="7" rx="1.5" fill="#dbeafe"/><path d="M18 9v7M29 9v7M40 9v7" stroke="#2563eb" stroke-width="1.2"/><rect x="53" y="9" width="5" height="10" rx="1" fill="#dbeafe"/><rect x="3" y="19" width="58" height="2" fill="#1d4ed8"/>${WHEELS(25)}`,
    Hiace: `<path d="M5 24V12q0-5 5-5h31q4 0 7 3l8 7q3 2 3 5v2z" fill="#e5e7eb" stroke="#9aa3bf"/><path d="M10 10h13v6H10zM26 10h12v6H26z" fill="#bfdbfe"/><path d="M41 10h1q3 0 5 2l4 4H41z" fill="#bfdbfe"/><rect x="5" y="19" width="54" height="1.6" fill="#2563eb"/>${WHEELS(24)}`,
    'Mobil Dinas': `<path d="M4 23v-5q0-3 3-3h8l6-6q2-2 5-2h12q3 0 5 2l6 6h6q5 0 5 4v4z" fill="#475569"/><path d="M23 9.5h7v5.5H18zM33 9.5h5q2 0 3 1.5l3.5 4H33z" fill="#cbd5e1"/>${WHEELS(23)}`,
  };

  let page = null;

  const km = (n) => Number(n || 0).toLocaleString('id-ID') + ' km';
  const check = (value) => NexaStatus.html(NexaStatus.check(value));
  const initials = (person) => person.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  const plain = (value) => ({ value, label: value });
  const filter = (key, label, all, options) => ({ key, label, options: () => [{ value: '', label: all }, ...options()], test: (v, value) => FleetList.fits(v, key, value) });
  const plotLink = (label) => `<button type="button" class="btn-link" data-act="plot">${label}</button>`;

  const FILTERS = [
    filter('status', 'Status', 'Semua Status', () => [...NexaStatus.VEHICLE_ORDER.map((value) => ({ value, label: NexaStatus.vehicle(value).label })), { value: 'MAINTENANCE', label: 'Maintenance' }]),
    filter('cat', 'Kategori', 'Semua Kategori', () => ['Pool', 'Melekat'].map(plain)),
    filter('type', 'Tipe', 'Semua Tipe', () => FleetData.types().map(plain)),
    filter('unit', 'Unit Kerja', 'Semua Unit Kerja', () => FleetData.UNITS.map((value) => ({ value, label: value.replace('Operasional ', '') }))),
  ];

  // ─── Daftar ───
  const avatar = (person) => `<i class="avatar" aria-hidden="true">${esc(initials(person))}</i>`;
  function driverHtml(v) {
    const driver = FleetList.driver(v);
    if (!driver) return plotLink('Plot Driver');
    return `<span class="driver">${avatar(driver.name)}<span>${esc(driver.name)}${driver.more ? ` +${driver.more}` : ''}</span></span>`;
  }
  function poolHtml(v) {
    const pool = FleetList.pool(v);
    return `<span class="pool"><b>${esc(pool.cat)}</b> ${esc(pool.place)}</span>`;
  }

  const COLUMNS = [
    { head: 'Kendaraan', html: (v) => name(v.plate, v.plate, `${v.brand} ${v.model}`) },
    { head: 'Status', html: (v) => NexaStatus.html(NexaStatus.vehicle(v.status)) },
    { head: 'Driver', html: driverHtml, wide: 1 },
    { head: 'Pool', html: poolHtml, wide: 1 },
    { head: 'Odometer', html: (v) => km(v.odo), num: true, wide: 2 },
  ];

  // Model berupa kode (OH 1626, RK8) baru jelas kalau disertai mereknya.
  const cardName = (v) => (/[a-z]/.test(v.model) ? v.model : `${v.brand} ${v.model}`);
  const cardHtml = (v, checkbox) => `<header>${checkbox}<span class="card-type">${esc(v.type)}</span>${NexaStatus.html(NexaStatus.vehicle(v.status))}</header>
      <div class="card-id"><svg class="vehicle" viewBox="0 0 64 32" aria-hidden="true">${VEH_SVG[v.type] || VEH_SVG['Mobil Dinas']}</svg>
        <div><h2>${name(v.plate, cardName(v))}</h2><span class="row-sub">${esc(v.plate)}</span></div></div>
      <div class="chips"><span>${esc(v.year)}</span><span>${km(v.odo)}</span></div>
      <div class="card-line">${icon('map-pin')}${poolHtml(v)}</div>
      <div class="card-line">${driverHtml(v)}</div>`;

  // ─── Detail ───
  function bodyHtml(v) {
    const status = NexaStatus.vehicle(v.status);
    return panel({
      title: 'Status', span: 3, className: 'status-card',
      side: `${v.maintenance ? `<span class="maintenance">${icon('wrench')}Maintenance</span>` : ''}${NexaStatus.html(status)}`,
      body: `<h2>${esc(v.brand)} ${esc(v.model)}</h2>
        ${v.reason ? `<div class="reason reason-${status.tone}"><h3>Alasan status &amp; catatan</h3><p>${esc(v.reason)}</p></div>` : ''}
        ${props([['Unit Kerja', esc(v.unit)], ['Kategori', esc(v.cat)], ['Pemegang', esc(v.holder)], ['No. Rangka', esc(v.vin)]])}`,
    }) + panel({
      title: 'Driver Terplot', span: 1, className: 'driver-card', side: plotLink('Atur Plotting Driver'),
      body: v.drivers.length ? `<ul>${v.drivers.map((driver) => `<li>${avatar(driver)}<span>${esc(driver)}</span></li>`).join('')}</ul>` : '<p>Belum ada driver terplot</p>',
    }) + `<dl class="tiles">${tile('gauge', 'Odometer', km(v.odo))}
      ${tile('satellite', 'Sensor GPS', v.cat === 'Melekat' ? '<span class="gps-off">Tidak dilacak</span>' : '<span class="gps-on">Online</span>')}
      ${tile('fuel', 'Mesin / BBM', `${esc(v.engine)} · ${esc(v.fuel)}`)}${tile('truck', 'Tipe / Tahun', `${esc(v.type)} · ${esc(v.year)}`)}</dl>`;
  }

  const tabsOf = (v) => [
    {
      key: 'docs', label: 'Dokumen',
      heads: ['Dokumen', 'Berlaku Sampai', 'Status'],
      rows: FleetData.docs(v).map((d) => [`<b>${esc(d.name)}</b>`, date(d.iso), check(d.state)]),
      note: 'Batas peringatan 60 hari sebelum kedaluwarsa.',
    },
    {
      key: 'usage', label: 'Riwayat Pemakaian',
      heads: ['Tanggal / Driver', 'Tujuan / KM', 'Pra / Pasca (Status Kesiapan)', 'Temuan (Catatan)'],
      rows: FleetData.usage(v.plate).map((u) => [
        `${date(u.date)}<b>${esc(u.driver)}</b>`,
        `${esc(u.dest)}<small>${u.from.toLocaleString('id-ID')} – ${u.to.toLocaleString('id-ID')} km</small>`,
        `${check(u.pre)} / ${check(u.post)}`,
        u.finding === '-' ? '—' : `<b class="status-warn">${esc(u.finding)}</b>`,
      ]),
      empty: v.cat === 'Melekat' ? 'Kendaraan Melekat tidak masuk alur pra/pasca-trip. Riwayat dari inspeksi aset berkala.' : 'Belum ada perjalanan tercatat.',
      note: 'Dari checklist pra/pasca-trip driver · read-only',
    },
    {
      key: 'service', label: 'Riwayat Perawatan',
      heads: ['Tanggal', 'Servis', 'Odometer', 'Biaya'],
      rows: FleetData.services(v.plate).map((s) => [date(s.date), `<b>${esc(s.kind)}</b>`, km(s.odo), `Rp ${s.cost.toLocaleString('id-ID')}`]),
      empty: 'Belum ada catatan perawatan.',
      note: 'Verifikasi perawatan dikelola di menu Perbaikan, Servis Berkala &amp; Riwayat. <a href="admin-maintenance-history.html">Buka Riwayat Perawatan</a>',
    },
    {
      key: 'plotting', label: 'Plotting Driver',
      heads: ['Driver', 'SIM & Masa Berlaku', 'Kesehatan Pra-Trip', 'Peran'],
      rows: v.drivers.map((person, i) => {
        const d = FleetData.drivers.find((x) => x.name === person) || { id: 'DRV', name: person, sims: ['-'], simState: 'BERLAKU', health: 'SEHAT' };
        return [`<b>${esc(d.name)}</b><small>${esc(d.id)}</small>`, `<b class="inline">${esc(d.sims.join(', '))}</b> ${check(d.simState)}`, check(d.health),
          v.cat === 'Melekat' ? 'Driver Tetap' : i === 0 ? 'Driver Utama (Pool)' : 'Driver Cadangan'];
      }),
      empty: 'Belum ada driver yang di-plot ke armada ini.',
      note: `Daftar driver yang di-plot ke armada ini beserta kesesuaian SIM &amp; kesehatan Pra-Trip. ${plotLink('Atur Plotting')}`,
    },
  ].map((t) => ({ ...t, count: t.rows.length }));

  const actions = `<button type="button" class="btn" data-act="plot">${icon('user-plus')}Plot Driver</button>
    <button type="button" class="btn" data-act="edit">${icon('pencil')}Edit</button>
    <button type="button" class="btn btn-danger-quiet" data-act="remove">${icon('trash-2')}Hapus</button>`;

  // { onAdd(), onEdit(plate), onPlot(plate), onLeave() }; onLeave menjawab false kalau ada isian yang belum disimpan
  function start(handlers) {
    page = NexaDataPage.start({
      key: 'fleet', title: 'Mobil Dinas', subtitle: 'Kesiapan, driver, dan dokumen setiap kendaraan',
      add: { label: 'Tambah', run: handlers.onAdd },
      noun: 'kendaraan', empty: 'Tidak ada kendaraan yang cocok. Ubah pencarian atau filter.',
      rows: () => FleetList.sort(FleetData.vehicles()), id: (v) => v.plate, texts: FleetList.texts,
      filters: FILTERS, columns: COLUMNS, card: cardHtml, viewKey: 'nexa-fleet-view',
      remove: {
        hint: 'Centang kendaraan yang ingin dihapus dulu.',
        title: (plates) => (plates.length === 1 ? `Hapus ${plates[0]}?` : `Hapus ${plates.length} mobil dinas?`),
        body: (plates) => (plates.length === 1 ? '' : plates.join(', ') + '. ') + 'Riwayatnya tetap tersimpan untuk audit.',
        run: (plates) => FleetData.remove(plates),
        done: () => 'Data mobil dinas berhasil dihapus. Catatan historis tetap tersimpan untuk audit.',
      },
      detail: (v) => ({ title: v.plate, actions, body: bodyHtml(v), tabs: tabsOf(v) }),
      onAct: (act, plate) => (act === 'plot' ? handlers.onPlot(plate) : handlers.onEdit(plate)),
      onLeave: handlers.onLeave,
    });
  }

  root.FleetPage = { start, refresh: () => page.refresh(), show: (plate) => page.show(plate) };
})(window);
