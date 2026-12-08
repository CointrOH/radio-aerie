const $ = (s) => document.querySelector(s);
let endpoint = '';
let token = localStorage.getItem('radioAdminToken') || '';
let busy = false;

async function resolveEndpoint() {
  for (const source of [window.RADIO.endpointUrl, window.RADIO.endpointFallback]) {
    try {
      const response = await fetch(source, { cache: 'no-store' });
      if (!response.ok) continue;
      const data = await response.json();
      if (data && typeof data.url === 'string' && data.url.startsWith('http')) return data.url.replace(/\/$/, '');
    } catch {}
  }
  return '';
}

async function api(path, options = {}) {
  const response = await fetch(`${endpoint}${path}`, {
    cache: 'no-store',
    ...options,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function addMessage(role, text) {
  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;
  wrap.appendChild(bubble);
  $('#messages').appendChild(wrap);
  $('#messages').scrollTop = $('#messages').scrollHeight;
  return wrap;
}

function bpmFromCode(code) {
  const match = String(code || '').match(/setcpm\(\s*([\d.]+)\s*\/\s*4\s*\)/);
  return match ? Math.round(Number(match[1])) : null;
}

async function refresh() {
  if (!endpoint) endpoint = await resolveEndpoint();
  if (!endpoint) { setState(false, 'radio hors ligne'); return; }
  try {
    const status = await api('/api/status');
    setState(true, 'en ligne');
    const data = await api('/api/code');
    const bpm = bpmFromCode(data.code);
    $('#bpmHint') && ($('#bpmHint').textContent = bpm ? `${bpm} BPM` : '');
    $('#code').textContent = data.code || '—';
  } catch {
    setState(false, 'radio hors ligne');
  }
}

function setState(ok, text) {
  $('#dot').className = 'dot ' + (ok ? 'ok' : 'ko');
  $('#stateText').textContent = text;
}

function openDialog() {
  $('#token').value = token;
  $('#dialog').showModal();
}

async function send() {
  const prompt = $('#prompt').value.trim();
  if (!prompt || busy) return;
  if (!token) { openDialog(); return; }
  $('#prompt').value = '';
  addMessage('user', prompt);
  const wait = addMessage('', '… l’IA réécrit le morceau');
  busy = true; $('#send').disabled = true;
  try {
    const data = await api('/api/prompt', { method: 'POST', body: JSON.stringify({ prompt }) });
    const note = data.note || 'morceau mis à jour';
    wait.querySelector('.bubble').textContent = /mode mock/i.test(note)
      ? `⚠ Mode démo (clé IA absente côté serveur) : ${note}`
      : `🎛 ${note} — c’est à l’antenne.`;
    await refresh();
  } catch (error) {
    wait.classList.add('error');
    wait.querySelector('.bubble').textContent = `Erreur : ${error.message}`;
    if (/jeton|401|invalid token/i.test(error.message)) openDialog();
  } finally {
    busy = false; $('#send').disabled = false;
  }
}

$('#send').addEventListener('click', send);
$('#prompt').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send();
});
$('#settings').addEventListener('click', openDialog);
$('#dialogForm').addEventListener('submit', (event) => {
  if (event.submitter && event.submitter.value === 'save') {
    token = $('#token').value.trim();
    localStorage.setItem('radioAdminToken', token);
  }
});
if (!token) setTimeout(openDialog, 400);
refresh();
setInterval(refresh, window.RADIO.pollMs || 8000);
