/* Hitungan daftar yang dipakai semua halaman data. Tanpa DOM supaya bisa diuji di Node. */
(function (root) {
  const api = {
    // Potongan daftar untuk satu halaman; nomor halaman di luar batas dijepit.
    paginate(list, page, size) {
      const pages = Math.max(1, Math.ceil(list.length / size));
      const at = Math.min(Math.max(1, page), pages);
      const rows = list.slice((at - 1) * size, at * size);
      const from = rows.length ? (at - 1) * size + 1 : 0;
      return { rows, page: at, pages, from, to: from ? from + rows.length - 1 : 0, total: list.length };
    },
    matches(texts, q) {
      const words = q.trim().toLowerCase();
      return !words || texts.some((text) => String(text).toLowerCase().includes(words));
    },
    // Catatan untuk tabel dan kartu; kalimat lengkapnya di halaman detail.
    brief(text, words = 5) {
      const all = text.trim().split(/\s+/);
      // "depan &…" dibaca aneh, jadi tanda di ujungnya dibuang.
      return all.length > words ? all.slice(0, words).join(' ').replace(/[^\p{L}\p{N})]+$/u, '') + '…' : all.join(' ');
    },
    // Zona waktu ditetapkan supaya tanggalnya tidak bergeser di perangkat yang memakai zona lain.
    date(iso) {
      if (!iso) return '—';
      return new Date(iso + 'T00:00:00+07:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
    },
  };

  root.NexaList = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
