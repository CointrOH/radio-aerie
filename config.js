// Configuration du site GitHub Pages.
// endpoint.json est publié par la machine qui fait tourner la radio (tunnel).
window.RADIO = {
  // URL brute du fichier endpoint (mise à jour instantanément à chaque commit)
  endpointUrl: "https://raw.githubusercontent.com/CointrOH/radio-aerie/main/data/endpoint.json",
  // Repli local
  endpointFallback: "data/endpoint.json",
  pollMs: 8000,
};
