#!/usr/bin/env node
// Radio Strudel — hôte : Chromium headless joue strudel.cc, on capture
// l'AudioContext, on encode en MP3 et on sert le flux + une API de contrôle.
import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const args = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq > 0) { args[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) { args[a.slice(2)] = next; i++; }
    else args[a.slice(2)] = 'true';
  }
}
const PORT = Number(args.port || 3123);
const PID_FILE = path.join(args.dir || process.cwd(), 'host.pid');
const CODE_FILE = path.resolve(args.code || 'live.js');
const RING_SIZE = 512 * 1024;

const state = {
  startedAt: Date.now(),
  code: '',
  codeHash: '',
  errors: [],
  ffmpegRestarts: 0,
  listeners: 0,
  taps: 0,
  lastUpdate: 0,
  lastPcm: 0,
  lastLoud: 0,
  level: 0,
  updating: false,
};

let ring = Buffer.alloc(0);
const listeners = new Set();
let ff = null;
let ffStdin = null;
let browser = null;
let page = null;

function log(...a) { console.log(new Date().toISOString().slice(11, 19), ...a); }

// ── MP3 ring buffer + fan-out ──────────────────────────────────
function onMp3(chunk) {
  ring = Buffer.concat([ring, chunk]);
  if (ring.length > RING_SIZE) ring = ring.subarray(ring.length - RING_SIZE);
  for (const res of listeners) {
    if (res.writableEnded) { listeners.delete(res); continue; }
    try { res.write(chunk); } catch { listeners.delete(res); }
  }
}

function mp3Start() {
  // commence sur une synchro de frame MP3 pour éviter le bruit au démarrage
  for (let i = Math.max(0, ring.length - 160 * 1024); i < ring.length - 1; i++) {
    if (ring[i] === 0xff && (ring[i + 1] & 0xe0) === 0xe0) return ring.subarray(i);
  }
  return ring;
}

function startFfmpeg() {
  ff = spawn(ffmpegPath, [
    '-hide_banner', '-loglevel', 'error',
    '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', 'pipe:0',
    '-f', 'mp3', '-b:a', '192k', '-ar', '44100', '-ac', '2', '-',
  ], { stdio: ['pipe', 'pipe', 'pipe'] });
  ffStdin = ff.stdin;
  ff.stdout.on('data', onMp3);
  ff.stderr.on('data', (d) => { const s = d.toString().trim(); if (s) log('ffmpeg:', s.slice(0, 200)); });
  ff.on('exit', (c) => {
    log('ffmpeg exit', c, '→ restart');
    state.ffmpegRestarts++;
    setTimeout(() => { startFfmpeg(); }, 300);
  });
}

// ── Chromium + page Strudel ────────────────────────────────────
async function launchBrowser() {
  browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--disable-dev-shm-usage',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.exposeBinding('__pushChunk', (_src, b64) => {
    if (ffStdin && !ffStdin.destroyed) ffStdin.write(Buffer.from(b64, 'base64'));
  });
  await ctx.exposeBinding('__pushLevel', (_src, level) => {
    const value = Number(level) || 0;
    state.level = value;
    if (value > 0.002) state.lastLoud = Date.now();
  });
  await ctx.exposeBinding('__pushPcm', (_src, b64) => {
    state.lastPcm = Date.now();
    if (ffStdin && !ffStdin.destroyed) {
      try { ffStdin.write(Buffer.from(b64, 'base64')); } catch (e) {}
    }
  });
  await ctx.addInitScript(() => {
    window.__taps = 0; window.__radioDest = null; window.__radioRec = null;
    const orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...rest) {
      const r = orig.call(this, dest, ...rest);
      try {
        if (dest && dest === this.context.destination && typeof this.context.startRendering !== 'function') {
          window.__taps++;
          if (!window.__radioCtx) window.__radioCtx = this.context;
          if (!window.__radioDest) window.__radioDest = window.__radioCtx.createMediaStreamDestination();
          orig.call(this, window.__radioDest);
        }
      } catch (e) {}
      return r;
    };
    window.__radioStart = () => {
      if (!window.__radioDest || !window.__radioCtx) return 'no-dest';
      if (window.__radioProc) return 'already';
      const ctx = window.__radioCtx;
      const src = ctx.createMediaStreamSource(window.__radioDest.stream);
      const proc = ctx.createScriptProcessor(4096, 2, 2);
      window.__radioProc = proc;
      proc.onaudioprocess = (e) => {
        try {
          const L = e.inputBuffer.getChannelData(0);
          const R = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : L;
          const n = L.length;
          const inter = new Float32Array(n * 2);
          for (let i = 0; i < n; i++) { inter[2 * i] = L[i]; inter[2 * i + 1] = R[i]; }
          const bytes = new Uint8Array(inter.buffer);
          let bin = ''; const CH = 0x8000;
          for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
          window.__pushPcm(btoa(bin));
        } catch (err) {}
      };
      const mute = ctx.createGain(); mute.gain.value = 0;
      src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setInterval(() => {
        try {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          window.__pushLevel(Math.sqrt(sum / buf.length));
        } catch (err) {}
      }, 1000);
      return 'started';
    };
    window.__radioStop = () => { if (window.__radioRec) window.__radioRec.stop(); return 'stopped'; };
  });
  page = await ctx.newPage();
  try {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  } catch {}
  page.on('console', (m) => {
    if (m.type() === 'error') { state.errors.push(m.text().slice(0, 300)); state.errors = state.errors.slice(-20); }
  });
  page.on('pageerror', (e) => { state.errors.push('pageerror: ' + String(e).slice(0, 300)); state.errors = state.errors.slice(-20); });
  page.on('crash', () => { log('page crash → relaunch'); setTimeout(relaunch, 500); });
  log('chargement de strudel.cc…');
  await page.goto('https://strudel.cc/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.cm-editor .cm-content', { timeout: 120000 });
  await page.waitForTimeout(1500);
  log('strudel.cc prêt');
}

async function relaunch() {
  try { if (browser) await browser.close(); } catch {}
  try { await launchBrowser(); await updateCode(state.code, { initial: true }); } catch (e) { log('relaunch fail', String(e).slice(0, 200)); setTimeout(relaunch, 3000); }
}

async function updateCode(code, { initial = false } = {}) {
  if (state.updating) { // sérialise les updates
    await new Promise((r) => setTimeout(r, 500));
  }
  state.updating = true;
  const t0 = Date.now();
  const errBefore = state.errors.length;
  try {
    await page.click('.cm-editor .cm-content', { position: { x: 8, y: 8 } }).catch(() => {});
    await page.focus('.cm-editor .cm-content').catch(() => {});
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText(code);
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(initial ? 2500 : 900);
    state.code = code;
    state.codeHash = crypto.createHash('sha1').update(code).digest('hex').slice(0, 12);
    state.lastUpdate = Date.now();
    state.taps = await page.evaluate(() => window.__taps).catch(() => state.taps);
    if (initial) await page.evaluate(() => window.__radioStart()).catch(() => {});
    return { ok: true, tookMs: Date.now() - t0, errors: state.errors.slice(errBefore) };
  } catch (e) {
    state.errors.push('update: ' + String(e).slice(0, 300));
    return { ok: false, tookMs: Date.now() - t0, error: String(e && e.message || e).slice(0, 300) };
  } finally {
    state.updating = false;
  }
}

// ── HTTP ───────────────────────────────────────────────────────
const playerHtml = `<!doctype html><meta charset="utf-8"><title>Radio Strudel</title>
<style>body{background:#111;color:#eee;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0}
main{text-align:center;max-width:640px}h1{font-weight:600;letter-spacing:.05em}
audio{width:min(560px,90vw);margin:1.5rem 0}code{color:#9f9}p{color:#aaa;font-size:13px}</style>
<main><h1>◉ RADIO STRUDEL</h1><audio src="/stream.mp3" controls autoplay></audio>
<p><a href="/status" style="color:#9f9">status</a> · <a href="/code" style="color:#9f9">code en cours</a></p>
<p>Ce flux est généré en direct par Strudel dans un navigateur headless.</p></main>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const send = (code, body, headers = {}) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(playerHtml);
  }
  if (url.pathname === '/stream.mp3' || url.pathname === '/stream') {
    res.writeHead(200, {
      'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store, no-cache',
      'Connection': 'keep-alive', 'X-Accel-Buffering': 'no', 'Access-Control-Allow-Origin': '*',
    });
    const start = mp3Start();
    if (start.length) res.write(start);
    listeners.add(res); state.listeners = listeners.size;
    req.on('close', () => { listeners.delete(res); state.listeners = listeners.size; });
    return;
  }
  if (url.pathname === '/status') {
    return send(200, {
      ok: true, uptimeSec: Math.round((Date.now() - state.startedAt) / 1000),
      listeners: listeners.size, ffmpegRestarts: state.ffmpegRestarts,
      bufferKb: Math.round(ring.length / 1024), taps: state.taps,
      pcmAgoSec: state.lastPcm ? Math.round((Date.now() - state.lastPcm) / 1000) : null,
      level: Number(state.level.toFixed(3)),
      loudAgoSec: state.lastLoud ? Math.round((Date.now() - state.lastLoud) / 1000) : null,
      codeHash: state.codeHash, codeLines: state.code.split('\n').length,
      lastUpdateAgoSec: state.lastUpdate ? Math.round((Date.now() - state.lastUpdate) / 1000) : null,
      errors: state.errors.slice(-5),
    });
  }
  if (url.pathname === '/code') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(state.code);
  }
  if (url.pathname === '/control' && req.method === 'POST') {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', async () => {
      try {
        let payload = {};
        try { payload = JSON.parse(body || '{}'); } catch { return send(400, { ok: false, error: 'json invalide' }); }
        if (payload.action === 'update') {
          let code = payload.code;
          if (!code && payload.file) {
            try { code = fs.readFileSync(path.resolve(payload.file), 'utf8'); }
            catch (e) { return send(400, { ok: false, error: 'fichier illisible: ' + String(e && e.message || e).slice(0, 200) }); }
          }
          if (!code) return send(400, { ok: false, error: 'code ou file requis' });
          const out = await updateCode(code);
          return send(200, out);
        }
        if (payload.action === 'restart') { relaunch(); return send(200, { ok: true }); }
        if (payload.action === 'status') return send(200, { ok: true, codeHash: state.codeHash });
        return send(400, { ok: false, error: 'action inconnue' });
      } catch (e) {
        return send(500, { ok: false, error: String(e && e.message || e).slice(0, 300) });
      }
    });
    return;
  }
  send(404, { ok: false, error: 'not found' });
});

// ── surveillance du fichier live ───────────────────────────────
let lastMtime = 0;
function watchCode() {
  try {
    const st = fs.statSync(CODE_FILE);
    if (st.mtimeMs !== lastMtime) {
      if (lastMtime !== 0) {
        const code = fs.readFileSync(CODE_FILE, 'utf8');
        log('fichier modifié → update live');
        updateCode(code);
      }
      lastMtime = st.mtimeMs;
    }
  } catch {}
  setTimeout(watchCode, 600);
}

// ── démarrage ──────────────────────────────────────────────────
try { fs.writeFileSync(PID_FILE, String(process.pid)); } catch {}
startFfmpeg();
await new Promise((r) => setTimeout(r, 400));
await launchBrowser();
const initialCode = fs.existsSync(CODE_FILE) ? fs.readFileSync(CODE_FILE, 'utf8') : 'setcpm(120/4)\n$: s("bd*4")\n';
const first = await updateCode(initialCode, { initial: true });
log('update initial:', JSON.stringify(first));
watchCode();

// Chien de garde : si le navigateur Strudel cesse d'émettre du son, on relance le code.
setInterval(() => {
  const reference = state.lastLoud || state.lastPcm;
  if (!reference) return;
  const age = (Date.now() - reference) / 1000;
  if (age > 10) {
    log('watchdog : silence depuis ' + Math.round(age) + ' s → relance du morceau');
    state.lastLoud = Date.now();
    state.lastPcm = Date.now();
    updateCode(state.code).catch(() => {});
  }
}, 5000).unref?.();

server.listen(PORT, '127.0.0.1', () => {
  log(`radio prête : http://127.0.0.1:${PORT}/ (flux : /stream.mp3, contrôle : POST /control)`);
});

function cleanup() { try { if (fs.existsSync(PID_FILE) && fs.readFileSync(PID_FILE,'utf8').trim() === String(process.pid)) fs.unlinkSync(PID_FILE); } catch {} }
process.on('SIGTERM', async () => { cleanup(); try { await browser?.close(); } catch {} try { ff?.kill(); } catch {} process.exit(0); });
process.on('SIGINT', async () => { cleanup(); try { await browser?.close(); } catch {} try { ff?.kill(); } catch {} process.exit(0); });
process.on('exit', cleanup);
