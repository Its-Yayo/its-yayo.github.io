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
    const label = btn.querySelector(".note-share-label");
    if (label) {
      label.textContent = "Copied";
      setTimeout(() => { label.textContent = ""; }, 1500);
      return;
    }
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


/* Notes: whole card opens the individual note (share button excluded),
   and relative times stay fresh after the static build. */
document.addEventListener("click", (event) => {
  const card = event.target.closest("[data-note-href]");
  if (!card) return;
  if (event.target.closest("button, a")) return;
  if (window.getSelection && String(window.getSelection())) return;
  window.location.href = card.getAttribute("data-note-href");
});
(() => {
  const rel = (iso) => {
    const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (!Number.isFinite(sec)) return null;
    if (sec < 60) return "now";
    const min = Math.floor(sec / 60);
    if (min < 60) return min + "m";
    const hr = Math.floor(min / 60);
    if (hr < 24) return hr + "h";
    const day = Math.floor(hr / 24);
    if (day < 7) return day + "d";
    const wk = Math.floor(day / 7);
    if (wk < 5) return wk + "w";
    const mo = Math.floor(day / 30);
    if (mo < 12) return mo + "mo";
    return Math.floor(day / 365) + "y";
  };
  const refresh = () => document.querySelectorAll("[data-rel-time]").forEach((el) => {
    const v = rel(el.getAttribute("data-rel-time"));
    if (v) el.textContent = v;
  });
  refresh();
  setInterval(refresh, 60000);
})();

/* Star field outside the sheet: realistic tiny points, crisp at any
   resolution. The canvas backing store matches the device pixels of the
   viewport (a 4K screen gets a 4K canvas, retina gets its full pixel
   ratio), and every star is a hard-edged point with no blur or halo, so
   nothing looks like a JPG. Positions come from a fixed seed, so the same
   sky appears on every page, and switching theme only flips the point
   colour: white-cream in dark mode, ink in light mode, same dots. */
(() => {
  const canvas = document.createElement("canvas");
  canvas.className = "starfield";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  /* Deterministic field: same positions on every page and theme. */
  let seed = 20261218;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const COUNT = 320;
  const stars = [];
  for (let i = 0; i < COUNT; i++) {
    const roll = rand();
    /* Mostly distant pinpoints, a few nearer ones. Radius in CSS pixels;
       scaled by the pixel ratio when drawn, so cores stay razor sharp. */
    const radius = roll < 0.72 ? 0.55 + rand() * 0.35
      : roll < 0.94 ? 0.9 + rand() * 0.35
      : 1.25 + rand() * 0.4;
    stars.push({
      x: rand(),
      y: rand(),
      radius,
      /* Peak brightness: faint for distant, clear for the few bright. */
      peak: roll < 0.72 ? 0.35 + rand() * 0.3
        : roll < 0.94 ? 0.6 + rand() * 0.3
        : 0.85 + rand() * 0.15,
      /* Slight warm/cool tint variation, like real stars. */
      tint: rand(),
      /* Calm but clearly alive: each star breathes on its own period. */
      period: 3000 + rand() * 4000,
      phase: rand() * Math.PI * 2,
      depth: 0.45 + rand() * 0.35,
    });
  }

  let width = 0;
  let height = 0;
  let ratio = 1;
  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 3);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
  };

  const draw = (now) => {
    const light = document.documentElement.getAttribute("data-theme") === "light";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      const wave = 0.5 + 0.5 * Math.sin((now / star.period) * Math.PI * 2 + star.phase);
      const twinkle = 1 - star.depth + star.depth * wave;
      /* Ink on cream reads far weaker than white on dark at the same
         values, so light mode gets near-full ink (floor 0.55, typical
         0.75-1.0) and a 1.45x point radius, since ink dots read thinner
         than cream dots at equal size: same dots, same positions,
         same twinkle, visibility on par with dark mode. */
      const alpha = light
        ? Math.min(1, 0.55 + 0.45 * Math.sqrt(star.peak * twinkle))
        : star.peak * twinkle;
      const radius = light ? star.radius * 1.45 : star.radius;
      if (light) {
        ctx.fillStyle = `rgba(33,30,26,${alpha.toFixed(3)})`;
      } else if (star.tint < 0.6) {
        ctx.fillStyle = `rgba(250,244,232,${alpha.toFixed(3)})`;
      } else if (star.tint < 0.85) {
        ctx.fillStyle = `rgba(238,240,246,${alpha.toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(245,232,214,${alpha.toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.arc(star.x * width * ratio, star.y * height * ratio, radius * ratio, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  let last = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return; /* ~30fps is plenty for a calm sky */
    last = now;
    draw(now);
  };
  const start = () => {
    cancelAnimationFrame(raf);
    if (reduced.matches) draw(0);
    else raf = requestAnimationFrame(frame);
  };

  resize();
  start();
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resize(); if (reduced.matches) draw(0); }, 120);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else start();
  });
  if (reduced.addEventListener) reduced.addEventListener("change", start);
})();
