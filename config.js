// Configuration du site public (GitHub Pages).
window.RADIO = {
  // Code Strudel courant (API GitHub : pas de cache ; secours : raw)
  codeApiUrl: "https://api.github.com/repos/CointrOH/radio-aerie/contents/data/live.js?ref=main",
  codeRawUrl: "https://raw.githubusercontent.com/CointrOH/radio-aerie/main/data/live.js",
  // Fréquence de recherche d'une nouvelle version (respecte le quota GitHub)
  pollMs: 90000,
};
