const themeToggle = document.querySelector(".theme-toggle");
if (themeToggle) {
  const syncThemeLabel = () => {
    themeToggle.setAttribute(
      "aria-label",
      document.documentElement.getAttribute("data-theme") === "light"
        ? "Switch to dark mode"
        : "Switch to light mode",
    );
  };
  syncThemeLabel();
  themeToggle.addEventListener("click", () => {
    const next =
      document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch (e) {}
    syncThemeLabel();
  });
}

document.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-copy]");
  if (!btn) return;
  const text = btn.getAttribute("data-copy");
  const done = () => {
    const old = btn.textContent;
    btn.textContent = "Copied";
    setTimeout(() => {
      btn.textContent = old;
    }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, done);
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {
    }
    document.body.removeChild(ta);
    done();
  }
});

document.querySelectorAll("figure img").forEach((img) => {
  const hide = () => img.closest("figure")?.remove();
  if (img.complete && img.naturalWidth === 0) hide();
  else img.addEventListener("error", hide);
});
