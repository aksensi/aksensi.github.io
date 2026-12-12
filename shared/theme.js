const toggle = document.querySelector(".theme-toggle");
function sync() {
  const dark = document.documentElement.dataset.theme === "dark";
  toggle?.setAttribute(
    "aria-label",
    `Switch to ${dark ? "light" : "dark"} theme`,
  );
  document
    .querySelector("meta[name=theme-color]")
    ?.setAttribute("content", dark ? "#101714" : "#f4f6f1");
}
sync();
toggle?.addEventListener("click", () => {
  document.documentElement.dataset.theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("ak-theme", document.documentElement.dataset.theme);
  } catch {}
  sync();
});

const palette = document.querySelector(".palette-select");
if (palette) {
  palette.value = document.documentElement.dataset.palette || "green";
  palette.addEventListener("change", () => {
    document.documentElement.dataset.palette = palette.value;
    try {
      localStorage.setItem("ak-palette", palette.value);
    } catch {}
  });
}
