(() => {
  const storageKey = "skillcheck-site-theme";
  const choices = ["system", "light", "dark"];
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let preference = "system";
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (choices.includes(saved)) preference = saved;
  } catch {
    // The theme still works for this page when storage is disabled.
  }
  function apply() {
    document.documentElement.dataset.theme =
      preference === "system" ? (media.matches ? "dark" : "light") : preference;
  }
  apply();
  media.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    const select = document.querySelector("#site-theme");
    if (!select) return;
    select.value = preference;
    select.addEventListener("change", () => {
      if (!choices.includes(select.value)) return;
      preference = select.value;
      apply();
      try {
        window.localStorage.setItem(storageKey, preference);
      } catch {
        // Keep the live selection if it could not be saved.
      }
    });
  });
})();
