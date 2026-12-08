const $ = (s) => document.querySelector(s);
const POLL_MS = (window.RADIO && window.RADIO.pollMs) || 90000;
let currentCode = '';
let playing = false;
let editor = null;
let pollTimer = null;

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

async function fetchCode() {
  try {
    const response = await fetch(`${window.RADIO.codeApiUrl}&t=${Date.now()}`, { cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      if (data && typeof data.content === 'string') return decodeBase64Utf8(data.content);
    }
  } catch {}
  const response = await fetch(`${window.RADIO.codeRawUrl}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`code indisponible (${response.status})`);
  return await response.text();
}

async function initEditor() {
  await customElements.whenDefined('strudel-editor');
  const el = $('#editor');
  for (let i = 0; i < 80 && !el.editor; i++) await new Promise((r) => setTimeout(r, 200));
  if (!el.editor) throw new Error('éditeur Strudel indisponible');
  editor = el.editor;
}

async function applyCode(code, { evaluate = true, force = false } = {}) {
  if (!code || !/setcpm\s*\(/.test(code)) throw new Error('code invalide');
  const changed = code !== currentCode;
  currentCode = code;
  $('#code').textContent = code;
  const bpm = bpmFromCode(code);
  $('#bpm').textContent = bpm ? `${bpm} BPM` : '';
  if ((changed || force) && evaluate && editor) {
    $('#editor').setAttribute('code', code);
    await new Promise((r) => setTimeout(r, 250));
    await editor.evaluate();
  }
  return changed;
}

async function refreshCode({ evaluate = false } = {}) {
  try {
    const code = await fetchCode();
    const changed = await applyCode(code, { evaluate });
    if (changed && evaluate) setState(true, 'en direct · morceau mis à jour');
    return changed;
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
    await applyCode(await fetchCode(), { evaluate: true, force: true });
    playing = true;
    $('#play').textContent = '❚❚';
    setState(true, 'en direct');
    pollTimer = setInterval(() => { if (!document.hidden) refreshCode({ evaluate: true }); }, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) refreshCode({ evaluate: true }); });
  } catch (error) {
    setState(false, `impossible de lancer (${error.message})`);
  } finally {
    $('#play').disabled = false;
  }
}

function stop() {
  playing = false;
  $('#play').textContent = '▶';
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  try { editor?.stop?.(); } catch {}
  setState(false, 'en pause');
}

$('#play').addEventListener('click', () => { playing ? stop() : start(); });
$('#refresh').addEventListener('click', async () => {
  const changed = await refreshCode({ evaluate: playing });
  setState(true, changed ? (playing ? 'en direct · mis à jour' : 'nouveau code chargé') : 'déjà à jour');
});
$('#vol').addEventListener('input', (event) => {
  try { editor?.setGain?.(Number(event.target.value)); } catch {}
});

refreshCode({ evaluate: false });
