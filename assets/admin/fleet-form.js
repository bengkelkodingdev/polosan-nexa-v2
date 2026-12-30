/* Formulir tambah/edit tiga langkah dan plot driver untuk Data Mobil Dinas.
   Menyimpan ke FleetData, lalu memberi tahu halaman lewat onSaved. */
(function (root) {
  const { esc, icon } = NexaUI;
  const listeners = [];
  // Dialog yang sedang terbuka dan isinya saat dibuka, untuk tahu apakah ada yang belum disimpan.
  let opened = null;
  const BLANK = {
    plate: '', brand: '', model: '', year: 2024, odo: 0, cat: 'Pool', unit: 'Pool Kantor Pusat', holder: '', vin: '', engine: '', fuel: 'Solar', reason: '', drivers: [],
    docs: { KIR: '2027-06-30', STNK: '2027-09-01', 'Pajak Tahunan': '2027-03-20', Asuransi: '2027-07-15' },
  };
  const DOC_FIELDS = [['kir', 'KIR'], ['stnk', 'STNK'], ['pajak', 'Pajak Tahunan'], ['asuransi', 'Asuransi']];
  const DOC_FALLBACK = { KIR: '2027-05-10', STNK: '2027-09-01', 'Pajak Tahunan': '2027-03-20', Asuransi: '2027-07-15' };
  const STEPS = [['Identitas', 'Plat & Model'], ['Penempatan', 'Unit & Teknis'], ['Dokumen & Plot', 'Legal & Driver']];

  const saved = (event) => listeners.forEach((fn) => fn(event));
  const plain = (value) => ({ value, label: value });

  // Dialog yang hilang dari halaman saat ditutup. Fokus kembali ke tombol asal, atau ke penggantinya kalau halaman sudah digambar ulang.
  function openDialog(className, html) {
    const opener = document.activeElement;
    const { id, textContent: label } = opener;
    const act = opener.dataset.act;
    const row = opener.closest('[data-row]')?.dataset.row;
    const dialog = document.createElement('dialog');
    dialog.className = `dialog ${className}`;
    dialog.innerHTML = html;
    dialog.setAttribute('aria-labelledby', 'form-title');
    let pressedOutside = false;
    // Klik di luar yang menutup dropdown tidak ikut menutup formulir, supaya isiannya tidak hilang.
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = event.target === dialog && !dialog.querySelector('.dropdown-panel:popover-open'); });
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]') || (pressedOutside && event.target === dialog)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      opened = null;
      // Halamannya sudah berganti dan menaruh fokus sendiri.
      if (document.activeElement !== document.body && document.activeElement !== opener) return;
      if (opener.isConnected && opener.getClientRects().length) { opener.focus(); return; }
      const visible = Array.from(document.querySelectorAll('#content button, #content a, #content h1')).filter((n) => n.getClientRects().length);
      const next = visible.find((n) => (id && n.id === id) || (act && n.dataset.act === act && n.textContent === label && n.closest('[data-row]')?.dataset.row === row)) ||
        visible.find((n) => row && n.closest(`[data-row="${CSS.escape(row)}"]`)) || visible.find((n) => n.tagName === 'H1');
      if (next) next.focus();
    });
    document.body.append(dialog);
    return dialog;
  }
  const content = (dialog) => JSON.stringify([
    Array.from(dialog.querySelectorAll('.form-body input, .form-body textarea'), (i) => (i.type === 'checkbox' ? i.checked : i.value)),
    Array.from(dialog.querySelectorAll('.dropdown-button'), (b) => b.textContent),
  ]);
  function reveal(dialog) {
    dialog.showModal();
    opened = { dialog, before: content(dialog) };
  }
  // Menutup formulir yang belum diubah. Menjawab false, dan membiarkannya terbuka, kalau ada isian yang belum disimpan.
  function leave() {
    if (!opened) return true;
    if (content(opened.dialog) !== opened.before) return false;
    opened.dialog.close();
    return true;
  }
  const head = (title, sub) => `<header class="form-head"><div><h2 id="form-title">${esc(title)}</h2><p>${esc(sub)}</p></div><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button></header>`;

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
    const field = (name, label, attrs, value) => `<div><label class="form-label" for="form-${name}">${label}</label><input class="field" id="form-${name}" name="${name}" value="${esc(value)}" autocomplete="off" ${attrs}></div>`;
    const select = (name, label) => `<div><label class="form-label" for="form-${name}-button">${label}</label><div id="form-${name}"></div></div>`;
    const dialog = openDialog('form-dialog', `${editing
      ? head('Edit Data Mobil Dinas', 'Perbarui identitas, teknis, dokumen, dan plotting armada ' + v.plate)
      : head('Tambah Mobil Dinas', 'Wizard pendaftaran armada baru (3 langkah)')}
      <ol class="steps">${STEPS.map(([title, sub], i) => `<li><button type="button" data-step="${i + 1}"><i></i><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></button></li>`).join('')}</ol>
      <form novalidate><div class="form-body">
        <div class="form-step" data-panel="1">
          ${field('plate', 'Plat Nomor *', 'placeholder="B 1234 ABC"', v.plate)}
          ${select('type', 'Tipe Mobil Dinas *')}
          ${field('brand', 'Brand *', 'placeholder="Toyota, Mercedes-Benz, Hino..."', v.brand)}
          ${field('model', 'Model *', 'placeholder="Hiace Commuter, OH 1626..."', v.model)}
          ${field('year', 'Tahun Kendaraan *', 'type="number" min="1990" max="2030"', v.year)}
          ${field('odo', 'Odometer (km)', 'type="number" min="0"', v.odo)}</div>
        <div class="form-step" data-panel="2" hidden>
          ${select('cat', 'Kategori *')}${select('unit', 'Unit Kerja *')}
          <div class="full"><label class="form-label" for="form-holder">Pemegang <span id="holder-hint"></span></label>
            <input class="field" id="form-holder" name="holder" value="${esc(v.cat === 'Melekat' ? v.holder : '')}" autocomplete="off" placeholder="Khusus Melekat, mis. Kepala Biro Umum"></div>
          ${field('vin', 'No. Rangka (VIN)', 'placeholder="MHFAB8GS0P0..."', v.vin)}
          ${field('engine', 'No. Mesin', 'placeholder="1GD-FTV..."', v.engine)}
          ${select('fuel', 'Jenis BBM')}
          <div class="full"><label class="form-label" for="form-note">Catatan Kondisi / Administrasi</label>
            <textarea class="field" id="form-note" name="note" rows="2" placeholder="Catatan awal kendaraan..."></textarea></div>
          <p class="form-hint full">Status kesiapan (Siap / Ada catatan / Tidak siap / Maintenance) dihitung otomatis dari dokumen, checklist, dan perawatan.</p></div>
        <div class="form-step" data-panel="3" hidden>
          <h3 class="full">Masa Berlaku Dokumen Legal</h3>
          ${DOC_FIELDS.map(([name, doc]) => field(name, `${doc} (Berlaku Sampai)`, 'type="date"', (v.docs && v.docs[doc]) || DOC_FALLBACK[doc])).join('')}
          <h3 class="full">Plotting Driver ke Armada <small>Pilih driver yang ditugaskan</small></h3>
          ${FleetData.drivers.map((d) => driverRow(d, v.drivers.includes(d.name), `${esc(d.sims.join(', '))} · ${simState(d)}`, '')).join('')}</div>
        </div>
        <p class="form-error" role="alert"></p>
        <footer class="form-foot"><button type="button" class="btn" data-close>Batal</button><span></span>
          <button type="button" class="btn" data-prev>Kembali</button><button type="submit" class="btn btn-primary" data-next></button></footer></form>`);

    const $ = (selector) => dialog.querySelector(selector);
    const input = (name) => $(`[name=${name}]`);
    const value = (name) => input(name).value.trim();
    input('note').value = v.reason;

    const dropdown = (name, label, options, current, more) => {
      const control = NexaUI.dropdown($(`#form-${name}`), { label, variant: 'field', options, value: current, onChange() {}, ...more });
      $(`#form-${name} .dropdown-button`).id = `form-${name}-button`;
      return control;
    };
    const paintHolder = (cat) => { $('#holder-hint').textContent = cat === 'Melekat' ? '(wajib untuk Melekat)' : '(opsional untuk Pool)'; };
    const cat = dropdown('cat', 'Kategori', [{ value: 'Pool', label: 'Pool (dilacak GPS, bergantian)' }, { value: 'Melekat', label: 'Melekat (ditugaskan tetap ke pejabat)' }], v.cat, { onChange: paintHolder });
    const unit = dropdown('unit', 'Unit Kerja', FleetData.UNITS.map(plain), v.unit);
    const fuel = dropdown('fuel', 'Jenis BBM', ['Solar', 'Bensin', 'Listrik'].map(plain), v.fuel);
    const type = typeDropdown(dropdown, v.type || FleetData.types()[0]);
    paintHolder(v.cat);

    let step = 1;
    function fail(message, target) {
      $('.form-error').textContent = message;
      if (target) target.focus();
      return false;
    }
    function goTo(next) {
      step = next;
      $('.form-error').textContent = '';
      dialog.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = Number(panel.dataset.panel) !== step; });
      dialog.querySelectorAll('[data-step]').forEach((button) => {
        const at = Number(button.dataset.step);
        button.classList.toggle('is-done', at < step);
        if (at === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
        button.firstElementChild.innerHTML = at < step ? icon('check') : at;
      });
      $('[data-prev]').hidden = step === 1;
      $('[data-next]').textContent = step === 3 ? 'Simpan Data' : 'Lanjut';
      $('.form-body').scrollTop = 0;
    }
    function valid(at) {
      if (at === 1) {
        const missing = ['plate', 'brand', 'model', 'year'].find((name) => !value(name));
        if (missing && !input(missing).validity.badInput) return fail('Lengkapi Plat Nomor, Tipe Mobil Dinas, Brand, Model, dan Tahun Kendaraan terlebih dahulu.', input(missing));
      }
      if (at === 2 && cat.value === 'Melekat' && !value('holder')) return fail('Untuk kategori Melekat, isi nama Pemegang jabatan terlebih dahulu.', input('holder'));
      // Batas angka dan tanggal memakai pesan bawaan browser, sama seperti formulir lama.
      const wrong = $(`[data-panel="${at}"] :invalid`);
      if (wrong) { fail(''); wrong.reportValidity(); return false; }
      return true;
    }
    // Maju selangkah demi selangkah, berhenti di langkah pertama yang belum sah.
    function advance(target) {
      while (step < target) {
        if (!valid(step)) return;
        goTo(step + 1);
      }
    }

    function save() {
      // Langkah 1 dan 2 sudah sah, karena advance() memeriksanya setiap kali maju.
      if (!valid(3)) return;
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
      if (!result.ok) { goTo(1); fail(result.error, input('plate')); return; }
      saved(editing ? { kind: 'edit', plate, previousPlate } : { kind: 'add', plate });
      dialog.close();
      NexaUI.toast(editing ? `Data mobil dinas "${plate}" berhasil diperbarui.` : `Mobil dinas "${plate}" berhasil ditambahkan.`);
    }

    $('.steps').addEventListener('click', (event) => {
      const button = event.target.closest('[data-step]');
      if (!button) return;
      const target = Number(button.dataset.step);
      if (target > step) advance(target); else goTo(target);
    });
    $('[data-prev]').addEventListener('click', () => goTo(step - 1));
    $('form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (step === 3) save(); else advance(step + 1);
    });
    goTo(1);
    reveal(dialog);
    input('plate').focus();
  }

  // Dropdown tipe: menampilkan jumlah pemakaian, menghapus tipe yang belum dipakai, dan menambah tipe baru di kaki daftar.
  function typeDropdown(dropdown, current) {
    const options = () => FleetData.types().map((name) => {
      const used = FleetData.typeCount(name);
      const removable = !used && FleetData.types().length > 1;
      return { value: name, label: name, note: removable ? '' : used ? `${used} unit` : 'Utama', removable };
    });
    const control = dropdown('type', 'Tipe Mobil Dinas', options(), current, {
      removeLabel: 'tipe',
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
    const dialog = openDialog('form-dialog plot-dialog', `${head('Plotting Driver ke Armada', `${v.plate} · ${v.brand} ${v.model} (${v.cat} · ${v.unit})`)}
      <form><div class="form-body">
        <p class="plot-hint">Tipe <b>${esc(v.type)}</b> disarankan menggunakan <b>${esc(FleetData.REQUIRED_SIM[v.type] || 'SIM A')}</b>. ${v.cat === 'Melekat' ? 'Kategori Melekat disarankan 1 driver tetap.' : 'Kategori Pool dapat di-plot lebih dari 1 driver bergantian.'}</p>
        ${FleetData.drivers.map((d) => driverRow(d, v.drivers.includes(d.name), `${esc(d.sims.join(', '))} · ${esc(d.unit)}`, simState(d))).join('')}</div>
        <footer class="form-foot"><span></span><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan Plotting</button></footer></form>`);
    dialog.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const drivers = pickedDrivers(dialog, v.drivers);
      FleetData.setDrivers(v.plate, drivers);
      saved({ kind: 'plot', plate: v.plate });
      dialog.close();
      NexaUI.toast(`Plotting driver untuk ${v.plate} disimpan (${drivers.length} driver).`);
    });
    reveal(dialog);
    dialog.querySelector('[name=driver]').focus();
  }

  root.FleetForm = {
    openAdd: () => openForm(null),
    openEdit(plate) { const v = FleetData.get(plate); if (v) openForm(v); },
    openPlot,
    leave,
    onSaved: (fn) => { listeners.push(fn); },
  };
})(window);
