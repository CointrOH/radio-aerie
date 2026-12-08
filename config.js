// Configuration du site GitHub Pages.
// L'URL du tunnel est publiée par la machine qui diffuse la radio.
window.RADIO = {
  // API GitHub : pas de cache, toujours à jour (JSON avec contenu base64)
  endpointUrl: "https://api.github.com/repos/CointrOH/radio-aerie/contents/data/endpoint.json?ref=main",
  // Repli : fichier statique (mis à jour à chaque build Pages)
  endpointFallback: "data/endpoint.json",
  pollMs: 8000,
};
