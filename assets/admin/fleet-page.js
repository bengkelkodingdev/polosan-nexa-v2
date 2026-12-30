/* Halaman Data Mobil Dinas: daftar (tabel atau kartu), pilih, dan hapus.
   Data dari fleet-data.js, saringan dari fleet-list.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const VIEW_KEY = 'nexa-fleet-view';
  const PAGE_SIZE = { table: 10, cards: 12 };
  const FILTERS = [['status', 'Status'], ['cat', 'Kategori'], ['type', 'Tipe'], ['unit', 'Unit Kerja']];

  // Ilustrasi per tipe, sama dengan halaman Manager (assets/manager.js).
  const WHEELS = (y) => `<circle cx="16" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="16" cy="${y}" r="1.8" fill="#9aa3bf"/><circle cx="48" cy="${y}" r="4.5" fill="#1a1f36"/><circle cx="48" cy="${y}" r="1.8" fill="#9aa3bf"/>`;
  const VEH_SVG = {
    Bus: `<rect x="3" y="5" width="58" height="20" rx="4" fill="#2563eb"/><rect x="7" y="9" width="44" height="7" rx="1.5" fill="#dbeafe"/><path d="M18 9v7M29 9v7M40 9v7" stroke="#2563eb" stroke-width="1.2"/><rect x="53" y="9" width="5" height="10" rx="1" fill="#dbeafe"/><rect x="3" y="19" width="58" height="2" fill="#1d4ed8"/>${WHEELS(25)}`,
    Hiace: `<path d="M5 24V12q0-5 5-5h31q4 0 7 3l8 7q3 2 3 5v2z" fill="#e5e7eb" stroke="#9aa3bf"/><path d="M10 10h13v6H10zM26 10h12v6H26z" fill="#bfdbfe"/><path d="M41 10h1q3 0 5 2l4 4H41z" fill="#bfdbfe"/><rect x="5" y="19" width="54" height="1.6" fill="#2563eb"/>${WHEELS(24)}`,
    'Mobil Dinas': `<path d="M4 23v-5q0-3 3-3h8l6-6q2-2 5-2h12q3 0 5 2l6 6h6q5 0 5 4v4z" fill="#475569"/><path d="M23 9.5h7v5.5H18zM33 9.5h5q2 0 3 1.5l3.5 4H33z" fill="#cbd5e1"/>${WHEELS(23)}`,
  };

  const filters = { q: '', status: '', cat: '', type: '', unit: '' };
  const selected = new Set();
  let view = 'table';
  let page = 1;
  let handlers = {};
  let dropdowns = {};
  let shown = null;

  try { if (localStorage.getItem(VIEW_KEY) === 'cards') view = 'cards'; } catch (e) { /* penyimpanan diblokir: pakai tabel */ }

  const $ = (selector) => document.querySelector(selector);
  const km = (n) => Number(n || 0).toLocaleString('id-ID') + ' km';
  const address = (plate) => '#' + encodeURIComponent(plate.replace(/\s+/g, '-'));
  const initials = (name) => name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  const matches = () => FleetList.sort(FleetList.filter(FleetData.vehicles(), filters));

  function filterOptions(key) {
    const all = (label) => ({ value: '', label });
    if (key === 'status') {
      return [all('Semua Status'), ...NexaStatus.VEHICLE_ORDER.map((value) => ({ value, label: NexaStatus.vehicle(value).label })), { value: 'MAINTENANCE', label: 'Maintenance' }];
    }
    if (key === 'cat') return [all('Semua Kategori'), ...['Pool', 'Melekat'].map((value) => ({ value, label: value }))];
    if (key === 'type') return [all('Semua Tipe'), ...FleetData.types().map((value) => ({ value, label: value }))];
    return [all('Semua Unit Kerja'), ...FleetData.UNITS.map((value) => ({ value, label: value.replace('Operasional ', '') }))];
  }

  // ─── Potongan tampilan ───
  const checkbox = (v) => `<label class="check"><input type="checkbox" class="checkbox" data-pick="${esc(v.plate)}" aria-label="Pilih ${esc(v.plate)}"${selected.has(v.plate) ? ' checked' : ''}></label>`;
  const avatar = (name) => `<i class="avatar" aria-hidden="true">${esc(initials(name))}</i>`;
  function driverHtml(v) {
    const driver = FleetList.driver(v);
    if (!driver) return `<button type="button" class="btn-link" data-plot="${esc(v.plate)}">Plot Driver</button>`;
    return `<span class="driver">${avatar(driver.name)}<span>${esc(driver.name)}${driver.more ? ` +${driver.more}` : ''}</span></span>`;
  }
  function poolHtml(v) {
    const pool = FleetList.pool(v);
    return `<span class="pool"><b>${esc(pool.cat)}</b> ${esc(pool.place)}</span>`;
  }

  function tableHtml(rows) {
    return `<table class="table fleet-table">
      <thead><tr>
        <th class="col-check"><label class="check"><input type="checkbox" class="checkbox" data-pick-page aria-label="Pilih semua di halaman ini"></label></th>
        <th>Kendaraan</th><th>Status</th><th class="wide">Driver</th><th class="wide">Pool</th><th class="wide widest num">Odometer</th>
        <th class="wide col-open"><span class="sr-only">Detail</span></th>
      </tr></thead>
      <tbody>${rows.map((v) => `<tr data-plate="${esc(v.plate)}">
        <td class="col-check">${checkbox(v)}</td>
        <td><a class="plate" href="${address(v.plate)}">${esc(v.plate)}</a><span class="model">${esc(v.brand)} ${esc(v.model)}</span></td>
        <td>${NexaStatus.html(NexaStatus.vehicle(v.status))}</td>
        <td class="wide">${driverHtml(v)}</td>
        <td class="wide">${poolHtml(v)}</td>
        <td class="wide widest num">${km(v.odo)}</td>
        <td class="wide col-open"><a class="icon-btn" href="${address(v.plate)}" tabindex="-1" aria-label="Lihat detail ${esc(v.plate)}">${icon('chevron-right')}</a></td>
      </tr>`).join('')}</tbody></table>`;
  }

  // Model berupa kode (OH 1626, RK8) baru jelas kalau disertai mereknya.
  const cardName = (v) => (/[a-z]/.test(v.model) ? v.model : `${v.brand} ${v.model}`);
  function cardsHtml(rows) {
    return `<div class="cards">${rows.map((v) => `<article class="card" data-plate="${esc(v.plate)}">
      <header>${checkbox(v)}<span class="card-type">${esc(v.type)}</span>${NexaStatus.html(NexaStatus.vehicle(v.status))}</header>
      <div class="card-id"><svg class="vehicle" viewBox="0 0 64 32" aria-hidden="true">${VEH_SVG[v.type] || VEH_SVG['Mobil Dinas']}</svg>
        <div><h2><a href="${address(v.plate)}">${esc(cardName(v))}</a></h2><span class="model">${esc(v.plate)}</span></div></div>
      <div class="chips"><span>${esc(v.year)}</span><span>${km(v.odo)}</span></div>
      <div class="card-line">${icon('map-pin')}${poolHtml(v)}</div>
      <div class="card-line">${driverHtml(v)}</div>
    </article>`).join('')}</div>`;
  }

  function pagerHtml() {
    const go = (to, label, off) => `<button type="button" data-page="${to}"${off ? ' disabled' : ''}${to === shown.page && !off && label === String(to) ? ' aria-current="page"' : ''}>${label}</button>`;
    const numbers = Array.from({ length: shown.pages }, (_, i) => go(i + 1, String(i + 1))).join('');
    return `<div class="pager"><div class="pager-info"><span data-range>${shown.from}–${shown.to} dari ${shown.total} kendaraan</span><span class="pager-pick" aria-live="polite"></span></div>
      ${shown.pages > 1 ? `<nav aria-label="Halaman">${go(shown.page - 1, 'Sebelumnya', shown.page === 1)}${numbers}${go(shown.page + 1, 'Berikutnya', shown.page === shown.pages)}</nav>` : ''}</div>`;
  }

  // ─── Menggambar ───
  function renderRows() {
    shown = FleetList.paginate(matches(), page, PAGE_SIZE[view]);
    page = shown.page;
    const host = $('#fleet-rows');
    if (!shown.total) host.innerHTML = '<div class="panel empty">Tidak ada kendaraan yang cocok. Ubah pencarian atau filter.</div>';
    else if (view === 'cards') host.innerHTML = cardsHtml(shown.rows) + pagerHtml();
    else host.innerHTML = `<div class="panel">${tableHtml(shown.rows)}${pagerHtml()}</div>`;
    document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    paintSelection();
  }

  // Hanya memperbarui tanda pilihan, tanpa menggambar ulang baris, supaya fokus tidak lepas dari kotak centang.
  function paintSelection() {
    document.querySelectorAll('#fleet-rows [data-plate]').forEach((node) => {
      const on = selected.has(node.dataset.plate);
      node.classList.toggle('is-selected', on);
      node.querySelector('[data-pick]').checked = on;
    });
    const head = $('[data-pick-page]');
    if (head) {
      const here = shown.rows.filter((v) => selected.has(v.plate)).length;
      head.checked = here === shown.rows.length;
      head.indeterminate = here > 0 && !head.checked;
    }
    const info = $('.pager-pick');
    if (info) {
      info.innerHTML = selected.size ? `<b data-selected>${selected.size} dipilih</b>` +
        (selected.size < shown.total ? `<button type="button" class="btn-link" data-all>Pilih semua ${shown.total}</button>` : '') +
        '<button type="button" class="btn-link" data-none>Kosongkan</button>' : '';
    }
    const remove = $('#fleet-delete');
    remove.setAttribute('aria-disabled', String(!selected.size));
    remove.setAttribute('aria-label', selected.size ? `Hapus ${selected.size}` : 'Hapus');
    remove.classList.toggle('btn-danger-quiet', selected.size > 0);
    remove.querySelector('b').textContent = selected.size || '';
  }

  function changeFilter(key, value) {
    filters[key] = value;
    page = 1;
    // Pilihan dikosongkan supaya tidak ada kendaraan yang terhapus tanpa terlihat.
    selected.clear();
    renderRows();
  }

  function goPage(to) {
    page = to;
    renderRows();
    const current = $('.pager [aria-current]');
    if (current) current.focus({ preventScroll: true });
    if ($('#fleet-rows').getBoundingClientRect().top < 0) $('.page-head').scrollIntoView();
  }

  async function removeSelected() {
    if (!selected.size) { NexaUI.toast('Centang kendaraan yang ingin dihapus dulu.'); return; }
    const plates = FleetList.sort(FleetData.vehicles()).map((v) => v.plate).filter((plate) => selected.has(plate));
    await removePlates(plates);
  }
  async function removePlates(plates) {
    const yes = await NexaUI.confirm({
      title: plates.length === 1 ? `Hapus ${plates[0]}?` : `Hapus ${plates.length} mobil dinas?`,
      body: (plates.length === 1 ? '' : plates.join(', ') + '. ') + 'Riwayatnya tetap tersimpan untuk audit.',
      confirmLabel: 'Hapus',
    });
    if (!yes) return false;
    FleetData.remove(plates);
    plates.forEach((plate) => selected.delete(plate));
    refresh();
    NexaUI.toast('Data mobil dinas berhasil dihapus. Catatan historis tetap tersimpan untuk audit.');
    return true;
  }

  function refresh() {
    dropdowns.type.setOptions(filterOptions('type'));
    filters.type = dropdowns.type.value;
    selected.forEach((plate) => { if (!FleetData.get(plate)) selected.delete(plate); });
    renderRows();
  }

  function show(plate) { location.hash = plate ? address(plate) : ''; }

  function onListClick(event) {
    const hit = (selector) => event.target.closest(selector);
    const plot = hit('[data-plot]');
    if (plot) { handlers.onPlot(plot.dataset.plot); return; }
    const to = hit('[data-page]');
    if (to) { goPage(Number(to.dataset.page)); return; }
    if (hit('[data-all]')) { matches().forEach((v) => selected.add(v.plate)); paintSelection(); return; }
    if (hit('[data-none]')) { selected.clear(); paintSelection(); return; }
    if (hit('a, .check')) return;
    const row = hit('[data-plate]');
    // Menyorot teks di baris bukan klik.
    if (row && !String(getSelection())) show(row.dataset.plate);
  }

  function onListChange(event) {
    const box = event.target;
    const plates = 'pickPage' in box.dataset ? shown.rows.map((v) => v.plate) : [box.dataset.pick];
    plates.forEach((plate) => (box.checked ? selected.add(plate) : selected.delete(plate)));
    paintSelection();
  }

  // { onAdd(), onEdit(plate), onPlot(plate) }
  function start(options) {
    handlers = options;
    $('#content').innerHTML = `<section id="fleet-list">
      <div class="page-head"><div><h1>Mobil Dinas</h1><p>Kesiapan, driver, dan dokumen setiap kendaraan</p></div>
        <div class="page-actions"><button type="button" class="btn" id="fleet-delete">${icon('trash-2')}<span>Hapus</span><b></b></button>
          <button type="button" class="btn btn-primary" id="fleet-add">${icon('plus')}Tambah</button></div></div>
      <div class="toolbar"><div class="search">${icon('search')}<input type="search" class="field" id="fleet-search" placeholder="Cari" aria-label="Cari kendaraan" autocomplete="off"></div>
        ${FILTERS.map(([key]) => `<div id="filter-${key}"></div>`).join('')}
        <div class="view-switch" role="group" aria-label="Tampilan"><button type="button" data-view="table" aria-label="Tampilan tabel">${icon('list')}</button><button type="button" data-view="cards" aria-label="Tampilan kartu">${icon('layout-grid')}</button></div></div>
      <div id="fleet-rows"></div></section>`;

    dropdowns = Object.fromEntries(FILTERS.map(([key, label]) => [key, NexaUI.dropdown($(`#filter-${key}`), {
      label, variant: 'filter', value: filters[key], options: filterOptions(key), onChange: (value) => changeFilter(key, value),
    })]));
    $('#fleet-search').value = filters.q;
    $('#fleet-search').addEventListener('input', (event) => changeFilter('q', event.target.value));
    $('#fleet-delete').addEventListener('click', removeSelected);
    $('#fleet-add').addEventListener('click', () => handlers.onAdd());
    $('.view-switch').addEventListener('click', (event) => {
      const button = event.target.closest('[data-view]');
      if (!button || button.dataset.view === view) return;
      view = button.dataset.view;
      page = 1;
      try { localStorage.setItem(VIEW_KEY, view); } catch (e) { /* berlaku sampai halaman ditutup */ }
      renderRows();
    });
    $('#fleet-rows').addEventListener('click', onListClick);
    $('#fleet-rows').addEventListener('change', onListChange);
    NexaShell.setCrumbs([{ label: 'Admin', href: 'admin.html' }, { label: 'Mobil Dinas' }]);
    refresh();
  }

  root.FleetPage = { start, refresh, show };
})(window);
