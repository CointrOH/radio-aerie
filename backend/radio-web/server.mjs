// Radio Web — interface de prompt pour la radio Strudel.
// Sert l'UI statique, protège l'API par jeton, appelle un LLM compatible
// OpenAI pour réécrire le code Strudel, puis pousse le résultat à la radio.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';

const env = process.env;
const PORT = Number(env.PORT || 3140);
const RADIO_URL = (env.RADIO_URL || 'http://127.0.0.1:3123').replace(/\/$/, '');
const AUTH_TOKEN = env.AUTH_TOKEN || '';
const ALLOWED_ORIGIN = env.ALLOWED_ORIGIN || '';
const MOCK_LLM = env.MOCK_LLM === '1';
const LLM_BASE_URL = (env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/$/, '');
const LLM_MODEL = env.LLM_MODEL || 'deepseek-chat';
const LLM_API_KEY = env.LLM_API_KEY || '';
const PUBLIC_DIR = path.join(import.meta.dirname, 'public');
const MAX_PROMPT = 2000;
const GITHUB_CLIENT_ID = env.GITHUB_CLIENT_ID || '';
const GITHUB_CLIENT_SECRET = env.GITHUB_CLIENT_SECRET || '';
const GITHUB_REDIRECT_URI = env.GITHUB_REDIRECT_URI || 'https://cointroh.github.io/radio-aerie/admin.html';
const SESSION_SECRET = env.SESSION_SECRET || AUTH_TOKEN || 'dev-secret-a-changer';
const ADMIN_USERS = (env.ADMIN_GITHUB_USERS || 'CointrOH').split(',').map((u) => u.trim().toLowerCase()).filter(Boolean);
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;
const LIVE_CODE_FILE = env.LIVE_CODE_FILE || '';

const SYSTEM_PROMPT = `Tu es le musicien live d'une radio Strudel (live coding).
On te donne le code Strudel actuel, complet et autonome, et une demande de
l'auditeur. Tu renvoies le code complet mis à jour, prêt à être évalué dans le
REPL Strudel.

Règles :
- Réponds UNIQUEMENT en JSON : {"note": "une phrase courte en français", "code": "le code complet"}.
- Le code doit rester complet et autonome (setcpm, samples éventuels, toutes les couches $:).
- Modifie le minimum nécessaire pour satisfaire la demande, en gardant la structure,
  le tempo, la tonalité et les instruments existants, sauf si la demande exige de les changer.
- Pas de markdown, pas de \`\`\`, pas d'explication hors du JSON.
- Le code doit rester musical : garde une intro, des sections, des breaks.
- Tu ne peux PAS créer de fichiers audio : n'ajoute jamais un sample qui n'existe pas déjà
  dans le code (les samples disponibles sont birdbed, birdbed2, chirp). Si on te demande un
  son qui n'existe pas, utilise un synthé (s("sawtooth"), s("sine"), s("white")…) à la place.
- Les URLs des samples existants ne doivent pas être modifiées ni remplacées.
- N'intègre JAMAIS d'audio en base64 ni de nouvelle URL audio : le code doit rester léger.
- Les demandes de « samples » qui nécessitent un vrai enregistrement doivent être refusées
  poliment dans la note, et remplacées par une imitation synthétique.`;

// ── helpers ───────────────────────────────────────────────────
const rate = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (rate.get(ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 8) return true;
  list.push(now); rate.set(ip, list);
  return false;
}

function json(res, status, body, extra = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(), ...extra });
  res.end(JSON.stringify(body));
}

function cors() {
  return ALLOWED_ORIGIN ? { 'access-control-allow-origin': ALLOWED_ORIGIN, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' } : {};
}

function signSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verifySession(token) {
  const [body, mac] = String(token || '').split('.');
  if (!body || !mac) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!payload || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

function bearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

function auth(req) {
  if (!AUTH_TOKEN && !GITHUB_CLIENT_ID) return true; // rien de configuré = mode ouvert (déconseillé)
  const token = bearer(req);
  if (!token) return false;
  const session = verifySession(token);
  if (session && session.kind === 'gh') return true;
  return AUTH_TOKEN ? token === AUTH_TOKEN : false;
}

async function radioFetch(pathname, init) {
  const response = await fetch(`${RADIO_URL}${pathname}`, { ...init, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`radio ${response.status}`);
  return response;
}

async function getRadioCode() {
  const response = await radioFetch('/code');
  return response.text();
}

async function pushCode(code) {
  const response = await radioFetch('/control', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'update', code }),
  });
  return response.json();
}

function extractJson(text) {
  const trimmed = String(text || '').trim();
  try { return JSON.parse(trimmed); } catch {}
  const start = trimmed.indexOf('{'); const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(trimmed.slice(start, end + 1)); } catch {}
  }
  return null;
}

async function callLLM(currentCode, prompt) {
  if (MOCK_LLM) {
    return { note: `[mode mock] demande reçue : ${prompt.slice(0, 80)}`, code: currentCode };
  }
  if (!LLM_API_KEY) throw new Error('LLM_API_KEY manquant : crée une clé API et mets-la dans .env');
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `CODE ACTUEL :\n\n${currentCode}\n\nDEMANDE DE L'AUDITEUR :\n${prompt}` },
  ];
  const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM_API_KEY}` },
    body: JSON.stringify({ model: LLM_MODEL, messages, temperature: 0.7, max_tokens: 8000 }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`LLM ${response.status} : ${body.slice(0, 300)}`);
  }
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(text);
  if (parsed && typeof parsed.code === 'string' && parsed.code.trim().length > 20) {
    return { note: typeof parsed.note === 'string' ? parsed.note : '', code: parsed.code };
  }
  // fallback : le modèle a renvoyé du code brut
  const fence = text.match(/```(?:strudel|js|javascript)?\n([\s\S]*?)```/);
  const code = fence ? fence[1] : text;
  if (!/setcpm\s*\(/.test(code)) throw new Error('le LLM n’a pas renvoyé un code Strudel valide (setcpm manquant)');
  return { note: 'mise à jour générée', code };
}

// ── routes ────────────────────────────────────────────────────
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') { res.writeHead(204, cors()); return res.end(); }

  if (pathname === '/api/auth/config') {
    return json(res, 200, {
      ok: true,
      github: Boolean(GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET),
      clientId: GITHUB_CLIENT_ID,
      redirectUri: GITHUB_REDIRECT_URI,
    });
  }

  if (pathname === '/api/auth/me') {
    const session = verifySession(bearer(req));
    if (!session || session.kind !== 'gh') return json(res, 401, { ok: false });
    return json(res, 200, { ok: true, login: session.login });
  }

  if (pathname === '/api/auth/github' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    return req.on('end', async () => {
      try {
        if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET) throw new Error('OAuth GitHub non configuré sur le serveur');
        const { code } = JSON.parse(body || '{}');
        if (!code) throw new Error('code OAuth manquant');
        const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            client_id: GITHUB_CLIENT_ID,
            client_secret: GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: GITHUB_REDIRECT_URI,
          }),
          signal: AbortSignal.timeout(15_000),
        });
        const tokenData = await tokenResponse.json();
        if (!tokenData.access_token) throw new Error(`GitHub token refusé : ${tokenData.error || 'inconnu'}`);
        const userResponse = await fetch('https://api.github.com/user', {
          headers: { authorization: `Bearer ${tokenData.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'radio-aerie' },
          signal: AbortSignal.timeout(15_000),
        });
        const user = await userResponse.json();
        const login = String(user.login || '').toLowerCase();
        if (!ADMIN_USERS.includes(login)) {
          return json(res, 403, { ok: false, error: `compte GitHub non autorisé : ${user.login}` });
        }
        const token = signSession({ kind: 'gh', login: user.login, exp: Date.now() + SESSION_TTL_MS });
        return json(res, 200, { ok: true, token, login: user.login, name: user.name || '', avatar: user.avatar_url || '' });
      } catch (error) {
        return json(res, 400, { ok: false, error: String(error.message || error) });
      }
    });
  }

  if (pathname === '/api/status') {
    try {
      const response = await radioFetch('/status');
      return json(res, 200, await response.json());
    } catch (error) { return json(res, 502, { ok: false, error: String(error.message) }); }
  }

  if (pathname === '/api/code') {
    try { return json(res, 200, { ok: true, code: await getRadioCode() }); }
    catch (error) { return json(res, 502, { ok: false, error: String(error.message) }); }
  }

  if (pathname === '/api/prompt' && req.method === 'POST') {
    if (!auth(req)) return json(res, 401, { ok: false, error: 'jeton invalide' });
    const ip = req.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) return json(res, 429, { ok: false, error: 'trop de requêtes, réessaie dans une minute' });
    let body = '';
    req.on('data', (chunk) => { body += chunk; if (body.length > 64_000) req.destroy(); });
    return req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const prompt = String(payload.prompt || '').trim();
        if (!prompt) return json(res, 400, { ok: false, error: 'prompt vide' });
        if (prompt.length > MAX_PROMPT) return json(res, 400, { ok: false, error: 'prompt trop long' });
        const code = await getRadioCode();
        const result = await callLLM(code, prompt);
        if (result.code.length > 20000) throw new Error('code trop lourd : n’intègre pas d’audio (base64) dans le morceau');
        const urls = [...result.code.matchAll(/https?:\/\/[^\s'"`)+]+/g)].map((match) => match[0]);
        const allowed = /^https:\/\/cdn\.jsdelivr\.net\/gh\/CointrOH\/radio-aerie@/;
        const bad = urls.filter((url) => !allowed.test(url));
        if (bad.length > 0) {
          throw new Error(`URL audio non autorisée : ${bad.slice(0, 2).join(', ')} — héberge le sample dans le dépôt radio-aerie (assets/) puis utilise l’URL jsDelivr.`);
        }
        const pushed = await pushCode(result.code);
        if (LIVE_CODE_FILE) {
          try {
            fs.mkdirSync(path.dirname(LIVE_CODE_FILE), { recursive: true });
            fs.writeFileSync(LIVE_CODE_FILE, result.code);
          } catch (error) {
            console.warn('écriture live code impossible :', String(error.message || error));
          }
        }
        return json(res, 200, { ok: true, note: result.note, chars: result.code.length, radio: pushed });
      } catch (error) {
        return json(res, 500, { ok: false, error: String(error.message || error) });
      }
    });
  }

  if (pathname === '/api/restart' && req.method === 'POST') {
    if (!auth(req)) return json(res, 401, { ok: false, error: 'jeton invalide' });
    try { return json(res, 200, await radioFetch('/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"action":"restart"}' }).then(r => r.json())); }
    catch (error) { return json(res, 502, { ok: false, error: String(error.message) }); }
  }

  if (pathname === '/stream.mp3') {
    try {
      const upstream = await radioFetch('/stream.mp3');
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-accel-buffering': 'no' });
      const node = Readable.fromWeb(upstream.body);
      node.on('error', () => res.destroy());
      node.pipe(res);
      req.on('close', () => node.destroy());
      return;
    } catch (error) { res.writeHead(502); return res.end(`stream indisponible : ${error.message}`); }
  }

  // fichiers statiques
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== path.join(PUBLIC_DIR, 'index.html')) { res.writeHead(403); return res.end('forbidden'); }
  try {
    const data = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    return res.end(data);
  } catch {
    res.writeHead(404); return res.end('not found');
  }
}

http.createServer((req, res) => { handle(req, res).catch((error) => { try { json(res, 500, { ok: false, error: String(error.message) }); } catch {} }); })
  .listen(PORT, () => {
    console.log(`radio-web prêt : http://127.0.0.1:${PORT}/`);
    console.log(`radio locale : ${RADIO_URL} | LLM: ${MOCK_LLM ? 'MOCK' : LLM_MODEL + ' @ ' + LLM_BASE_URL}`);
    if (!AUTH_TOKEN) console.warn('⚠️  AUTH_TOKEN vide : l’API est ouverte. Configure un jeton avant de l’exposer en ligne.');
  });
