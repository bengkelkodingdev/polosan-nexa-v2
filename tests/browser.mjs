// Alat uji tampilan tanpa dependensi: server berkas statis + Edge/Chrome headless lewat CDP.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

const KEYS = {
  Enter: { code: 'Enter', keyCode: 13, text: '\r' }, Escape: { code: 'Escape', keyCode: 27 },
  Tab: { code: 'Tab', keyCode: 9 }, ' ': { code: 'Space', keyCode: 32, text: ' ' },
  ArrowUp: { code: 'ArrowUp', keyCode: 38 }, ArrowDown: { code: 'ArrowDown', keyCode: 40 },
  ArrowLeft: { code: 'ArrowLeft', keyCode: 37 }, ArrowRight: { code: 'ArrowRight', keyCode: 39 },
  Home: { code: 'Home', keyCode: 36 }, End: { code: 'End', keyCode: 35 },
};

function findBrowser() {
  const candidates = [
    process.env.BROWSER_BIN,
    path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
  ];
  const found = candidates.find((c) => c && fs.existsSync(c));
  if (!found) throw new Error('Edge atau Chrome tidak ditemukan. Isi BROWSER_BIN dengan lokasi browser.');
  return found;
}

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.normalize(path.join(ROOT, rel));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(rel === '/favicon.ico' ? 204 : 404).end(); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function connect(url) {
  const ws = new WebSocket(url);
  const pending = new Map();
  const listeners = new Set();
  let id = 0;
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (!msg.id) { listeners.forEach((fn) => fn(msg)); return; }
    const { resolve, reject, method } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(`${method}: ${msg.error.message}`)); else resolve(msg.result);
  };
  ws.onclose = () => { pending.forEach(({ reject, method }) => reject(new Error(`${method}: koneksi browser tertutup`))); pending.clear(); };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject, method });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return new Promise((resolve, reject) => {
    ws.onerror = () => reject(new Error('Gagal terhubung ke browser.'));
    ws.onopen = () => resolve({ send, on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, close: () => ws.close() });
  });
}

const errorText = (d) => d.exception?.description || d.exception?.value || d.text;

async function openPage(cdp, origin, target, { width = 1440, height = 900, scheme = 'light', storage = {}, blockStorage = false, webFonts = false, timezone } = {}) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const errors = [];
  let onLoad = null;

  const off = cdp.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === 'Runtime.exceptionThrown') errors.push(String(errorText(msg.params.exceptionDetails)));
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
    }
    if (msg.method === 'Page.loadEventFired' && onLoad) onLoad();
  });
  const loaded = async (action) => {
    let timer;
    const done = new Promise((resolve, reject) => {
      onLoad = resolve;
      timer = setTimeout(() => reject(new Error(`Halaman tidak selesai dimuat dalam 45 detik: ${target}`)), 45000);
    });
    try { await action(); await done; } finally { clearTimeout(timer); onLoad = null; }
  };
  const resize = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });

  // Google Fonts kadang baru menjawab setelah 10 detik. Tanpanya judul memakai huruf cadangan, dan uji tidak bergantung pada jaringan.
  if (!webFonts) {
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await resize(width, height);
  const setScheme = (value) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
  await setScheme(scheme);
  if (timezone) await send('Emulation.setTimezoneOverride', { timezoneId: timezone });
  // Kunci pakai lewat fokus tiruan supaya :focus-visible dan document.activeElement bekerja di semua halaman.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });

  if (blockStorage) {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('diblokir', 'SecurityError'); } });`,
    });
  }
  let seed = null;
  if (Object.keys(storage).length) {
    seed = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `for (const [k, v] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(k, v);`,
    });
  }
  await loaded(() => send('Page.navigate', { url: `${origin}/${target}` }));
  // Isi awal hanya berlaku sekali, supaya reload membaca pilihan yang disimpan halaman.
  if (seed) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed.identifier });

  const page = {
    errors,
    resize,
    scheme: setScheme,
    async eval(fn, ...args) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', {
        expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true,
      });
      if (exceptionDetails) throw new Error(errorText(exceptionDetails));
      return result.value;
    },
    // Menunggu sampai fn bernilai benar, paling lama 3 detik.
    async until(fn, ...args) {
      const deadline = Date.now() + 3000;
      while (!(await page.eval(fn, ...args))) {
        if (Date.now() > deadline) throw new Error(`Tidak terpenuhi dalam 3 detik: ${fn}`);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    },
    async key(name) {
      const spec = KEYS[name] || { code: `Key${name.toUpperCase()}`, keyCode: name.toUpperCase().charCodeAt(0), text: name };
      const base = { key: name, code: spec.code, windowsVirtualKeyCode: spec.keyCode };
      await send('Input.dispatchKeyEvent', { ...base, type: spec.text ? 'keyDown' : 'rawKeyDown', text: spec.text });
      await send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' });
    },
    type: (text) => send('Input.insertText', { text }),
    async clickAt(x, y) {
      const base = { x, y, button: 'left', clickCount: 1 };
      await send('Input.dispatchMouseEvent', { ...base, type: 'mousePressed', buttons: 1 });
      await send('Input.dispatchMouseEvent', { ...base, type: 'mouseReleased' });
    },
    // Klik tetikus sungguhan di tengah elemen. Gagal kalau elemennya tidak terlihat atau tertutup elemen lain.
    async click(selector, text) {
      const spot = await page.eval((sel, label) => {
        const node = [...document.querySelectorAll(sel)].find((n) => n.getClientRects().length && (label === null || n.textContent.replace(/\s+/g, ' ').trim() === label));
        if (!node) return { error: 'tidak ada atau tidak terlihat' };
        node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = node.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(node.contains(hit) || hit.contains(node))) return { error: `tertutup ${hit ? hit.outerHTML.slice(0, 120) : 'tepi layar'}` };
        return { x, y };
      }, selector, text ?? null);
      if (spot.error) throw new Error(`Klik "${selector}"${text ? ` (${text})` : ''}: ${spot.error}`);
      await page.clickAt(spot.x, spot.y);
    },
    async screenshot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await fsp.mkdir(path.dirname(file), { recursive: true });
      await fsp.writeFile(file, Buffer.from(data, 'base64'));
    },
    reload: () => loaded(() => send('Page.reload')),
    async close() {
      off();
      await cdp.send('Target.disposeBrowserContext', { browserContextId });
    },
  };
  return page;
}

export async function launch() {
  const server = await serve();
  const profile = await fsp.mkdtemp(path.join(os.tmpdir(), 'nexa-uji-'));
  const child = spawn(findBrowser(), [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-gpu', '--hide-scrollbars', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error(`Browser tidak siap dalam 30 detik.\n${log}`)), 30000);
    child.stderr.on('data', (chunk) => {
      log += chunk;
      const found = log.match(/DevTools listening on (ws:\S+)/);
      if (found) { clearTimeout(timer); resolve(found[1]); }
    });
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error(`Browser berhenti (kode ${code}).\n${log}`)));
  });
  const cdp = await connect(wsUrl);
  const origin = `http://127.0.0.1:${server.address().port}`;
  let closed = false;

  return {
    origin,
    open: (target, options) => openPage(cdp, origin, target, options),
    async close() {
      if (closed) return;
      closed = true;
      const exited = new Promise((resolve) => { if (child.exitCode !== null) resolve(true); else child.once('exit', () => resolve(true)); });
      await cdp.send('Browser.close').catch(() => {});
      const clean = await Promise.race([exited, new Promise((resolve) => setTimeout(() => resolve(false), 5000).unref())]);
      if (!clean) {
        // Hanya pohon proses yang dijalankan alat ini.
        if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F']); else child.kill('SIGKILL');
        await exited;
      }
      cdp.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await fsp.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
    },
  };
}
