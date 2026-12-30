/* Halaman Device: kolom, filter, isi detail (#TELTONIKA-FMB920-882190), dan formulirnya. Data dari device-data.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { date } = NexaList;
  const { name, props, panel } = NexaDataPage.parts;
  const { field, selectHtml, select, value } = NexaForm;
  const STATUSES = ['Active', 'Inactive'];
  const BLANK = { model: 'Teltonika FMB920', provider: 'Telkomsel', fleet: DeviceData.STOCK, status: 'Active' };
  let page = null;

  const option = (item) => ({ value: item, label: item });
  const status = (d) => NexaStatus.html(NexaStatus.account(d.status));
  // Yang belum terisi ditulis redup supaya tidak terbaca sebagai data.
  const quiet = (text, empty) => (text === empty ? `<span class="quiet">${esc(text)}</span>` : esc(text));
  const fleet = (d) => quiet(d.fleet, DeviceData.STOCK);
  const active = (d) => quiet(d.active, 'Belum pernah aktif');
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const randomNumber = () => Math.floor(100000 + Math.random() * 900000);

  // ─── Formulir ───
  function openForm(device) {
    const d = device || { ...BLANK, installed: today(), api: DeviceData.apiKey() };
    let number = randomNumber();
    const vehicles = [DeviceData.STOCK, ...DeviceData.VEHICLES];
    // Armada di data bisa saja tidak ada di daftar pilihan.
    if (!vehicles.includes(d.fleet)) vehicles.push(d.fleet);
    const dialog = NexaForm.dialog({
      title: device ? 'Edit Data Device' : 'Tambah Device Baru', submit: 'Simpan Device',
      body: `<div class="form-grid">
        ${field({ name: 'model', label: 'Model / Tipe Device *', value: d.model, full: true, attrs: 'required list="device-models" placeholder="Misal: Teltonika FMB920"' })}
        <datalist id="device-models">${DeviceData.MODELS.map((model) => `<option value="${esc(model)}"></option>`).join('')}</datalist>
        ${field({ name: 'serial', label: 'Serial Number Device *', value: device ? d.serial : DeviceData.serial(d.model, number), full: true, attrs: 'required placeholder="Otomatis dari Model + RandomNumber"',
          side: '<button type="button" class="btn-link" data-regenerate>Generate Ulang</button>', hint: 'Otomatis terbentuk dari Nama Model + angka acak (dapat disesuaikan).' })}
        ${field({ name: 'api', label: 'API Key', value: d.api, full: true, attrs: 'readonly' })}
        ${selectHtml('provider', 'Provider SIM *')}
        ${field({ name: 'installed', label: 'Tanggal Pasang', type: 'date', value: d.installed })}
        ${selectHtml('fleet', 'Armada Terpasang', { full: true, hint: 'Hanya kendaraan kategori Pool. Kendaraan Melekat tidak dilacak GPS.' })}
        ${selectHtml('status', 'Status Device *', { full: true })}</div>`,
      onSubmit(node) {
        const payload = {
          serial: value(node, 'serial'), model: value(node, 'model'), provider: provider.value, installed: value(node, 'installed'),
          api: value(node, 'api'), fleet: vehicle.value, status: state.value,
        };
        const result = device ? DeviceData.update(device.serial, payload) : DeviceData.add(payload);
        if (!result.ok) { NexaForm.fail(node, result.error, 'serial'); return; }
        page.refresh();
        node.close();
        NexaUI.toast(`Device "${payload.serial}" berhasil ${device ? 'diperbarui' : 'ditambahkan'}!`);
      },
    });
    const provider = select(dialog, 'provider', { label: 'Provider SIM', value: d.provider, options: DeviceData.PROVIDERS.map(option) });
    const vehicle = select(dialog, 'fleet', { label: 'Armada Terpasang', value: d.fleet, options: vehicles.map((item) => ({ value: item, label: item === DeviceData.STOCK ? 'Belum dipasang (stok)' : item })) });
    const state = select(dialog, 'status', { label: 'Status Device', value: d.status, options: STATUSES.map(option) });

    const fillSerial = () => { dialog.querySelector('[name=serial]').value = DeviceData.serial(value(dialog, 'model'), number); };
    dialog.querySelector('[data-regenerate]').addEventListener('click', () => { number = randomNumber(); fillSerial(); });
    if (!device) dialog.querySelector('[name=model]').addEventListener('input', fillSerial);
  }

  // ─── Detail ───
  async function copyKey(serial) {
    const button = document.querySelector('#device-detail [data-act="copy"]');
    // Centang hanya muncul kalau browser benar-benar menyalin.
    try { await navigator.clipboard.writeText(DeviceData.get(serial).api); } catch (e) { return; }
    button.innerHTML = icon('check');
    setTimeout(() => { button.innerHTML = icon('copy'); }, 1500);
  }

  const detail = (d) => ({
    title: d.serial,
    actions: `<button type="button" class="btn" data-act="edit">${icon('pencil')}Edit</button>
      <button type="button" class="btn btn-danger-quiet" data-act="remove">${icon('trash-2')}Hapus</button>`,
    body: panel({
      title: 'Status Device', side: status(d), span: 4,
      body: `<h2>${esc(d.model)}</h2>${props([
        ['Provider SIM', esc(d.provider)],
        ['Tanggal Pasang', date(d.installed)],
        ['API Key Telemetri', `${esc(d.api)}<button type="button" class="icon-btn" data-act="copy" aria-label="Salin API Key">${icon('copy')}</button>`],
        ['Armada Terpasang', fleet(d)],
        ['Terakhir Aktif', active(d)],
      ])}`,
    }),
  });

  function start() {
    page = NexaDataPage.start({
      key: 'device', title: 'Device', subtitle: 'Perangkat GPS dan telemetri di setiap armada',
      add: { label: 'Tambah', run: () => openForm(null) },
      noun: 'device', empty: 'Tidak ada device yang cocok. Ubah pencarian atau filter.',
      rows: DeviceData.list, id: (d) => d.serial,
      texts: (d) => [d.serial, d.model, d.provider, date(d.installed), d.api, d.fleet, d.active, d.status],
      filters: [{ key: 'status', label: 'Status', options: () => [{ value: '', label: 'Semua Status' }, ...STATUSES.map(option)], test: (d, wanted) => d.status === wanted }],
      columns: [
        { head: 'Device', html: (d) => name(d.serial, d.serial, d.model) },
        { head: 'Status', html: status },
        { head: 'Armada Terpasang', html: fleet, wide: 1 },
        { head: 'Provider', html: (d) => esc(d.provider), wide: 1 },
        { head: 'Terakhir Aktif', html: active, wide: 2 },
      ],
      remove: {
        hint: 'Centang device yang ingin dihapus dulu.',
        title: (serials) => (serials.length === 1 ? `Hapus ${serials[0]}?` : `Hapus ${serials.length} device?`),
        body: (serials) => `${serials.length === 1 ? '' : serials.join(', ') + '. '}Apakah Anda yakin ingin menghapus perangkat ini dari database sistem?`,
        run: DeviceData.remove,
        done: () => 'Device berhasil dihapus!',
      },
      detail,
      onAct: (act, serial) => (act === 'copy' ? copyKey(serial) : openForm(DeviceData.get(serial))),
    });
  }

  root.DevicePage = { start, show: (serial) => page.show(serial) };
})(window);
