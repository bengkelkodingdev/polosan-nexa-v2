/* Formulir tambah/edit pengguna dan dialog Atur Izin. Menyimpan ke UserData, lalu memberi tahu halaman lewat onSaved. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { field, selectHtml, select, value } = NexaForm;
  const listeners = [];
  const BLANK = { name: '', username: '', email: '', role: 'Admin', unit: 'Semua Unit', status: 'Active' };
  // Warna latar foto contoh, bergantian tiap kali diunggah.
  const SAMPLES = ['--primary', '--primary-hover', '--sidebar'];
  let uploads = 0;

  const saved = () => listeners.forEach((fn) => fn());
  const option = (item) => ({ value: item, label: item });
  const initials = (name) => name.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase();

  // ─── Daftar izin ───
  const RESET = '<button type="button" class="btn-link" data-reset>Reset ke Preset Role</button>';
  const permsHtml = () => UserData.GROUPS.map((g) => `<section class="perm-group" data-group="${g.id}"><header><h4>${esc(g.title)}</h4><button type="button" class="btn-link" data-all-perms></button></header>
    <div>${g.perms.map((p) => `<label class="perm"><input type="checkbox" class="checkbox" name="perm" value="${p.key}"><span>${esc(p.label)}</span></label>`).join('')}</div></section>`).join('');

  // Memasang daftar izin di dialog. preset() memberi izin untuk "Reset ke Preset Role".
  function bindPerms(dialog, perms, preset) {
    const boxes = (scope) => Array.from(scope.querySelectorAll('[name=perm]'));
    const allOn = (group) => boxes(group).every((box) => box.checked);
    const paint = () => dialog.querySelectorAll('[data-group]').forEach((group) => {
      group.querySelector('[data-all-perms]').textContent = allOn(group) ? 'Kosongkan' : 'Pilih Semua';
    });
    const set = (keys) => { boxes(dialog).forEach((box) => { box.checked = keys.includes(box.value); }); paint(); };
    dialog.addEventListener('change', (event) => { if (event.target.name === 'perm') paint(); });
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-reset]')) set(preset());
      const all = event.target.closest('[data-all-perms]');
      if (!all) return;
      const group = all.closest('[data-group]');
      const on = !allOn(group);
      boxes(group).forEach((box) => { box.checked = on; });
      paint();
    });
    set(perms);
    return { set, get: () => boxes(dialog).filter((box) => box.checked).map((box) => box.value) };
  }

  // ─── Tambah dan edit ───
  function openForm(user) {
    const u = user || BLANK;
    // Unit di data bisa saja tidak ada di daftar pilihan.
    const units = UserData.UNITS.includes(u.unit) ? UserData.UNITS : [...UserData.UNITS, u.unit];
    const dialog = NexaForm.dialog({
      title: user ? 'Edit Pengguna' : 'Tambah Pengguna Baru', wide: true, submit: user ? 'Simpan Perubahan' : 'Simpan Pengguna',
      sub: user ? `Perbarui akun & hak akses untuk ${u.name}` : 'Tambah akun pengguna beserta unit kerja & izin RBAC',
      body: `<div class="form-grid">
        <div class="full"><span class="form-label">Foto Profil</span><div class="photo-line">
          <button type="button" class="photo" data-photo>${user ? esc(initials(u.name)) : `${icon('upload')}<span>Foto</span>`}</button>
          <div><button type="button" class="btn" data-photo>${icon('upload')}<span>${user ? 'Ganti Foto' : 'Unggah Foto'}</span></button><p class="form-hint">PNG, JPG maksimal 5MB. Rekomendasi rasio 1:1.</p></div></div></div>
        ${field({ name: 'name', label: 'Nama Lengkap *', value: u.name, attrs: 'required placeholder="e.g. John Doe"' })}
        ${field({ name: 'username', label: 'Username *', value: u.username, attrs: 'required placeholder="e.g. john.doe"' })}
        ${field({ name: 'email', label: 'Email *', type: 'email', value: u.email, attrs: 'required placeholder="user@example.com"' })}
        <div><label class="form-label" for="form-password">Password${user ? '' : ' *'}</label>
          <div class="password"><input class="field" id="form-password" name="password" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter"${user ? '' : ' required'}>
            <button type="button" class="icon-btn" data-eye></button></div>
          <p class="form-hint">${user ? 'Kosongkan jika tidak ingin mengubah password.' : 'Minimal 8 karakter.'}</p></div>
        ${selectHtml('role', 'Role *')}${selectHtml('unit', 'Unit Kerja')}${selectHtml('status', 'Status *', { full: true })}
        <div class="full perm-head"><h3>Pengaturan Izin (RBAC)</h3>${RESET}<p class="form-hint">Otomatis terisi sesuai Role, dapat disesuaikan per modul</p></div>
        <div class="full perms">${permsHtml()}</div></div>`,
      onSubmit(node) {
        const { length } = node.querySelector('[name=password]').value;
        if (length && length < 8) { NexaForm.fail(node, 'Password minimal 8 karakter.', 'password'); return; }
        const payload = {
          name: value(node, 'name'), username: value(node, 'username'), email: value(node, 'email'),
          role: role.value, unit: unit.value, status: status.value, perms: perms.get(),
        };
        if (user) UserData.update(user.id, payload); else UserData.add(payload);
        saved();
        node.close();
        NexaUI.toast(user ? `Data & izin pengguna "${payload.name}" berhasil diperbarui!` : `Pengguna "${payload.name}" dengan ${payload.perms.length} izin berhasil ditambahkan!`);
      },
    });
    const role = select(dialog, 'role', { label: 'Role', value: u.role, options: UserData.ROLES.map(option), onChange: (next) => perms.set(UserData.preset(next)) });
    const unit = select(dialog, 'unit', { label: 'Unit Kerja', value: u.unit, options: units.map(option) });
    const status = select(dialog, 'status', { label: 'Status', value: u.status, options: UserData.STATUSES.map(option) });
    const perms = bindPerms(dialog, user ? user.perms : UserData.preset(u.role), () => UserData.preset(role.value));

    const password = dialog.querySelector('[name=password]');
    const eye = dialog.querySelector('[data-eye]');
    const paintEye = () => {
      const hidden = password.type === 'password';
      eye.innerHTML = icon(hidden ? 'eye' : 'eye-off');
      eye.setAttribute('aria-label', hidden ? 'Tampilkan password' : 'Sembunyikan password');
    };
    eye.addEventListener('click', () => { password.type = password.type === 'password' ? 'text' : 'password'; paintEye(); });
    paintEye();

    // Prototipe: berkas tidak benar-benar diunggah, hanya diisi foto contoh.
    const [preview, upload] = dialog.querySelectorAll('[data-photo]');
    [preview, upload].forEach((button) => button.addEventListener('click', () => {
      preview.innerHTML = `<svg class="photo-sample" viewBox="0 0 100 100" role="img" aria-label="Avatar"><rect width="100" height="100" fill="var(${SAMPLES[uploads++ % SAMPLES.length]})"/><circle cx="50" cy="38" r="17"/><path d="M16 100c0-22 15-36 34-36s34 14 34 36z"/></svg>`;
      upload.querySelector('span').textContent = 'Ganti Foto';
    }));
  }

  // ─── Atur Izin ───
  function openPerms(id) {
    const user = UserData.get(id);
    const dialog = NexaForm.dialog({
      title: 'Pengaturan Izin Pengguna (RBAC)', sub: `${user.name} (@${user.username}) · Role: ${user.role} · ${user.unit}`, wide: true, submit: 'Simpan Izin',
      body: `<div class="perms">${permsHtml()}</div>`,
      onSubmit(node) {
        UserData.update(id, { perms: perms.get() });
        saved();
        node.close();
        NexaUI.toast(`Izin RBAC untuk "${user.name}" disimpan (${user.perms.length} izin aktif).`);
      },
    });
    dialog.querySelector('.form-foot').insertAdjacentHTML('afterbegin', RESET);
    const perms = bindPerms(dialog, user.perms, () => UserData.preset(user.role));
  }

  root.UserForm = {
    openAdd: () => openForm(null),
    openEdit: (id) => openForm(UserData.get(id)),
    openPerms,
    onSaved: (fn) => { listeners.push(fn); },
  };
})(window);
