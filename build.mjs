
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import hljs from "highlight.js";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const SITE_URL = 'https://its-yayo.github.io';


function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const ROMAN = [
  ["M", 1000], ["CM", 900], ["D", 500], ["CD", 400],
  ["C", 100], ["XC", 90], ["L", 50], ["XL", 40],
  ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1],
];
function roman(n) {
  let out = "";
  for (const [sym, val] of ROMAN) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December",
];
function fmtDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function parseFrontmatter(text) {
  const m = text.match(/^---\n(.*?)\n---\n(.*)$/s);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
    meta[key] = val;
  }
  return { meta, body: m[2] };
}

function parseTags(val) {
  if (!val) return [];
  const inner = val.trim().replace(/^\[/, "").replace(/\]$/, "");
  return inner.split(",").map((t) => t.trim()).filter(Boolean);
}

function stripTags(html) {
  return html.replace(/<[^>]*>/g, "");
}


function loadArticles() {
  const dir = path.join(ROOT, "articles");
  const posts = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith(".md") || file.startsWith("_")) continue;
    const { meta, body } = parseFrontmatter(
      fs.readFileSync(path.join(dir, file), "utf-8"),
    );
    const slug = file.replace(/\.md$/, "");
    if (!["personal", "academic"].includes(meta.category)) {
      console.warn(
        `warning: articles/${file} has no valid category (personal|academic); ` +
          "it will not appear in Personal Blog or Academic Blog",
      );
    }
    posts.push({
      slug,
      title: meta.title || slug,
      date: meta.date || "1970-01-01",
      tags: parseTags(meta.tags),
      category: ["personal","academic"].includes(meta.category) ? meta.category : null,
      body,
    });
  }
  posts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  posts.forEach((p, i) => {
    p.chapter = i + 1;
    p.roman = roman(i + 1);
  });
  return posts;
}

function renderArticle(md) {
  let html = marked.parse(md, { gfm: true, breaks: false });
  html = html.replace(/<h([23])>(.*?)<\/h\1>/g, (m, level, inner) => {
    const id = slugify(stripTags(inner));
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  html = html.replace(
    /<p>(<img[^>]*>)<\/p>/g,
    (m, img) => {
      const alt = (img.match(/alt="([^"]*)"/) || ["", ""])[1];
      const fig = alt
        ? `<figure>${img}<figcaption>${escapeHtml(alt)}</figcaption></figure>`
        : `<figure>${img}</figure>`;
      return fig;
    },
  );
  html = html.replace(/<img /g, '<img loading="lazy" decoding="async" ');
  return highlightCodeBlocks(html);
}

function renderProse(md) {
  let html = marked.parse(md, { gfm: true, breaks: false });
  html = html.replace(/<h([23])>(.*?)<\/h\1>/g, (m, level, inner) => {
    const id = slugify(stripTags(inner));
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return highlightCodeBlocks(html);
}

const LANG_ALIAS = { asyncio: "python", js: "javascript" };
const AUTO_LANGS = ["python", "bash", "javascript", "c", "sql", "xml"];

function highlightBlock(codeHtml, lang) {
  const raw = codeHtml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");
  if (lang === "exit") return null;
  try {
    const name = LANG_ALIAS[lang] || lang;
    if (lang && hljs.getLanguage(name)) {
      return hljs.highlight(raw, { language: name }).value;
    }
    return hljs.highlightAuto(raw, AUTO_LANGS).value;
  } catch {
    return null;
  }
}

function highlightCodeBlocks(html) {
  html = html.replace(
    /<pre><code class="language-([^"]*)">([\s\S]*?)<\/code><\/pre>/g,
    (m, lang, code) => {
      const out = highlightBlock(code, lang);
      if (out === null) return m;
      return `<pre><code class="hljs language-${lang}">${out}</code></pre>`;
    },
  );
  html = html.replace(
    /<pre><code>([\s\S]*?)<\/code><\/pre>/g,
    (m, code) => {
      const out = highlightBlock(code, "");
      if (out === null) return m;
      return `<pre><code class="hljs">${out}</code></pre>`;
    },
  );
  return html;
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf-8"));
}


const NAV = [
  ["About", "/about/"],
  ["Writings", "/notes/"],
  ["Publications", "/publications/"],
  ["Projects", "/projects/"],
  ["Donate", "/donate/"],
  ["Contact", "/contact/"],
];

function nav(current) {
  return `<nav class="nav" aria-label="Contents">
    ${NAV.map(
      ([label, href]) =>
        `<a href="${href}"${href === current ? ' aria-current="page"' : ""}>${label}</a>`,
    ).join("\n    ")}
  </nav>`;
}

function layout({ title, description, current, body, isHome = false, back = null, og = null }) {
  const fullTitle = isHome ? "Yayo's Mind" : `${title} · Yayo's Mind`;
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="icon" href="/favicon.ico?v=6" sizes="any">
<link rel="icon" href="/favicon-32x32.png?v=6" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=6">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="Yayo's Mind" href="/feed.xml">${og ? `
<link rel="alternate" type="application/rss+xml" title="Yayo's Mind — Notes" href="/notes/feed.xml">
<meta property="og:type" content="${escapeHtml(og.type || "article")}">
<meta property="og:title" content="${escapeHtml(og.title)}">
<meta property="og:description" content="${escapeHtml(og.description)}">
<meta property="og:url" content="${escapeHtml(og.url)}">
<meta property="og:image" content="${SITE_URL}/images/pfp.jpg">
<meta name="twitter:card" content="summary">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&family=Cascadia+Code:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=final9">
<script>try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
</head>
<body>
<button class="theme-toggle" type="button" aria-label="Switch to light mode"><svg class="icon-sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg><svg class="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg></button>
<div class="grain" aria-hidden="true"></div>
<div class="sheet">
${isHome ? `<header class="masthead">
<a href="/" aria-label="Yayo's Mind"><img class="pfp" src="/images/pfp.jpg?v=6" alt="Yayo" width="72" height="72"></a>
${nav(current)}
</header>` : `<p class="go-back-wrap"><a class="go-back" href="${back || "/"}">&lt; Go back</a></p>`}
<main>
${body}
</main>
<footer class="colophon">
<p>&copy; ${year} Yayo</p>
</footer>
</div>
<script src="/site.js?v=final3" defer></script>
</body>
</html>
`;
}

function fleuron() {
  return `<p class="fleuron" aria-hidden="true">&#10086;</p>`;
}


function landingPage() {
  return layout({
    isHome: true,
    current: "/",
    description:
      "My longer articles about Linux, programming, science and the life around them.",
    body: `<div class="title-page">
<p class="wave-equation">i&#8463; &middot; &part;/&part;t &Psi; = &#293; &middot; &Psi;</p>
<h1 class="book-title">Yayo&rsquo;s Mind</h1>
${fleuron()}
<blockquote class="epigraph">
<p>&ldquo;You have to dictate your environment and do not let the environment dictate you&rdquo;</p>
</blockquote>
</div>`,
  });
}

function tagLinks(tags) {
  return tags
    .map((t) => `<a class="tag" href="/tags/${slugify(t)}/">${escapeHtml(t)}</a>`)
    .join(" ");
}


const PAGE_SIZE = 10;
function pageCount(n){ return Math.max(1, Math.ceil(n / PAGE_SIZE)); }
function paginationNav(page, total, base) {
  if (total <= PAGE_SIZE) return "";
  const pages = pageCount(total);
  const href = (p) => p === 1 ? base : `${base}${p}/`;
  const prev = page > 1 ? `<a class="page-btn" href="${href(page-1)}">&lt; previous</a>` : `<span></span>`;
  const next = page < pages ? `<a class="page-btn" href="${href(page+1)}">next &gt;</a>` : `<span></span>`;
  return `<nav class="pagination" aria-label="Pages">${prev}${next}</nav>`;
}
function searchBar(kind, items) {
  const json = JSON.stringify(items).replace(/</g, "\\u003c");
  return `<form class="calm-search" role="search" data-search="${kind}">
<input type="text" inputmode="search" name="q" placeholder="Search..." aria-label="Search" autocomplete="off">
<button class="calm-search-clear" type="button" aria-label="Clear search" hidden>&times;</button>
</form>
<div class="search-results" data-search-results hidden></div>
<script type="application/json" data-search-index="${kind}">${json}</script>`;
}
function noteDateWords(iso){
  const d=new Date(iso); const M=["january","february","march","april","may","june","july","august","september","october","november","december"];
  const S=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
  return `${M[d.getUTCMonth()]} ${S[d.getUTCMonth()]} ${d.getUTCDate()} ${d.getUTCFullYear()} ${iso.slice(0,10)}`;
}

function blogRows(posts) {
  return [...posts]
    .map(
      (p) => `<li class="contents-entry">
<a class="contents-title" href="/blog/${p.slug}/"><span class="chapter-no">${p.roman}</span><span class="contents-dots" aria-hidden="true"></span><span class="contents-date">${fmtDate(p.date)}</span><span class="contents-name">${escapeHtml(p.title)}</span></a>
<p class="contents-tags">${tagLinks(p.tags)}</p>
</li>`,
    )
    .join("\n");
}

function blogListPage(posts, category, page = 1) {
  const label = category === "personal" ? "Personal" : "Academic";
  const all = posts.filter((p) => p.category === category).reverse();
  const slice = all.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
  const index = all.map((p) => ({ q: `${p.title} ${p.tags.join(" ")}`, h: `<ol class="contents">${blogRows([p])}</ol>` }));
  const body = `<h1>Writings</h1>
${fleuron()}
${notesToggle(category)}
${searchBar(category, index)}
<div data-listing>
<ol class="contents">
${blogRows(slice)}
</ol>
${paginationNav(page, all.length, `/blog/${category}/`)}
</div>`;
  return layout({
    title: `${label} Blog`,
    current: "/notes/",
    back: "/",
    description: `My ${label.toLowerCase()} blog.`,
    body,
  });
}

/* Notes: short public notes, one card each, every note its own page.
   Data lives in content/notes.json: [{ id, text, date, quote?, images?, link? }] (max 8 images) where id
   is a short hash (see scripts/add-note.mjs) and date is ISO with
   timezone. A re-nota carries quote: { id, text, date }, a snapshot of
   the quoted note, preserved even if the original is deleted.
   Publishing is one command for the assistant; Yayo just sends the text. */
function loadNotes() {
  let notes = [];
  try {
    notes = readJson("content/notes.json");
  } catch {
    notes = [];
  }
  if (!Array.isArray(notes)) notes = [];
  return notes
    .filter((n) => n && /^[a-z0-9]{4,32}$/.test(n.id || "") && n.text && n.date)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function fmtShortDate(iso) {
  const d = new Date(iso);
  const M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${M[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}
function relTime(iso, now = Date.now()) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const sec = Math.max(0, Math.floor((now - then) / 1000));
  if (sec < 60) return "now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day <= 30) return `${day}d`;
  return fmtShortDate(iso);
}

function fmtDateTime(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function noteTextHtml(text, cardUrl = "") {
  let t = String(text).trim();
  if (cardUrl) t = t.replace(cardUrl, "").replace(/[ \t]+\n/g, "\n").trim();
  if (!t) return "";
  const linkify = (escaped) => escaped.replace(/https?:\/\/[^\s<>"')\]]+/g, (u) => {
    const clean = u.replace(/[.,;:!?]+$/, "");
    const tail = u.slice(clean.length);
    return `<a class="note-url" href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${tail}`;
  });
  return t
    .split(/\n{2,}/)
    .map((para) => `<p>${linkify(escapeHtml(para)).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

function noteLinkHtml(link) {
  if (!link || !/^https?:\/\//.test(link.url || "") || !link.title) return "";
  const hasImg = typeof link.image === "string" && /^\/images\/[a-z0-9._\/-]+$/i.test(link.image) && !link.image.includes("..");
  const domain = String(link.domain || "");
  const logo = domain.includes("spotify")
    ? `<img class="note-link-logo note-link-logo-dark" src="/images/spotify-logo-white.png?v=1" alt="" width="22" height="22"><img class="note-link-logo note-link-logo-light" src="/images/spotify-logo-black.png?v=1" alt="" width="22" height="22">`
    : (domain.includes("youtube") || domain === "youtu.be")
    ? `<svg class="note-link-logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="5" width="22" height="14" rx="3.5" fill="#FF0000"/><path d="m10 9.25 5 2.75-5 2.75Z" fill="#fff"/></svg>`
    : "";
  const site = link.siteName && link.siteName !== domain
    ? `${escapeHtml(link.siteName)} · ${escapeHtml(domain)}` : escapeHtml(domain);
  const desc = link.description ? `<span class="note-link-desc">${escapeHtml(link.description)}</span>` : "";
  const isSpotify = domain.includes("spotify");
  if (isSpotify) {
    const artist = link.description ? `<span class="note-link-artist">${escapeHtml(link.description)}</span>` : "";
    const cover = hasImg ? `<img class="note-link-cover" src="${escapeHtml(link.image)}" alt="" loading="lazy" width="112" height="112">` : "";
    return `<a class="note-link note-link-spotify" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(link.title)} on Spotify">
<span class="note-link-body"><span class="note-link-text"><span class="note-link-title note-link-title-below">${escapeHtml(link.title)}</span>${artist}<span class="note-link-site">${logo}<span>${site}</span></span></span>${cover}</span>
</a>`;
  }
  const media = hasImg
    ? `<span class="note-link-media"><img class="note-link-img" src="${escapeHtml(link.image)}" alt="" loading="lazy"><span class="note-link-overlay"><span class="note-link-title">${escapeHtml(link.title)}</span></span></span>`
    : `<span class="note-link-title note-link-title-plain">${escapeHtml(link.title)}</span>`;
  return `<a class="note-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(link.title)}">
${media}<span class="note-link-body"><span class="note-link-site">${logo}<span>${site}</span></span>${desc}</span>
</a>`;
}

const SHARE_ICON = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/></svg>`;

function noteQuoteHtml(quote) {
  if (!quote || !/^[a-z0-9]{4,32}$/.test(quote.id || "") || !quote.text || !quote.date) return "";
  return `<a class="note-quote" href="/notes/${quote.id}/" aria-label="Open the quoted note">
<img class="note-quote-avatar" src="/images/pfp.jpg?v=6" alt="" width="28" height="28">
<span class="note-quote-main">
<span class="note-quote-head"><span class="note-name">Yayo</span> <time class="note-quote-time" datetime="${escapeHtml(quote.date)}" data-rel-time="${escapeHtml(quote.date)}" title="${escapeHtml(fmtDateTime(quote.date))}">${relTime(quote.date)}</time></span>
<span class="note-quote-text">${escapeHtml(String(quote.text).trim()).replace(/\n/g, "<br>")}</span>
</span>
</a>`;
}


function noteImagesHtml(note) {
  const images = (Array.isArray(note.images) ? note.images : [])
    .filter((src) => typeof src === "string" && /^\/images\/[a-z0-9._\/-]+$/i.test(src) && !src.includes(".."))
    .slice(0, 8);
  if (!images.length) return "";
  const shown = Math.min(images.length, 4);
  const extra = images.length - shown;
  const buttons = images.map((src, i) => {
    const overlay = extra > 0 && i === 3 ? `<span class="note-media-more">+${extra}</span>` : "";
    return `<button class="note-media-btn${i >= 4 ? " note-media-hidden" : ""}" type="button" data-note-image="${i}" data-full="${escapeHtml(src)}" aria-label="Open image ${i + 1} of ${images.length}"><img src="${escapeHtml(src)}" alt="" loading="lazy">${overlay}</button>`;
  }).join("\n");
  return `<div class="note-media note-media-${shown}" data-note-media>\n${buttons}\n</div>`;
}

function noteCard(note, { individual = false } = {}) {
  const url = `${SITE_URL}/notes/${note.id}/`;
  const quote = noteQuoteHtml(note.quote);
  return `<article class="note${individual ? " note-individual" : ""}"${individual ? "" : ` data-note-href="/notes/${note.id}/"`}>
<img class="note-avatar" src="/images/pfp.jpg?v=6" alt="" width="44" height="44">
<div class="note-main">
<p class="note-head"><span class="note-name">Yayo</span> <a class="note-time" href="/notes/${note.id}/" title="${escapeHtml(fmtDateTime(note.date))}"><time datetime="${escapeHtml(note.date)}" data-rel-time="${escapeHtml(note.date)}">${relTime(note.date)}</time></a></p>
<div class="note-text${individual ? "" : " note-clamp"}">
${noteTextHtml(note.text, note.link?.url)}
</div>
${individual ? "" : `<p class="note-read-more" hidden><a href="/notes/${note.id}/">..... Read more</a></p>`}
${noteImagesHtml(note)}${noteLinkHtml(note.link)}${quote ? `${quote}\n` : ""}<p class="note-actions"><button class="note-share" type="button" data-copy="${url}" aria-label="Copy link to this note">${SHARE_ICON}<span class="note-share-label" aria-live="polite"></span></button></p>
</div>
</article>`;
}

function notesToggle(active) {
  const item = (key, label, href) =>
    `<a href="${href}"${key === active ? ' class="is-active" aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="notes-toggle" aria-label="Notes and blog">
${item("personal", "Personal Blog", "/blog/personal/")}
<span class="notes-toggle-sep" aria-hidden="true">|</span>
${item("academic", "Academic Blog", "/blog/academic/")}
<span class="notes-toggle-sep" aria-hidden="true">|</span>
${item("notes", "Notes", "/notes/")}
</nav>`;
}

function notesPage(notes, page = 1) {
  const slice = notes.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
  const index = notes.map((n) => ({ q: `${n.text} ${n.quote ? n.quote.text : ""} ${noteDateWords(n.date)}`, h: noteCard(n) }));
  const list = notes.length
    ? `<div class="notes-list">
${slice.map((n) => noteCard(n)).join("\n")}
</div>
${paginationNav(page, notes.length, "/notes/")}`
    : `<p class="coming-soon">No notes yet.</p>`;
  return layout({
    title: "Notes",
    current: "/notes/",
    back: "/",
    description: "My notes. My short thoughts, as they arrive.",
    og: {
      type: "website",
      title: "Notes \u00b7 Yayo's Mind",
      description: "My short thoughts, as they arrive.",
      url: `${SITE_URL}/notes/`,
    },
    body: `<h1>Writings</h1>
${fleuron()}
${notesToggle("notes")}
${searchBar("notes", index)}
<div data-listing>
${list}
</div>`,
  });
}

function notePage(note) {
  const excerpt = String(note.text).replace(/\s+/g, " ").trim().slice(0, 160);
  return layout({
    title: "Yayo",
    current: "/notes/",
    back: "/notes/",
    description: excerpt,
    og: {
      title: "Yayo · Notes",
      description: excerpt,
      url: `${SITE_URL}/notes/${note.id}/`,
    },
    body: `${noteCard(note, { individual: true })}
<p class="notes-all"><a href="/notes/">&larr; All notes</a></p>`,
  });
}

function notesFeedXml(notes) {
  const items = notes
    .map(
      (n) => `  <item>
    <title>${escapeHtml(String(n.text).replace(/\s+/g, " ").trim().slice(0, 80))}</title>
    <link>${SITE_URL}/notes/${n.id}/</link>
    <guid>${SITE_URL}/notes/${n.id}/</guid>
    <pubDate>${new Date(n.date).toUTCString()}</pubDate>
    <description>${escapeHtml(n.quote && n.quote.text ? `${n.text}\n\n— quoting: ${n.quote.text}` : n.text)}</description>
  </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
<channel>
  <title>Yayo's Mind — Notes</title>
  <link>${SITE_URL}/notes/</link>
  <description>My short thoughts, as they arrive.</description>
${items}
</channel>
</rss>
`;
}


function chapterPage(post, prev, next) {
  const prevLink = prev
    ? `<a class="chapter-nav-link" href="/blog/${prev.slug}/"><span class="chapter-nav-dir">&larr; Previous</span><span class="chapter-nav-title">${escapeHtml(prev.title)}</span></a>`
    : `<span></span>`;
  const nextLink = next
    ? `<a class="chapter-nav-link chapter-nav-next" href="/blog/${next.slug}/"><span class="chapter-nav-dir">Next &rarr;</span><span class="chapter-nav-title">${escapeHtml(next.title)}</span></a>`
    : `<span></span>`;
  return layout({
    title: post.title,
    current: "/notes/",
    back: post.category ? `/blog/${post.category}/` : "/notes/",
    description: `${post.title} · Yayo's Mind.`,
    body: `<article class="chapter">
<p class="page-label">${post.roman}</p>
<p class="chapter-date"><time datetime="${post.date}">${fmtDate(post.date)}</time></p>
<h1>${escapeHtml(post.title)}</h1>
<p class="chapter-tags">${tagLinks(post.tags)}</p>
${fleuron()}
<div class="prose">
${renderArticle(post.body)}
</div>
${fleuron()}
<nav class="chapter-nav" aria-label="Other chapters">
${prevLink}
${nextLink}
</nav>
</article>`,
  });
}

function tagPage(tag, posts) {
  const rows = [...posts]
    .reverse()
    .map(
      (p) => `<li class="contents-entry">
<a class="contents-title" href="/blog/${p.slug}/"><span class="chapter-no">${p.roman}</span><span class="contents-dots" aria-hidden="true"></span><span class="contents-date">${fmtDate(p.date)}</span><span class="contents-name">${escapeHtml(p.title)}</span></a>
</li>`,
    )
    .join("\n");
  return layout({
    title: `Tag: ${tag}`,
    current: "/notes/",
    back: "/notes/",
    description: `Chapters of Yayo's Mind tagged ${tag}.`,
    body: `<h1>${escapeHtml(tag)}</h1>
${fleuron()}
<ol class="contents">
${rows}
</ol>`,
  });
}

function aboutPage() {
  const md = fs.readFileSync(path.join(ROOT, "content/about.md"), "utf-8");
  return layout({
    title: "About",
    current: "/about/",
    back: "/",
    description: "About me. I am Yayo, and this is my personal archive of my mind in public.",
    body: `<h1>About</h1>
${fleuron()}
<div class="prose">
${renderProse(md)}
</div>`,
  });
}

function publicationsPage() {
  const papers = readJson("content/papers.json");
  const list = papers.length
    ? `<ul class="papers">
${papers
  .map(
    (p) => `<li class="paper">
<p class="paper-title">${escapeHtml(p.title)}</p>
<p class="paper-meta">${escapeHtml(p.year || "")}</p>
<p>${escapeHtml(p.synopsis || "")}</p>
<p class="paper-links">${(p.links || [])
      .map(
        (l) =>
          `<a href="${escapeHtml(l.url)}">${escapeHtml(l.label)}</a> (${escapeHtml(l.access ||
            "read")})`,
      )
      .join(" &middot; ")}</p>
</li>`,
  )
  .join("\n")}
</ul>`
    : `<p class="coming-soon">No publications yet.</p>`;
  return layout({
    title: "Publications",
    current: "/publications/",
    back: "/",
    description: "My publications. My papers, from my master's and my PhD, when they exist.",
    body: `<h1>Publications</h1>
${fleuron()}
${searchBar("publications", papers.map((p) => ({ q: `${p.title} ${p.year || ""} ${p.synopsis || ""}`, h: `<ul class="papers"><li class="paper"><p class="paper-title">${escapeHtml(p.title)}</p><p class="paper-meta">${escapeHtml(p.year || "")}</p><p>${escapeHtml(p.synopsis || "")}</p></li></ul>` })))}
<div data-listing>
${list}
</div>`,
  });
}


function unixPage() {
  return layout({
    title: "Yayix",
    current: "/yayix/",
    back: "/",
    description: "Yayix is my toy terminal. I made it inspired by UNIX V7, and it runs on a PDP-11/70 of 1979. It is not real; reload it to reboot it.",
    body: `<link rel="stylesheet" href="/unix.css?v=13">
<h1>Yayix</h1>
${fleuron()}
<div class="unix-term" id="unix-term" tabindex="0" role="application" aria-label="Yayix, simulated terminal" data-bwignore="true"><div class="unix-out" id="unix-out" aria-live="polite"></div><div class="unix-inputline" id="unix-line" contenteditable="true" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" data-bwignore="true" aria-label="Yayix terminal"># █</div></div>
<script src="/yayix.js?v=6" defer></script>`,
  });
}

function donatePage() {
  return layout({
    title: "Donate",
    current: "/donate/",
    back: "/",
    description: "If you want to help me, you can leave a donation here for my research.",
    body: `<h1>Donate</h1>
${fleuron()}
<p class="coming-soon">Coming soon.</p>
<p>If you want to help me, you can leave a donation here for my research.</p>`,
  });
}

function contactPage() {
  const c = readJson("content/contact.json");
  const groups = c.groups
    .map(
      (g) => `<section class="contact-group">
<h2>${escapeHtml(g.title)}</h2>
<ul class="contact-list">
${g.items
  .map((it) => {
    const main = it.copy_value
      ? ""
      : it.href
        ? `<a href="${escapeHtml(it.href)}">${escapeHtml(it.value)}</a>`
        : `<span>${escapeHtml(it.value)}</span>`;
    const copy = it.copy
      ? ` <button class="copy-btn" type="button" data-copy="${escapeHtml(it.copy_value || it.value)}">${escapeHtml(it.copy_label || "Copy")}</button>`
      : "";
    const note = it.note ? `<span class="contact-note">${escapeHtml(it.note)}</span>` : "";
    return `<li><span class="contact-label">${escapeHtml(it.label)}</span> ${main}${copy}${note}</li>`;
  })
  .join("\n")}
</ul>
</section>`,
    )
    .join("\n");
  return layout({
    title: "Contact",
    current: "/contact/",
    back: "/",
    description: "How you can reach me: my email, my Signal, my IRC, my XMPP and the rest.",
    body: `<h1>Contact</h1>
${fleuron()}
<p class="quiet">${escapeHtml(c.no_social)}</p>
${groups}
<section class="contact-group">
<h2>Identity</h2>
<ul class="contact-list">
<li><span class="contact-label">ORCID</span> <a href="${escapeHtml(c.identity.orcid_href)}">${escapeHtml(c.identity.orcid)}</a> <button class="copy-btn" type="button" data-copy="${escapeHtml(c.identity.orcid)}">Copy</button></li>
<li><span class="contact-label">PGP fingerprint</span> <code>${escapeHtml(c.identity.pgp_fingerprint)}</code> <button class="copy-btn" type="button" data-copy="${escapeHtml(c.identity.pgp_fingerprint)}">Copy</button></li>
</ul>
<details class="pgp-key">
<summary>My PGP key</summary>
<pre><code>${escapeHtml(c.identity.pgp_key)}</code></pre>
</details>
</section>`,
  });
}

function projectsPage() {
  const c = readJson("content/projects.json");
  const groups = c.groups
    .map(
      (g) => `<section class="contact-group">
<h2>${escapeHtml(g.title)}</h2>
<ul class="contact-list project-list">
${g.items
  .map((it) => {
    const linkedName = it.href
      ? `<a href="${escapeHtml(it.href)}">${escapeHtml(it.label)}</a>`
      : escapeHtml(it.label);
    const name = it.sourceHref
      ? `${linkedName} (source <a href="${escapeHtml(it.sourceHref)}">here</a>)`
      : linkedName;
    const note = it.note
      ? `<span class="project-note">${escapeHtml(it.note)}</span>`
      : "";
    const click = it.clickHref
      ? `<span class="project-note"><a href="${escapeHtml(it.clickHref)}">click here</a></span>`
      : "";
    const summary = escapeHtml(it.summary || "").replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>');
    return `<li><span class="contact-label">${name}</span><span class="project-summary">${summary}${note}${click}</span></li>`;
  })
  .join("\n")}
</ul>
</section>`,
    )
    .join("\n");
  return layout({
    title: "Projects",
    current: "/projects/",
    back: "/",
    description: "My projects: Yayix, Still, Ramskit, BioDatos, Yayo's Mind, and a few ideas I have.",
    body: `<h1>Projects</h1>
${fleuron()}
<p class="quiet">${escapeHtml(c.intro)}</p>
${groups}`,
  });
}

function notFoundPage() {
  return layout({
    title: "404",
    current: "/notes/",
    back: "/",
    description: "Oopsie woopsie, this page doesn't exist.",
    body: `<h1>404</h1>
<p class="oopsie">Oopsie woopsie, this page doesn&rsquo;t exist.</p>
${fleuron()}
<blockquote class="epigraph">
<p>The page you wanted never lived here,<br>
or wandered off like a process with no parent.<br>
The shell, as it has since Bell Labs,<br>
answers only:</p>
</blockquote>
<div class="prose"><pre><code>$ ls /the/page/you/wanted
ls: cannot access '/the/page/you/wanted': No such file or directory</code></pre></div>`,
  });
}


function write(rel, html) {
  const out = path.join(DIST, rel);

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

function copyStatic() {
  const src = path.join(ROOT, "static");
  const copyDir = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, entry.name);
      const b = path.join(to, entry.name);
      if (entry.isDirectory()) copyDir(a, b);
      else fs.copyFileSync(a, b);
    }
  };
  copyDir(src, DIST);
  const fav = path.join(src, "favicon");
  for (const entry of fs.readdirSync(fav, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    fs.copyFileSync(path.join(fav, entry.name), path.join(DIST, entry.name));
  }
  fs.writeFileSync(path.join(DIST, ".nojekyll"), "");
}

function feedXml(posts) {
  const items = [...posts]
    .reverse()
    .map(
      (p) => `  <item>
    <title>${escapeHtml(p.title)}</title>
    <link>${SITE_URL}/blog/${p.slug}/</link>
    <guid>${SITE_URL}/blog/${p.slug}/</guid>
    <pubDate>${new Date(p.date + "T12:00:00Z").toUTCString()}</pubDate>
  </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
<channel>
  <title>Yayo's Mind</title>
  <link>${SITE_URL}/</link>
  <description>My longer articles about Linux, programming, science and the life around them.</description>
${items}
</channel>
</rss>
`;
}

function sitemapXml(urls) {
  return `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`).join("\n")}
</urlset>
`;
}

function main() {
  const posts = loadArticles();
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  const notes = loadNotes();
  const urls = ["/", "/about/", "/notes/", "/publications/", "/projects/", "/donate/", "/contact/", "/yayix/"];

  write("index.html", landingPage());
  write("about/index.html", aboutPage());
  for (const cat of ["personal", "academic"]) {
    const n = posts.filter((p) => p.category === cat).length;
    for (let pg = 1; pg <= pageCount(n); pg++) {
      write(pg === 1 ? `blog/${cat}/index.html` : `blog/${cat}/${pg}/index.html`, blogListPage(posts, cat, pg));
      urls.push(pg === 1 ? `/blog/${cat}/` : `/blog/${cat}/${pg}/`);
    }
  }
  for (let pg = 1; pg <= pageCount(notes.length); pg++) {
    write(pg === 1 ? "notes/index.html" : `notes/${pg}/index.html`, notesPage(notes, pg));
    if (pg > 1) urls.push(`/notes/${pg}/`);
  }
  for (const note of notes) {
    write(`notes/${note.id}/index.html`, notePage(note));
    urls.push(`/notes/${note.id}/`);
  }
  write("notes/feed.xml", notesFeedXml(notes));
  write("publications/index.html", publicationsPage());
  write("projects/index.html", projectsPage());
  write("donate/index.html", donatePage());
  write("yayix/index.html", unixPage());
  // old route
  write("unix/index.html", `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Yayix · Yayo's Mind</title>
<link rel="canonical" href="${SITE_URL}/yayix/">
<meta http-equiv="refresh" content="0; url=/yayix/">
</head>
<body>
<p>Yayix moved to <a href="/yayix/">/yayix/</a>.</p>
</body>
</html>
`);
  write("contact/index.html", contactPage());
  write("404.html", notFoundPage());

  posts.forEach((p, i) => {
    write(`blog/${p.slug}/index.html`, chapterPage(p, posts[i - 1], posts[i + 1]));
    urls.push(`/blog/${p.slug}/`);
    write(
      `${p.slug}/index.html`,
      `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(p.title)} · Yayo's Mind</title>
<link rel="canonical" href="${SITE_URL}/blog/${p.slug}/">
<meta http-equiv="refresh" content="0; url=/blog/${p.slug}/">
</head>
<body>
<p>This chapter moved to <a href="/blog/${p.slug}/">/blog/${p.slug}/</a>.</p>
</body>
</html>
`,
    );
  });

  const byTag = new Map();
  for (const p of posts) {
    for (const t of p.tags) {
      if (!byTag.has(t)) byTag.set(t, []);
      byTag.get(t).push(p);
    }
  }
  for (const [tag, list] of [...byTag.entries()].sort()) {
    const url = `/tags/${slugify(tag)}/`;
    write(`tags/${slugify(tag)}/index.html`, tagPage(tag, list));
    urls.push(url);
  }

  write("feed.xml", feedXml(posts));
  write("sitemap.xml", sitemapXml(urls));
  fs.writeFileSync(path.join(DIST, ".nojekyll"), "");

  copyStatic();

  console.log(`built ${posts.length} chapters, ${notes.length} notes, ${byTag.size} tags, ${urls.length} pages -> dist/`);
}

main();
