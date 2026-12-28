"use strict";
/* Light / dark switch. Loaded in the <head> so the page never flashes the wrong mode.
   Order of preference: ?theme= in the address, the visitor's last choice, the device setting. */
(() => {
  const KEY = "pfas-theme", root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  const asked = new URLSearchParams(location.search).get("theme");
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const apply = mode => {
    root.dataset.theme = mode;
    document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  };
  apply([asked, saved, system].find(m => m === "light" || m === "dark"));
  document.addEventListener("DOMContentLoaded", () => apply(root.dataset.theme));
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-mode]");
    if (!b) return;
    apply(b.dataset.mode);
    try { localStorage.setItem(KEY, b.dataset.mode); } catch {}
  });
})();
