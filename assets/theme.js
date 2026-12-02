/* Skybirds theme switcher.
   Order of precedence: ?theme=slug  >  localStorage  >  data-theme in the HTML  >  carbon.
   The sales pages never show a control; the choice is made on internal/designs.html. */
(() => {
  const KEY = "skybirds-theme";
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("theme");
  let stored = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch (error) {
    stored = null;
  }
  const root = document.documentElement;
  const theme = fromQuery || stored || root.getAttribute("data-theme") || "carbon";
  root.setAttribute("data-theme", theme);
  window.skybirdsTheme = {
    current: () => theme,
    set: (slug) => {
      try {
        localStorage.setItem(KEY, slug);
      } catch (error) {
        /* private mode: the query string still carries the choice */
      }
      window.location.search = `?theme=${encodeURIComponent(slug)}`;
    },
  };
})();
