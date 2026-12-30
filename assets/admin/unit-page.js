/* Halaman Unit Kerja: kartu angka, kolom, isi detail (#1), dan formulirnya. Data dari unit-data.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { name, props, panel } = NexaDataPage.parts;
  const { field, value } = NexaForm;
  const BLANK = { name: '', code: '', pic: '', fleet: 0, driver: 0 };
  let page = null;

  function openForm(unit) {
    const u = unit || BLANK;
    NexaForm.dialog({
      title: unit ? 'Edit Unit Kerja' : 'Tambah Unit Kerja', submit: 'Simpan',
      body: `<div class="form-grid">
        ${field({ name: 'name', label: 'Nama Pool *', value: u.name, full: true, attrs: 'required placeholder="Misal: Pool Kantor Pusat"' })}
        ${field({ name: 'code', label: 'Kode *', value: u.code, attrs: 'required placeholder="PLP-01"' })}
        ${field({ name: 'pic', label: 'Penanggung Jawab *', value: u.pic, attrs: 'required placeholder="Nama PIC"' })}
        ${field({ name: 'fleet', label: 'Jumlah Unit Armada', type: 'number', value: u.fleet, attrs: 'min="0"' })}
        ${field({ name: 'driver', label: 'Jumlah Driver', type: 'number', value: u.driver, attrs: 'min="0"' })}</div>`,
      onSubmit(dialog) {
        const text = (key) => value(dialog, key);
        const payload = { name: text('name'), code: text('code'), pic: text('pic'), fleet: Number(text('fleet')), driver: Number(text('driver')) };
        if (unit) UnitData.update(unit.id, payload); else UnitData.add(payload);
        page.refresh();
        dialog.close();
        NexaUI.toast(unit ? 'Unit kerja berhasil diperbarui' : 'Unit kerja berhasil ditambahkan');
      },
    });
  }

  const detail = (u) => ({
    title: u.name,
    actions: `<button type="button" class="btn" data-act="edit">${icon('pencil')}Edit</button>
      <button type="button" class="btn btn-danger-quiet" data-act="remove">${icon('trash-2')}Hapus</button>`,
    body: panel({ title: 'Unit Kerja', span: 4, body: props([
      ['Kode', esc(u.code)], ['Penanggung Jawab', esc(u.pic)], ['Jumlah Unit Armada', u.fleet], ['Jumlah Driver', u.driver],
    ]) }),
  });

  function start() {
    page = NexaDataPage.start({
      key: 'unit', title: 'Unit Kerja', subtitle: 'Pool mobil dinas beserta penanggung jawabnya',
      stats() {
        const { units, fleet, driver } = UnitData.totals();
        return [{ label: 'Total Unit Kerja', value: units }, { label: 'Total Unit Armada', value: fleet }, { label: 'Total Driver', value: driver }];
      },
      add: { label: 'Tambah', run: () => openForm(null) },
      noun: 'unit kerja', empty: 'Tidak ada unit kerja yang cocok.',
      rows: UnitData.list, id: (u) => u.id, name: (u) => u.name, texts: (u) => [u.name, u.code, u.pic],
      filters: [],
      columns: [
        { head: 'Nama Pool', html: (u) => name(u.id, u.name, u.code) },
        { head: 'Penanggung Jawab', html: (u) => esc(u.pic) },
        { head: 'Jumlah Unit Armada', html: (u) => u.fleet, num: true, wide: 1 },
        { head: 'Jumlah Driver', html: (u) => u.driver, num: true, wide: 1 },
      ],
      remove: {
        hint: 'Centang unit kerja yang ingin dihapus dulu.',
        title: (ids) => (ids.length === 1 ? 'Hapus Unit Kerja?' : `Hapus ${ids.length} unit kerja?`),
        body(ids) {
          const names = ids.map((id) => UnitData.get(id).name);
          return `${ids.length === 1 ? `Unit kerja "${names[0]}" akan dihapus.` : `${names.join(', ')}.`} Tindakan ini tidak dapat dibatalkan.`;
        },
        run: UnitData.remove,
        done: () => 'Unit kerja dihapus',
      },
      detail,
      onAct: (act, id) => openForm(UnitData.get(id)),
    });
  }

  root.UnitPage = { start, show: (id) => page.show(id) };
})(window);
