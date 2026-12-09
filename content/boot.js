/* Flex+ boot: runs at document_start. Hides the page for a moment so the old UI never flashes,
   then either hands over to app.js (enabled) or reveals the untouched portal (disabled). */
(() => {
  const root = document.documentElement;
  root.classList.add("fx-boot");
  // Safety net: never leave the page hidden, even if something below fails.
  setTimeout(() => root.classList.remove("fx-boot"), 2500);

  const resolveTheme = (t) => (t === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t);

  try {
    chrome.storage.local.get({ enabled: true, theme: "dark" }, (s) => {
      if (!s || !s.enabled) { root.classList.remove("fx-boot"); return; }
      root.classList.add("fx");
      root.dataset.fxTheme = resolveTheme(s.theme);
    });
  } catch (e) {
    root.classList.remove("fx-boot");
  }
})();
