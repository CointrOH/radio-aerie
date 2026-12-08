# Radio AERIE — site public

Une seule page, pour écouter en direct : **`index.html`**.

## Comment ça marche (sans serveur, sans tunnel)

1. Le morceau est un fichier Strudel : [`data/live.js`](data/live.js).
2. La page charge **Strudel** (depuis le CDN) et **rejoue le morceau dans le navigateur** du visiteur.
3. Quand `data/live.js` change (push depuis la machine de contrôle), la page
   détecte la nouvelle version (toutes les 90 s, ou bouton « actualiser ») et
   remplace le morceau **à chaud**, sans couper le son.

Aucun backend, aucun tunnel, aucune clé API : GitHub Pages et le CDN suffisent.
Le contrôle du morceau se fait côté auteur (édition de `data/live.js` + push).

## Écouter

👉 https://cointroh.github.io/radio-aerie/

- cliquer sur ▶ (le navigateur exige un clic pour autoriser le son) ;
- le morceau tourne en boucle, et se met à jour quand le code change ;
- un visualiseur (oscilloscope + spectre) s'anime en bas de page ;
- le code n'est jamais affiché.

## Ajouter un sample

Les samples sont dans `assets/` (servis par le CDN jsDelivr) et déclarés dans
le bloc `samples({...})` de `data/live.js`.

## Crédits audio

- Chants d'oiseaux : Wikimedia Commons, domaine public.
- Aboiements de chien : Wikimedia Commons, **Amada44**, **CC BY-SA 3.0**.

## Notes

- Chaque visiteur génère le son localement : pas de flux partagé, mais le même
  morceau et les mêmes changements pour tout le monde.
- Limite GitHub (API non authentifiée) : la page interroge GitHub au maximum
  toutes les 90 s ; un changement peut mettre jusqu'à ~1-2 min à apparaître.
