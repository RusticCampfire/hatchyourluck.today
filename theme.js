(() => {
  const root = document.documentElement;
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let choice;
  let toggle;

  try {
    const saved = localStorage.getItem("hatch-theme");
    if (saved === "light" || saved === "dark") choice = saved;
  } catch {}

  function applyTheme() {
    const theme = choice ?? (systemTheme.matches ? "dark" : "light");
    const dark = theme === "dark";
    const changed = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    themeColor.content = dark ? "#082d34" : "#f5dec0";
    if (toggle) {
      const label = dark ? "Switch to light theme" : "Switch to dark theme";
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
    }
    if (changed) document.dispatchEvent(new Event("hatchthemechange"));
  }

  applyTheme();
  systemTheme.addEventListener("change", applyTheme);

  document.addEventListener("DOMContentLoaded", () => {
    toggle = document.querySelector("#theme-toggle");
    toggle.addEventListener("click", () => {
      choice = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme();
      try { localStorage.setItem("hatch-theme", choice); } catch {}
    });
    applyTheme();
    toggle.hidden = false;
  }, {once: true});
})();
