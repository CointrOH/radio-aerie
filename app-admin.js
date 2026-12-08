const $ = (s) => document.querySelector(s);
let endpoint = '';
let session = localStorage.getItem('radioAdminSession') || '';
let login = localStorage.getItem('radioAdminLogin') || '';
let busy = false;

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

async function api(path, options = {}) {
  const response = await fetch(`${endpoint}${path}`, {
    cache: 'no-store',
    ...options,
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session}` } : {}), ...(options.headers || {}) },
  });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function show(view) {
  $('#login').classList.toggle('hidden', view !== 'login');
  $('#app').classList.toggle('hidden', view !== 'app');
  $('#codeCard').classList.toggle('hidden', view !== 'app');
  $('#logout').classList.toggle('hidden', view !== 'app');
}

function setUser() {
  $('#who').textContent = login ? `@${login}` : '';
  $('#logout').classList.toggle('hidden', !login);
}

function cleanUrl() {
  try { window.history.replaceState({}, '', 'admin.html'); } catch {}
}

function randomState() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function startLogin() {
  if (!endpoint) endpoint = await resolveEndpoint();
  if (!endpoint) { $('#loginError').textContent = 'radio hors ligne'; return; }
  try {
    const config = await (await fetch(`${endpoint}/api/auth/config`)).json();
    if (!config.github) {
      $('#loginError').textContent = 'SSO GitHub pas encore configuré sur le serveur (GITHUB_CLIENT_ID / SECRET).';
      return;
    }
    const state = randomState();
    sessionStorage.setItem('oauthState', state);
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      scope: 'read:user',
      state,
    });
    window.location.href = `https://github.com/login/oauth/authorize?${params}`;
  } catch (error) {
    $('#loginError').textContent = `connexion impossible : ${error.message}`;
  }
}

async function finishLogin(code) {
  if (!endpoint) endpoint = await resolveEndpoint();
  if (!endpoint) throw new Error('radio hors ligne');
  const response = await fetch(`${endpoint}/api/auth/github`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  session = data.token;
  login = data.login;
  localStorage.setItem('radioAdminSession', session);
  localStorage.setItem('radioAdminLogin', login);
  return data;
}

async function boot() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  if (code) {
    const expected = sessionStorage.getItem('oauthState');
    try {
      if (expected && state !== expected) throw new Error('state OAuth invalide (réessaie)');
      await finishLogin(code);
      sessionStorage.removeItem('oauthState');
      cleanUrl();
    } catch (error) {
      cleanUrl();
      show('login');
      $('#loginError').textContent = `connexion GitHub refusée : ${error.message}`;
      return;
    }
  }
  if (session) {
    try {
      const me = await api('/api/auth/me');
      login = me.login;
      localStorage.setItem('radioAdminLogin', login);
    } catch {
      session = '';
      localStorage.removeItem('radioAdminSession');
    }
  }
  setUser();
  show(session ? 'app' : 'login');
  refresh();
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

function setState(ok, text) {
  $('#dot').className = 'dot ' + (ok ? 'ok' : 'ko');
  $('#stateText').textContent = text;
}

async function refresh() {
  if (!endpoint) endpoint = await resolveEndpoint();
  if (!endpoint) { setState(false, 'radio hors ligne'); return; }
  try {
    const status = await (await fetch(`${endpoint}/api/status`)).json();
    setState(true, 'en ligne');
    const data = await (await fetch(`${endpoint}/api/code`)).json();
    $('#code').textContent = data.code || '—';
    const bpm = bpmFromCode(data.code);
    $('#hint').textContent = bpm ? `en direct · ${bpm} BPM` : 'en direct';
  } catch {
    setState(false, 'radio hors ligne');
  }
}

async function send() {
  const prompt = $('#prompt').value.trim();
  if (!prompt || busy) return;
  if (!session) { show('login'); return; }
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
    if (/jeton invalide|401/i.test(error.message)) {
      session = '';
      localStorage.removeItem('radioAdminSession');
      show('login');
    }
  } finally {
    busy = false; $('#send').disabled = false;
  }
}

$('#loginBtn').addEventListener('click', startLogin);
$('#send').addEventListener('click', send);
$('#prompt').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send();
});
$('#logout').addEventListener('click', () => {
  session = ''; login = '';
  localStorage.removeItem('radioAdminSession');
  localStorage.removeItem('radioAdminLogin');
  location.reload();
});

window.addEventListener('error', () => {
  try {
    show('login');
    $('#loginError').textContent = 'Erreur de chargement : rafraîchis la page (Ctrl+Shift+R) puis réessaie.';
  } catch {}
});

boot().catch((error) => {
  try {
    show('login');
    $('#loginError').textContent = `Erreur : ${error.message}. Rafraîchis avec Ctrl+Shift+R.`;
  } catch {}
});
setInterval(() => { if (session) refresh(); }, window.RADIO.pollMs || 8000);
