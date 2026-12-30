/* Formulir tambah/edit tiga langkah, plotting armada, dan verifikasi dokumen untuk Data Driver.
   Menyimpan ke DriverData, lalu memberi tahu halaman lewat onSaved. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { field, area, selectHtml, select, value, fail } = NexaForm;
  const { date } = NexaList;
  const listeners = [];
  const STEPS = [['Akun & Foto', 'Identitas login'], ['Kontak & Unit', 'Domisili & NIP'], ['SIM & Plotting', 'Multiple SIM & Armada']];
  const BLANK = {
    name: '', user: '', join: '', status: 'Active', phone: '', email: '', addr: '', nip: '', unit: 'Pool Kantor Pusat',
    assign: DriverData.ASSIGN[0], vehicle: DriverData.FLEET[0].value, sims: [{ type: 'SIM A', num: '', exp: '' }],
  };

  const saved = () => listeners.forEach((fn) => fn());
  const option = (item) => ({ value: item, label: item });
  const assignSelect = (dialog, d) => select(dialog, 'assign', { label: 'Tipe Penugasan', value: d.assign, options: DriverData.ASSIGN.map(option) });
  const vehicleSelect = (dialog, d, label, onChange = () => {}) => select(dialog, 'vehicle', { label, value: d.vehicle, options: DriverData.FLEET.map((f) => ({ value: f.value, label: f.label })), onChange });

  // ─── Daftar SIM ───
  // Baris ditambah dan dihapus satu per satu tanpa menggambar ulang yang lain, supaya isiannya tidak tertukar.
  function simRows(dialog, sims) {
    const host = dialog.querySelector('.sim-rows');
    const add = dialog.querySelector('[data-add-sim]');
    const rows = [];
    let last = 0;

    function relabel() {
      rows.forEach(({ remove }, i) => {
        remove.setAttribute('aria-label', `Hapus SIM #${i + 1}`);
        remove.disabled = rows.length === 1;
      });
    }
    function append(sim) {
      const n = ++last;
      host.insertAdjacentHTML('beforeend', `<div class="sim-row" data-sim="${n}">${selectHtml(`sim-type-${n}`, 'Tipe SIM *')}
        ${field({ name: `sim-num-${n}`, label: 'Nomor SIM *', value: sim.num, attrs: 'placeholder="SIM-B2-XXXXXX"' })}
        ${field({ name: `sim-exp-${n}`, label: 'Masa Berlaku *', type: 'date', value: sim.exp })}
        <button type="button" class="icon-btn" data-remove-sim>${icon('trash-2')}</button></div>`);
      const node = host.lastElementChild;
      const type = select(dialog, `sim-type-${n}`, { label: 'Tipe SIM', value: sim.type, options: DriverData.SIM_TYPES.map(option) });
      const row = { n, type, remove: node.querySelector('[data-remove-sim]') };
      rows.push(row);
      row.remove.addEventListener('click', () => {
        rows.splice(rows.indexOf(row), 1);
        node.remove();
        relabel();
        add.focus();
      });
      relabel();
    }

    add.addEventListener('click', () => {
      append(BLANK.sims[0]);
      dialog.querySelector(`[name="sim-num-${last}"]`).focus();
    });
    sims.forEach(append);
    return {
      get: () => rows.map(({ n, type }) => ({ type: type.value, num: value(dialog, `sim-num-${n}`), exp: value(dialog, `sim-exp-${n}`) })),
      // Nama isian pertama yang masih kosong.
      missing: () => rows.flatMap(({ n }) => [`sim-num-${n}`, `sim-exp-${n}`]).find((name) => !value(dialog, name)),
    };
  }

  // ─── Tambah dan edit ───
  function openForm(driver) {
    const d = driver || BLANK;
    const dialog = NexaForm.dialog({
      title: driver ? 'Edit Driver' : 'Tambah Driver', wide: true,
      sub: driver ? `Perbarui data driver ${d.name}` : 'Wizard pendaftaran data driver baru (3 langkah)',
      body: `<div class="form-grid" data-panel="1">
          <div class="full"><button type="button" class="photo" title="Klik untuk unggah foto"${driver ? ' aria-label="Klik untuk unggah foto"' : ''}>${driver ? esc(NexaDataPage.parts.initials(d.name)) : `${icon('camera')}<span>Upload</span>`}</button></div>
          ${field({ name: 'name', label: 'Nama Lengkap *', value: d.name, full: true, attrs: 'placeholder="Masukkan nama lengkap"' })}
          ${field({ name: 'username', label: 'Username *', value: d.user, attrs: 'placeholder="e.g. john.doe"' })}
          ${field({ name: 'password', label: driver ? 'Password' : 'Password *', type: 'password', attrs: 'placeholder="Min. 8 karakter"' })}
          ${field({ name: 'join', label: 'Tanggal Bergabung *', type: 'date', value: d.join })}
          ${selectHtml('status', 'Status Account *')}</div>
        <div class="form-grid" data-panel="2">
          ${field({ name: 'phone', label: 'Nomor Telepon *', type: 'tel', value: d.phone, attrs: 'placeholder="08XX atau +628XX"' })}
          ${field({ name: 'email', label: 'Email', type: 'email', value: d.email, attrs: 'placeholder="driver@nexa.id"' })}
          ${area({ name: 'address', label: 'Alamat Domisili', value: d.addr, attrs: 'placeholder="Masukkan alamat domisili lengkap"', full: true })}
          ${field({ name: 'nip', label: 'No. Pegawai (NIP)', value: d.nip, attrs: 'placeholder="19900101..."' })}
          ${selectHtml('unit', 'Unit Kerja')}</div>
        <div class="form-grid" data-panel="3">
          <div class="full sim-head"><div><h3>Lisensi SIM (Multiple Input)</h3><p class="form-hint">Driver dapat memiliki lebih dari 1 tipe SIM (mis. SIM A &amp; SIM B2)</p></div>
            <button type="button" class="btn" data-add-sim>${icon('plus')}Tambah SIM</button></div>
          <div class="full sim-rows"></div>
          ${selectHtml('assign', 'Tipe Penugasan')}${selectHtml('vehicle', 'Plotting Armada')}
          <p class="form-hint full">Status kesehatan driver bersumber otomatis dari deklarasi Pra-Trip pada aplikasi mobile driver.</p></div>`,
    });
    // Unit di data bisa saja tidak ada di daftar pilihan.
    const units = DriverData.UNITS.includes(d.unit) ? DriverData.UNITS : [...DriverData.UNITS, d.unit];
    const status = select(dialog, 'status', { label: 'Status Account', value: d.status, options: DriverData.ACCOUNTS.map(option) });
    const unit = select(dialog, 'unit', { label: 'Unit Kerja', value: d.unit, options: units.map(option) });
    const assign = assignSelect(dialog, d);
    const vehicle = vehicleSelect(dialog, d, 'Plotting Armada');
    const sims = simRows(dialog, d.sims.length ? d.sims : BLANK.sims);
    const photo = dialog.querySelector('.photo');
    photo.addEventListener('click', () => { photo.innerHTML = NexaForm.samplePhoto(); });

    const input = (name) => dialog.querySelector(`[name="${name}"]`);
    // Tanggal yang baru terisi sebagian dijelaskan pesan bawaan browser, bukan dianggap kosong.
    const empty = (name) => !value(dialog, name) && !input(name).validity.badInput;
    function valid(at) {
      if (at === 1) {
        const { length } = input('password').value;
        const missing = ['name', 'username', ...(!driver && length < 8 ? ['password'] : []), 'join'].find((name) => (name === 'password' ? true : empty(name)));
        if (missing) return fail(dialog, 'Lengkapi Nama Lengkap, Username, Password (min. 8 karakter), dan Tanggal Bergabung.', missing);
        if (length && length < 8) return fail(dialog, 'Password minimal 8 karakter.', 'password');
      }
      if (at === 2 && empty('phone')) return fail(dialog, 'Nomor Telepon wajib diisi.', 'phone');
      if (at === 3) {
        const missing = sims.missing();
        if (missing && !input(missing).validity.badInput) return fail(dialog, 'Lengkapi Nomor SIM dan Masa Berlaku pada seluruh entri SIM.', missing);
      }
      return true;
    }

    NexaForm.steps(dialog, {
      steps: STEPS, saveLabel: 'Simpan Driver', valid,
      onSave() {
        const payload = {
          name: value(dialog, 'name'), user: value(dialog, 'username'), join: value(dialog, 'join'), status: status.value,
          phone: value(dialog, 'phone'), email: value(dialog, 'email'), addr: value(dialog, 'address'), nip: value(dialog, 'nip'), unit: unit.value,
          assign: assign.value, vehicle: vehicle.value, sims: sims.get(),
        };
        if (driver) DriverData.update(d.id, payload); else DriverData.add(payload);
        saved();
        dialog.close();
        NexaUI.toast(driver ? `Data driver "${payload.name}" berhasil diperbarui!` : `Driver "${payload.name}" berhasil ditambahkan!`);
      },
    });
  }

  // ─── Plotting ───
  function noteHtml(d, vehicle) {
    const fit = DriverData.fits(d, vehicle);
    if (!fit) return 'Driver belum di-plot ke armada manapun (status cadangan / standby).';
    return fit.ok ? `<b class="status-ok">Sesuai:</b> Driver memiliki ${esc(fit.need)} yang dibutuhkan untuk armada ini.`
      : `<b class="status-warn">Perhatian:</b> Armada ini menyarankan ${esc(fit.need)}, sementara driver memiliki ${esc(fit.have)}.`;
  }
  function openPlot(id) {
    const d = DriverData.get(id);
    if (!d) return;
    const dialog = NexaForm.dialog({
      title: 'Plotting Driver ke Armada', sub: `${d.name} (${d.id}) · ${d.unit}`, submit: 'Simpan Plotting',
      // Semua kemungkinan kalimat ikut ditulis tersembunyi, supaya tinggi dialog tidak berubah saat armadanya diganti.
      body: `<div class="chips plot-sims">${d.sims.map((s) => `<span>${esc(s.type)} · ${date(s.exp)}</span>`).join('')}</div>
        <div class="form-grid">${selectHtml('assign', 'Tipe Penugasan', { full: true })}${selectHtml('vehicle', 'Pilih Armada', { full: true })}
          <div class="full plot-note"><p aria-live="polite"></p>${DriverData.FLEET.map((f) => `<p aria-hidden="true">${noteHtml(d, f.value)}</p>`).join('')}</div></div>`,
      onSubmit(node) {
        DriverData.plot(d.id, { assign: assign.value, vehicle: vehicle.value });
        saved();
        node.close();
        NexaUI.toast(`Plotting armada untuk ${d.name} diperbarui.`);
      },
    });
    const paint = (next) => { dialog.querySelector('.plot-note p').innerHTML = noteHtml(d, next); };
    const assign = assignSelect(dialog, d);
    const vehicle = vehicleSelect(dialog, d, 'Pilih Armada', paint);
    paint(vehicle.value);
  }

  // ─── Verifikasi dokumen ───
  const HEADS = ['Driver', 'Dokumen', 'Dikirim', 'Aksi'];
  function queueRow(q) {
    const about = esc(`${q.doc} ${q.driver}`);
    const action = q.decision ? NexaStatus.html(NexaStatus.check(q.decision))
      : `<span class="queue-actions"><button type="button" class="btn" data-decide="yes" aria-label="Setujui ${about}">Setujui</button><button type="button" class="btn btn-danger-quiet" data-decide="no" aria-label="Tolak ${about}">Tolak</button></span>`;
    return `<tr data-doc="${esc(q.id)}">${[`<b>${esc(q.driver)}</b>`, esc(q.doc), esc(q.sent), action].map((html, i) => `<td data-label="${HEADS[i]}"><div>${html}</div></td>`).join('')}</tr>`;
  }
  function openQueue() {
    const dialog = NexaForm.dialog({
      title: 'Verifikasi Dokumen dari Aplikasi Mobile', wide: true,
      sub: 'Dokumen yang diunggah driver. Data SIM / sertifikat diperbarui setelah disetujui.',
      body: `<table class="table detail-table queue"><thead><tr>${HEADS.map((head) => `<th>${head}</th>`).join('')}</tr></thead><tbody>${DriverData.queue().map(queueRow).join('')}</tbody></table>`,
    });
    dialog.querySelector('.form-foot').innerHTML = '<span></span><button type="button" class="btn" data-close>Tutup</button>';
    dialog.querySelector('.queue').addEventListener('click', (event) => {
      const button = event.target.closest('[data-decide]');
      if (!button) return;
      const { doc } = button.closest('[data-doc]').dataset;
      DriverData.decide(doc, button.dataset.decide === 'yes');
      button.closest('tr').outerHTML = queueRow(DriverData.queue().find((q) => q.id === doc));
      saved();
      // Tombolnya sudah berganti menjadi status, jadi fokus pindah ke keputusan berikutnya.
      (dialog.querySelector('[data-decide]') || dialog.querySelector('.form-foot [data-close]')).focus();
    });
  }

  root.DriverForm = {
    openAdd: () => openForm(null),
    openEdit(id) { const d = DriverData.get(id); if (d) openForm(d); },
    openPlot, openQueue,
    onSaved: (fn) => { listeners.push(fn); },
  };
})(window);
