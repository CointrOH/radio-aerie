const $ = (s) => document.querySelector(s);
const audio = new Audio();
let endpoint = '';
let playing = false;

async function readEndpoint(source) {
  try {
    const separator = source.includes('?') ? '&' : '?';
    const response = await fetch(`${source}${separator}t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return '';
    const data = await response.json();
    if (data && typeof data.url === 'string' && data.url.startsWith('http')) return data.url;
    if (data && typeof data.content === 'string') {
      const json = JSON.parse(atob(data.content.replace(/\s/g, '')));
      if (json && typeof json.url === 'string' && json.url.startsWith('http')) return json.url;
    }
  } catch {}
  return '';
}

async function resolveEndpoint() {
  for (const source of [window.RADIO.endpointUrl, window.RADIO.endpointFallback]) {
    const url = await readEndpoint(source);
    if (url) return url.replace(/\/$/, '');
  }
  return '';
}

async function api(path) {
  const response = await fetch(`${endpoint}${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

function setState(ok, text) {
  $('#dot').className = 'dot ' + (ok ? 'ok' : 'ko');
  $('#stateText').textContent = text;
}

function bpmFromCode(code) {
  const match = String(code || '').match(/setcpm\(\s*([\d.]+)\s*\/\s*4\s*\)/);
  return match ? Math.round(Number(match[1])) : null;
}

async function refresh() {
  if (!endpoint) {
    endpoint = await resolveEndpoint();
    if (endpoint) {
      audio.src = `${endpoint}/stream.mp3`;
      $('#play').disabled = false;
    }
  }
  if (!endpoint) { setState(false, 'radio hors ligne'); return; }
  try {
    const status = await api('/api/status');
    setState(true, 'en ligne');
    $('#sub').textContent = status.listeners > 0
      ? `${status.listeners} auditeur${status.listeners > 1 ? 's' : ''} · flux 192 kbps`
      : 'flux continu généré par Strudel';
    try {
      const data = await api('/api/code');
      const bpm = bpmFromCode(data.code);
      $('#bpm').textContent = bpm ? `${bpm} BPM` : '';
      $('#code').textContent = data.code || '—';
    } catch {}
  } catch {
    setState(false, 'radio hors ligne');
    endpoint = '';
    $('#play').disabled = true;
    if (playing) { audio.pause(); playing = false; $('#play').textContent = '▶'; }
  }
}

$('#play').addEventListener('click', async () => {
  if (!endpoint) return;
  if (playing) {
    audio.pause();
    playing = false;
    $('#play').textContent = '▶';
    return;
  }
  try {
    await audio.play();
    playing = true;
    $('#play').textContent = '❚❚';
  } catch {
    setState(false, 'clique à nouveau sur ▶');
  }
});

let reconnectTimer = null;
function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!playing || !endpoint) return;
    audio.src = `${endpoint}/stream.mp3?t=${Date.now()}`;
    audio.play().catch(() => {});
  }, 2000);
}
audio.addEventListener('stalled', scheduleReconnect);
audio.addEventListener('ended', scheduleReconnect);
audio.addEventListener('error', scheduleReconnect);
$('#vol').addEventListener('input', (event) => { audio.volume = Number(event.target.value); });
audio.volume = 0.85;

refresh();
setInterval(refresh, window.RADIO.pollMs || 8000);
