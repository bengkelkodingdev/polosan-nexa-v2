/* Aturan daftar yang khusus mobil dinas. Tanpa DOM supaya bisa diuji di Node. */
(function (root) {
  const { VEHICLE_ORDER } = root.NexaStatus || require('../ui/status.js');
  const { paginate, matches } = root.NexaList || require('../ui/list.js');

  // Status di luar daftar ditaruh paling bawah.
  const rank = (v) => (VEHICLE_ORDER.indexOf(v.status) + 1) || VEHICLE_ORDER.length + 1;
  const texts = (v) => [v.plate, `${v.brand} ${v.model}`, v.cat, v.unit, ...v.drivers];
  const fits = (v, key, value) => (key === 'status' && value === 'MAINTENANCE' ? v.maintenance : v[key] === value);

  const api = {
    texts,
    fits,
    filter: (list, { q = '', ...filters }) => list.filter((v) => matches(texts(v), q) && Object.entries(filters).every(([key, value]) => !value || fits(v, key, value))),
    sort: (list) => list.slice().sort((a, b) => rank(a) - rank(b)),
    paginate,
    pool: (v) => ({ cat: v.cat, place: v.unit.replace(/^Pool\s+/i, '') }),
    driver: (v) => (v.drivers.length ? { name: v.drivers[0], more: v.drivers.length - 1 } : null),
  };

  root.FleetList = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
