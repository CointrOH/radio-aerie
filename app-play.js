const $ = (s) => document.querySelector(s);
const CODE_URL = 'https://api.github.com/repos/CointrOH/radio-aerie/contents/data/live.js?ref=main';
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

async function fetchCode() {
  const response = await fetch(`${CODE_URL}&t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`GitHub ${response.status}`);
  const data = await response.json();
  if (!data || typeof data.content !== 'string') throw new Error('réponse GitHub inattendue');
  const bytes = Uint8Array.from(atob(data.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function initEditor() {
  await customElements.whenDefined('strudel-editor');
  const el = $('#editor');
  for (let i = 0; i < 60 && !el.editor; i++) await new Promise((r) => setTimeout(r, 200));
  if (!el.editor) throw new Error('éditeur Strudel indisponible');
  editor = el.editor;
}

async function loadCode({ evaluate = false } = {}) {
  const code = await fetchCode();
  if (!code || !/setcpm\s*\(/.test(code)) throw new Error('code invalide');
  if (code === currentCode) return false;
  currentCode = code;
  $('#code').textContent = code;
  const bpm = bpmFromCode(code);
  $('#bpm').textContent = bpm ? `${bpm} BPM` : '';
  if (evaluate && editor) {
    $('#editor').setAttribute('code', code);
    await new Promise((r) => setTimeout(r, 300));
    try {
      await editor.evaluate();
      setState(true, 'en direct');
    } catch (error) {
      setState(false, 'erreur du morceau');
      console.warn('évaluation Strudel :', error);
    }
  }
  return true;
}

async function start() {
  $('#play').disabled = true;
  setState(true, 'chargement…');
  try {
    await initEditor();
    await loadCode({ evaluate: true });
    playing = true;
    $('#play').textContent = '❚❚';
    setState(true, 'en direct');
    pollTimer = setInterval(async () => {
      try {
        const changed = await loadCode({ evaluate: true });
        if (changed) setState(true, 'en direct · morceau mis à jour');
      } catch (error) {
        /* on garde la musique en cours */
      }
    }, 10000);
  } catch (error) {
    setState(false, `impossible : ${error.message}`);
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

$('#play').addEventListener('click', () => {
  if (playing) stop();
  else start();
});
$('#vol').addEventListener('input', (event) => { document.querySelector('#editor')?.editor?.setGain?.(Number(event.target.value)); });

(async () => {
  try {
    const code = await fetchCode();
    $('#code').textContent = code;
    const bpm = bpmFromCode(code);
    $('#bpm').textContent = bpm ? `${bpm} BPM` : '';
    setState(true, 'prêt');
  } catch (error) {
    setState(false, 'hors ligne');
  }
})();
