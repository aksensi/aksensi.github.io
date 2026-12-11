try {
  document.documentElement.dataset.theme =
    localStorage.getItem("ak-theme") || "dark";
} catch {}
