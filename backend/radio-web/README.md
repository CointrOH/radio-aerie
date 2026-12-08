# Radio Web — interface de prompt pour la radio Strudel

Une page web pour **écouter la radio** et **la modifier en écrivant un prompt**
(« monte le tempo », « plus de basse », « ajoute un lead »). Le backend réécrit
le code Strudel via un LLM, puis le pousse à chaud dans le moteur radio.

## Architecture

```
Navigateur
   │  https://radio.example.com  (Cloudflare Tunnel + Access)
   ▼
radio-web/server.mjs  (Node, port 3140)
   ├─ sert l’UI statique (public/)
   ├─ /api/prompt   → LLM (clé API côté serveur) → code Strudel → radio
   ├─ /api/status   → état de la radio
   ├─ /stream.mp3   → proxy du flux
   └─ http://127.0.0.1:3123  (radio/host.mjs : Chromium + ffmpeg)
```

Le LLM n’est **jamais** appelé depuis le navigateur : la clé API reste sur le
serveur. L’UI est protégée par un jeton (`AUTH_TOKEN`) et, en ligne, par
Cloudflare Access.

## GitHub Pages ? Cloudflare ?

- **GitHub Pages** ne peut héberger **que l’interface statique** : pas de
  serveur, donc pas de clé API cachée, pas d’appel LLM, pas de moteur radio, pas
  de flux. On peut y mettre `public/` (avec `config.js` pointant vers l’API),
  mais il faut quand même un serveur pour l’API et la radio.
- **Cloudflare** est le bon complément :
  - **Tunnel** (gratuit) : expose `radio-web` sur `https://radio.example.com`
    sans ouvrir de port, avec HTTPS et DDoS.
  - **Access** (gratuit ≤ 50 utilisateurs) : login par e-mail devant le site.
  - **Pages** (optionnel) : peut héberger l’UI à la place de GitHub Pages.
  - Workers ne conviennent pas au moteur radio (pas de Chromium/ffmpeg).

Le plus simple : **tout sur un seul domaine**, via le tunnel (UI + API + flux),
et Cloudflare Access devant.

## En local (déjà testé)

```bash
cd radio-web
cp .env.example .env      # mets AUTH_TOKEN et LLM_API_KEY
node --env-file=.env server.mjs
# → http://127.0.0.1:3140/
```

Mode sans LLM pour tester le câblage : `MOCK_LLM=1` (renvoie le code courant).

## Mettre en ligne

1. **Clé API** : créer une clé (DeepSeek, OpenAI, OpenRouter…) et la mettre
   dans `.env` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`).
2. **Jeton** : `openssl rand -hex 24` → `AUTH_TOKEN` (l’UI le demande une fois).
3. **Services** : installer `deploy/radio-web.service` et
   `deploy/radio-host.service` (adapter user/chemins), `systemctl enable --now`.
4. **Tunnel** : `cloudflared tunnel login`, `tunnel create radio`,
   `tunnel route dns radio radio.example.com`, config
   `deploy/cloudflared.example.yml`, `systemctl enable --now cloudflared`.
5. **Access** (fortement conseillé) : Zero Trust → Access → Application →
   `radio.example.com`, policy « e-mail = le tien ».
6. Ouvrir `https://radio.example.com`, saisir le jeton une fois, écouter.

## Variables d’environnement

| Variable | Rôle |
|---|---|
| `PORT` | port local (3140) |
| `RADIO_URL` | URL du moteur (`http://127.0.0.1:3123`) |
| `AUTH_TOKEN` | jeton partagé protégeant `/api/prompt`, `/api/restart` |
| `ALLOWED_ORIGIN` | origine CORS si l’UI est hébergée ailleurs (Pages) |
| `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY` | API compatible OpenAI |
| `MOCK_LLM=1` | test sans clé |

## API

| Route | Rôle |
|---|---|
| `GET /api/status` | état de la radio |
| `GET /api/code` | code Strudel à l’antenne |
| `POST /api/prompt` | `{"prompt":"…"}` → LLM → mise à jour à chaud (auth) |
| `POST /api/restart` | redémarre le moteur radio (auth) |
| `GET /stream.mp3` | flux MP3 relayé |

## Limites et sécurité

- La machine doit tourner **24/7** (moteur Chromium + ffmpeg ≈ 300 Mo RAM).
- Le code généré est évalué dans la page Strudel : garder l’accès privé
  (jeton + Access), ne pas exposer l’API sans protection.
- Coûts : tunnel/Access gratuits ; LLM à l’usage ; bande passante du flux
  (~1,4 Go/jour à 192 kbps) relayée par Cloudflare.
- Le prompt peut être « injection » : c’est le principe même du produit
  (piloter la musique), d’où l’importance de l’auth.
