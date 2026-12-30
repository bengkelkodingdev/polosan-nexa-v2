/* Bagian yang sama di Perbaikan, Servis Berkala, dan Riwayat Perawatan: isi detail (#PRB-031), dialog tolak, dialog foto,
   serta kolom, filter, dan kartu angka yang dipakai bersama. Data dari maint-data.js. */
(function (root) {
  const { esc, icon } = NexaUI;
  const { date } = NexaList;
  const { name, props, panel } = NexaDataPage.parts;

  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const km = (n) => Number(n).toLocaleString('id-ID') + ' km';
  const status = (item) => NexaStatus.html(NexaStatus.flow(MaintData.status(item)));
  const subject = (item) => (item.kind === 'repair' ? item.issue : item.serviceType);
  const next = (item) => [item.nextKm ? km(item.nextKm) : '', item.nextDate ? date(item.nextDate) : ''].filter(Boolean).join(' / ') || '-';

  // ─── Detail ───
  const button = (act, label, kind = '') => `<button type="button" class="btn${kind}" data-act="${act}">${label}</button>`;
  const ACTIONS = {
    requested: button('reject', 'Reject', ' btn-danger-quiet') + button('accept', 'Approve → Eksekusi Manager', ' btn-primary'),
    executing: button('finish', 'Simulasi Manager Selesai'),
    verify: button('reject', 'Reject (Minta Revisi)', ' btn-danger-quiet') + button('accept', 'Accept → Selesai &amp; Siap Jalan', ' btn-primary'),
  };

  const trackHtml = (item) => `<ol class="track">${MaintData.steps(item).map((s) => `<li class="is-${s.state}"${s.state === 'now' ? ' aria-current="step"' : ''}><i>${s.state === 'done' ? icon('check') : ''}</i><span>${esc(s.label)}</span></li>`).join('')}</ol>
    ${item.stage === 'executing' ? `<div class="track-note"><b>Sedang Dieksekusi Manager Operasional</b><p>Setelah Manager menyelesaikan pengerjaan &amp; mengunggah nota, status beralih ke Menunggu Verifikasi (Accept Admin).</p></div>` : ''}`;

  const photoButton = (key, label, caption = '') => `<button type="button" class="photo-open" data-act="photo-${key}"${caption ? '' : ` aria-label="${esc(label)}"`}><img src="${MaintData.picture(key === 'nota' ? 'nota' : 'work')}" alt="">${caption ? `<span>${esc(caption)}</span>` : ''}</button>`;
  // Foto yang dibuka tombol photo-nota, photo-0, photo-1, dan seterusnya.
  const photoOf = (item, key) => (key === 'nota' ? { title: `Foto Nota Bengkel · ${item.id}`, file: `nota-${item.id}.svg`, src: MaintData.picture('nota') }
    : { title: item.photos[key], file: `pengerjaan-${item.id}.svg`, src: MaintData.picture('work') });
  const download = (photo, className, mark = '') => `<a class="${className}" href="${photo.src}" download="${esc(photo.file)}">${mark}Unduh</a>`;

  function checkPanel(checks) {
    const passed = checks.filter((c) => c.value === 'Lulus').length;
    return panel({
      title: 'Hasil Check Service (Dari Manager)', span: 1, className: 'check-panel',
      body: `<h2${passed < checks.length ? ' class="status-bad"' : ''}>${passed}/${checks.length} Lulus</h2>${props(checks.map((c) => [c.label, NexaStatus.html(NexaStatus.check(c.value))]))}`,
    });
  }

  function detail(item) {
    const checks = MaintData.checks(item);
    const nota = photoOf(item, 'nota');
    return {
      title: item.id,
      actions: ACTIONS[item.stage] || '',
      body: panel({
        title: 'Status', side: status(item), span: 3, className: 'status-card',
        body: `<h2>${esc(subject(item))}</h2>
          <p class="detail-sub">${item.kind === 'repair' ? 'Perbaikan' : 'Servis Berkala'} · Kesiapan: ${NexaStatus.html(NexaStatus.vehicle(item.readiness))}</p>
          ${item.rejectNote ? `<div class="reason reason-bad"><h3>Catatan Penolakan / Revisi Admin</h3><p>${esc(item.rejectNote)}</p></div>` : ''}
          ${props([
            ['Nama Armada', esc(item.vehicle)], ['Tipe Armada', esc(item.fleetType)], ['Tanggal', date(item.date)], ['Odometer Saat Dicatat', km(item.odo)],
            ['Bengkel', esc(item.shop || '-')], ['Biaya', rupiah(item.cost)],
            item.kind === 'service' ? ['Servis Berikutnya', next(item)] : ['Sumber Pengajuan', esc(item.requester || '-')],
          ])}`,
      }) + panel({ title: 'Pelacakan Alur Perawatan', span: 1, className: 'track-card', body: trackHtml(item) })
        + panel({ title: 'Foto Nota / Invoice Bengkel', span: 1, className: 'photo-panel', side: download(nota, 'btn-link'), body: `<div class="photos is-single">${photoButton('nota', nota.title)}</div>` })
        + panel({
          title: 'Foto Pengerjaan / Bukti Kondisi', span: checks ? 2 : 3, className: 'photo-panel',
          body: `<div class="photos">${(item.photos || []).map((caption, i) => photoButton(i, caption, caption)).join('')}</div><p class="photo-hint">Klik foto untuk memperbesar</p>`,
        }) + (checks ? checkPanel(checks) : ''),
    };
  }

  // ─── Dialog ───
  function openPhoto(photo) {
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog photo-dialog';
    dialog.setAttribute('aria-labelledby', 'photo-title');
    dialog.innerHTML = `<h2 id="photo-title">${esc(photo.title)}</h2><img src="${photo.src}" alt="">
      <div class="dialog-actions">${download(photo, 'btn', icon('download'))}<button type="button" class="btn" autofocus>Tutup</button></div>`;
    dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('button')) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function openReject(item, page) {
    const dialog = NexaForm.dialog({
      title: item.stage === 'requested' ? 'Tolak Pengajuan Manager' : 'Tolak Verifikasi / Minta Revisi', sub: `${item.id} · ${item.vehicle}`, submit: 'Konfirmasi Reject',
      body: `<div class="form-grid">${NexaForm.selectHtml('readiness', 'Status Kesiapan Kendaraan *', { full: true })}
        ${NexaForm.area({ name: 'reason', label: 'Alasan Penolakan / Catatan Revisi *', full: true, attrs: 'required placeholder="Contoh: Nota belum sesuai rincian pengerjaan, mohon perbaikan ulang..."' })}</div>`,
      onSubmit(node) {
        const result = MaintData.reject(item.id, { readiness: readiness.value, reason: NexaForm.value(node, 'reason') });
        page.refresh();
        node.close();
        if (result.ok) NexaUI.toast(result.message);
      },
    });
    dialog.querySelector('[type=submit]').classList.replace('btn-primary', 'btn-danger');
    const readiness = NexaForm.select(dialog, 'readiness', {
      label: 'Status Kesiapan Kendaraan', value: MaintData.READINESS.includes(item.readiness) ? item.readiness : MaintData.READINESS[0],
      options: MaintData.READINESS.map((value) => ({ value, label: NexaStatus.vehicle(value).label })),
    });
  }

  function onAct(act, id, page) {
    const item = MaintData.get(id);
    if (act.startsWith('photo-')) { openPhoto(photoOf(item, act.slice(6))); return; }
    if (act === 'reject') { openReject(item, page); return; }
    const result = MaintData[act](id);
    page.refresh();
    if (result.ok) NexaUI.toast(result.message);
  }

  root.MaintDetail = {
    detail, onAct, rupiah, km, next,
    // Dipakai kolom, filter, dan kartu angka di daftar.
    vehicle: { head: 'Kendaraan', html: (item) => name(item.id, item.plate, MaintData.model(item)) },
    status: { head: 'Status', html: status },
    service: { head: 'Jenis Servis', html: (item) => `${esc(item.serviceType)}<span class="row-sub">${esc(item.shop)}</span>`, wide: 1 },
    statusFilter: {
      key: 'status', label: 'Status', options: () => [{ value: '', label: 'Semua Status' }, ...MaintData.STATUSES.map((value) => ({ value, label: NexaStatus.flow(value).label }))],
      test: (item, wanted) => MaintData.status(item) === wanted,
    },
    // Ditolak tidak punya kartu, sama seperti dulu.
    stats: (kind) => MaintData.STATUSES.slice(0, 4).map((value) => ({ label: NexaStatus.flow(value).label, value: MaintData.active(kind).filter((item) => MaintData.status(item) === value).length })),
    texts: (item) => [item.id, item.vehicle, `${item.plate} ${MaintData.model(item)}`, item.fleetType, subject(item), item.shop, item.requester, date(item.date), rupiah(item.cost), item.kind === 'service' ? next(item) : '', NexaStatus.flow(MaintData.status(item)).label],
  };
})(window);
