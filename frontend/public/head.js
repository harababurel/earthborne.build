const DEFAULT_THEME = "light";

function init() {
  window.plausible =
    window.plausible ||
    function () {
      window.plausible.q = window.plausible.q || [];
      window.plausible.q.push(arguments);
    };
  window.plausible.init =
    window.plausible.init ||
    function (i) {
      window.plausible.o = i || {};
    };

  const prefersDarkMode = window.matchMedia("(prefers-color-scheme: dark)");
  const theme = getColorThemePreference();

  if (theme === "system") {
    document.documentElement.dataset.theme = prefersDarkMode ? "dark" : "light";
  } else {
    document.documentElement.dataset.theme = theme;
  }

  // see: https://vite.dev/guide/build.html#load-error-handling
  window.addEventListener("vite:preloadError", () => {
    retryFailedDynamicImport();
  });
}

function getColorThemePreference() {
  const pref = localStorage.getItem("color-scheme-preference");
  if (pref && ["dark", "light", "system"].includes(pref)) return pref;
  return DEFAULT_THEME;
}

function retryFailedDynamicImport() {
  try {
    const now = Date.now();
    const lastRetry = Number(
      sessionStorage.getItem("retry_failed_dynamic_import") || 0,
    );
    if (now - lastRetry > 10000) {
      sessionStorage.setItem("retry_failed_dynamic_import", String(now));
      window.location.reload();
    }
  } catch {
    // Skip reload when sessionStorage is unavailable to avoid reload loops.
  }
}

init();
