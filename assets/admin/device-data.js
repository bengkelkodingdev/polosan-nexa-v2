/* Data demo perangkat GPS milik Admin beserta perubahannya. Disimpan di memori, kembali ke awal saat halaman dimuat ulang. */
(function (root) {
  const MODELS = ['Teltonika FMB920', 'Concox WeTrack2', 'Queclink GV300', 'Ruptela FM-Eco4'];
  const PROVIDERS = ['Telkomsel', 'XL', 'Indosat', 'Smartfren'];
  // Hanya kendaraan Pool; kendaraan Melekat tidak dilacak GPS.
  const VEHICLES = [
    'Mercedes-Benz OH 1626 (B 7720 SDA)', 'Toyota Hiace (B 5521 NNO)', 'Toyota Innova (B 2290 PLM)',
    'Mercedes-Benz OH 1626 (B 1234 XY)', 'Toyota Hiace Commuter (B 1023 KJA)', 'Mitsubishi Pajero Sport (B 6614 RRA)',
  ];
  const STOCK = 'Belum dipasang';
  const DUPLICATE = { ok: false, error: 'Serial number sudah terdaftar.' };

  let devices = [
    { serial: 'TELTONIKA-FMB920-882190', model: 'Teltonika FMB920', provider: 'Telkomsel', installed: '2025-02-12', api: 'key_live_9a8f12c841', fleet: 'Mercedes-Benz OH 1626 (B 7720 SDA)', active: '23/11/2026 14:28', status: 'Active' },
    { serial: 'CONCOX-WETRACK2-441203', model: 'Concox WeTrack2', provider: 'XL', installed: '2025-03-04', api: 'key_live_4b7721cc09', fleet: 'Toyota Hiace (B 5521 NNO)', active: '23/11/2026 14:25', status: 'Active' },
    { serial: 'QUECLINK-GV300-992381', model: 'Queclink GV300', provider: 'Indosat', installed: '2025-05-21', api: 'key_live_1c3389bb77', fleet: 'Toyota Innova (B 2290 PLM)', active: '22/11/2026 18:40', status: 'Inactive' },
    { serial: 'TELTONIKA-FMB920-110294', model: 'Teltonika FMB920', provider: 'Telkomsel', installed: '', api: 'key_live_8e1199aa34', fleet: STOCK, active: 'Belum pernah aktif', status: 'Inactive' },
  ];

  // Spasi dan tanda hubung dianggap sama, karena alamat halaman detail juga menyamakannya.
  const plain = (serial) => String(serial).trim().replace(/\s+/g, '-').toUpperCase();
  const get = (serial) => devices.find((d) => plain(d.serial) === plain(serial));
  const activity = (fleet) => (fleet === STOCK ? 'Belum pernah aktif' : 'Baru saja');

  const api = {
    MODELS, PROVIDERS, VEHICLES, STOCK,
    list: () => devices.slice(),
    get,
    // Nama model ditambah angka acak.
    serial: (model, number) => `${model.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'DEVICE'}-${number}`,
    apiKey: () => 'key_live_' + Math.random().toString(36).slice(2, 12),
    add(payload) {
      if (get(payload.serial)) return { ...DUPLICATE };
      devices.unshift({ ...payload, active: activity(payload.fleet) });
      return { ok: true };
    },
    update(serial, payload) {
      const device = get(serial);
      const owner = get(payload.serial);
      if (owner && owner !== device) return { ...DUPLICATE };
      Object.assign(device, payload, { active: activity(payload.fleet) });
      return { ok: true };
    },
    remove(serials) {
      const gone = serials.map(plain);
      devices = devices.filter((d) => !gone.includes(plain(d.serial)));
    },
  };

  root.DeviceData = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
