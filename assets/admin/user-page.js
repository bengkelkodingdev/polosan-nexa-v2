/* Halaman Manajemen Pengguna: tab daftar, tab matriks izin (#rbac), dan isi detail (#1).
   Data dari user-data.js, formulir dari user-form.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { name, props, panel } = NexaDataPage.parts;
  let page = null;

  const option = (item) => ({ value: item, label: item });
  const status = (u) => NexaStatus.html(NexaStatus.account(u.status));
  const filter = (key, label, all, options) => ({ key, label, options: () => [{ value: '', label: all }, ...options.map(option)], test: (u, wanted) => u[key] === wanted });
  const permCount = (u) => `${u.perms.length} izin`;

  // ─── Detail ───
  function permCard(u) {
    const owned = UserData.GROUPS.map((g) => ({ title: g.title, perms: g.perms.filter((p) => u.perms.includes(p.key)) })).filter((g) => g.perms.length);
    return panel({
      title: 'Hak Akses Modul (RBAC)', span: 2, className: 'perm-card',
      side: `<span class="quiet">${permCount(u)}</span><button type="button" class="btn-link" data-act="perms">Atur Izin</button>`,
      body: owned.map((g) => `<section><h4>${esc(g.title)}</h4><ul>${g.perms.map((p) => `<li>${esc(p.label)}</li>`).join('')}</ul></section>`).join('') || '<p>Belum ada izin yang diberikan.</p>',
    });
  }

  const detail = (u) => ({
    title: u.name,
    actions: `<button type="button" class="btn" data-act="suspend">${u.status === 'Suspended' ? `${icon('circle-check')}Aktifkan` : `${icon('ban')}Suspend`}</button>
      <button type="button" class="btn" data-act="edit">${icon('pencil')}Edit</button>
      <button type="button" class="btn btn-danger-quiet" data-act="remove">${icon('trash-2')}Hapus</button>`,
    body: panel({
      title: 'Status Akses', side: status(u), span: 2,
      body: `<h2>${esc(UserData.statusText(u))}</h2>${props([
        ['Username', esc(`@${u.username}`)], ['Email Akun', esc(u.email)], ['Role Sistem', esc(UserData.roleText(u))], ['Unit Kerja', esc(u.unit)], ['Terakhir Login', esc(u.lastLogin)],
      ])}`,
    }) + permCard(u),
  });

  // ─── Matriks izin ───
  // Nama role di matriks; role Driver hanya memakai aplikasi ponsel.
  const roleLabel = (role) => (role === 'Driver' ? 'Driver (Mobile)' : role);
  function renderMatrix(host) {
    const presets = Object.fromEntries(UserData.ROLES.map((role) => [role, UserData.preset(role)]));
    host.innerHTML = `<div class="matrix-head"><div><h2>Matriks Hak Akses Peran (RBAC)</h2><p>Atur izin default per role untuk Modul Administrasi, Operasional, Audit, dan Executive.</p></div>
        <button type="button" class="btn" data-act="save-matrix">${icon('save')}Simpan Pengaturan Izin</button></div>
      <table class="table matrix"><thead><tr><th>Modul / Permission Key</th>${UserData.ROLES.map((role) => `<th>${esc(roleLabel(role))}</th>`).join('')}</tr></thead>
      ${UserData.GROUPS.map((g) => `<tbody><tr class="matrix-group"><th colspan="${UserData.ROLES.length + 1}" scope="rowgroup">${esc(g.title)}</th></tr>
        ${g.perms.map((p) => `<tr data-perm="${p.key}"><td>${esc(p.label)}</td>${UserData.ROLES.map((role) => `<td><label><input type="checkbox" class="checkbox" data-role="${role}" aria-label="${esc(p.label)} untuk ${role}"${presets[role].includes(p.key) ? ' checked' : ''}><span>${esc(roleLabel(role))}</span></label></td>`).join('')}</tr>`).join('')}</tbody>`).join('')}</table>`;
    host.querySelector('.matrix').addEventListener('change', (event) => {
      const box = event.target;
      UserData.setPreset(box.dataset.role, box.closest('[data-perm]').dataset.perm, box.checked);
    });
  }

  const ACTIONS = {
    edit: UserForm.openEdit,
    perms: UserForm.openPerms,
    suspend(id) {
      const next = UserData.toggleSuspend(id);
      page.refresh();
      NexaUI.toast(`Status pengguna "${UserData.get(id).name}" diubah menjadi ${next}.`);
    },
    'save-matrix'() {
      UserData.applyPresets();
      page.refresh();
      NexaUI.toast('Matriks izin RBAC berhasil disimpan & diterapkan ke role.');
    },
  };

  function start() {
    const names = (ids) => ids.map((id) => UserData.get(id).name);
    page = NexaDataPage.start({
      key: 'user', title: 'Manajemen Pengguna', subtitle: 'Akun, peran, dan izin akses setiap orang',
      add: { label: 'Tambah', run: UserForm.openAdd },
      views: [
        {
          key: 'list', label: 'Daftar Pengguna', noun: 'akun', empty: 'Tidak ada akun yang cocok. Ubah pencarian atau filter.',
          rows: UserData.list, id: (u) => u.id, name: (u) => u.name,
          texts: (u) => [u.name, `@${u.username}`, u.email, u.role, u.unit, permCount(u), u.lastLogin, u.status],
          filters: [filter('role', 'Role', 'Semua Role', UserData.ROLES), filter('status', 'Status', 'Semua Status', UserData.STATUSES)],
          columns: [
            { head: 'Pengguna', html: (u) => name(u.id, u.name, `@${u.username}`) },
            { head: 'Status', html: status },
            { head: 'Role', html: (u) => esc(u.role), wide: 1 },
            { head: 'Unit Kerja', html: (u) => esc(u.unit), wide: 1 },
            { head: 'Terakhir Login', html: (u) => esc(u.lastLogin), wide: 2 },
          ],
          remove: {
            hint: 'Centang akun yang ingin dihapus dulu.',
            title: (ids) => (ids.length === 1 ? `Hapus ${names(ids)[0]}?` : `Hapus ${ids.length} pengguna?`),
            body: (ids) => (ids.length === 1 ? `Apakah Anda yakin ingin menghapus akun pengguna "${names(ids)[0]}"?`
              : `${names(ids).join(', ')}. Apakah Anda yakin ingin menghapus ${ids.length} akun pengguna yang dipilih?`),
            run: UserData.remove,
            done: (ids) => (ids.length === 1 ? `Pengguna "${names(ids)[0]}" berhasil dihapus.` : 'Pengguna yang dipilih berhasil dihapus.'),
          },
        },
        { key: 'rbac', label: 'Pengaturan Izin (RBAC)', hash: 'rbac', render: renderMatrix },
      ],
      detail,
      onAct: (act, id) => ACTIONS[act](id),
    });
  }

  UserForm.onSaved(() => page.refresh());
  root.UserPage = { start, show: (id) => page.show(id) };
})(window);
