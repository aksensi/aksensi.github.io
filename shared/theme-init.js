try {
  const theme = localStorage.getItem("ak-theme");
  document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
  const palette = localStorage.getItem("ak-palette");
  document.documentElement.dataset.palette = [
    "gray",
    "red",
    "blue",
    "purple",
    "orange",
  ].includes(palette)
    ? palette
    : "green";
} catch {}
