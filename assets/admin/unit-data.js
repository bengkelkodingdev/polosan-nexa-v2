/* Data demo unit kerja (pool) milik Admin beserta perubahannya. Disimpan di memori, kembali ke awal saat halaman dimuat ulang. */
(function (root) {
  let units = [
    { id: 1, name: 'Pool Kantor Pusat', code: 'PLP-01', pic: 'Hendra Wijaya', fleet: 14, driver: 12 },
    { id: 2, name: 'Pool Operasional Regional 1', code: 'POR-01', pic: 'Siti Rahmawati', fleet: 10, driver: 11 },
    { id: 3, name: 'Pool Operasional Regional 2', code: 'POR-02', pic: 'Agus Prasetyo', fleet: 8, driver: 10 },
    { id: 4, name: 'Pool Transportasi VIP', code: 'PTV-01', pic: 'Dewi Anggraini', fleet: 4, driver: 6 },
    { id: 5, name: 'Pool Bus Antar-Jemput', code: 'PBJ-01', pic: 'Rudi Hartono', fleet: 6, driver: 9 },
  ];
  // Tidak memakai ulang id unit yang sudah dihapus, supaya alamat lamanya tidak membuka unit lain.
  let lastId = 5;

  const get = (id) => units.find((u) => String(u.id) === String(id));
  const clean = (payload) => ({ ...payload, code: payload.code.toUpperCase() });
  const sum = (key) => units.reduce((total, u) => total + u[key], 0);

  const api = {
    list: () => units.slice(),
    get,
    add(payload) { units.push({ id: ++lastId, ...clean(payload) }); },
    update(id, payload) { Object.assign(get(id), clean(payload)); },
    remove(ids) {
      const gone = ids.map(String);
      units = units.filter((u) => !gone.includes(String(u.id)));
    },
    totals: () => ({ units: units.length, fleet: sum('fleet'), driver: sum('driver') }),
  };

  root.UnitData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
