/* Dialog formulir, isiannya, langkah, dan penjaga isian yang belum disimpan. Gayanya di form.css.
   Label dan keterangan ditulis halaman sebagai HTML; nilai dari user di-escape di sini. */
(function (root) {
  const { esc, icon } = root.NexaUI;
  // Dialog yang sedang terbuka dan isinya saat dibuka, untuk tahu apakah ada yang belum disimpan.
  let opened = null;
  // Yang dijalankan saat formulir dikirim; steps() menggantinya.
  const submits = new WeakMap();

  const content = (dialog) => JSON.stringify([
    Array.from(dialog.querySelectorAll('.form-body input, .form-body textarea'), (i) => (i.type === 'checkbox' ? i.checked : i.value)),
    Array.from(dialog.querySelectorAll('.form-body .dropdown-button'), (b) => b.textContent),
  ]);

  // Tombol asal, atau penggantinya kalau halaman sudah digambar ulang.
  function returnFocus(opener, { id, act, label, row }) {
    if (opener.isConnected && opener.getClientRects().length) { opener.focus(); return; }
    const rowOf = (n) => n.closest('[data-row]')?.dataset.row;
    const visible = Array.from(document.querySelectorAll('#content button, #content a, #content h1')).filter((n) => n.getClientRects().length);
    const same = visible.filter((n) => act && n.dataset.act === act && rowOf(n) === row);
    const next = visible.find((n) => id && n.id === id) || same.find((n) => n.textContent === label) || same[0] ||
      visible.find((n) => row && rowOf(n) === row) || visible.find((n) => n.tagName === 'H1');
    if (next) next.focus();
  }

  // Isian yang salah di dalam scope, dengan pesan bawaan browser. Isian wajib yang hanya berisi spasi dianggap kosong.
  function check(scope) {
    scope.querySelectorAll('[required]').forEach((i) => { if (!i.value.trim()) i.value = ''; });
    const wrong = scope.querySelector(':invalid');
    if (wrong) wrong.reportValidity();
    return !wrong;
  }

  // Dialog langsung terbuka dan hilang dari halaman saat ditutup. Pilihan dan nilai awal diisi pemanggil sesudahnya, dalam giliran yang sama.
  function dialog({ title, sub = '', body, submit = '', wide = false, onSubmit }) {
    const opener = document.activeElement;
    const origin = { id: opener.id, act: opener.dataset.act, label: opener.textContent, row: opener.closest('[data-row]')?.dataset.row };
    const node = document.createElement('dialog');
    node.className = `dialog form-dialog${wide ? ' is-wide' : ''}`;
    node.setAttribute('aria-labelledby', 'form-title');
    node.innerHTML = `<header class="form-head"><div><h2 id="form-title">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button></header>
      <form novalidate><div class="form-body">${body}</div>
        <p class="form-error" role="alert"></p>
        <footer class="form-foot"><span></span><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">${esc(submit)}</button></footer></form>`;
    submits.set(node, () => { if (check(node)) onSubmit(node); });
    let pressedOutside = false;
    // Klik di luar yang menutup dropdown tidak ikut menutup formulir, supaya isiannya tidak hilang.
    node.addEventListener('pointerdown', (event) => { pressedOutside = event.target === node && !node.querySelector('.dropdown-panel:popover-open'); });
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]') || (pressedOutside && event.target === node)) node.close();
    });
    node.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      fail(node, '');
      submits.get(node)();
    });
    node.addEventListener('close', () => {
      node.remove();
      // Dialog lain bisa sudah terbuka sebelum kejadian ini datang.
      if (opened && opened.dialog === node) opened = null;
      // Kalau halamannya sudah berganti, halaman itu menaruh fokus sendiri.
      if (document.activeElement === document.body || document.activeElement === opener) returnFocus(opener, origin);
    });
    document.body.append(node);
    node.showModal();
    opened = { dialog: node, before: null };
    queueMicrotask(() => {
      if (!opened || opened.dialog !== node) return;
      opened.before = content(node);
      const first = Array.from(node.querySelectorAll('.form-body input, .form-body textarea, .form-body .dropdown-button')).find((n) => n.getClientRects().length);
      if (first) first.focus();
    });
    return node;
  }

  // Menutup formulir yang belum diubah. Menjawab false, dan membiarkannya terbuka, kalau ada isian yang belum disimpan.
  function leave() {
    if (!opened) return true;
    if (content(opened.dialog) !== opened.before) return false;
    opened.dialog.close();
    return true;
  }

  // ─── Isian ───
  // side: tombol kecil di kanan label. hint: keterangan di bawah isian. full: selebar formulir.
  const wrap = (name, label, control, { hint = '', full = false, side = '' }) => `<div${full ? ' class="full"' : ''}>${side ? '<div class="form-line">' : ''}<label class="form-label" for="${name}">${label}</label>${side ? `${side}</div>` : ''}${control}${hint ? `<p class="form-hint">${hint}</p>` : ''}</div>`;
  const field = ({ name, label, value = '', type = 'text', attrs = '', ...more }) => wrap(`form-${name}`, label, `<input class="field" id="form-${name}" name="${name}" type="${type}" value="${esc(value)}" autocomplete="off" ${attrs}>`, more);
  const area = ({ name, label, value = '', attrs = '', ...more }) => wrap(`form-${name}`, label, `<textarea class="field" id="form-${name}" name="${name}" rows="2" ${attrs}>${esc(value)}</textarea>`, more);
  // Tempat dropdown; isinya dipasang select().
  const selectHtml = (name, label, more = {}) => wrap(`form-${name}-button`, label, `<div id="form-${name}"></div>`, more);
  function select(node, name, options) {
    const host = node.querySelector(`#form-${name}`);
    const control = root.NexaUI.dropdown(host, { variant: 'field', onChange() {}, ...options });
    host.querySelector('.dropdown-button').id = `form-${name}-button`;
    return control;
  }
  const value = (node, name) => node.querySelector(`[name="${name}"]`).value.trim();
  function fail(node, message, name) {
    node.querySelector('.form-error').textContent = message;
    if (name) node.querySelector(`[name="${name}"]`).focus();
    return false;
  }

  // Prototipe: foto tidak benar-benar diunggah, hanya diisi contoh yang warnanya bergantian. Dipasang di tombol .photo.
  const SAMPLES = ['--primary', '--primary-hover', '--sidebar'];
  let uploads = 0;
  const samplePhoto = () => `<svg class="photo-sample" viewBox="0 0 100 100" role="img" aria-label="Avatar"><rect width="100" height="100" fill="var(${SAMPLES[uploads++ % SAMPLES.length]})"/><circle cx="50" cy="38" r="17"/><path d="M16 100c0-22 15-36 34-36s34 14 34 36z"/></svg>`;

  // ─── Langkah ───
  // Isi tiap langkah adalah elemen [data-panel="1"], [data-panel="2"], dan seterusnya di dalam body.
  // valid(at) memeriksa aturan milik halaman; batas angka dan tanggal diperiksa di sini.
  function steps(node, { steps: list, saveLabel, valid, onSave }) {
    const $ = (selector) => node.querySelector(selector);
    const submit = $('.form-foot [type=submit]');
    const foot = $('.form-foot');
    let step = 1;

    $('.form-head').insertAdjacentHTML('afterend', `<ol class="steps">${list.map(([title, sub], i) => `<li><button type="button" data-step="${i + 1}"><i></i><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></button></li>`).join('')}</ol>`);
    foot.prepend(foot.querySelector('[data-close]'));
    submit.insertAdjacentHTML('beforebegin', '<button type="button" class="btn">Kembali</button>');
    const previous = submit.previousElementSibling;

    function goTo(next) {
      step = next;
      fail(node, '');
      node.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = Number(panel.dataset.panel) !== step; });
      node.querySelectorAll('[data-step]').forEach((button) => {
        const at = Number(button.dataset.step);
        button.classList.toggle('is-done', at < step);
        if (at === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
        button.firstElementChild.innerHTML = at < step ? icon('check') : at;
      });
      previous.hidden = step === 1;
      submit.textContent = step === list.length ? saveLabel : 'Lanjut';
      $('.form-body').scrollTop = 0;
    }
    const passes = () => { fail(node, ''); return valid(step) && check($(`[data-panel="${step}"]`)); };
    // Maju selangkah demi selangkah, berhenti di langkah pertama yang belum sah.
    function advance(target) {
      while (step < target) {
        if (!passes()) return;
        goTo(step + 1);
      }
    }

    $('.steps').addEventListener('click', (event) => {
      const button = event.target.closest('[data-step]');
      if (!button) return;
      const target = Number(button.dataset.step);
      if (target > step) advance(target); else goTo(target);
    });
    previous.addEventListener('click', () => goTo(step - 1));
    submits.set(node, () => {
      if (step < list.length) advance(step + 1);
      else if (passes()) onSave();
    });
    goTo(1);
    return { goTo };
  }

  root.NexaForm = { dialog, field, area, selectHtml, select, value, fail, steps, leave, samplePhoto };
})(window);
