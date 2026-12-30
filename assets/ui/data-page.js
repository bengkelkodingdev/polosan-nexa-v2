/* Halaman data: daftar (tabel atau kartu), pilih, hapus, alamat (#id), dan kerangka halaman detail.
   Tiap halaman hanya menyebut kolom, filter, dan isi detailnya lewat NexaDataPage.start(config).
   Butuh list.js, controls.js, dan shell.js. Gayanya di data-page.css.

   config = { key, title, subtitle, crumb?, add?: { label, run() }, detail(row), onAct?(act, id), onLeave?(), ...View }
   key menjadi awalan id: #key-list, #key-rows, #key-search, #key-delete, #key-add, #key-detail.
   Tombol dengan data-act memanggil onAct(act, id); id diambil dari baris terdekat atau detail yang terbuka.
   data-act="remove" ditangani di sini memakai remove milik View.

   View   = { noun, empty, rows(), id(row), name?(row), texts(row), filters, columns, card?(row, check), viewKey?, remove? }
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
    const view = config;
    const state = { q: '', filters: Object.fromEntries(view.filters.map((f) => [f.key, ''])), selected: new Set(), page: 1, mode: 'table' };
    const { selected } = state;
    let dropdowns = {};
    let shown = null;
    // Baris yang detailnya sedang terbuka; null berarti daftar yang tampil.
    let current = null;
    let listScroll = 0;
    const tab = { key: '', page: 1 };

    try { if (view.card && localStorage.getItem(view.viewKey) === 'cards') state.mode = 'cards'; } catch (e) { /* penyimpanan diblokir: pakai tabel */ }

    const $ = (selector) => document.querySelector(selector);
    const idOf = (row) => String(view.id(row));
    const nameOf = (row) => (view.name ? view.name(row) : idOf(row));
    const found = () => view.rows().filter((row) => matches(view.texts(row), state.q) && view.filters.every((f) => !state.filters[f.key] || f.test(row, state.filters[f.key])));

    // ─── Daftar ───
    const checkbox = (row) => `<label class="check"><input type="checkbox" class="checkbox" data-pick="${esc(idOf(row))}" aria-label="Pilih ${esc(nameOf(row))}"${selected.has(idOf(row)) ? ' checked' : ''}></label>`;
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
      if (!shown.total) host.innerHTML = `<div class="panel empty">${esc(view.empty)}</div>`;
      else if (state.mode === 'cards') host.innerHTML = cardsHtml(shown.rows) + listPager();
      else host.innerHTML = `<div class="panel">${tableHtml(shown.rows)}${listPager()}</div>`;
      document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.mode)));
      paintSelection();
    }

    // Hanya memperbarui tanda pilihan, tanpa menggambar ulang baris, supaya fokus tidak lepas dari kotak centang.
    function paintSelection() {
      if (!view.remove) return;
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

    function changeFilter(change) {
      change();
      state.page = 1;
      // Pilihan dikosongkan supaya tidak ada baris yang terhapus tanpa terlihat.
      selected.clear();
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
      ids.forEach((id) => selected.delete(id));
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
      // data-label menjadi judul kolom saat baris ditumpuk di ponsel.
      $('#detail-panel').innerHTML = `<table class="table detail-table"><thead><tr>${now.heads.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${part.rows.map((cells) => `<tr>${cells.map((html, i) => `<td data-label="${esc(now.heads[i])}"><div>${html}</div></td>`).join('')}</tr>`).join('') ||
          `<tr><td class="empty" colspan="${now.heads.length}">${esc(now.empty)}</td></tr>`}</tbody></table>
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
      setAddress(id === null ? '' : address(id));
      route();
    }

    // Menampilkan daftar atau detail sesuai alamat. Daftar hanya disembunyikan, jadi saringan, halaman, dan pilihannya tetap.
    function route() {
      const next = (location.hash && view.rows().find((row) => address(idOf(row)) === location.hash)) || null;
      if (location.hash && !next) setAddress('', true);
      const from = current;
      if (next && from && idOf(next) === idOf(from)) return;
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
      const origin = nodeOf(idOf(from));
      if (origin) origin.querySelector('a').focus({ preventScroll: true });
    }

    // Back atau Forward. Formulir yang sudah diubah tetap terbuka di halamannya, jadi isiannya tidak hilang.
    function onHashChange() {
      if (config.onLeave && !config.onLeave()) {
        setAddress(current ? address(idOf(current)) : '');
        return;
      }
      const confirming = $('.dialog-confirm[open]');
      if (confirming) confirming.close('');
      route();
    }

    // Dipanggil sesudah data berubah.
    function refresh() {
      view.filters.forEach((f) => {
        dropdowns[f.key].setOptions(f.options());
        state.filters[f.key] = dropdowns[f.key].value;
      });
      // Yang sudah tidak ada di hasil saringan dilepas, supaya tidak ada baris yang terhapus tanpa terlihat.
      const visible = new Set(found().map(idOf));
      selected.forEach((id) => { if (!visible.has(id)) selected.delete(id); });
      renderRows();
      if (!current) return;
      // Baris yang sama bisa berganti id (plat diubah); data yang membuat ulang barisnya dicari lewat id.
      const rows = view.rows();
      const next = rows.includes(current) ? current : rows.find((row) => idOf(row) === idOf(current));
      if (!next) { setAddress('', true); route(); return; }
      current = next;
      setAddress(address(idOf(current)), true);
      renderDetail();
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
      if (button) { act(button.dataset.act, row.dataset.row); return; }
      const to = hit('[data-page]');
      if (to) { goPage(Number(to.dataset.page)); return; }
      if (hit('[data-all]')) { found().forEach((r) => selected.add(idOf(r))); paintSelection(); return; }
      if (hit('[data-none]')) { selected.clear(); paintSelection(); return; }
      if (hit('a, .check')) return;
      // Menyorot teks di baris bukan klik.
      if (row && !String(getSelection())) show(row.dataset.row);
    }

    function onListChange(event) {
      const input = event.target;
      const ids = 'pickPage' in input.dataset ? shown.rows.map(idOf) : [input.dataset.pick];
      ids.forEach((id) => (input.checked ? selected.add(id) : selected.delete(id)));
      paintSelection();
    }

    // ─── Kerangka ───
    $('#content').innerHTML = `<section id="${key}-list">
      <div class="page-head"><div><h1 tabindex="-1">${esc(config.title)}</h1><p>${esc(config.subtitle)}</p></div>
        <div class="page-actions">${view.remove ? `<button type="button" class="btn list-delete" id="${key}-delete">${icon('trash-2')}<span>Hapus</span><b></b></button>` : ''}
          ${config.add ? `<button type="button" class="btn btn-primary" id="${key}-add">${icon('plus')}${esc(config.add.label)}</button>` : ''}</div></div>
      <div class="toolbar"><div class="search">${icon('search')}<input type="search" class="field" id="${key}-search" placeholder="Cari" aria-label="Cari ${esc(view.noun)}" autocomplete="off"></div>
        ${view.filters.map((f) => `<div id="filter-${f.key}"></div>`).join('')}
        ${view.card ? `<div class="view-switch" role="group" aria-label="Tampilan"><button type="button" data-view="table" aria-label="Tampilan tabel">${icon('list')}</button><button type="button" data-view="cards" aria-label="Tampilan kartu">${icon('layout-grid')}</button></div>` : ''}</div>
      <div id="${key}-rows"></div></section>
      <section id="${key}-detail" hidden></section>`;

    dropdowns = Object.fromEntries(view.filters.map((f) => [f.key, root.NexaUI.dropdown($(`#filter-${f.key}`), {
      label: f.label, variant: 'filter', value: '', options: f.options(), onChange: (value) => changeFilter(() => { state.filters[f.key] = value; }),
    })]));
    $(`#${key}-search`).addEventListener('input', (event) => changeFilter(() => { state.q = event.target.value; }));
    if (view.remove) $(`#${key}-delete`).addEventListener('click', removeSelected);
    if (config.add) $(`#${key}-add`).addEventListener('click', () => config.add.run());
    if (view.card) {
      $('.view-switch').addEventListener('click', (event) => {
        const button = event.target.closest('[data-view]');
        if (!button || button.dataset.view === state.mode) return;
        state.mode = button.dataset.view;
        state.page = 1;
        try { localStorage.setItem(view.viewKey, state.mode); } catch (e) { /* berlaku sampai halaman ditutup */ }
        renderRows();
      });
    }
    $(`#${key}-rows`).addEventListener('click', onListClick);
    $(`#${key}-rows`).addEventListener('change', onListChange);
    $(`#${key}-detail`).addEventListener('click', onDetailClick);
    // Posisi gulir dikembalikan sendiri di route(), karena isi halaman berganti tanpa dimuat ulang.
    history.scrollRestoration = 'manual';
    addEventListener('hashchange', onHashChange, { signal });
    renderRows();
    route();

    return { refresh, show, current: () => current };
  }

  // Potongan HTML yang bentuknya sama di semua halaman. Isi berupa html harus sudah lewat NexaUI.esc().
  const parts = {
    name: (id, main, sub) => `<a class="row-name" href="${address(id)}">${esc(main)}</a>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}`,
    props: (list) => `<dl class="props">${list.map(([label, html]) => `<div><dt>${esc(label)}</dt><dd>${html}</dd></div>`).join('')}</dl>`,
    // Diletakkan di dalam <dl class="tiles">.
    tile: (name, label, html) => `<div class="tile">${icon(name)}<div><dt>${esc(label)}</dt><dd>${html}</dd></div></div>`,
    // span: lebar 1–4 kolom kisi; className untuk gaya milik satu halaman.
    panel: ({ title, side = '', body, span, className = '' }) => `<section class="panel span-${span}${className ? ` ${className}` : ''}"><header><h3>${esc(title)}</h3>${side}</header>${body}</section>`,
  };

  root.NexaDataPage = { start, parts };
})(window);
