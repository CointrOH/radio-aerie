# Backend radio (à faire tourner sur ta machine)

Ce dossier contient tout ce qu'il faut pour héberger la radio et l'API de
prompt **hors de GitHub Pages** :

- `radio/` — moteur Strudel (Chromium headless + ffmpeg → flux MP3)
- `radio-web/` — API de prompt + proxy du flux (l'UI Pages s'y connecte)

## Installation

```bash
# 1. moteur radio
cd backend/radio
npm install
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" npx playwright install chromium

# 2. API web
cd ../radio-web
cp .env.example .env
#   → AUTH_TOKEN=$(openssl rand -hex 24)
#   → LLM_API_KEY=… (DeepSeek/OpenAI/OpenRouter)
#   → MOCK_LLM=0

# 3. tunnel Cloudflare (binaire, pas besoin de compte ni de domaine)
mkdir -p bin
curl -sL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o bin/cloudflared
chmod +x bin/cloudflared
```

## Lancer

```bash
# terminal 1 — moteur
cd backend/radio
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" node host.mjs --port 3123 --code live.js

# terminal 2 — API
cd backend/radio-web
node --env-file=.env server.mjs

# terminal 3 — tunnel + publication de l'URL dans le dépôt
cd backend/radio-web
CLOUDFLARED=./bin/cloudflared PAGES_DIR=../.. node publish-endpoint.mjs
```

`publish-endpoint.mjs` démarre le tunnel, récupère l'URL
`https://….trycloudflare.com`, l'écrit dans `data/endpoint.json` (à la racine du
repo) puis commit/push. Les pages GitHub Pages lisent ce fichier et basculent
sur la nouvelle URL automatiquement.

> La machine doit rester allumée. Un tunnel rapide Cloudflare n'a pas de
> garantie de disponibilité ; pour du sérieux, prévoir un tunnel nommé
> (nécessite un domaine) ou une IP fixe — ou relancer le script, l'URL sera
> republiée.

## Services (optionnel)

`radio-web/deploy/` contient des unités systemd pour lancer le moteur, l'API et
le script de publication en services (adapter les chemins/user).
