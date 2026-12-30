// Membuka game di Chrome headless (GPU asli) lewat CDP. Dipakai semua skrip uji.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export async function buka(url, { w = 1280, h = 720, bebas = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-uji-'));
  const port = 9300 + Math.floor(Math.random() * 600);
  const proc = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${w},${h}`,
    '--hide-scrollbars', '--no-first-run', '--use-angle=d3d11', '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...(bebas ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), '--disable-background-timer-throttling', 'about:blank',
  ], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* belum siap */ }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const tunggu = new Map(); const galat = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const t = tunggu.get(m.id); tunggu.delete(m.id); m.error ? t.no(new Error(m.error.message)) : t.ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') galat.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) galat.push(m.params.type + ': ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 900));
  };
  const cdp = (method, params = {}) => new Promise((ok, no) => { const n = ++id; tunggu.set(n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Network.enable'); await cdp('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: +(process.env.DPR || 1), mobile: false });
  await cdp('Page.navigate', { url });
  const api = {
    galat, cdp,
    tidur: (ms) => new Promise((r) => setTimeout(r, ms)),
    async js(expr) {
      const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async siap(kondisi, ms = 90000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (await api.js(`return !!(${kondisi})`).catch(() => false)) return; await api.tidur(200); }
      throw new Error('tidak siap: ' + kondisi + '\n' + galat.join('\n'));
    },
    async foto(berkas) {
      const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      fs.mkdirSync(path.dirname(berkas), { recursive: true }); fs.writeFileSync(berkas, Buffer.from(r.data, 'base64'));
    },
    async tutup() {
      await Promise.race([cdp('Browser.close').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); try { ws.close(); } catch { /* sudah tutup */ }
      proc.kill(); await new Promise((r) => setTimeout(r, 400));
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* biarkan */ }
    },
  };
  return api;
}
