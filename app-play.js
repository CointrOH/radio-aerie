const $ = (s) => document.querySelector(s);
let currentCode = '';
let playing = false;
let editor = null;
let masterGain = null;
let analyser = null;
let waveBuf = null;
let freqBuf = null;
let lastEtag = '';
let lastSha = '';
let pollTimer = null;

// ── graphe audio : gain maître + analyseur pour les visuels ──
(function patchAudio() {
  const orig = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    try {
      if (dest === this.context.destination && typeof this.context.startRendering !== 'function') {
        if (!masterGain) {
          masterGain = this.context.createGain();
          masterGain.gain.value = 0.85;
          orig.call(masterGain, this.context.destination);
          analyser = this.context.createAnalyser();
          analyser.fftSize = 2048;
          analyser.smoothingTimeConstant = 0.8;
          orig.call(masterGain, analyser);
          waveBuf = new Float32Array(analyser.fftSize);
          freqBuf = new Uint8Array(analyser.frequencyBinCount);
          drawViz();
        }
        return orig.call(this, masterGain, ...rest);
      }
    } catch {}
    return orig.call(this, dest, ...rest);
  };
})();

function fadeTo(value, seconds) {
  if (!masterGain) return;
  const now = masterGain.context.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(masterGain.gain.value, now);
  masterGain.gain.linearRampToValueAtTime(value, now + seconds);
}

function setState(ok, text) {
  $('#dot').className = 'dot ' + (ok ? 'ok' : 'ko');
  $('#stateText').textContent = text;
}

function bpmFromCode(code) {
  const match = String(code || '').match(/setcpm\(\s*([\d.]+)\s*\/\s*4\s*\)/);
  return match ? Math.round(Number(match[1])) : null;
}

function decodeBase64Utf8(b64) {
  const bytes = Uint8Array.from(atob(String(b64).replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function fetchCode({ force = false } = {}) {
  const headers = { accept: 'application/vnd.github+json' };
  if (!force && lastEtag) headers['if-none-match'] = lastEtag;
  const response = await fetch(`${window.RADIO.codeApiUrl}&t=${Math.floor(Date.now() / 5000)}`, { headers, cache: 'no-store' });
  if (response.status === 304) return { changed: false };
  if (response.ok) {
    const data = await response.json();
    if (!data || typeof data.content !== 'string') throw new Error('réponse GitHub inattendue');
    lastEtag = response.headers.get('etag') || '';
    lastSha = data.sha || '';
    return { changed: true, code: decodeBase64Utf8(data.content) };
  }
  const raw = await fetch(`${window.RADIO.codeRawUrl}?t=${Date.now()}`, { cache: 'no-store' });
  if (!raw.ok) throw new Error(`GitHub ${response.status}`);
  const code = await raw.text();
  return { changed: code !== currentCode, code };
}

function cycleSeconds(code) {
  const bpm = bpmFromCode(code) || 100;
  return (4 * 60) / bpm;
}

function msToNextBoundary(code) {
  const cycleMs = cycleSeconds(code) * 1000;
  const remainder = Date.now() % cycleMs;
  let wait = cycleMs - remainder;
  if (wait > cycleMs * 0.7) wait -= cycleMs;
  return Math.max(0, wait);
}

async function initEditor() {
  await customElements.whenDefined('strudel-editor');
  const el = $('#editor');
  for (let i = 0; i < 80 && !el.editor; i++) await new Promise((r) => setTimeout(r, 200));
  if (!el.editor) throw new Error('éditeur Strudel indisponible');
  editor = el.editor;
}

async function applyCode(code, { evaluate = true, smooth = true } = {}) {
  if (!code || !/setcpm\s*\(/.test(code)) throw new Error('code invalide');
  currentCode = code;
  const bpm = bpmFromCode(code);
  $('#bpm').textContent = bpm ? `${bpm} BPM` : '';
  if (!evaluate || !editor) return;
  if (smooth && playing) {
    const wait = msToNextBoundary(currentCode);
    if (wait > 100) await new Promise((r) => setTimeout(r, wait));
    fadeTo(0.0001, 0.12);
    await new Promise((r) => setTimeout(r, 140));
  }
  $('#editor').setAttribute('code', code);
  await new Promise((r) => setTimeout(r, 250));
  await editor.evaluate();
  if (smooth) fadeTo(0.85, 0.5);
}

async function checkForUpdate({ evaluate = true } = {}) {
  try {
    const result = await fetchCode();
    if (!result.changed || !result.code) return false;
    await applyCode(result.code, { evaluate });
    if (evaluate && playing) setState(true, 'en direct · nouveau morceau');
    return true;
  } catch (error) {
    if (!playing) setState(false, `hors ligne (${error.message})`);
    return false;
  }
}

async function start() {
  $('#play').disabled = true;
  setState(true, 'chargement…');
  try {
    await initEditor();
    const first = await fetchCode({ force: true });
    if (first.code) await applyCode(first.code, { evaluate: false });
    fadeTo(0.0001, 0.01);
    await applyCode(currentCode, { evaluate: true, smooth: false });
    fadeTo(0.85, 0.8);
    playing = true;
    $('#play').textContent = '❚❚';
    setState(true, 'en direct');
    pollTimer = setInterval(() => { if (!document.hidden) checkForUpdate({ evaluate: true }); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) checkForUpdate({ evaluate: true }); });
  } catch (error) {
    setState(false, `impossible de lancer (${error.message})`);
    fadeTo(0.85, 0.3);
  } finally {
    $('#play').disabled = false;
  }
}

function stop() {
  playing = false;
  $('#play').textContent = '▶';
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  fadeTo(0.0001, 0.2);
  setTimeout(() => { try { editor?.stop?.(); } catch {} fadeTo(0.85, 0.01); }, 220);
  setState(false, 'en pause');
}

// ── visualisation : oscilloscope + spectre ───────────────────
function drawViz() {
  const canvas = $('#viz');
  if (canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(320, Math.round(rect.width));
    const H = Math.max(120, Math.round(rect.height));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (analyser) {
      analyser.getFloatTimeDomainData(waveBuf);
      // oscilloscope (haut)
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(125,255,176,.85)';
      ctx.beginPath();
      const midY = H * 0.3;
      for (let i = 0; i < waveBuf.length; i += 2) {
        const x = (i / waveBuf.length) * W;
        const y = midY - waveBuf[i] * midY * 0.9;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      // spectre (bas)
      analyser.getByteFrequencyData(freqBuf);
      const bars = 48;
      const bw = W / bars;
      for (let b = 0; b < bars; b++) {
        const idx = Math.floor((b / bars) * freqBuf.length * 0.55);
        const v = freqBuf[idx] / 255;
        const h = v * H * 0.5;
        ctx.fillStyle = `rgba(125,255,176,${0.18 + v * 0.6})`;
        ctx.fillRect(b * bw + 1, H - h, Math.max(2, bw - 2), h);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    ctx.beginPath(); ctx.moveTo(0, H * 0.3); ctx.lineTo(W, H * 0.3); ctx.stroke();
  }
  requestAnimationFrame(drawViz);
}

$('#play').addEventListener('click', () => { playing ? stop() : start(); });
$('#refresh').addEventListener('click', async () => {
  const changed = await checkForUpdate({ evaluate: playing });
  setState(true, changed ? (playing ? 'en direct · mis à jour' : 'nouveau code chargé') : 'déjà à jour');
});
$('#vol').addEventListener('input', (event) => { fadeTo(Number(event.target.value), 0.1); });

checkForUpdate({ evaluate: false });
setInterval(() => { if (!playing && !document.hidden) checkForUpdate({ evaluate: false }); }, 15000);
