/* Halaman data: daftar (tabel atau kartu), pilih, hapus, alamat (#id), dan kerangka halaman detail.
   Tiap halaman hanya menyebut kolom, filter, dan isi detailnya lewat NexaDataPage.start(config).
   Butuh list.js, controls.js, form.js, dan shell.js. Gayanya di data-page.css.

   config = { key, title, subtitle, crumb?, stats?: () => [{ label, value }], add?: { label, run() }, actions?: () => html,
              detail(row), onAct?(act, id), views?: [View], sharedSearch? }   tanpa views, isi View ditulis langsung di config
   key menjadi awalan id: #key-list, #key-rows, #key-search, #key-delete, #key-add, #key-detail.
   Tombol dengan data-act memanggil onAct(act, id); id diambil dari baris terdekat atau detail yang terbuka, null di luar itu.
   data-act="remove" ditangani di sini memakai remove milik View. id selalu diteruskan sebagai teks.

   View   = { key, label, count?: () => number | '', hash?, noun, empty, rows(), id(row), name?(row), texts(row),
              filters, columns, card?(row, check), viewKey?, remove?, note? }
          | { key, label, hash?, render(host) }   digambar tiap kali tabnya dibuka; refresh() tidak menggambarnya ulang
   Filter = { key, label, options: () => [{ value, label }], test(row, value) }
   Column = { head, html(row), num?, wide? }   wide: 1 hilang di ≤900px, 2 hilang lebih dulu di ≤1180px.
   remove = { hint, title(ids), body(ids), run(ids), done(ids) }
   detail = (row) => ({ title, crumb?, actions, body, tabs?: [{ key, label, count, heads, rows: html[][], empty, note? }] })
   Tautan pertama di tiap baris adalah namanya; ke sanalah fokus kembali. */
(function (root) {
  const { esc, icon } = root.NexaUI;
  const { paginate, matches } = root.NexaList;
  const PAGE_SIZE = { table: 10, cards: 12 };
  // Menghentikan halaman yang sedang berjalan sebelum yang baru dimulai.
  let stop = null;

  const address = (id) => '#' + encodeURIComponent(String(id).replace(/\s+/g, '-'));

  function start(config) {
    if (stop) stop.abort();
    stop = new AbortController();
    const { signal } = stop;
    const { key } = config;
    const crumb = config.crumb || config.title;
    const views = config.views || [config];
    // Saringan, pilihan, dan nomor halaman tiap tab terpisah.
    const states = new Map(views.map((v) => [v, { q: '', filters: Object.fromEntries((v.filters || []).map((f) => [f.key, ''])), selected: new Set(), page: 1, mode: 'table' }]));
    // Tab yang sedang dibuka. Diisi activate().
    let view = null;
    let state = null;
    let dropdowns = {};
    let shown = null;
    // Baris yang detailnya sedang terbuka; null berarti daftar yang tampil.
    let current = null;
    let listScroll = 0;
    const tab = { key: '', page: 1 };

    views.forEach((v) => {
      try { if (v.card && localStorage.getItem(v.viewKey) === 'cards') states.get(v).mode = 'cards'; } catch (e) { /* penyimpanan diblokir: pakai tabel */ }
    });

    const $ = (selector) => document.querySelector(selector);
    const idOf = (row) => String(view.id(row));
    const hashOf = (v) => (v.hash ? '#' + v.hash : '');
    // Baris pertama yang cocok di tab yang terbuka, lalu di tab lain.
    function locate(test) {
      for (const v of [view, ...views.filter((other) => other !== view)]) {
        const row = v && v.rows && v.rows().find((r) => test(r, String(v.id(r))));
        if (row) return { view: v, row };
      }
      return null;
    }
    const nameOf = (row) => (view.name ? view.name(row) : idOf(row));
    const found = () => view.rows().filter((row) => matches(view.texts(row), state.q) && view.filters.every((f) => !state.filters[f.key] || f.test(row, state.filters[f.key])));

    // ─── Daftar ───
    const checkbox = (row) => `<label class="check"><input type="checkbox" class="checkbox" data-pick="${esc(idOf(row))}" aria-label="Pilih ${esc(nameOf(row))}"${state.selected.has(idOf(row)) ? ' checked' : ''}></label>`;
    const columnClass = (c) => [c.wide && 'wide', c.wide === 2 && 'widest', c.num && 'num'].filter(Boolean).join(' ');
    const cell = (tag, c, html) => `<${tag}${columnClass(c) ? ` class="${columnClass(c)}"` : ''}>${html}</${tag}>`;

    function tableHtml(rows) {
      return `<table class="table list-table">
        <thead><tr>
          ${view.remove ? '<th class="col-check"><label class="check"><input type="checkbox" class="checkbox" data-pick-page aria-label="Pilih semua di halaman ini"></label></th>' : ''}
          ${view.columns.map((c) => cell('th', c, esc(c.head))).join('')}
          <th class="wide col-open"><span class="sr-only">Detail</span></th>
        </tr></thead>
        <tbody>${rows.map((row) => `<tr data-row="${esc(idOf(row))}">
          ${view.remove ? `<td class="col-check">${checkbox(row)}</td>` : ''}
          ${view.columns.map((c) => cell('td', c, c.html(row))).join('')}
          <td class="wide col-open"><a class="icon-btn" href="${address(idOf(row))}" tabindex="-1" aria-label="Lihat detail ${esc(nameOf(row))}">${icon('chevron-right')}</a></td>
        </tr>`).join('')}</tbody></table>`;
    }
    const cardsHtml = (rows) => `<div class="cards">${rows.map((row) => `<article class="card" data-row="${esc(idOf(row))}">${view.card(row, view.remove ? checkbox(row) : '')}</article>`).join('')}</div>`;

    function pagerHtml(part, info) {
      const go = (to, label, off) => `<button type="button" data-page="${to}"${off ? ' disabled' : ''}${label === String(part.page) ? ' aria-current="page"' : ''}>${label}</button>`;
      const numbers = Array.from({ length: part.pages }, (_, i) => go(i + 1, String(i + 1))).join('');
      return `<div class="pager"><div class="pager-info">${info}</div>
        ${part.pages > 1 ? `<nav aria-label="Halaman">${go(part.page - 1, 'Sebelumnya', part.page === 1)}${numbers}${go(part.page + 1, 'Berikutnya', part.page === part.pages)}</nav>` : ''}</div>`;
    }
    const listPager = () => pagerHtml(shown, `<span data-range>${shown.from}–${shown.to} dari ${shown.total} ${esc(view.noun)}</span><span class="pager-pick" aria-live="polite"></span>`);

    function renderRows() {
      shown = paginate(found(), state.page, PAGE_SIZE[state.mode]);
      state.page = shown.page;
      const host = $(`#${key}-rows`);
      // Di halaman bertab, tabelnya sudah berada di dalam kotak tab.
      const panel = (html, more = '') => (config.views ? (more ? `<div class="${more}">${html}</div>` : html) : `<div class="panel${more ? ` ${more}` : ''}">${html}</div>`);
      const note = view.note ? `<div class="tab-note">${view.note}</div>` : '';
      if (!shown.total) host.innerHTML = note ? panel(`<div class="empty">${esc(view.empty)}</div>${note}`) : panel(esc(view.empty), 'empty');
      else if (state.mode === 'cards') host.innerHTML = cardsHtml(shown.rows) + listPager() + note;
      else host.innerHTML = panel(tableHtml(shown.rows) + listPager() + note);
      document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.mode)));
      paintSelection();
    }

    // Hanya memperbarui tanda pilihan, tanpa menggambar ulang baris, supaya fokus tidak lepas dari kotak centang.
    function paintSelection() {
      if (!view.remove) return;
      const { selected } = state;
      document.querySelectorAll(`#${key}-rows [data-row]`).forEach((node) => {
        const on = selected.has(node.dataset.row);
        node.classList.toggle('is-selected', on);
        node.querySelector('[data-pick]').checked = on;
      });
      const head = $('[data-pick-page]');
      if (head) {
        const here = shown.rows.filter((row) => selected.has(idOf(row))).length;
        head.checked = here === shown.rows.length;
        head.indeterminate = here > 0 && !head.checked;
      }
      const info = $('.pager-pick');
      if (info) {
        info.innerHTML = selected.size ? `<b data-selected>${selected.size} dipilih</b>` +
          (selected.size < shown.total ? `<button type="button" class="btn-link" data-all>Pilih semua ${shown.total}</button>` : '') +
          '<button type="button" class="btn-link" data-none>Kosongkan</button>' : '';
      }
      const remove = $(`#${key}-delete`);
      remove.setAttribute('aria-disabled', String(!selected.size));
      remove.setAttribute('aria-label', selected.size ? `Hapus ${selected.size}` : 'Hapus');
      remove.classList.toggle('btn-danger-quiet', selected.size > 0);
      remove.querySelector('b').textContent = selected.size || '';
    }

    function changeFilter(changed, change) {
      changed.forEach((s) => {
        change(s);
        s.page = 1;
        // Pilihan dikosongkan supaya tidak ada baris yang terhapus tanpa terlihat.
        s.selected.clear();
      });
      renderRows();
    }

    function goPage(to) {
      state.page = to;
      renderRows();
      const active = $(`#${key}-rows .pager [aria-current]`);
      if (active) active.focus({ preventScroll: true });
      if ($(`#${key}-rows`).getBoundingClientRect().top < 0) $(`#${key}-list .page-head`).scrollIntoView();
    }

    // ─── Hapus ───
    async function removeSelected() {
      const { selected } = state;
      if (!selected.size) { root.NexaUI.toast(view.remove.hint); return; }
      await removeRows(view.rows().map(idOf).filter((id) => selected.has(id)));
    }
    async function removeRows(ids) {
      const yes = await root.NexaUI.confirm({ title: view.remove.title(ids), body: view.remove.body(ids), confirmLabel: 'Hapus' });
      if (!yes) return;
      const at = found().findIndex((row) => idOf(row) === ids[0]);
      const fromDetail = Boolean(current);
      const message = view.remove.done(ids);
      view.remove.run(ids);
      ids.forEach((id) => state.selected.delete(id));
      refresh();
      if (fromDetail) focusRow(at);
      root.NexaUI.toast(message);
    }

    // Baris yang menempati urutan baris yang baru dihapus; kalau tidak ada, judul halaman.
    function focusRow(at) {
      const list = found();
      const next = list[Math.min(Math.max(at, 0), list.length - 1)];
      const node = (next && nodeOf(idOf(next))) || $(`#${key}-rows [data-row]`);
      (node ? node.querySelector('a') : $(`#${key}-list h1`)).focus({ preventScroll: true });
    }
    const nodeOf = (id) => Array.from(document.querySelectorAll(`#${key}-rows [data-row]`)).find((node) => node.dataset.row === id);

    // ─── Detail ───
    function renderTab(tabs) {
      const now = tabs.find((t) => t.key === tab.key);
      const part = paginate(now.rows, tab.page, 10);
      tab.page = part.page;
      $('#detail-panel').innerHTML = `${parts.table(now.heads, part.rows, now.empty)}
        ${part.pages > 1 ? pagerHtml(part, `<span>${part.from}–${part.to} dari ${part.total}</span>`) : ''}${now.note ? `<div class="tab-note">${now.note}</div>` : ''}`;
    }

    function renderDetail() {
      const part = config.detail(current);
      const { tabs } = part;
      $(`#${key}-detail`).innerHTML = `<div class="page-head"><div class="detail-title"><button type="button" class="icon-btn" data-back aria-label="Kembali ke daftar">${icon('arrow-left')}</button><h1 tabindex="-1">${esc(part.title)}</h1></div>
          <div class="page-actions">${part.actions}</div></div>
        <div class="detail-grid">${part.body}${tabs ? `<section class="panel tab-card"><div id="detail-tabs" aria-label="Rincian ${esc(part.title)}"></div><div id="detail-panel"></div></section>` : ''}</div>`;
      if (tabs) {
        if (!tabs.some((t) => t.key === tab.key)) { tab.key = tabs[0].key; tab.page = 1; }
        root.NexaUI.tabs($('#detail-tabs'), {
          active: tab.key, panel: $('#detail-panel'), tabs,
          onChange(next) { tab.key = next; tab.page = 1; renderTab(tabs); },
        });
        renderTab(tabs);
      }
      root.NexaShell.setCrumbs([{ label: 'Admin', href: 'admin.html' }, { label: crumb, href: location.pathname, onClick: () => show(null) }, { label: part.crumb || part.title }]);
    }

    // ─── Alamat ───
    function setAddress(hash, replace) {
      if (location.hash === hash) return;
      history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + location.search + hash);
    }
    function show(id) {
      setAddress(id === null ? hashOf(view) : address(id));
      route();
    }

    // Menampilkan daftar atau detail sesuai alamat. Daftar hanya disembunyikan, jadi saringan, halaman, dan pilihannya tetap.
    function route() {
      const { hash } = location;
      const tabbed = views.find((v) => hashOf(v) === hash);
      const place = tabbed ? null : locate((row, id) => address(id) === hash);
      const from = current;
      const fromId = from && idOf(from);
      const next = place && place.row;
      if (!tabbed && !next) setAddress('', true);
      if (next && place.view === view && idOf(next) === fromId) return;
      activate(tabbed || (place ? place.view : views.find((v) => !v.hash) || views[0]));
      if (next && !from) listScroll = scrollY;
      current = next;
      $(`#${key}-list`).hidden = Boolean(current);
      $(`#${key}-detail`).hidden = !current;
      if (current) {
        tab.key = '';
        renderDetail();
        scrollTo(0, 0);
        $(`#${key}-detail h1`).focus({ preventScroll: true });
        return;
      }
      $(`#${key}-detail`).innerHTML = '';
      root.NexaShell.setCrumbs([{ label: 'Admin', href: 'admin.html' }, { label: crumb }]);
      if (!from) return;
      scrollTo(0, listScroll);
      // Barisnya bisa sudah tidak ada, misalnya pekerjaan yang baru selesai.
      const origin = nodeOf(fromId);
      (origin ? origin.querySelector('a') : $(`#${key}-list h1`)).focus({ preventScroll: true });
    }

    // Back atau Forward. Formulir yang sudah diubah tetap terbuka di halamannya, jadi isiannya tidak hilang.
    function onHashChange() {
      if (!root.NexaForm.leave()) {
        setAddress(current ? address(idOf(current)) : hashOf(view));
        return;
      }
      // Konfirmasi atau foto yang masih terbuka milik halaman yang ditinggalkan.
      const opened = $('.dialog[open]');
      if (opened) opened.close('');
      route();
    }

    // ─── Tab ───
    function paintTabs() {
      if (!config.views) return;
      const host = $(`#${key}-tabs`);
      const focused = host.contains(document.activeElement);
      root.NexaUI.tabs(host, {
        active: view.key, panel: $(`#${key}-view`), tabs: views.map((v) => ({ key: v.key, label: v.label, count: v.count ? v.count() : '' })),
        onChange(next) { open(views.find((v) => v.key === next)); },
      });
      if (focused) host.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
    }
    function open(next) {
      setAddress(hashOf(next));
      route();
    }

    // Menggambar tab: baris alat dan barisnya, atau isi yang digambar tab itu sendiri.
    function activate(next) {
      if (next === view) return;
      view = next;
      state = states.get(view);
      const host = $(`#${key}-view`);
      const remove = $(`#${key}-delete`);
      if (remove) remove.hidden = !view.remove;
      if (view.render) {
        host.innerHTML = '';
        view.render(host);
      } else {
        host.innerHTML = `<div class="toolbar"><div class="search">${icon('search')}<input type="search" class="field" id="${key}-search" placeholder="Cari" aria-label="Cari ${esc(view.noun)}" autocomplete="off"></div>
          ${view.filters.map((f) => `<div id="filter-${f.key}"></div>`).join('')}
          ${view.card ? `<div class="view-switch" role="group" aria-label="Tampilan"><button type="button" data-view="table" aria-label="Tampilan tabel">${icon('list')}</button><button type="button" data-view="cards" aria-label="Tampilan kartu">${icon('layout-grid')}</button></div>` : ''}</div>
          <div id="${key}-rows"></div>`;
        dropdowns = Object.fromEntries(view.filters.map((f) => [f.key, root.NexaUI.dropdown($(`#filter-${f.key}`), {
          label: f.label, variant: 'filter', value: state.filters[f.key], options: f.options(), onChange: (value) => changeFilter([state], (s) => { s.filters[f.key] = value; }),
        })]));
        $(`#${key}-search`).value = state.q;
        updateRows();
      }
      paintTabs();
    }

    function updateRows() {
      view.filters.forEach((f) => {
        dropdowns[f.key].setOptions(f.options());
        state.filters[f.key] = dropdowns[f.key].value;
      });
      // Yang sudah tidak ada di hasil saringan dilepas, supaya tidak ada baris yang terhapus tanpa terlihat.
      const visible = new Set(found().map(idOf));
      state.selected.forEach((id) => { if (!visible.has(id)) state.selected.delete(id); });
      renderRows();
    }

    function paintHead() {
      if (config.stats) $(`#${key}-stats`).innerHTML = config.stats().map((s) => `<div class="stat"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('');
      if (config.actions) $('.extra-actions').innerHTML = config.actions();
    }

    // Dipanggil sesudah data berubah.
    function refresh() {
      paintHead();
      // Baris yang sama bisa berganti id (plat diubah), pindah tab, atau dibuat ulang oleh datanya.
      const id = current && idOf(current);
      const place = current && (locate((row) => row === current) || locate((row, other) => other === id));
      if (place) current = place.row;
      if (place && place.view !== view) activate(place.view);
      else {
        if (!view.render) updateRows();
        paintTabs();
      }
      if (!current) return;
      if (!place) { setAddress(hashOf(view), true); route(); return; }
      setAddress(address(idOf(current)), true);
      // Tombol yang langsung bekerja (misalnya Suspend) digambar ulang; fokusnya tetap di tombol yang sama.
      const pressed = document.activeElement.closest(`#${key}-detail [data-act]`);
      renderDetail();
      if (pressed) ($(`#${key}-detail [data-act="${pressed.dataset.act}"]`) || $(`#${key}-detail h1`)).focus({ preventScroll: true });
    }

    // ─── Klik ───
    function act(name, id) {
      if (name === 'remove' && view.remove) removeRows([id]);
      else if (config.onAct) config.onAct(name, id);
    }

    function onDetailClick(event) {
      const hit = (selector) => event.target.closest(selector);
      const button = hit('[data-act]');
      const to = hit('[data-page]');
      if (hit('[data-back]')) show(null);
      else if (button) act(button.dataset.act, idOf(current));
      else if (to) {
        tab.page = Number(to.dataset.page);
        renderTab(config.detail(current).tabs);
        $('#detail-panel .pager [aria-current]').focus({ preventScroll: true });
      }
    }

    function onListClick(event) {
      const hit = (selector) => event.target.closest(selector);
      const row = hit('[data-row]');
      const button = hit('[data-act]');
      if (button) { act(button.dataset.act, row ? row.dataset.row : null); return; }
      const to = hit('[data-page]');
      if (to) { goPage(Number(to.dataset.page)); return; }
      if (hit('[data-all]')) { found().forEach((r) => state.selected.add(idOf(r))); paintSelection(); return; }
      if (hit('[data-none]')) { state.selected.clear(); paintSelection(); return; }
      const mode = hit('[data-view]');
      if (mode) { switchMode(mode.dataset.view); return; }
      if (hit('a, .check')) return;
      // Menyorot teks di baris bukan klik.
      if (row && !String(getSelection())) show(row.dataset.row);
    }

    function onListChange(event) {
      const input = event.target;
      if (!input.matches('[data-pick], [data-pick-page]')) return;
      const ids = 'pickPage' in input.dataset ? shown.rows.map(idOf) : [input.dataset.pick];
      ids.forEach((id) => (input.checked ? state.selected.add(id) : state.selected.delete(id)));
      paintSelection();
    }

    function switchMode(mode) {
      if (mode === state.mode) return;
      state.mode = mode;
      state.page = 1;
      try { localStorage.setItem(view.viewKey, mode); } catch (e) { /* berlaku sampai halaman ditutup */ }
      renderRows();
    }

    // ─── Kerangka ───
    $('#content').innerHTML = `<section id="${key}-list">
      <div class="page-head"><div><h1 tabindex="-1">${esc(config.title)}</h1><p>${esc(config.subtitle)}</p></div>
        <div class="page-actions">${config.actions ? '<span class="extra-actions"></span>' : ''}
          ${views.some((v) => v.remove) ? `<button type="button" class="btn list-delete" id="${key}-delete">${icon('trash-2')}<span>Hapus</span><b></b></button>` : ''}
          ${config.add ? `<button type="button" class="btn btn-primary" id="${key}-add">${icon('plus')}${esc(config.add.label)}</button>` : ''}</div></div>
      ${config.stats ? `<dl class="stats" id="${key}-stats"></dl>` : ''}
      ${config.views ? `<section class="panel view-panel"><div id="${key}-tabs" aria-label="${esc(config.title)}"></div><div id="${key}-view"></div></section>` : `<div id="${key}-view"></div>`}</section>
      <section id="${key}-detail" hidden></section>`;

    const list = $(`#${key}-list`);
    list.addEventListener('click', onListClick);
    list.addEventListener('change', onListChange);
    list.addEventListener('input', (event) => {
      if (event.target.id !== `${key}-search`) return;
      changeFilter(config.sharedSearch ? [...states.values()] : [state], (s) => { s.q = event.target.value; });
    });
    if ($(`#${key}-delete`)) $(`#${key}-delete`).addEventListener('click', removeSelected);
    if (config.add) $(`#${key}-add`).addEventListener('click', () => config.add.run());
    $(`#${key}-detail`).addEventListener('click', onDetailClick);
    // Posisi gulir dikembalikan sendiri di route(), karena isi halaman berganti tanpa dimuat ulang.
    history.scrollRestoration = 'manual';
    addEventListener('hashchange', onHashChange, { signal });
    paintHead();
    route();

    return { refresh, show, view: (name) => open(views.find((v) => v.key === name)), current: () => current };
  }

  // Potongan HTML yang bentuknya sama di semua halaman. Isi berupa html harus sudah lewat NexaUI.esc().
  const initials = (person) => person.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  const parts = {
    initials,
    name: (id, main, sub) => `<a class="row-name" href="${address(id)}">${esc(main)}</a>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}`,
    avatar: (person) => `<i class="avatar" aria-hidden="true">${esc(initials(person))}</i>`,
    props: (list) => `<dl class="props">${list.map(([label, html]) => `<div><dt>${esc(label)}</dt><dd>${html}</dd></div>`).join('')}</dl>`,
    // Tabel yang hanya dibaca. rows: html[][]; data-label menjadi judul kolom saat baris ditumpuk di ponsel.
    table: (heads, rows, empty) => `<table class="table detail-table"><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((cells) => `<tr>${cells.map((html, i) => `<td data-label="${esc(heads[i])}"><div>${html}</div></td>`).join('')}</tr>`).join('') ||
          `<tr><td class="empty" colspan="${heads.length}">${esc(empty)}</td></tr>`}</tbody></table>`,
    // Diletakkan di dalam <dl class="tiles">.
    tile: (name, label, html) => `<div class="tile">${icon(name)}<div><dt>${esc(label)}</dt><dd>${html}</dd></div></div>`,
    // span: lebar 1–4 kolom kisi; className untuk gaya milik satu halaman.
    panel: ({ title, side = '', body, span, className = '' }) => `<section class="panel span-${span}${className ? ` ${className}` : ''}"><header><h3>${esc(title)}</h3>${side}</header>${body}</section>`,
  };

  root.NexaDataPage = { start, parts };
})(window);
