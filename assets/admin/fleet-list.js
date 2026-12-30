/* Saring, urut, dan potong daftar mobil dinas. Tanpa DOM supaya bisa diuji di Node. */
(function (root) {
  const { VEHICLE_ORDER } = root.NexaStatus || require('../ui/status.js');

  // Status di luar daftar ditaruh paling bawah.
  const rank = (v) => (VEHICLE_ORDER.indexOf(v.status) + 1) || VEHICLE_ORDER.length + 1;

  const api = {
    filter(list, { q = '', status = '', cat = '', type = '', unit = '' }) {
      const words = q.trim().toLowerCase();
      return list.filter((v) =>
        (!words || [v.plate, `${v.brand} ${v.model}`, v.cat, v.unit, ...v.drivers].some((text) => text.toLowerCase().includes(words))) &&
        (!status || (status === 'MAINTENANCE' ? v.maintenance : v.status === status)) &&
        (!cat || v.cat === cat) && (!type || v.type === type) && (!unit || v.unit === unit));
    },
    sort: (list) => list.slice().sort((a, b) => rank(a) - rank(b)),
    paginate(list, page, size) {
      const pages = Math.max(1, Math.ceil(list.length / size));
      const at = Math.min(Math.max(1, page), pages);
      const rows = list.slice((at - 1) * size, at * size);
      const from = rows.length ? (at - 1) * size + 1 : 0;
      return { rows, page: at, pages, from, to: from ? from + rows.length - 1 : 0, total: list.length };
    },
    pool: (v) => ({ cat: v.cat, place: v.unit.replace(/^Pool\s+/i, '') }),
    driver: (v) => (v.drivers.length ? { name: v.drivers[0], more: v.drivers.length - 1 } : null),
  };

  root.FleetList = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
