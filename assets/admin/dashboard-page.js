/* Dashboard Admin: judul keadaan, kartu angka, tindak lanjut, donat kesiapan, dan kotak bertab.
   Semua angkanya dari dashboard-data.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { date } = NexaList;
  const { table } = NexaDataPage.parts;
  const FIRST = 3;
  // Donat digambar dengan garis lingkaran; satuannya keliling lingkaran itu.
  const RADIUS = 50;
  const ROUND = 2 * Math.PI * RADIUS;

  const $ = (selector) => document.querySelector(selector);
  const status = (row) => NexaStatus.html({ label: row.status, tone: row.tone });
  const vehicle = (key) => NexaStatus.vehicle(key);
  let data = null;
  let expanded = false;
  let tab = 'due';

  // ─── Kartu angka ───
  const statHtml = (s) => `<a class="dash-stat" href="${s.href}"><i class="corner">${icon(s.icon)}</i><span class="label">${esc(s.label)}</span>
    <span class="value"><b>${esc(s.value)}</b> ${esc(s.unit)}</span><span class="note">${esc(s.note)}</span></a>`;

  // ─── Tindak lanjut ───
  const actionHtml = (a) => `<li><a href="${a.href}"><i class="status-${a.count ? a.tone : 'idle'}">${icon(a.icon)}</i>
    <span><b>${esc(a.label)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span><strong${a.count ? '' : ' class="quiet"'}>${esc(a.count)}</strong>${icon('chevron-right')}</a></li>`;
  function paintActions() {
    const { actions } = data;
    $('#dash-actions').innerHTML = actions.slice(0, expanded ? actions.length : FIRST).map(actionHtml).join('');
    const more = $('#dash-more');
    more.textContent = expanded ? 'Tampilkan lebih sedikit' : `Lihat ${actions.length - FIRST} lainnya`;
    more.setAttribute('aria-expanded', String(expanded));
  }

  // ─── Donat ───
  function donutHtml() {
    const total = data.readiness.reduce((sum, r) => sum + r.count, 0);
    const shown = data.readiness.filter((r) => r.count);
    // Celah kecil di antara busur; satu busur penuh tidak perlu celah.
    const gap = shown.length > 1 ? 2.5 : 0;
    let from = 0;
    const arcs = shown.map((r) => {
      const length = (r.count / total) * ROUND;
      const arc = `<circle class="tone-${vehicle(r.key).tone}" data-key="${esc(r.key)}" cx="60" cy="60" r="${RADIUS}" stroke-dasharray="${length - gap} ${ROUND - length + gap}" stroke-dashoffset="${-from}"/>`;
      from += length;
      return arc;
    }).join('');
    return `<div class="donut"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(data.readiness.map((r) => `${vehicle(r.key).label} ${r.count}`).join(', '))}"><circle class="donut-track" cx="60" cy="60" r="${RADIUS}"/>${arcs}</svg>
      <div class="donut-center" aria-hidden="true"><b></b><span></span></div></div>`;
  }
  const readyRow = (r) => `<li data-key="${esc(r.key)}"><i class="dot tone-${vehicle(r.key).tone}"></i><span>${esc(vehicle(r.key).label)}<small>${esc(r.note)}</small></span><b>${esc(r.count)}</b><em>${esc(r.percent)}%</em></li>`;
  // key: status yang disorot; tanpa key kembali ke jumlah semua armada.
  function focusReady(key) {
    const picked = data.readiness.find((r) => r.key === key && r.count);
    const [value, label] = picked ? [picked.count, vehicle(key).label] : [data.stats[0].value, 'Total Armada'];
    $('.donut-center b').textContent = value;
    $('.donut-center span').textContent = label;
    document.querySelectorAll('.ready [data-key]').forEach((n) => n.classList.toggle('is-dim', Boolean(picked) && n.dataset.key !== key));
  }

  // ─── Jatuh tempo dan pengemudi ───
  const bold = (main, sub) => `<b>${esc(main)}</b><small>${esc(sub)}</small>`;
  const note = (html, href, label) => `<div class="tab-note dash-note"><span>${html}</span><a class="btn-link" href="${href}">${label}</a></div>`;
  const TABS = [
    {
      key: 'due', label: 'Jatuh Tempo Dokumen & Servis', count: () => data.due.length,
      html: () => table(['Kendaraan', 'Status', 'Keterangan', 'Jatuh Tempo'], data.due.map((x) => [bold(x.plate, x.model), status(x), esc(x.note), date(x.date)]), 'Tidak ada yang jatuh tempo.') +
        note('Pengingat otomatis 60 hari sebelum jatuh tempo', 'admin-fleet.html', 'Lihat Armada'),
    },
    {
      key: 'drivers', label: 'Kondisi & Administrasi Pengemudi', count: () => data.drivers.length,
      html: () => table(['Driver', 'Status', 'SIM', 'MCU'], data.drivers.map((x) => [bold(x.name, x.id), status(x), esc(x.sim), esc(x.mcu)]), 'Belum ada driver.') +
        note(esc(data.driverNote), 'admin-driver.html', 'Lihat Driver'),
    },
  ];
  const paintTab = () => { $('#dash-panel').innerHTML = TABS.find((t) => t.key === tab).html(); };

  function render() {
    data = root.DashboardData.read();
    $('#content').innerHTML = `<div class="page-head"><div><h1 tabindex="-1">${esc(data.title)}</h1><p>Kondisi armada dan pekerjaan yang menunggu</p></div></div>
      <div class="dash-stats">${data.stats.map(statHtml).join('')}</div>
      <div class="dash-grid">
        <section class="panel dash-todo"><header><h3>Tindak Lanjut Admin</h3></header><ul id="dash-actions"></ul>
          <button type="button" class="btn-link" id="dash-more" aria-controls="dash-actions"></button></section>
        <section class="panel dash-ready"><header><h3>Kondisi &amp; Administrasi Armada</h3></header>
          <div class="ready">${donutHtml()}<ul class="ready-list">${data.readiness.map(readyRow).join('')}</ul></div></section>
        <section class="panel dash-tabs"><div id="dash-tabs" aria-label="Jatuh tempo dan pengemudi"></div><div id="dash-panel"></div></section>
      </div>`;
    paintActions();
    $('#dash-more').addEventListener('click', () => { expanded = !expanded; paintActions(); });
    const ready = $('.ready');
    ready.addEventListener('pointerover', (event) => { const hit = event.target.closest('[data-key]'); focusReady(hit && hit.dataset.key); });
    ready.addEventListener('pointerleave', () => focusReady());
    focusReady();
    NexaUI.tabs($('#dash-tabs'), {
      active: tab, panel: $('#dash-panel'), tabs: TABS.map((t) => ({ key: t.key, label: t.label, count: t.count() })),
      onChange(next) { tab = next; paintTab(); },
    });
    paintTab();
  }

  function start() {
    render();
    // Saran dan mutasi bisa berubah di tab browser lain; hanya daftar ini yang memakainya.
    SaleFlow.subscribe(() => { data = root.DashboardData.read(); paintActions(); });
    // Halaman yang dihidupkan lagi lewat Back masih memegang angka lama.
    addEventListener('pageshow', (event) => { if (event.persisted) render(); });
  }

  root.DashboardPage = { start };
})(window);
