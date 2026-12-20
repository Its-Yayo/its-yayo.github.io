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
    if (day <= 30) return day + "d";
    const d = new Date(iso);
    const M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return M[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear();
  };
  const refresh = () => document.querySelectorAll("[data-rel-time]").forEach((el) => {
    const v = rel(el.getAttribute("data-rel-time"));
    if (v) el.textContent = v;
  });
  refresh();
  setInterval(refresh, 60000);
  document.addEventListener("ym:times", refresh);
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


/* Note images lightbox: whole photo, X top right, arrows/swipe/Esc. */
(() => {
  let box = null, img = null, count = null, prev = null, next = null;
  let images = [], at = 0, touchX = null;
  const show = () => {
    img.src = images[at];
    count.textContent = images.length > 1 ? `${at + 1} / ${images.length}` : "";
    prev.hidden = next.hidden = images.length < 2;
  };
  const close = () => { if (box) box.hidden = true; document.body.style.overflow = ""; };
  const step = (d) => { at = (at + d + images.length) % images.length; show(); };
  const ensure = () => {
    if (box) return;
    box = document.createElement("div");
    box.className = "note-lightbox"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Image preview");
    box.innerHTML = `<button class="note-lightbox-close" type="button" aria-label="Close">&times;</button><button class="note-lightbox-prev" type="button" aria-label="Previous image">&lsaquo;</button><img alt=""><button class="note-lightbox-next" type="button" aria-label="Next image">&rsaquo;</button><span class="note-lightbox-count"></span>`;
    document.body.appendChild(box);
    img = box.querySelector("img"); count = box.querySelector(".note-lightbox-count");
    prev = box.querySelector(".note-lightbox-prev"); next = box.querySelector(".note-lightbox-next");
    box.querySelector(".note-lightbox-close").addEventListener("click", close);
    prev.addEventListener("click", (e) => { e.stopPropagation(); step(-1); });
    next.addEventListener("click", (e) => { e.stopPropagation(); step(1); });
    box.addEventListener("click", (e) => { if (e.target === box) close(); });
    box.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (e) => {
      if (touchX === null || images.length < 2) return;
      const dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 42) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  };
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-note-image]");
    if (!btn) return;
    event.preventDefault();
    const media = btn.closest("[data-note-media]");
    images = [...media.querySelectorAll("[data-note-image]")].map((b) => b.getAttribute("data-full"));
    at = Number(btn.getAttribute("data-note-image")) || 0;
    ensure(); show(); box.hidden = false; document.body.style.overflow = "hidden";
    box.querySelector(".note-lightbox-close").focus();
  });
  document.addEventListener("keydown", (e) => {
    if (!box || box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft" && images.length > 1) step(-1);
    else if (e.key === "ArrowRight" && images.length > 1) step(1);
  });
})();

/* Listing search: one calm component, each listing searches only itself. */
(() => {
  const form = document.querySelector("[data-search]");
  if (!form) return;
  const kind = form.getAttribute("data-search");
  const input = form.querySelector("input");
  const clear = form.querySelector(".calm-search-clear");
  const listing = document.querySelector("[data-listing]");
  const results = document.querySelector("[data-search-results]");
  const tag = document.querySelector(`[data-search-index="${kind}"]`);
  let items = [];
  try { items = JSON.parse(tag.textContent); } catch (e) {}
  const norm = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const revealClamps = (root) => root.querySelectorAll(".note-clamp").forEach((el) => {
    const more = el.parentElement.querySelector(".note-read-more");
    if (more && el.scrollHeight > el.clientHeight + 2) more.hidden = false;
  });
  const run = (q, push) => {
    q = (q || "").trim();
    clear.hidden = !q;
    if (!q) {
      results.hidden = true; results.innerHTML = "";
      if (listing) listing.hidden = false;
      if (push) history.pushState(null, "", location.pathname);
      return;
    }
    const terms = norm(q).split(/\s+/).filter(Boolean);
    const hits = items.filter((it) => terms.every((t) => norm(it.q).includes(t)));
    results.innerHTML = hits.length
      ? hits.map((it) => it.h).join("\n")
      : `<p class="search-empty">Nothing found.</p>`;
    results.hidden = false;
    if (listing) listing.hidden = true;
    revealClamps(results);
    document.dispatchEvent(new CustomEvent("ym:times"));
    if (push) history.pushState(null, "", location.pathname + "?q=" + encodeURIComponent(q));
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value, true); });
  let timer = 0;
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => run(input.value, false), 180); });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") { input.value = ""; run("", true); } });
  clear.addEventListener("click", () => { input.value = ""; run("", true); input.focus(); });
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) { input.value = initial; run(initial, false); }
  revealClamps(document);
})();

(() => {
  const _r = document.querySelector("main");
  if (!_r || !window.MutationObserver) return;
  let _done = false;
  const _skip = (n) => {
    const e = n.nodeType === 1 ? n : n.parentElement;
    return !e || e.closest(".unix-term,[data-search-results],.calm-search,.note-share-label,[data-rel-time],.note-read-more,button,.sheet-veil,.note-lightbox,script,style");
  };
  const _veil = () => {
    if (_done) return; _done = true;
    const v = document.createElement("div");
    v.className = "sheet-veil"; v.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 42; i++) {
      const sp = document.createElement("span");
      sp.textContent = "inspector-modified \u00b7 not written by Yayo";
      v.appendChild(sp);
    }
    document.body.appendChild(v);
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (_skip(m.target)) continue;
      if (m.type === "characterData") { _veil(); return; }
      const nodes = [...m.addedNodes, ...m.removedNodes];
      if (nodes.some((n) => !_skip(n) && (n.nodeType === 3 ? n.textContent.trim() : n.nodeType === 1 && !/^(IMG|FIGURE|BR)$/.test(n.tagName) && n.textContent.trim()))) { _veil(); return; }
    }
  }).observe(_r, { subtree: true, childList: true, characterData: true });
})();
