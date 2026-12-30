/* Dialog di halaman Mutasi & Penghapusan: ajukan, ajukan dari saran Auditor, dan tolak saran.
   Pengajuan dan saran disimpan lewat SaleFlow (assets/sale-flow.js), yang juga dibaca Auditor dan Executive. */
(function (root) {
  const { esc } = NexaUI;
  const { field, area, selectHtml, select, value } = NexaForm;
  const UNITS = ['Pool Kantor Pusat', 'Pool Operasional Regional 1', 'Pool Operasional Regional 2', 'Pool Transportasi VIP', 'Pool Bus Antar-Jemput'];
  const MOVE = 'Mutasi Unit';
  const TYPES = [MOVE, 'Penarikan', 'Penghapusan', 'Penjualan'];
  const TARGET_HINT = { Penarikan: 'Gudang aset / Pool Pusat', Penghapusan: 'Lelang aset / Hapus buku', Penjualan: 'Lelang / Pembeli langsung' };

  const plain = (item) => ({ value: item, label: item });
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const model = (plate) => { const u = FleetMaster.get(plate); return u ? `${u.brand} ${u.model}` : '-'; };
  const unitOf = (plate) => FleetMaster.get(plate)?.unit || '';
  const vehicleLabel = (plate) => `${plate} · ${model(plate)} (${unitOf(plate)})`;
  const vehicleHint = (plate) => (plate ? `${esc(model(plate))} · Unit saat ini: ${esc(unitOf(plate))}` : '');

  // Isian asal dan tujuan tiap jenis berada di tempat yang sama, jadi dialognya tidak melompat saat Jenis diganti.
  const either = (move, dispose) => `<div><div data-kind="move">${move}</div><div data-kind="dispose">${dispose}</div></div>`;

  // sug: saran Auditor yang diajukan; tanpa itu formulirnya kosong.
  function openForm(sug) {
    const dialog = NexaForm.dialog({
      title: sug ? 'Ajukan dari Saran Auditor' : 'Ajukan Mutasi / Penghapusan', submit: 'Kirim ke Executive',
      sub: sug ? `Dari Saran Auditor ${sug.id} · ${sug.auditor}, ${NexaList.date(sug.sentAt)}` : '',
      body: `<div class="form-grid">
        ${sug ? `<div class="full suggestion-brief">${root.MutationForm.reasons(sug)}<p>${root.MutationForm.basis(sug)}</p></div>` : ''}
        ${sug ? field({ name: 'vehicle', label: 'Mobil Dinas *', value: vehicleLabel(sug.plate), full: true, attrs: 'readonly', hint: vehicleHint(sug.plate) })
          : selectHtml('vehicle', 'Mobil Dinas *', { full: true, hint: '&nbsp;' })}
        ${selectHtml('type', 'Jenis Pengajuan *')}
        ${field({ name: 'date', label: 'Tanggal Efektif *', type: 'date', value: today(), attrs: 'required' })}
        ${either(selectHtml('from', 'Dari Unit Kerja *'), field({ name: 'origin', label: 'Unit Kerja Saat Ini', attrs: 'placeholder="Unit asal"' }))}
        ${either(selectHtml('to', 'Ke Unit Kerja *'), field({ name: 'target', label: 'Tujuan / Tindak Lanjut *' }))}
        ${sug ? '' : '<p class="full form-hint move-hint"><span data-kind="move">Perpindahan Unit Kerja (Dari Unit → Ke Unit)</span>&nbsp;</p>'}
        ${area({ name: 'reason', label: 'Alasan *', value: sug ? SaleFlow.reasonText(sug) : '', full: true, attrs: 'required placeholder="Jelaskan alasan pengajuan"' })}
        ${sug ? area({ name: 'note', label: 'Catatan Admin <span>(opsional, terlihat oleh Auditor dan Executive)</span>', full: true, attrs: 'placeholder="Misalnya: masuk rencana peremajaan 2027"' }) : ''}
        <p class="full form-hint">Pengajuan diteruskan ke <b>Executive</b> untuk persetujuan. Setelah disetujui Executive, unit kerja / status aset diperbarui otomatis.</p></div>`,
      onSubmit(node) { if (sug) forward(node); else add(node); },
    });
    const input = (name) => dialog.querySelector(`[name="${name}"]`);
    const missing = (message, name) => {
      NexaForm.fail(dialog, message);
      dialog.querySelector(`#form-${name}-button`).focus();
    };

    const from = select(dialog, 'from', { label: 'Dari Unit Kerja', value: UNITS[0], options: UNITS.map(plain), onChange: fillTargets });
    const to = select(dialog, 'to', { label: 'Ke Unit Kerja', value: '', options: [{ value: '', label: '' }] });
    const type = select(dialog, 'type', { label: 'Jenis Pengajuan', value: sug ? 'Penjualan' : MOVE, options: (sug ? SaleFlow.SUG_TYPES : TYPES).map(plain), onChange: showKind });
    const vehicle = sug ? null : select(dialog, 'vehicle', {
      label: 'Mobil Dinas', value: '', options: [{ value: '', label: 'Pilih mobil dinas...' }, ...FleetMaster.all().map((u) => ({ value: u.plate, label: vehicleLabel(u.plate) }))],
      onChange: (plate) => { dialog.querySelector('#form-vehicle ~ .form-hint').innerHTML = vehicleHint(plate) || '&nbsp;'; fillOrigin(plate); },
    });

    function fillTargets() {
      to.setOptions([{ value: '', label: 'Pilih unit kerja tujuan...' }, ...UNITS.filter((unit) => unit !== from.value).map(plain)]);
    }
    function fillOrigin(plate) {
      from.set(unitOf(plate) || UNITS[0]);
      input('origin').value = unitOf(plate);
      fillTargets();
    }
    function showKind() {
      const move = type.value === MOVE;
      dialog.querySelectorAll('[data-kind]').forEach((n) => { n.hidden = (n.dataset.kind === 'move') !== move; });
      input('target').required = !move;
      input('target').placeholder = TARGET_HINT[type.value] || '';
    }
    fillOrigin(sug ? sug.plate : '');
    if (sug) input('target').value = 'Lelang aset';
    showKind();

    // SaleFlow memberi tahu halamannya begitu tersimpan, jadi daftarnya sudah baru sebelum dialog ditutup.
    function add(node) {
      const plate = vehicle.value;
      const move = type.value === MOVE;
      if (!plate) { missing('Lengkapi kendaraan, jenis, dan alasan.', 'vehicle'); return; }
      if (move && !to.value) { missing('Isi tujuan atau tindak lanjut.', 'to'); return; }
      const result = SaleFlow.addRequest({
        date: value(node, 'date'), plate, model: model(plate), type: type.value,
        from: move ? from.value : value(node, 'origin'), to: move ? to.value : value(node, 'target'), reason: value(node, 'reason'),
      });
      if (!result.ok) { NexaForm.fail(node, result.error); return; }
      node.close();
      NexaUI.toast('Pengajuan dikirim ke Executive');
    }
    function forward(node) {
      const result = SaleFlow.forward(sug.id, { type: type.value, to: value(node, 'target'), date: value(node, 'date'), reason: value(node, 'reason'), note: value(node, 'note') });
      if (!result.ok) { NexaForm.fail(node, result.error); return; }
      root.MutationPage.view('requests');
      node.close();
      NexaUI.toast('Diajukan ke Executive sebagai ' + result.request.code);
    }
  }

  function openReject(sug) {
    const dialog = NexaForm.dialog({
      title: `Tolak Saran ${sug.plate}?`, sub: 'Alasan penolakan tercatat dan terlihat oleh Auditor dan Executive.', submit: 'Tolak Saran',
      body: `<div class="form-grid">${area({ name: 'reason', label: 'Alasan penolakan *', full: true, attrs: 'placeholder="Misalnya: unit masih dibutuhkan sampai pengganti tersedia"' })}</div>`,
      onSubmit(node) {
        const result = SaleFlow.rejectByAdmin(sug.id, value(node, 'reason'));
        if (!result.ok) { NexaForm.fail(node, result.error, 'reason'); return; }
        node.close();
        NexaUI.toast('Saran ditolak. Alasan tercatat dan terlihat oleh Auditor dan Executive');
      },
    });
    dialog.querySelector('[type=submit]').classList.replace('btn-primary', 'btn-danger');
  }

  // Hanya saran yang belum diproses.
  const waiting = (id, open) => {
    const sug = SaleFlow.state().suggestions.find((s) => s.id === id && s.status === 'Terkirim');
    if (sug) open(sug);
  };

  root.MutationForm = {
    MOVE, TYPES, model,
    openAdd: () => openForm(null),
    openFrom: (id) => waiting(id, openForm),
    openReject: (id) => waiting(id, openReject),
    // Potongan saran yang tampil di formulir dan di halaman detail.
    reasons: (sug) => `<div class="chips">${sug.reasons.map((key) => `<span>${esc(SaleFlow.REASONS[key])}</span>`).join('')}</div>`,
    basis: (sug) => `${FleetMaster.fmtKm(sug.basis.odo)} · ${esc(sug.basis.age)} th · ${esc(sug.basis.serviceCount)}× servis`,
  };
})(window);
