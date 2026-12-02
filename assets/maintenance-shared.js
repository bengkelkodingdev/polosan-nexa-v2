// Shared state, UI shell wiring, and Approval/Detail/Reject workflows for Admin Maintenance pages
(function () {
  const STORAGE_KEY = 'nexa_maint_items_v3';

  const DEFAULT_ITEMS = [
    // PERBAIKAN (kind: 'repair')
    {
      id: 'PRB-031', kind: 'repair', stage: 'verify',
      vehicle: 'B 7720 SDA - Bus Hino RK8', fleetType: 'Bus Besar',
      issue: 'Rem utama gagal uji pra-trip & kebocoran seal', date: '2026-11-26',
      odo: 102340, cost: 3250000, shop: 'Auto2000 Sudirman',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Pra-Trip Dedi Wahyu',
      photos: ['Kampas & seal rem baru terpasang', 'Hasil uji tekanan rem bengkel'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-030', kind: 'repair', stage: 'requested',
      vehicle: 'B 1234 XY - Toyota Innova Zenix V', fleetType: 'MPV / Mobil Dinas VIP',
      issue: 'AC kabin belakang tidak dingin & kompresor berisik', date: '2026-11-27',
      odo: 48500, cost: 1850000, shop: 'Toyota Cempaka Putih (Usulan)',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Pasca-Trip Supardi',
      photos: ['Kondisi unit kompresor AC'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-029', kind: 'repair', stage: 'executing',
      vehicle: 'B 9014 PQR - Honda CR-V Turbo', fleetType: 'SUV Operasional',
      issue: 'Spion elektrik kiri patah akibat senggolan parkir', date: '2026-11-25',
      odo: 39800, cost: 2150000, shop: 'Honda Pondok Indah',
      readiness: 'Siap Dengan Catatan', requester: 'Sari Manager · Gita Rahayu',
      photos: ['Foto kondisi spion kiri'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-028', kind: 'repair', stage: 'done',
      vehicle: 'B 5521 NNO - Toyota Hiace Commuter', fleetType: 'Van Operasional',
      issue: 'Penggantian kampas rem depan & belakang aus', date: '2026-11-12',
      odo: 61200, cost: 1780000, shop: 'Bengkel Resmi Hiace',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Budi Setiadi',
      photos: ['Kampas rem lama', 'Kampas rem baru', 'Uji jalan'],
      checkService: { enabled: false }
    },
    {
      id: 'PRB-027', kind: 'repair', stage: 'done',
      vehicle: 'B 3381 OPA - Toyota Avanza 1.5 G', fleetType: 'Mobil Operasional Pool',
      issue: 'Penggantian alternator pengisian melemah', date: '2026-11-02',
      odo: 51120, cost: 2450000, shop: 'Auto2000 Salemba',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Rahmat',
      photos: ['Alternator baru terpasang', 'Pengujian tegangan 14.2V'],
      checkService: { enabled: false }
    },

    // SERVIS BERKALA (kind: 'service')
    {
      id: 'SRV-041', kind: 'service', stage: 'verify',
      vehicle: 'B 8812 FAD - Hiace Premio', fleetType: 'Van Operasional',
      serviceType: 'Servis Rutin', date: '2026-11-27',
      odo: 61920, nextKm: 67000, nextDate: '2027-05-27', cost: 2650000, shop: 'Auto2000 Sudirman',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Eksekusi Terjadwal',
      photos: ['Penggantian oli & filter', 'Pengecekan rem & suspensi'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-040', kind: 'service', stage: 'requested',
      vehicle: 'B 6602 TRE - Innova Zenix Hybrid', fleetType: 'MPV / Mobil Dinas VIP',
      serviceType: 'Ganti Ban', date: '2026-11-28',
      odo: 34950, nextKm: 65000, nextDate: '2027-11-28', cost: 4800000, shop: 'Bridgestone Tomang (Usulan)',
      readiness: 'Siap Dengan Catatan', requester: 'Sari Manager · Pengajuan Berkala',
      photos: ['Ketebalan alur ban depan'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Tidak Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-039', kind: 'service', stage: 'executing',
      vehicle: 'B 7720 SDA - Bus Hino RK8', fleetType: 'Bus Besar',
      serviceType: 'Ganti Aki', date: '2026-11-24',
      odo: 102100, nextKm: 130000, nextDate: '2027-11-24', cost: 3400000, shop: 'Shop&Drive Pusat',
      readiness: 'Tidak Siap Jalan', requester: 'Sari Manager · Jadwal Kelistrikan',
      photos: ['Pengukuran CCA aki lama'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Tidak Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-038', kind: 'service', stage: 'done',
      vehicle: 'B 5521 NNO - Toyota Hiace Commuter', fleetType: 'Van Operasional',
      serviceType: 'Servis Rutin', date: '2026-11-10',
      odo: 60500, nextKm: 65500, nextDate: '2027-05-10', cost: 2150000, shop: 'Auto2000 Cempaka Putih',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Jadwal 60.000 km',
      photos: ['Ruang mesin bersih', 'Check sheet servis resmi'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
    {
      id: 'SRV-037', kind: 'service', stage: 'done',
      vehicle: 'B 9014 PQR - Honda CR-V Turbo', fleetType: 'SUV Operasional',
      serviceType: 'Ganti Ban', date: '2026-10-20',
      odo: 38200, nextKm: 68200, nextDate: '2027-10-20', cost: 5400000, shop: 'Michelin Center Jakarta',
      readiness: 'Siap Jalan', requester: 'Sari Manager · Penggantian Ban 4 Roda',
      photos: ['Ban baru terpasang', 'Spooring & balancing selesai'],
      checkService: { enabled: true, items: { oli: 'Lulus', rem: 'Lulus', ban: 'Lulus', aki: 'Lulus', lampu: 'Lulus' } }
    },
  ];

  const CHECK_COMPONENTS = [
    { key: 'oli', label: 'Oli & Cairan' },
    { key: 'rem', label: 'Sistem Rem' },
    { key: 'ban', label: 'Kondisi Ban' },
    { key: 'aki', label: 'Aki / Baterai' },
    { key: 'lampu', label: 'Kelistrikan & Lampu' },
  ];

  const READINESS_STYLE = {
    'Tidak Siap Jalan': 'bg-rose-50 text-rose-700 border-rose-200',
    'Siap Dengan Catatan': 'bg-amber-50 text-amber-700 border-amber-200',
    'Siap Jalan': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  function loadItems() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return DEFAULT_ITEMS.map(x => JSON.parse(JSON.stringify(x)));
  }

  function saveItems(list) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  let items = loadItems();
  let pageRenderCb = null;
  let curId = null;
  let rejectId = null;
  const pages = {};
  const PAGE_SIZE = 10;

  const el = (id) => document.getElementById(id);
  const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const fmtDate = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const badge = (cls, label) => `<span class="inline-block whitespace-nowrap text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${cls}">${esc(label)}</span>`;

  function toast(msg) {
    const node = document.createElement('div');
    node.className = 'fixed bottom-5 right-5 z-[70] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a1f36] text-white text-xs font-semibold shadow-lg';
    node.textContent = msg;
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 2600);
  }

  function svgImg(k) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(k === 'nota'
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#e9edf5"/><rect x="95" y="12" width="130" height="176" rx="4" fill="#fff" stroke="#cfd6e6"/><rect x="108" y="26" width="70" height="8" rx="2" fill="#1a1f36"/><g fill="#cfd6e6"><rect x="108" y="48" width="104" height="5"/><rect x="108" y="60" width="90" height="5"/><rect x="108" y="72" width="100" height="5"/><rect x="108" y="84" width="80" height="5"/><rect x="108" y="96" width="96" height="5"/></g><rect x="150" y="150" width="62" height="14" rx="2" fill="#2563eb" opacity=".85"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#d9dee9"/><rect y="140" width="320" height="60" fill="#b8c0d1"/><rect x="40" y="70" width="240" height="60" rx="14" fill="#52607a"/><rect x="70" y="48" width="130" height="36" rx="10" fill="#6b7a99"/><circle cx="95" cy="138" r="20" fill="#1a1f36"/><circle cx="225" cy="138" r="20" fill="#1a1f36"/><circle cx="95" cy="138" r="8" fill="#9aa3bf"/><circle cx="225" cy="138" r="8" fill="#9aa3bf"/></svg>`);
  }

  function getUnifiedStatus(item) {
    if (item.stage === 'requested') {
      return { label: 'Menunggu Approval', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    }
    if (item.stage === 'executing') {
      const readiness = item.readiness === 'Siap Dengan Catatan' ? 'Siap Dengan Catatan' : 'Tidak Siap Jalan';
      return { label: readiness, cls: READINESS_STYLE[readiness] };
    }
    if (item.stage === 'verify') {
      return { label: 'Menunggu Verifikasi', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    if (item.stage === 'done') {
      return { label: 'Siap Jalan', cls: READINESS_STYLE['Siap Jalan'] };
    }
    if (item.stage === 'rejected') {
      return { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    }
    return { label: 'Menunggu Approval', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
  }

  function statusCellHtml(item) {
    const st = getUnifiedStatus(item);
    return badge(st.cls, st.label);
  }

  function proofButton(item) {
    const totalPhotos = 1 + (item.photos ? item.photos.length : 1);
    return `<button type="button" onclick="event.stopPropagation(); openDetailById('${esc(item.id)}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors" title="Lihat nota &amp; bukti pengerjaan">
      <i data-lucide="receipt" class="size-3.5"></i>
      <i data-lucide="camera" class="size-3.5"></i>
      <span class="text-[11px] font-semibold">${totalPhotos} Bukti</span>
    </button>`;
  }

  function rowActionsHtml(item) {
    const id = esc(item.id);
    const btnDetail = `<button type="button" onclick="event.stopPropagation(); openDetailById('${id}')" class="h-8 px-2.5 rounded-[7px] text-[11.5px] font-semibold border border-[#d0d6e8] bg-white text-[#374151] hover:bg-[#f5f7fb]">Detail</button>`;
    if (item.stage === 'requested' || item.stage === 'verify') {
      const acceptTitle = item.stage === 'requested'
        ? 'Approve pengajuan -> Eksekusi Manager'
        : 'Accept hasil perawatan -> Selesai &amp; Siap Jalan';
      return `<div class="inline-flex items-center justify-end gap-1.5">
        ${btnDetail}
        <button type="button" onclick="event.stopPropagation(); acceptById('${id}')" title="${acceptTitle}" class="h-8 px-2.5 rounded-[7px] text-[11.5px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700">Accept</button>
        <button type="button" onclick="event.stopPropagation(); openRejectById('${id}')" class="h-8 px-2.5 rounded-[7px] text-[11.5px] font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100">Reject</button>
      </div>`;
    }
    if (item.stage === 'executing') {
      return `<div class="inline-flex items-center justify-end gap-1.5">
        ${btnDetail}
        <button type="button" onclick="event.stopPropagation(); quickSimFinishById('${id}')" title="Simulasi Manager selesai eksekusi &amp; unggah bukti" class="h-8 px-2.5 rounded-[7px] text-[11.5px] font-semibold bg-[#2563eb] text-white hover:bg-[#1d4ed8]">Selesai Eksekusi</button>
      </div>`;
    }
    return `<div class="inline-flex items-center justify-end">${btnDetail}</div>`;
  }

  function paginate(key, rows) {
    if (!pages[key]) pages[key] = 1;
    const total = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    pages[key] = Math.min(Math.max(1, pages[key]), total);
    const from = (pages[key] - 1) * PAGE_SIZE;
    const shown = rows.slice(from, from + PAGE_SIZE);
    const pager = el('pager-' + key);
    if (pager) {
      const nav = (step, label, off) => `<button type="button" ${off ? 'disabled' : ''} onclick="goPage('${key}', ${step})" class="h-8 px-2.5 rounded-[6px] border border-[#d0d6e8] bg-white text-[#374151] hover:bg-[#f5f7fb] disabled:opacity-40 disabled:pointer-events-none">${label}</button>`;
      pager.classList.toggle('hidden', rows.length === 0);
      pager.innerHTML = `<span>Menampilkan <b class="text-[#1a1f36]">${rows.length ? from + 1 : 0}–${from + shown.length}</b> dari <b class="text-[#1a1f36]">${rows.length}</b></span>
        <div class="flex items-center gap-2">${nav(-1, 'Sebelumnya', pages[key] === 1)}<span>${pages[key]} / ${total}</span>${nav(1, 'Selanjutnya', pages[key] === total)}</div>`;
    }
    return shown;
  }

  function goPage(key, step) {
    pages[key] = (pages[key] || 1) + step;
    if (pageRenderCb) pageRenderCb();
  }

  function mountModalsAndShell() {
    const sidebar = document.getElementById('sidebar');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    function openSidebar() { sidebar?.classList.remove('-translate-x-full'); sidebarBackdrop?.classList.remove('hidden'); }
    function closeSidebar() { sidebar?.classList.add('-translate-x-full'); sidebarBackdrop?.classList.add('hidden'); }
    toggleBtn?.addEventListener('click', () => {
      if (sidebar?.classList.contains('-translate-x-full')) openSidebar(); else closeSidebar();
    });
    closeBtn?.addEventListener('click', closeSidebar);
    sidebarBackdrop?.addEventListener('click', closeSidebar);

    const userMenuBtn = document.getElementById('user-menu-btn');
    const userDropdown = document.getElementById('user-dropdown');
    userMenuBtn?.addEventListener('click', (e) => { e.stopPropagation(); userDropdown?.classList.toggle('hidden'); });
    document.addEventListener('click', () => {
      userDropdown?.classList.add('hidden');
      document.querySelectorAll('.row-menu').forEach(m => m.classList.add('hidden'));
    });

    if (!el('detail-modal')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div id="detail-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4">
          <div class="fixed inset-0 bg-black/50 backdrop-blur-2xs" onclick="closeDetail()"></div>
          <div class="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#e4e8f0] z-10 max-h-[90vh] flex flex-col overflow-hidden">
            <div class="flex items-start justify-between gap-3 p-6 pb-4 border-b border-[#e4e8f0] shrink-0">
              <div>
                <p id="d-code" class="font-mono text-[11px] text-[#9aa3bf]">-</p>
                <h3 id="d-title" class="text-lg font-bold text-[#111827]">-</h3>
                <p id="d-sub" class="text-xs text-[#52607a] mt-0.5">-</p>
                <div id="d-badges" class="mt-2.5 flex flex-wrap gap-1.5"></div>
              </div>
              <button type="button" onclick="closeDetail()" class="text-gray-400 hover:text-gray-600 p-1" title="Tutup"><i data-lucide="x" class="size-5"></i></button>
            </div>
            <div class="p-6 space-y-5 overflow-y-auto">
              <div class="rounded-xl border border-[#e4e8f0] bg-[#f8f9fc] p-4">
                <p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf] mb-3">Pelacakan Alur Perawatan</p>
                <div id="d-stepper" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
              </div>
              <div id="d-exec-sim" class="hidden rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="text-[12px] text-amber-900">
                  <p class="font-bold">Sedang Dieksekusi Manager Operasional</p>
                  <p class="text-[11.5px] text-amber-800">Setelah Manager menyelesaikan pengerjaan &amp; mengunggah nota, status beralih ke Menunggu Verifikasi (Accept Admin).</p>
                </div>
                <button type="button" onclick="simulateManagerComplete()" class="h-8 px-3 rounded-[7px] text-[11.5px] font-semibold bg-amber-600 text-white hover:bg-amber-700 whitespace-nowrap shrink-0">Simulasi Manager Selesai</button>
              </div>
              <div id="d-reject-box" class="hidden rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                <p class="text-[10.5px] font-bold uppercase tracking-wide text-rose-700">Catatan Penolakan / Revisi Admin</p>
                <p id="d-reject-text" class="mt-1 text-[12.5px] text-[#4b5675]"></p>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Nama Armada</p><p id="d-vehicle" class="mt-1 text-[12.5px] font-semibold text-[#111827]">-</p></div>
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Tipe Armada</p><p id="d-fleet-type" class="mt-1 text-[12.5px] font-semibold text-[#111827]">-</p></div>
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Tanggal</p><p id="d-date" class="mt-1 text-[12.5px] font-semibold text-[#111827]">-</p></div>
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Bengkel</p><p id="d-shop" class="mt-1 text-[12.5px] font-semibold text-[#111827]">-</p></div>
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]">Biaya</p><p id="d-cost" class="mt-1 text-[12.5px] font-semibold font-mono text-[#111827]">-</p></div>
                <div class="rounded-xl bg-[#f8f9fc] border border-[#e4e8f0] p-3.5"><p class="text-[10.5px] font-bold uppercase tracking-wide text-[#9aa3bf]" id="d-extra-label">Sumber Pengajuan</p><p id="d-extra-val" class="mt-1 text-[12.5px] font-semibold text-[#111827]">-</p></div>
              </div>
              <div id="d-check-box" class="hidden rounded-xl border border-[#e4e8f0] p-4">
                <div class="flex items-center justify-between mb-3">
                  <h4 class="text-[13px] font-bold text-[#111827]">Hasil Check Service (Dari Manager)</h4>
                  <span id="d-check-badge" class="text-[11px] font-bold px-2 py-0.5 rounded-md"></span>
                </div>
                <div id="d-check-list" class="grid grid-cols-1 sm:grid-cols-2 gap-2"></div>
              </div>
              <div id="d-proofs" class="space-y-4">
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <h4 class="text-[13px] font-bold text-[#111827]">Foto Nota / Invoice Bengkel</h4>
                    <a id="d-nota-dl" download="nota-bengkel.svg" class="flex items-center gap-1 text-[11.5px] font-semibold text-[#2563eb] hover:underline"><i data-lucide="download" class="size-3.5"></i>Unduh</a>
                  </div>
                  <button type="button" onclick="zoomImg('nota')" class="block w-full h-44 rounded-xl border border-[#e4e8f0] bg-cover bg-center hover:ring-2 ring-[#2563eb] transition" id="d-nota"></button>
                </div>
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <h4 class="text-[13px] font-bold text-[#111827]">Foto Pengerjaan / Bukti Kondisi</h4>
                    <span class="text-[11px] text-[#9aa3bf]">Klik foto untuk memperbesar</span>
                  </div>
                  <div id="d-photos" class="grid grid-cols-2 sm:grid-cols-3 gap-3"></div>
                </div>
              </div>
            </div>
            <div id="d-actions" class="px-6 py-4 border-t border-[#e4e8f0] flex flex-wrap justify-end gap-2.5 shrink-0"></div>
          </div>
        </div>

        <div id="reject-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4">
          <div class="fixed inset-0 bg-black/50" onclick="closeReject()"></div>
          <div class="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#e4e8f0] z-10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#e4e8f0] flex items-center justify-between">
              <div>
                <h3 id="rej-title" class="text-[15px] font-bold text-[#111827]">Tolak / Minta Revisi</h3>
                <p id="rej-sub" class="text-xs text-[#52607a] mt-0.5">-</p>
              </div>
              <button type="button" onclick="closeReject()" class="text-gray-400 hover:text-gray-600 p-1"><i data-lucide="x" class="size-5"></i></button>
            </div>
            <form onsubmit="confirmReject(event)" class="p-5 space-y-4">
              <div>
                <label class="block text-xs font-semibold text-[#374151] mb-1.5" for="rej-readiness">Status Kesiapan Kendaraan *</label>
                <select id="rej-readiness" class="w-full h-10 px-3 text-[13px] border border-[#d0d6e8] rounded-lg bg-white text-[#111827] focus:outline-none focus:border-[#2563eb]">
                  <option value="Tidak Siap Jalan">Tidak Siap Jalan</option>
                  <option value="Siap Dengan Catatan">Siap Dengan Catatan</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-[#374151] mb-1.5" for="rej-reason">Alasan Penolakan / Catatan Revisi *</label>
                <textarea id="rej-reason" rows="3" required placeholder="Contoh: Nota belum sesuai rincian pengerjaan, mohon perbaikan ulang..." class="w-full px-3 py-2 text-[13px] border border-[#d0d6e8] rounded-lg text-[#111827] focus:outline-none focus:border-[#2563eb]"></textarea>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" onclick="closeReject()" class="h-9 px-3.5 text-xs font-semibold rounded-lg border border-[#d0d6e8] text-[#374151] hover:bg-[#f5f7fb]">Batal</button>
                <button type="submit" class="h-9 px-3.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700">Konfirmasi Reject</button>
              </div>
            </form>
          </div>
        </div>

        <div id="zoom-modal" class="hidden fixed inset-0 z-[60] flex items-center justify-center p-6 bg-black/80" onclick="this.classList.add('hidden')">
          <div class="w-full max-w-3xl" onclick="event.stopPropagation()">
            <img id="zoom-img" class="w-full rounded-xl bg-white" alt="Lampiran">
            <div class="mt-3 flex items-center justify-between text-white">
              <span id="zoom-cap" class="text-[13px] font-semibold"></span>
              <div class="flex gap-2">
                <a id="zoom-dl" download="lampiran.svg" class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-white text-[#1a1f36] flex items-center gap-1.5"><i data-lucide="download" class="size-3.5"></i>Unduh</a>
                <button type="button" onclick="document.getElementById('zoom-modal').classList.add('hidden')" class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25">Tutup</button>
              </div>
            </div>
          </div>
        </div>
      `);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        el('zoom-modal')?.classList.add('hidden');
        closeReject();
        closeDetail();
      }
    });
  }

  function findItem(id) {
    return items.find(x => x.id === id);
  }

  function acceptById(id) {
    const item = findItem(id);
    if (!item) return;
    if (item.stage === 'requested') {
      item.stage = 'executing';
      item.rejectNote = '';
      saveItems(items);
      toast(`${item.id} di-Approve Admin · Diteruskan ke Eksekusi Manager.`);
    } else if (item.stage === 'verify') {
      item.stage = 'done';
      item.readiness = 'Siap Jalan';
      item.rejectNote = '';
      saveItems(items);
      toast(`${item.id} diterima (Accept Admin) · Kendaraan Siap Jalan & masuk Riwayat Perawatan.`);
    }
    if (curId === id && !el('detail-modal')?.classList.contains('hidden')) {
      if (item.stage === 'done') closeDetail(); else openDetailById(id);
    }
    if (pageRenderCb) pageRenderCb();
  }

  function quickSimFinishById(id) {
    const item = findItem(id);
    if (!item || item.stage !== 'executing') return;
    item.stage = 'verify';
    if (!item.photos || item.photos.length === 0) item.photos = ['Foto pengerjaan bengkel'];
    saveItems(items);
    toast(`Simulasi: Manager menyelesaikan eksekusi ${item.id} · Menunggu Verifikasi Admin.`);
    if (curId === id && !el('detail-modal')?.classList.contains('hidden')) openDetailById(id);
    if (pageRenderCb) pageRenderCb();
  }

  function openRejectById(id) {
    rejectId = id;
    const item = findItem(id);
    if (!item) return;
    el('rej-title').textContent = item.stage === 'requested' ? 'Tolak Pengajuan Manager' : 'Tolak Verifikasi / Minta Revisi';
    el('rej-sub').textContent = `${item.id} · ${item.vehicle}`;
    el('rej-readiness').value = item.readiness === 'Siap Dengan Catatan' ? 'Siap Dengan Catatan' : 'Tidak Siap Jalan';
    el('rej-reason').value = '';
    el('reject-modal').classList.remove('hidden');
  }

  function closeReject() { el('reject-modal')?.classList.add('hidden'); }

  function confirmReject(e) {
    e.preventDefault();
    const item = findItem(rejectId);
    if (!item) return;
    const reason = el('rej-reason').value.trim();
    if (!reason) return;
    item.readiness = el('rej-readiness').value;
    item.rejectNote = reason;
    if (item.stage === 'verify') {
      item.stage = 'executing';
      toast(`${item.id} ditolak · Dikembalikan ke Eksekusi Manager (${item.readiness}).`);
    } else {
      item.stage = 'rejected';
      toast(`${item.id} ditolak Admin.`);
    }
    saveItems(items);
    closeReject();
    if (curId === rejectId && !el('detail-modal')?.classList.contains('hidden')) openDetailById(rejectId);
    if (pageRenderCb) pageRenderCb();
  }

  function zoomImg(k, n) {
    const item = findItem(curId);
    if (!item) return;
    el('zoom-img').src = svgImg(k);
    el('zoom-cap').textContent = k === 'nota' ? 'Foto Nota Bengkel · ' + item.id : (item.photos?.[n] || 'Foto Pengerjaan');
    el('zoom-dl').href = svgImg(k);
    el('zoom-dl').download = (k === 'nota' ? 'nota-' : 'pengerjaan-') + item.id + '.svg';
    el('zoom-modal').classList.remove('hidden');
    window.lucide?.createIcons();
  }

  function openDetailById(id) {
    const item = findItem(id);
    if (!item) return;
    curId = id;
    el('d-code').textContent = `${item.id} · ${item.kind === 'repair' ? 'PERBAIKAN' : 'SERVIS BERKALA'}`;
    el('d-title').textContent = item.kind === 'repair' ? item.issue : item.serviceType;
    el('d-sub').textContent = `${item.vehicle} · ${item.fleetType} · ${fmtDate(item.date)} · Kesiapan: ${item.readiness}`;
    el('d-badges').innerHTML = statusCellHtml(item);

    const steps = [
      { k: 'requested', n: '1. Diajukan Manager' },
      { k: 'approved', n: '2. Approve Admin' },
      { k: 'executing', n: '3. Eksekusi Manager' },
      { k: 'done', n: '4. Accept Admin' },
    ];
    const rank = item.stage === 'requested' ? 0 : item.stage === 'executing' ? 2 : item.stage === 'verify' ? 3 : item.stage === 'done' ? 4 : -1;
    el('d-stepper').innerHTML = steps.map((s, si) => {
      const done = rank > si || (item.stage === 'done' && si === 3);
      const curr = (item.stage === 'requested' && si === 0) || (item.stage === 'executing' && si === 2) || (item.stage === 'verify' && si === 3);
      const cls = done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : curr ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-[#e4e8f0] bg-white text-[#9aa3bf]';
      return `<div class="rounded-lg border px-2.5 py-2 text-[11px] font-semibold flex items-center gap-1.5 ${cls}">
        <span class="size-2 rounded-full ${done ? 'bg-emerald-500' : curr ? 'bg-[#2563eb]' : 'bg-[#d0d6e8]'} shrink-0"></span>
        <span class="leading-tight">${s.n}</span>
      </div>`;
    }).join('');

    el('d-exec-sim').classList.toggle('hidden', item.stage !== 'executing');
    el('d-reject-box').classList.toggle('hidden', !item.rejectNote);
    el('d-reject-text').textContent = item.rejectNote || '';

    el('d-vehicle').textContent = item.vehicle;
    el('d-fleet-type').textContent = item.fleetType;
    el('d-date').textContent = fmtDate(item.date);
    el('d-shop').textContent = item.shop || '-';
    el('d-cost').textContent = rp(item.cost);
    if (item.kind === 'service') {
      el('d-extra-label').textContent = 'Servis Berikutnya';
      el('d-extra-val').textContent = [item.nextKm ? Number(item.nextKm).toLocaleString('id-ID') + ' km' : '', item.nextDate ? fmtDate(item.nextDate) : ''].filter(Boolean).join(' / ') || '-';
    } else {
      el('d-extra-label').textContent = 'Sumber Pengajuan';
      el('d-extra-val').textContent = item.requester || '-';
    }

    const hasCheck = item.checkService?.enabled;
    el('d-check-box').classList.toggle('hidden', !hasCheck);
    if (hasCheck) {
      const res = item.checkService.items || {};
      const passCount = CHECK_COMPONENTS.filter(c => res[c.key] === 'Lulus').length;
      const allOk = passCount === CHECK_COMPONENTS.length;
      el('d-check-badge').textContent = `${passCount}/${CHECK_COMPONENTS.length} Lulus`;
      el('d-check-badge').className = 'text-[11px] font-bold px-2 py-0.5 rounded-md border ' + (allOk ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200');
      el('d-check-list').innerHTML = CHECK_COMPONENTS.map(c => {
        const val = res[c.key] || 'Lulus';
        const ok = val === 'Lulus';
        return `<div class="flex items-center justify-between px-3 py-2 rounded-lg bg-[#f8f9fc] border border-[#e4e8f0] text-[12px]">
          <span class="font-medium text-[#1a1f36]">${esc(c.label)}</span>
          <span class="text-[10.5px] font-bold px-2 py-0.5 rounded border ${ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}">${val}</span>
        </div>`;
      }).join('');
    }

    el('d-nota').style.backgroundImage = `url("${svgImg('nota')}")`;
    el('d-nota-dl').href = svgImg('nota');
    el('d-photos').innerHTML = (item.photos || []).map((p, k) => `
      <button type="button" onclick="zoomImg('work', ${k})" class="group text-left">
        <div class="h-24 rounded-lg border border-[#e4e8f0] bg-cover bg-center group-hover:ring-2 ring-[#2563eb] transition" style="background-image:url('${svgImg('work')}')"></div>
        <p class="mt-1.5 text-[11px] text-[#52607a] truncate">${esc(p)}</p>
      </button>`).join('');

    let footer = `<button type="button" onclick="closeDetail()" class="h-9 px-3.5 rounded-lg text-xs font-semibold border border-[#d0d6e8] text-[#374151] hover:bg-[#f5f7fb]">Tutup</button>`;
    if (item.stage === 'requested') {
      footer += `<button type="button" onclick="openRejectById('${esc(id)}')" class="h-9 px-3.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100">Reject</button>
        <button type="button" onclick="acceptById('${esc(id)}')" class="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#2563eb] text-white hover:bg-[#1d4ed8]">Approve -> Eksekusi Manager</button>`;
    } else if (item.stage === 'verify') {
      footer += `<button type="button" onclick="openRejectById('${esc(id)}')" class="h-9 px-3.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100">Reject (Minta Revisi)</button>
        <button type="button" onclick="acceptById('${esc(id)}')" class="h-9 px-3.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700">Accept -> Selesai &amp; Siap Jalan</button>`;
    }
    el('d-actions').innerHTML = footer;
    el('detail-modal').classList.remove('hidden');
    window.lucide?.createIcons();
  }

  function closeDetail() { el('detail-modal')?.classList.add('hidden'); }
  function simulateManagerComplete() { if (curId) quickSimFinishById(curId); }

  window.NexaMaint = {
    getItems: () => items,
    setRender: (fn) => { pageRenderCb = fn; },
    el, rp, fmtDate, esc, getUnifiedStatus, statusCellHtml, proofButton, rowActionsHtml, paginate, mountModalsAndShell,
  };
  window.goPage = goPage;
  window.acceptById = acceptById;
  window.quickSimFinishById = quickSimFinishById;
  window.openRejectById = openRejectById;
  window.closeReject = closeReject;
  window.confirmReject = confirmReject;
  window.openDetailById = openDetailById;
  window.closeDetail = closeDetail;
  window.simulateManagerComplete = simulateManagerComplete;
  window.zoomImg = zoomImg;
})();
