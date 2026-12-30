/* Formulir tambah/edit tiga langkah dan plot driver untuk Data Mobil Dinas.
   Menyimpan ke FleetData, lalu memberi tahu halaman lewat onSaved. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { field, area, selectHtml } = NexaForm;
  const listeners = [];
  const BLANK = {
    plate: '', brand: '', model: '', year: 2024, odo: 0, cat: 'Pool', unit: 'Pool Kantor Pusat', holder: '', vin: '', engine: '', fuel: 'Solar', reason: '', drivers: [],
    docs: { KIR: '2027-06-30', STNK: '2027-09-01', 'Pajak Tahunan': '2027-03-20', Asuransi: '2027-07-15' },
  };
  const DOC_FIELDS = [['kir', 'KIR'], ['stnk', 'STNK'], ['pajak', 'Pajak Tahunan'], ['asuransi', 'Asuransi']];
  const DOC_FALLBACK = { KIR: '2027-05-10', STNK: '2027-09-01', 'Pajak Tahunan': '2027-03-20', Asuransi: '2027-07-15' };
  const STEPS = [['Identitas', 'Plat & Model'], ['Penempatan', 'Unit & Teknis'], ['Dokumen & Plot', 'Legal & Driver']];

  const saved = (event) => listeners.forEach((fn) => fn(event));
  const plain = (value) => ({ value, label: value });

  const driverRow = (d, checked, sub, side) => `<label class="pick-driver"><input type="checkbox" class="checkbox" name="driver" value="${esc(d.name)}"${checked ? ' checked' : ''}>
    <span><b>${esc(d.name)}</b><small>${sub}</small></span>${side}</label>`;
  const simState = (d) => NexaStatus.html(NexaStatus.check(d.simState));
  // Urutan lama dipertahankan karena driver pertama adalah driver utama; yang baru dicentang ditaruh di belakang.
  function pickedDrivers(dialog, before) {
    const picked = Array.from(dialog.querySelectorAll('[name=driver]:checked')).map((c) => c.value);
    return before.filter((name) => picked.includes(name)).concat(picked.filter((name) => !before.includes(name)));
  }

  // ─── Tambah dan edit ───
  function openForm(vehicle) {
    const v = vehicle || BLANK;
    const editing = Boolean(vehicle);
    const dialog = NexaForm.dialog({
      title: editing ? 'Edit Data Mobil Dinas' : 'Tambah Mobil Dinas', wide: true,
      sub: editing ? 'Perbarui identitas, teknis, dokumen, dan plotting armada ' + v.plate : 'Wizard pendaftaran armada baru (3 langkah)',
      body: `<div class="form-grid" data-panel="1">
          ${field({ name: 'plate', label: 'Plat Nomor *', value: v.plate, attrs: 'placeholder="B 1234 ABC"' })}
          ${selectHtml('type', 'Tipe Mobil Dinas *')}
          ${field({ name: 'brand', label: 'Brand *', value: v.brand, attrs: 'placeholder="Toyota, Mercedes-Benz, Hino..."' })}
          ${field({ name: 'model', label: 'Model *', value: v.model, attrs: 'placeholder="Hiace Commuter, OH 1626..."' })}
          ${field({ name: 'year', label: 'Tahun Kendaraan *', type: 'number', value: v.year, attrs: 'min="1990" max="2030"' })}
          ${field({ name: 'odo', label: 'Odometer (km)', type: 'number', value: v.odo, attrs: 'min="0"' })}</div>
        <div class="form-grid" data-panel="2">
          ${selectHtml('cat', 'Kategori *')}${selectHtml('unit', 'Unit Kerja *')}
          ${field({ name: 'holder', label: 'Pemegang <span id="holder-hint"></span>', value: v.cat === 'Melekat' ? v.holder : '', attrs: 'placeholder="Khusus Melekat, mis. Kepala Biro Umum"', full: true })}
          ${field({ name: 'vin', label: 'No. Rangka (VIN)', value: v.vin, attrs: 'placeholder="MHFAB8GS0P0..."' })}
          ${field({ name: 'engine', label: 'No. Mesin', value: v.engine, attrs: 'placeholder="1GD-FTV..."' })}
          ${selectHtml('fuel', 'Jenis BBM')}
          ${area({ name: 'note', label: 'Catatan Kondisi / Administrasi', value: v.reason, attrs: 'placeholder="Catatan awal kendaraan..."', full: true })}
          <p class="form-hint full">Status kesiapan (Siap / Ada catatan / Tidak siap / Maintenance) dihitung otomatis dari dokumen, checklist, dan perawatan.</p></div>
        <div class="form-grid" data-panel="3">
          <h3 class="full">Masa Berlaku Dokumen Legal</h3>
          ${DOC_FIELDS.map(([name, doc]) => field({ name, label: `${doc} (Berlaku Sampai)`, type: 'date', value: (v.docs && v.docs[doc]) || DOC_FALLBACK[doc] })).join('')}
          <h3 class="full">Plotting Driver ke Armada <small>Pilih driver yang ditugaskan</small></h3>
          ${FleetData.drivers.map((d) => driverRow(d, v.drivers.includes(d.name), `${esc(d.sims.join(', '))} · ${simState(d)}`, '')).join('')}</div>`,
    });

    const value = (name) => NexaForm.value(dialog, name);
    const paintHolder = (cat) => { dialog.querySelector('#holder-hint').textContent = cat === 'Melekat' ? '(wajib untuk Melekat)' : '(opsional untuk Pool)'; };
    const cat = NexaForm.select(dialog, 'cat', {
      label: 'Kategori', value: v.cat, onChange: paintHolder,
      options: [{ value: 'Pool', label: 'Pool (dilacak GPS, bergantian)' }, { value: 'Melekat', label: 'Melekat (ditugaskan tetap ke pejabat)' }],
    });
    const unit = NexaForm.select(dialog, 'unit', { label: 'Unit Kerja', value: v.unit, options: FleetData.UNITS.map(plain) });
    const fuel = NexaForm.select(dialog, 'fuel', { label: 'Jenis BBM', value: v.fuel, options: ['Solar', 'Bensin', 'Listrik'].map(plain) });
    const type = typeDropdown(dialog, v.type || FleetData.types()[0]);
    paintHolder(v.cat);

    function valid(at) {
      if (at === 1) {
        const missing = ['plate', 'brand', 'model', 'year'].find((name) => !value(name));
        if (missing && !dialog.querySelector(`[name=${missing}]`).validity.badInput) return NexaForm.fail(dialog, 'Lengkapi Plat Nomor, Tipe Mobil Dinas, Brand, Model, dan Tahun Kendaraan terlebih dahulu.', missing);
      }
      if (at === 2 && cat.value === 'Melekat' && !value('holder')) return NexaForm.fail(dialog, 'Untuk kategori Melekat, isi nama Pemegang jabatan terlebih dahulu.', 'holder');
      return true;
    }

    function save() {
      const plate = value('plate').replace(/\s+/g, ' ').toUpperCase();
      const payload = {
        plate, type: type.value, brand: value('brand'), model: value('model'), year: Number(value('year')), odo: Number(value('odo')) || 0,
        cat: cat.value, unit: unit.value, holder: cat.value === 'Melekat' ? value('holder') : 'Bergantian (Pool)',
        vin: value('vin') || 'MHF000NEW000001', engine: value('engine') || '-', fuel: fuel.value, reason: value('note') || 'Semua dimensi normal.',
        docs: Object.fromEntries(DOC_FIELDS.map(([name, doc]) => [doc, value(name) || DOC_FALLBACK[doc]])),
        drivers: pickedDrivers(dialog, v.drivers),
      };
      const previousPlate = v.plate;
      const result = editing ? FleetData.update(previousPlate, payload) : FleetData.add(payload);
      if (!result.ok) { wizard.goTo(1); NexaForm.fail(dialog, result.error, 'plate'); return; }
      saved(editing ? { kind: 'edit', plate, previousPlate } : { kind: 'add', plate });
      dialog.close();
      NexaUI.toast(editing ? `Data mobil dinas "${plate}" berhasil diperbarui.` : `Mobil dinas "${plate}" berhasil ditambahkan.`);
    }

    const wizard = NexaForm.steps(dialog, { steps: STEPS, saveLabel: 'Simpan Data', valid, onSave: save });
  }

  // Dropdown tipe: menampilkan jumlah pemakaian, menghapus tipe yang belum dipakai, dan menambah tipe baru di kaki daftar.
  function typeDropdown(dialog, current) {
    const options = () => FleetData.types().map((name) => {
      const used = FleetData.typeCount(name);
      const removable = !used && FleetData.types().length > 1;
      return { value: name, label: name, note: removable ? '' : used ? `${used} unit` : 'Utama', removable };
    });
    const control = NexaForm.select(dialog, 'type', {
      label: 'Tipe Mobil Dinas', options: options(), value: current, removeLabel: 'tipe',
      onRemove(name) {
        const result = FleetData.removeType(name);
        control.setOptions(options());
        FleetPage.refresh();
        NexaUI.toast(result.ok ? `Tipe "${name}" dihapus.` : result.error);
      },
      footer(host, close) {
        const showButton = () => {
          host.innerHTML = `<button type="button" class="type-add">${icon('plus')}Tambah Tipe</button>`;
          host.firstElementChild.onclick = showInput;
        };
        function showInput() {
          host.innerHTML = `<div class="type-form"><label for="new-type">Nama Tipe Baru</label><input class="field" id="new-type" placeholder="Misal: Sedan VIP" autocomplete="off">
            <button type="button" class="btn btn-primary">Simpan</button><button type="button" class="icon-btn" aria-label="Batal">${icon('x')}</button><p class="type-error" role="alert"></p></div>`;
          const input = host.querySelector('input');
          const [save, cancel] = host.querySelectorAll('button');
          save.onclick = () => {
            const name = input.value.trim();
            const result = FleetData.addType(name);
            if (!result.ok && !result.existing) { host.querySelector('.type-error').textContent = result.error; input.focus(); return; }
            control.setOptions(options());
            control.set(result.existing || name);
            FleetPage.refresh();
            close();
            NexaUI.toast(result.ok ? `Tipe "${name}" berhasil ditambahkan.` : result.error);
          };
          cancel.onclick = () => { showButton(); host.firstElementChild.focus(); };
          input.onkeydown = (event) => {
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Enter') save.onclick(); else cancel.onclick();
          };
          input.focus();
        }
        showButton();
      },
    });
    return control;
  }

  // ─── Plot driver ───
  function openPlot(plate) {
    const v = FleetData.get(plate);
    if (!v) return;
    NexaForm.dialog({
      title: 'Plotting Driver ke Armada', sub: `${v.plate} · ${v.brand} ${v.model} (${v.cat} · ${v.unit})`, submit: 'Simpan Plotting',
      body: `<p class="plot-hint">Tipe <b>${esc(v.type)}</b> disarankan menggunakan <b>${esc(FleetData.REQUIRED_SIM[v.type] || 'SIM A')}</b>. ${v.cat === 'Melekat' ? 'Kategori Melekat disarankan 1 driver tetap.' : 'Kategori Pool dapat di-plot lebih dari 1 driver bergantian.'}</p>
        ${FleetData.drivers.map((d) => driverRow(d, v.drivers.includes(d.name), `${esc(d.sims.join(', '))} · ${esc(d.unit)}`, simState(d))).join('')}`,
      onSubmit(dialog) {
        const drivers = pickedDrivers(dialog, v.drivers);
        FleetData.setDrivers(v.plate, drivers);
        saved({ kind: 'plot', plate: v.plate });
        dialog.close();
        NexaUI.toast(`Plotting driver untuk ${v.plate} disimpan (${drivers.length} driver).`);
      },
    });
  }

  root.FleetForm = {
    openAdd: () => openForm(null),
    openEdit(plate) { const v = FleetData.get(plate); if (v) openForm(v); },
    openPlot,
    onSaved: (fn) => { listeners.push(fn); },
  };
})(window);
