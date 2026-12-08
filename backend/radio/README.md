# Radio Strudel

Un flux musical **continu** généré en direct par Strudel dans un Chromium
headless, encodé en MP3 et servi en HTTP. Le morceau peut être modifié **à
chaud** : Strudel remplace les patterns au cycle suivant, sans couper le flux.

## Lancer

```bash
cd radio
npm install
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" npx playwright install chromium
PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers" node host.mjs --port 3123 --code live.js
```

Puis ouvrir <http://127.0.0.1:3123/> (page lecteur) ou le flux
<http://127.0.0.1:3123/stream.mp3> (navigateur, VLC, enceinte).

En général on ne lance pas ce script à la main : le plugin DSH
`strudel-radio` (dossier `dsh-plugins/strudel-radio`) démarre l'hôte tout seul
et expose les outils `radio_status`, `radio_update`, `radio_restart`.

## Modifier le morceau en live

- **Par fichier** : éditer `radio/live.js` — l'hôte le surveille (toutes les
  600 ms) et pousse la nouvelle version automatiquement.
- **Par API** : `POST http://127.0.0.1:3123/control` avec
  `{"action":"update","code":"..."}` ou `{"file":"live.js"}`.

Le code envoyé doit être **complet et autonome** (comme un lien de partage
Strudel). Les erreurs éventuelles sont renvoyées et le morceau précédent reste
en place.

## API

| Route | Rôle |
|---|---|
| `GET /` | page lecteur HTML |
| `GET /stream.mp3` | flux MP3 continu (192 kbps, 44,1 kHz) |
| `GET /status` | état JSON : uptime, auditeurs, hash du code, erreurs |
| `GET /code` | code actuellement à l'antenne |
| `POST /control` | `{"action":"update","code"|"file"}` ou `{"action":"restart"}` |

## Architecture

Chromium headless charge `strudel.cc`, on intercepte `AudioNode.connect` pour
brancher la sortie sur un `MediaStreamDestination`, un `MediaRecorder` envoie
des morceaux WebM/Opus à ffmpeg (via stdin), et le MP3 produit alimente un
tampon circulaire de 512 Ko distribué aux auditeurs HTTP.

Le fichier `live.js` actuel est « AERIE — RnB nocturne » à **92 BPM** :
Rhodes (`gm_epiano1`), nappes chaudes, sub, batterie douce et **chants
d'oiseaux** en fond. Le fichier `live-2step.js` garde la version 2-step rapide
(150-176 BPM, clavecin) : il suffit de le copier sur `live.js` pour la remettre
à l'antenne.

Samples d'oiseaux (domaine public, Wikimedia Commons) :
- « Bird singing » ;
- « Birds singing in garden ».


