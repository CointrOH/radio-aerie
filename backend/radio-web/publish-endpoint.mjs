#!/usr/bin/env node
// Lance un tunnel Cloudflare rapide vers radio-web, puis publie l'URL dans le
// dépôt GitHub Pages (data/endpoint.json) et commit/push.
//
// Usage :
//   CLOUDFLARED=./bin/cloudflared PAGES_DIR=../radio-pages node publish-endpoint.mjs
//
// À relancer (ou laisser tourner) sur la machine qui diffuse : si le tunnel
// tombe, le script le relance et republie la nouvelle URL.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CLOUDFLARED = process.env.CLOUDFLARED || './bin/cloudflared';
const TARGET = process.env.TARGET || 'http://127.0.0.1:3140';
const PAGES_DIR = path.resolve(process.env.PAGES_DIR || '../radio-pages');
const ENDPOINT_FILE = path.join(PAGES_DIR, 'data', 'endpoint.json');
const PUSH = process.env.PUSH !== '0';

function publish(url) {
  const payload = { url, updatedAt: new Date().toISOString() };
  fs.mkdirSync(path.dirname(ENDPOINT_FILE), { recursive: true });
  fs.writeFileSync(ENDPOINT_FILE, JSON.stringify(payload, null, 2) + '\n');
  console.log('endpoint publié :', url);
  if (!PUSH) return;
  try {
    execFileSync('git', ['-C', PAGES_DIR, 'add', 'data/endpoint.json'], { stdio: 'inherit' });
    execFileSync('git', ['-C', PAGES_DIR, 'commit', '-m', `endpoint ${url}`], { stdio: 'inherit' });
    execFileSync('git', ['-C', PAGES_DIR, 'push'], { stdio: 'inherit' });
  } catch (error) {
    console.warn('push impossible (URL changée en local seulement) :', String(error.message || error));
  }
}

let current = null;
let published = null;

function startTunnel() {
  const child = spawn(CLOUDFLARED, ['tunnel', '--url', TARGET, '--no-autoupdate'], { stdio: ['ignore', 'pipe', 'pipe'] });
  current = child;
  const onData = (data) => {
    const text = String(data);
    process.stderr.write(text);
    const match = text.match(/https:\/\/([a-z0-9-]+)\.trycloudflare\.com/);
    if (match && `https://${match[1]}.trycloudflare.com` !== published) {
      published = `https://${match[1]}.trycloudflare.com`;
      try { publish(published); } catch (error) { console.warn('publication échouée :', String(error.message || error)); }
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('exit', (code) => {
    console.warn('tunnel arrêté (' + code + '), redémarrage dans 3 s…');
    published = null;
    setTimeout(startTunnel, 3000);
  });
}

startTunnel();
process.on('SIGTERM', () => { current?.kill('SIGTERM'); process.exit(0); });
process.on('SIGINT', () => { current?.kill('SIGTERM'); process.exit(0); });
