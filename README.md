# Radio AERIE — site public (GitHub Pages)

Deux interfaces statiques pour la radio Strudel en direct :

- **`index.html`** — **interface utilisateur publique** : n’importe qui ouvre la
  page et écoute, sans compte. Le son vient du flux MP3 de la radio (URL publiée
  automatiquement par la machine qui diffuse).
- **`admin.html`** — **interface admin** : on écrit un prompt, une IA réécrit le
  morceau, il passe à l’antenne. **Connexion GitHub obligatoire (SSO)** : seuls
  les comptes listés dans `ADMIN_GITHUB_USERS` peuvent entrer. Aucune clé IA
  dans ce dépôt.

## Comment ça marche

1. La machine qui héberge la radio lance :
   - `radio/host.mjs` (Chromium headless + Strudel + ffmpeg) ;
   - `radio-web/server.mjs` (API + proxy + prompt LLM) ;
   - un tunnel Cloudflare (`cloudflared tunnel --url http://127.0.0.1:3140`)
     qui donne une URL publique `https://….trycloudflare.com` (sans domaine).
2. Cette URL est écrite dans `data/endpoint.json` et poussée sur ce dépôt.
3. `index.html` et `admin.html` lisent `data/endpoint.json` (via
   raw.githubusercontent.com, mis à jour instantanément) et parlent à l’API.

```
https://cointroh.github.io/radio-aerie/          → écoute (public)
https://cointroh.github.io/radio-aerie/admin.html → admin (prompt, jeton)
        │ data/endpoint.json (URL du tunnel)
        ▼
https://xxx.trycloudflare.com  → radio-web → radio → Strudel
```

Le backend complet (moteur + API + script de tunnel) est dans
[`backend/`](backend/) : c'est lui qu'on installe sur la machine qui diffuse.

## Mise en ligne (côté machine qui diffuse)

```bash
cd radio-web
cp .env.example .env      # AUTH_TOKEN, LLM_API_KEY
node --env-file=.env server.mjs
./bin/cloudflared tunnel --url http://127.0.0.1:3140
# copier l’URL trycloudflare dans radio-pages/data/endpoint.json
cd ../radio-pages && git add -A && git commit -m "endpoint" && git push
```

Le script `radio-web/publish-endpoint.mjs` automatise tunnel + commit.

## Sécurité

- Le jeton admin reste dans le navigateur ; la clé IA reste sur le serveur.
- Le flux et l’état sont publics (nécessaire pour écouter sans compte) ;
  seul `POST /api/prompt` exige le jeton.
- Un tunnel rapide Cloudflare n’a pas de garantie de disponibilité : pour un
  usage sérieux, prévoir un tunnel nommé (nécessite un domaine) ou une IP fixe.


## Crédits audio

- Chants d'oiseaux : Wikimedia Commons, domaine public (« Bird singing », « Birds singing in garden »).
- Aboiements de chien : Wikimedia Commons, **Amada44**, licence **CC BY-SA 3.0**
  (« Barking of a dog », « Barking of a dog 2 »).
- Samples hébergés dans `assets/` et servis par le CDN jsDelivr.
