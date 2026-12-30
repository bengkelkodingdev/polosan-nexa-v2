/* Kerangka bersama: sidebar, baris atas, breadcrumb, dan menu profil.
   Panggil NexaShell.mount() tepat sesudah <main id="content"> supaya tersusun sebelum halaman tampil.
   Butuh theme.js dan controls.js. Tombol ikonnya memakai gaya .icon-btn dari controls.css. */
(function (root) {
  // Kunci yang sama dengan assets/sidebar.js, jadi pilihannya terbawa ke halaman bergaya lama.
  var KEY = 'nexa-sidebar-collapsed';
  var ASSETS = new URL('../', document.currentScript.src).href;
  var html = document.documentElement;
  var mobile = root.matchMedia('(max-width: 900px)');

  var ROLES = [
    { key: 'superadmin', label: 'Super Admin', href: 'superadmin.html' },
    { key: 'executive', label: 'Executive', href: 'executive.html' },
    { key: 'admin', label: 'Admin', href: 'admin.html', name: 'Administrator', initials: 'AD', email: 'admin@nexa.id' },
    { key: 'manager', label: 'Manager', href: 'manager.html' },
    { key: 'auditor', label: 'Auditor', href: 'auditor.html' },
  ];
  // [judul kelompok, [[nama, href, ikon, lencana?]]]
  var NAV = {
    admin: [
      ['Ringkasan', [['Dashboard', 'admin.html', 'layout-grid']]],
      ['Master Data', [
        ['Data Mobil Dinas', 'admin-fleet.html', 'truck'],
        ['Data Driver', 'admin-driver.html', 'users'],
        ['Data Device', 'admin-device.html', 'cpu'],
        ['Unit Kerja', 'admin-work-units.html', 'building-2'],
        ['Manajemen Pengguna', 'admin-users.html', 'user-cog'],
      ]],
      ['Safety & Perawatan', [
        ['Perbaikan', 'admin-repair.html', 'hammer'],
        ['Servis Berkala', 'admin-service.html', 'calendar-clock'],
        ['Riwayat Perawatan', 'admin-maintenance-history.html', 'history'],
        ['Mutasi & Penghapusan', 'admin-mutation.html', 'arrow-left-right', { sale: 'admin', title: 'Saran Auditor perlu ditinjau' }],
        ['Simulasi Driver', 'driver-mobile.html', 'smartphone'],
      ]],
    ],
  };

  var esc = root.NexaUI.esc;
  var icon = root.NexaUI.icon;
  function byId(id) { return document.getElementById(id); }

  var collapsed = false;
  try { collapsed = localStorage.getItem(KEY) === '1'; } catch (e) { /* penyimpanan diblokir: mulai terbuka */ }
  html.classList.toggle('sidebar-collapsed', collapsed);

  function navHtml(role, page) {
    return NAV[role].map(function (group) {
      return '<p class="ui-nav-title">' + esc(group[0]) + '</p>' + group[1].map(function (item) {
        var badge = item[3] ? '<b class="ui-badge hidden" data-sale-badge="' + item[3].sale + '" title="' + esc(item[3].title) + '"></b>' : '';
        return '<a href="' + item[1] + '"' + (item[1] === page + '.html' ? ' aria-current="page"' : '') + '>' +
          icon(item[2]) + '<span>' + esc(item[0]) + '</span>' + badge + '</a>';
      }).join('');
    }).join('');
  }

  function profileHtml(role) {
    return '<div class="ui-profile-id"><span>Masuk sebagai</span><strong>' + esc(role.email) + '</strong></div>' +
      '<p>Beralih Tampilan Role:</p>' +
      ROLES.map(function (r) {
        return '<a href="' + r.href + '"' + (r === role ? ' aria-current="true"' : '') + '>' + esc(r.label) + (r === role ? icon('check') : '') + '</a>';
      }).join('') +
      '<a class="ui-profile-home" href="index.html">' + icon('home') + 'Kembali ke Beranda</a>';
  }

  function labelToggle() {
    var open = mobile.matches ? html.classList.contains('sidebar-open') : !html.classList.contains('sidebar-collapsed');
    var button = byId('ui-nav-toggle');
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    // Nama menu hanya perlu muncul saat kursor diarahkan kalau tulisannya sedang tersembunyi.
    document.querySelectorAll('#ui-sidebar nav a').forEach(function (a) {
      if (!open && !mobile.matches) a.title = a.querySelector('span').textContent; else a.removeAttribute('title');
    });
  }

  function setDrawer(open, returnFocus) {
    html.classList.toggle('sidebar-open', open);
    document.querySelector('.ui-main').inert = open;
    labelToggle();
    if (open) byId('ui-sidebar-close').focus();
    else if (returnFocus) byId('ui-nav-toggle').focus();
  }

  function toggleSidebar() {
    if (mobile.matches) { setDrawer(true); return; }
    collapsed = html.classList.toggle('sidebar-collapsed');
    try { localStorage.setItem(KEY, collapsed ? '1' : '0'); } catch (e) { /* berlaku sampai halaman ditutup */ }
    labelToggle();
  }

  function setProfile(open) {
    byId('ui-profile-menu').hidden = !open;
    byId('ui-profile').setAttribute('aria-expanded', String(open));
  }

  function labelTheme() {
    byId('ui-theme-toggle').setAttribute('aria-label', root.NexaTheme.get() === 'dark' ? 'Pakai tema terang' : 'Pakai tema gelap');
  }

  function setCrumbs(items) {
    var host = byId('ui-crumbs');
    host.innerHTML = items.map(function (item, i) {
      var last = i === items.length - 1;
      var parent = items.length > 2 && i === items.length - 2;
      return (i ? '<i class="ui-crumb-sep" aria-hidden="true">/</i>' : '') + (last
        ? '<span aria-current="page">' + esc(item.label) + '</span>'
        : (parent ? '<i class="ui-crumb-back" aria-hidden="true">‹</i>' : '') +
          '<a href="' + esc(item.href || '#') + '" data-crumb="' + i + '"' + (parent ? ' class="ui-crumb-parent"' : '') + '>' + esc(item.label) + '</a>');
    }).join('');
    host.classList.toggle('ui-crumbs-deep', items.length > 2);
    host.onclick = function (event) {
      var link = event.target.closest('[data-crumb]');
      var item = link && items[link.dataset.crumb];
      if (!item || !item.onClick || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      item.onClick();
    };
  }

  function mount(options) {
    var role = ROLES.find(function (r) { return r.key === options.role; });
    var content = byId('content');

    var sidebar = document.createElement('aside');
    sidebar.id = 'ui-sidebar';
    sidebar.innerHTML =
      '<div class="ui-brand"><a href="index.html" aria-label="Nexa, ke beranda">' +
        '<img class="ui-logo" src="' + ASSETS + 'nexa-logo.png" alt=""><img class="ui-mark" src="' + ASSETS + 'nexa-icon.png" alt=""></a>' +
        '<button type="button" id="ui-sidebar-close" aria-label="Tutup menu">' + icon('x') + '</button></div>' +
      '<nav aria-label="Menu utama">' + navHtml(role.key, options.page) + '</nav>';

    var scrim = document.createElement('div');
    scrim.className = 'ui-scrim';

    var main = document.createElement('div');
    main.className = 'ui-main';
    main.innerHTML =
      '<header class="ui-topbar">' +
        '<button type="button" class="icon-btn" id="ui-nav-toggle" aria-controls="ui-sidebar">' + icon('panel-left') + '</button>' +
        '<i class="ui-divider"></i>' +
        '<nav id="ui-crumbs" aria-label="Breadcrumb"></nav>' +
        '<button type="button" class="icon-btn" id="ui-theme-toggle">' + icon('moon') + icon('sun') + '</button>' +
        '<button type="button" class="icon-btn" id="ui-bell" aria-label="Notifikasi">' + icon('bell') + '</button>' +
        '<div class="ui-profile-wrap">' +
          '<button type="button" id="ui-profile" aria-expanded="false" aria-controls="ui-profile-menu" aria-label="Profil ' + esc(role.name) + ', ' + esc(role.label) + '">' +
            '<b class="ui-avatar">' + esc(role.initials) + '</b><span>' + esc(role.name) + '<small>' + esc(role.label) + '</small></span></button>' +
          '<div id="ui-profile-menu" hidden>' + profileHtml(role) + '</div>' +
        '</div>' +
      '</header>';

    content.before(sidebar, scrim, main);
    main.append(content);

    var current = sidebar.querySelector('[aria-current=page]');
    setCrumbs([{ label: role.label, href: role.href }, { label: current ? current.querySelector('span').textContent : document.title }]);
    labelToggle();
    labelTheme();

    byId('ui-nav-toggle').onclick = toggleSidebar;
    byId('ui-sidebar-close').onclick = function () { setDrawer(false, true); };
    scrim.onclick = function () { setDrawer(false, true); };
    mobile.addEventListener('change', function () { setDrawer(false); });
    byId('ui-theme-toggle').onclick = root.NexaTheme.toggle;
    root.NexaTheme.onChange(labelTheme);
    byId('ui-profile').onclick = function () { setProfile(byId('ui-profile-menu').hidden); };
    main.querySelector('.ui-profile-wrap').addEventListener('focusout', function (event) {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setProfile(false);
    });
    document.addEventListener('pointerdown', function (event) {
      if (!event.target.closest('.ui-profile-wrap')) setProfile(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (html.classList.contains('sidebar-open')) setDrawer(false, true);
      else if (!byId('ui-profile-menu').hidden) { setProfile(false); byId('ui-profile').focus(); }
    });
  }

  root.NexaShell = { mount: mount, setCrumbs: setCrumbs };
})(window);
