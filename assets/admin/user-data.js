/* Data demo pengguna, kelompok izin, dan izin bawaan tiap role beserta perubahannya.
   Disimpan di memori, kembali ke awal saat halaman dimuat ulang. */
(function (root) {
  const GROUPS = [
    { id: 'admin', title: 'Modul Administrasi', perms: [
      { key: 'admin.dashboard', label: 'Dashboard Aset' },
      { key: 'admin.fleet', label: 'Data & Tipe Mobil Dinas' },
      { key: 'admin.driver', label: 'Data Driver & Plotting Armada' },
      { key: 'admin.device', label: 'Data Device IoT' },
      { key: 'admin.work_units', label: 'Unit Kerja / Pool' },
      { key: 'admin.users', label: 'Manajemen Pengguna & RBAC' },
      { key: 'admin.maintenance', label: 'Approval & Accept Perawatan' },
      { key: 'admin.mutation', label: 'Pengajuan Mutasi & Penghapusan' },
    ] },
    { id: 'ops', title: 'Operasional', perms: [
      { key: 'ops.dashboard', label: 'Dashboard Operasional Manager' },
      { key: 'ops.usage_approval', label: 'Persetujuan Pemakaian Armada' },
      { key: 'ops.templates', label: 'Template Checklist Keselamatan' },
      { key: 'ops.maintenance_request', label: 'Pengajuan & Eksekusi Perawatan' },
      { key: 'mobile.fit_to_drive', label: 'Deklarasi Fit-to-Drive' },
      { key: 'mobile.pretrip', label: 'Checklist Pra-Trip' },
      { key: 'mobile.posttrip', label: 'Checklist Pasca-Trip' },
      { key: 'mobile.doc_upload', label: 'Unggah Dokumen Driver' },
    ] },
    { id: 'audit', title: 'Audit', perms: [
      { key: 'audit.workspace', label: 'Workspace Auditor' },
      { key: 'audit.inspection', label: 'Uji Petik Inspeksi 4-Dimensi' },
      { key: 'audit.cases', label: 'Manajemen Kasus & Temuan' },
      { key: 'audit.risk_rules', label: 'Pengaturan Aturan Risiko' },
    ] },
    { id: 'exec', title: 'Executive', perms: [
      { key: 'exec.overview', label: 'Overview Kesiapan Eksekutif' },
      { key: 'exec.fleet_readiness', label: 'Monitoring Kesiapan Armada' },
      { key: 'exec.driver_readiness', label: 'Monitoring Kesiapan Driver' },
      { key: 'exec.compliance', label: 'Peringkat & Kepatuhan Unit' },
      { key: 'exec.maintenance_cost', label: 'Biaya Pemeliharaan' },
      { key: 'exec.mutation_approval', label: 'Persetujuan Mutasi & Penghapusan' },
    ] },
  ];
  const ROLES = ['Admin', 'Executive', 'Manager', 'Auditor', 'Driver'];
  const STATUSES = ['Active', 'Inactive', 'Suspended', 'Pending'];
  const UNITS = ['Semua Unit', 'Pimpinan', 'SPI', 'Pool Kantor Pusat', 'Pool Operasional Regional 1', 'Pool Operasional Regional 2', 'Pool Transportasi VIP', 'Pool Bus Antar-Jemput'];
  const STATUS_TEXT = {
    Active: 'Akun Aktif & Terverifikasi', Suspended: 'Akun Ditangguhkan (Suspended)', Pending: 'Menunggu Konfirmasi Aktivasi', Inactive: 'Akun Tidak Aktif',
  };

  const keysOf = (id) => GROUPS.find((g) => g.id === id).perms.map((p) => p.key);
  const presets = {
    Admin: keysOf('admin'),
    Executive: keysOf('exec'),
    Manager: ['ops.dashboard', 'ops.usage_approval', 'ops.templates', 'ops.maintenance_request'],
    Auditor: keysOf('audit'),
    Driver: ['mobile.fit_to_drive', 'mobile.pretrip', 'mobile.posttrip', 'mobile.doc_upload'],
  };

  let users = [
    { id: 1, name: 'Rian Pratama', username: 'rian.pratama', email: 'rian@nexa.id', role: 'Admin', unit: 'Semua Unit', status: 'Active', lastLogin: '23 Nov 2026, 09:15' },
    { id: 2, name: 'Sarah Jenkins', username: 'sjenkins', email: 'sjenkins@nexa.id', role: 'Executive', unit: 'Pimpinan', status: 'Active', lastLogin: '23 Nov 2026, 08:30' },
    { id: 3, name: 'Bambang Wijaya', username: 'bambang.w', email: 'bambang@nexa.id', role: 'Manager', unit: 'Pool Kantor Pusat', status: 'Active', lastLogin: '22 Nov 2026, 17:42' },
    { id: 4, name: 'Anita Rahmawati', username: 'anita.r', email: 'anita.r@nexa.id', role: 'Auditor', unit: 'SPI', status: 'Active', lastLogin: '21 Nov 2026, 14:10' },
    { id: 5, name: 'Supardi Ardiansyah', username: 'supardi', email: 'supardi.a@nexa.id', role: 'Driver', unit: 'Pool Bus Antar-Jemput', status: 'Active', lastLogin: '20 Nov 2026, 11:05' },
    { id: 6, name: 'Denny Hartanto', username: 'denny.h', email: 'denny.h@nexa.id', role: 'Manager', unit: 'Pool Operasional Regional 1', status: 'Suspended', lastLogin: '15 Nov 2026, 16:20' },
    { id: 7, name: 'Maya Safitri', username: 'maya.s', email: 'maya@nexa.id', role: 'Auditor', unit: 'SPI', status: 'Pending', lastLogin: '—' },
    { id: 8, name: 'Hendra Kusuma', username: 'hendra.k', email: 'hendra@nexa.id', role: 'Admin', unit: 'Semua Unit', status: 'Inactive', lastLogin: '02 Okt 2026, 10:11' },
  ].map((u) => ({ ...u, perms: presets[u.role].slice() }));
  // Tidak memakai ulang id pengguna yang sudah dihapus, supaya alamat lamanya tidak membuka orang lain.
  let lastId = users.length;

  const get = (id) => users.find((u) => String(u.id) === String(id));

  const api = {
    GROUPS, ROLES, STATUSES, UNITS,
    list: () => users.slice(),
    get,
    add(payload) { users.unshift({ id: ++lastId, lastLogin: 'Baru dibuat', ...payload }); },
    update(id, payload) { Object.assign(get(id), payload); },
    remove(ids) {
      const gone = ids.map(String);
      users = users.filter((u) => !gone.includes(String(u.id)));
    },
    toggleSuspend(id) {
      const user = get(id);
      user.status = user.status === 'Suspended' ? 'Active' : 'Suspended';
      return user.status;
    },
    preset: (role) => presets[role].slice(),
    // Baru berlaku untuk pengguna sesudah applyPresets().
    setPreset(role, key, on) {
      presets[role] = presets[role].filter((k) => k !== key).concat(on ? key : []);
    },
    applyPresets() { users.forEach((u) => { u.perms = presets[u.role].slice(); }); },
    roleText: (u) => `${u.role === 'Admin' ? 'Tenant Administrator' : `${u.role} User`} (${u.unit})`,
    statusText: (u) => STATUS_TEXT[u.status],
  };

  root.UserData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
