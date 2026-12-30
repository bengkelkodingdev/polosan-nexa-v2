/* Kontrol bersama: ikon, dropdown, tab, pemberitahuan, dan konfirmasi.
   Butuh assets/auditor/lucide.min.js. Gayanya di controls.css. */
(function (root) {
  var lastId = 0;
  var closeOpenDropdown = null;

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Ikon Lucide sebagai teks SVG, supaya bisa langsung ditulis di templat tanpa createIcons().
  function icon(name) {
    var key = name.replace(/(^|-)(\w)/g, function (m, dash, c) { return c.toUpperCase(); });
    var nodes = root.lucide.icons[key];
    if (!nodes) throw new Error('Ikon Lucide tidak ada: ' + name);
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      nodes.map(function (node) {
        return '<' + node[0] + Object.keys(node[1]).map(function (k) { return ' ' + k + '="' + node[1][k] + '"'; }).join('') + '/>';
      }).join('') + '</svg>';
  }

  // { label, options: [{ value, label, note?, removable? }], value, onChange, variant: 'filter' | 'field', footer?(host, close), onRemove?(value) }
  // note tampil redup di kanan pilihan; removable memberi tombol hapus (atau tekan Delete).
  function dropdown(host, config) {
    var id = 'dd-' + (++lastId);
    var options = config.options;
    var value = config.value;

    host.classList.add('dropdown', 'dropdown-' + config.variant);
    host.innerHTML =
      '<button type="button" class="dropdown-button" aria-haspopup="listbox" aria-expanded="false" aria-controls="' + id + '"><span></span>' + icon('chevron-down') + '</button>' +
      // popover: daftar tampil di lapisan teratas, jadi tidak terpotong dialog atau kotak yang bergulir.
      '<div class="dropdown-panel" popover="manual"><ul role="listbox" id="' + id + '" aria-label="' + esc(config.label) + '"></ul>' + (config.footer ? '<div class="dropdown-footer"></div>' : '') + '</div>';
    var button = host.firstElementChild;
    var panel = host.lastElementChild;
    var list = panel.firstElementChild;

    function selected() { return options.find(function (o) { return o.value === value; }) || options[0]; }
    function items() { return Array.from(list.children); }
    function isOpen() { return panel.matches(':popover-open'); }

    function paint() {
      var unset = config.variant === 'filter' && value === '';
      var text = selected().label;
      button.firstElementChild.textContent = unset ? config.label : text;
      button.classList.toggle('is-set', config.variant === 'filter' && !unset);
      button.setAttribute('aria-label', config.label + ': ' + text);
      list.innerHTML = options.map(function (o) {
        return '<li role="option" tabindex="-1" aria-selected="' + (o.value === value) + '"><span>' + esc(o.label) + '</span>' + icon('check') +
          (o.note ? '<small>' + esc(o.note) + '</small>' : '') +
          (o.removable ? '<button type="button" tabindex="-1" data-remove-option aria-label="Hapus ' + esc(config.removeLabel || 'pilihan') + ' ' + esc(o.label) + '">' + icon('trash-2') + '</button>' : '') + '</li>';
      }).join('');
    }

    // Tepat di bawah tombol; pindah ke atas hanya kalau ruang di bawahnya tidak cukup.
    function place() {
      var anchor = button.getBoundingClientRect();
      var margin = 8;
      var scrolled = list.scrollTop;
      if (config.variant === 'field') panel.style.width = anchor.width + 'px';
      panel.style.maxHeight = '';
      var below = innerHeight - anchor.bottom - 4 - margin;
      var above = anchor.top - 4 - margin;
      var up = panel.offsetHeight > below && above > below;
      panel.style.maxHeight = Math.min(up ? above : below, 360) + 'px';
      panel.style.left = Math.max(margin, Math.min(anchor.left, document.documentElement.clientWidth - panel.offsetWidth - margin)) + 'px';
      list.scrollTop = scrolled;
      panel.style.top = (up ? anchor.top - 4 - panel.offsetHeight : anchor.bottom + 4) + 'px';
    }

    // Isi kaki bisa berganti (misalnya menjadi formulir kecil), jadi tinggi daftarnya dihitung ulang.
    var footerWatch = config.footer ? new MutationObserver(place) : null;
    // Guliran daftarnya sendiri tidak memindahkan daftar.
    function follow(event) { if (!panel.contains(event.target)) place(); }
    function outside(event) { if (!host.contains(event.target)) close(false); }
    function open() {
      if (closeOpenDropdown) closeOpenDropdown(false);
      if (config.footer) config.footer(panel.lastElementChild, function () { close(true); });
      panel.showPopover();
      button.setAttribute('aria-expanded', 'true');
      place();
      var current = items()[options.indexOf(selected())];
      current.focus({ preventScroll: true });
      list.scrollTop = current.offsetTop - list.clientHeight / 2;
      closeOpenDropdown = close;
      document.addEventListener('pointerdown', outside);
      addEventListener('resize', place);
      if (footerWatch) footerWatch.observe(panel.lastElementChild, { childList: true });
      addEventListener('scroll', follow, true);
    }
    function close(returnFocus) {
      if (!isOpen()) return;
      panel.hidePopover();
      button.setAttribute('aria-expanded', 'false');
      closeOpenDropdown = null;
      document.removeEventListener('pointerdown', outside);
      if (footerWatch) footerWatch.disconnect();
      removeEventListener('resize', place);
      removeEventListener('scroll', follow, true);
      if (returnFocus !== false) button.focus();
    }
    function focusSelected() { items()[options.indexOf(selected())].focus({ preventScroll: true }); }
    function remove(option) {
      if (!option.removable) return;
      config.onRemove(option.value);
      if (isOpen()) { place(); focusSelected(); }
    }
    function choose(option) {
      var changed = option.value !== value;
      value = option.value;
      paint();
      close(true);
      if (changed) config.onChange(value);
    }

    button.addEventListener('click', function () { if (isOpen()) close(true); else open(); });
    button.addEventListener('keydown', function (event) {
      if (isOpen() || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
      event.preventDefault();
      open();
    });
    list.addEventListener('click', function (event) {
      var item = event.target.closest('li');
      if (!item) return;
      var option = options[items().indexOf(item)];
      if (event.target.closest('[data-remove-option]')) remove(option); else choose(option);
    });
    list.addEventListener('keydown', function (event) {
      var all = items();
      var at = all.indexOf(document.activeElement);
      var next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
      if (next === undefined && event.key.length === 1 && event.key !== ' ') {
        var letter = event.key.toLowerCase();
        next = all.slice(at + 1).concat(all.slice(0, at + 1)).find(function (li) { return li.textContent.trim().toLowerCase().startsWith(letter); });
        next = all.indexOf(next);
      }
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(options[at]); return; }
      if (event.key === 'Delete') { event.preventDefault(); remove(options[at]); return; }
      if (next === undefined) return;
      event.preventDefault();
      if (all[next]) all[next].focus();
    });
    panel.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      // Dialog yang memuat dropdown ini tidak boleh ikut tertutup.
      event.preventDefault();
      event.stopPropagation();
      close(true);
    });
    host.addEventListener('focusout', function (event) {
      if (event.relatedTarget && !host.contains(event.relatedTarget)) close(false);
    });

    paint();
    return {
      get value() { return value; },
      set: function (next) { value = next; paint(); },
      setOptions: function (next) {
        options = next;
        value = selected().value;
        paint();
      },
      close: function () { close(false); },
    };
  }

  // { tabs: [{ key, label, count? }], active, panel?, onChange }
  function tabs(host, config) {
    var active = config.active;
    var prefix = 'tab-' + (++lastId) + '-';
    host.classList.add('tabs');
    host.setAttribute('role', 'tablist');
    if (config.panel) {
      config.panel.id = config.panel.id || prefix + 'panel';
      config.panel.setAttribute('role', 'tabpanel');
    }
    host.innerHTML = config.tabs.map(function (t) {
      return '<button type="button" role="tab" id="' + prefix + t.key + '" data-key="' + t.key + '"' + (config.panel ? ' aria-controls="' + config.panel.id + '"' : '') + '>' +
        esc(t.label) + (t.count === '' || t.count == null ? '' : ' <b>' + esc(t.count) + '</b>') + '</button>';
    }).join('');
    var buttons = Array.from(host.children);

    function paint() {
      buttons.forEach(function (b) {
        var on = b.dataset.key === active;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && config.panel) config.panel.setAttribute('aria-labelledby', b.id);
      });
    }
    function select(button) {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (button.dataset.key === active) return;
      active = button.dataset.key;
      paint();
      config.onChange(active);
    }
    host.onclick = function (event) {
      var button = event.target.closest('[role=tab]');
      if (button) select(button);
    };
    host.onkeydown = function (event) {
      var at = buttons.indexOf(document.activeElement);
      var next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(buttons[(next + buttons.length) % buttons.length]);
    };
    paint();
  }

  var toastBox = null;
  var toastTimer = 0;
  function toast(message) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'toast';
      toastBox.setAttribute('role', 'status');
      toastBox.popover = 'manual';
      document.body.append(toastBox);
    }
    // Dibuka ulang supaya berada di atas dialog yang terbuka belakangan.
    if (toastBox.matches(':popover-open')) toastBox.hidePopover();
    toastBox.showPopover();
    toastBox.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.hidePopover(); }, 2600);
  }

  // Menjawab true hanya kalau tombol konfirmasi ditekan. Fokus kembali ke asalnya lewat <dialog>.
  function confirm(options) {
    return new Promise(function (resolve) {
      var dialog = document.createElement('dialog');
      dialog.className = 'dialog dialog-confirm';
      dialog.setAttribute('aria-labelledby', 'confirm-title');
      dialog.innerHTML = '<form method="dialog"><h2 id="confirm-title">' + esc(options.title) + '</h2><p>' + esc(options.body) + '</p>' +
        '<div class="dialog-actions"><button class="btn" value="" autofocus>Batal</button><button class="btn btn-danger" value="ya">' + esc(options.confirmLabel) + '</button></div></form>';
      dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(''); });
      dialog.addEventListener('close', function () {
        dialog.remove();
        resolve(dialog.returnValue === 'ya');
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  root.NexaUI = { esc: esc, icon: icon, dropdown: dropdown, tabs: tabs, toast: toast, confirm: confirm };
})(window);
