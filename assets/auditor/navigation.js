'use strict';
    // Sidebar Mobile Toggle
    const sidebar = document.getElementById('sidebar');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');

    const userMenuBtn = document.getElementById('user-menu-btn');
    const userDropdown = document.getElementById('user-dropdown');
    const desktop = matchMedia('(min-width: 1024px)');
    toggleBtn.setAttribute('aria-controls', 'sidebar');
    toggleBtn.setAttribute('aria-label', 'Menu navigasi');
    closeBtn.setAttribute('aria-label', 'Tutup menu navigasi');
    userMenuBtn.setAttribute('aria-label', 'Menu akun dan peran');
    userMenuBtn.setAttribute('aria-controls', 'user-dropdown');
    userMenuBtn.setAttribute('aria-expanded', 'false');

    function setSidebar(open) {
      document.body.classList.toggle('nav-collapsed', desktop.matches && !open);
      sidebar.classList.toggle('-translate-x-full', !open || desktop.matches);
      sidebarBackdrop.classList.toggle('hidden', !open || desktop.matches);
      sidebar.inert = !open;
      sidebar.nextElementSibling.inert = open && !desktop.matches;
      toggleBtn.setAttribute('aria-expanded', String(open));
      if (!desktop.matches && open) closeBtn.focus();
    }
    function closeSidebar() {
      setSidebar(false);
      toggleBtn.focus();
    }
    function setAccount(open) {
      userDropdown.hidden = !open;
      userMenuBtn.setAttribute('aria-expanded', String(open));
    }
    setSidebar(desktop.matches);
    desktop.addEventListener('change', () => setSidebar(desktop.matches));
    toggleBtn.onclick = () => setSidebar(sidebar.inert);
    closeBtn.onclick = sidebarBackdrop.onclick = closeSidebar;
    userMenuBtn.onclick = () => setAccount(userDropdown.hidden);
    document.addEventListener('click', e => {
      if (!userMenuBtn.contains(e.target)) setAccount(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!userDropdown.hidden) {
        setAccount(false);
        userMenuBtn.focus();
      } else if (!desktop.matches && !sidebar.inert) closeSidebar();
    });
