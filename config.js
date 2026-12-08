// Configuration du site GitHub Pages.
// L'URL du tunnel est publiée par la machine qui diffuse la radio.
window.RADIO = {
  // Fichier statique du dépôt (mis à jour à chaque build Pages), sans cache
  endpointUrl: "data/endpoint.json",
  // Secours : API GitHub (pas de cache, mais quota 60 req/h/IP)
  endpointFallback: "https://api.github.com/repos/CointrOH/radio-aerie/contents/data/endpoint.json?ref=main",
  pollMs: 8000,
};
