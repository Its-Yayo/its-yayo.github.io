/* Link preview cards for notes, X-style but ours: at publish time we
   read the page's own Open Graph / oEmbed metadata, save the cover
   locally (compressed), and store plain data in notes.json. The site
   then renders a static card: no iframe, no third-party requests,
   no tracking. */
import fs from "node:fs";
import path from "node:path";

const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;

export function firstUrl(text) {
  const m = String(text || "").match(URL_RE);
  if (!m) return null;
  return m[0].replace(/[.,;:!?]+$/, "");
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}

function meta(html, names) {
  for (const name of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i");
    const tag = html.match(re)?.[0];
    const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content);
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${name}["']`, "i");
    const c2 = html.match(re2)?.[1];
    if (c2) return decodeEntities(c2);
  }
  return "";
}

function isPublicHost(host) {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)) return false;
  }
  if (h.includes(":")) return false;
  return true;
}

async function fetchText(url, accept) {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(12000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; YayosMind/1.0; +https://its-yayo.github.io/)", accept },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return { text: await res.text(), finalUrl: res.url || url };
}

async function oembed(endpoint, url) {
  const { text } = await fetchText(`${endpoint}?url=${encodeURIComponent(url)}&format=json`, "application/json");
  const j = JSON.parse(text);
  return {
    title: decodeEntities(j.title || ""),
    description: decodeEntities(j.author_name ? `by ${j.author_name}` : ""),
    siteName: decodeEntities(j.provider_name || ""),
    imageUrl: j.thumbnail_url || "",
  };
}

async function metadata(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  if (host === "open.spotify.com" || host === "spotify.link") {
    const m = await oembed("https://open.spotify.com/oembed", url);
    let artist = m.description;
    try {
      const { text: html } = await fetchText(url, "text/html");
      artist = meta(html, ["music:musician_description"]) ||
        (meta(html, ["og:description"]).split("·")[0] || "").trim() || artist;
    } catch {}
    return { ...m, description: artist, imageUrl: "", siteName: m.siteName || "Spotify" };
  }
  if (host === "youtube.com" || host === "youtu.be" || host === "music.youtube.com" || host === "m.youtube.com") {
    const m = await oembed("https://www.youtube.com/oembed", url);
    return { ...m, siteName: m.siteName || "YouTube" };
  }
  const { text: html, finalUrl } = await fetchText(url, "text/html");
  const title = meta(html, ["og:title", "twitter:title"]) ||
    decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || "");
  const image = meta(html, ["og:image", "twitter:image", "twitter:image:src"]);
  return {
    title,
    description: meta(html, ["og:description", "twitter:description", "description"]),
    siteName: meta(html, ["og:site_name"]),
    imageUrl: image ? new URL(image, finalUrl).href : "",
    finalUrl,
  };
}

async function saveImage(imageUrl, root, id) {
  if (!imageUrl) return "";
  const u = new URL(imageUrl);
  if (!isPublicHost(u.hostname)) return "";
  const res = await fetch(imageUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; YayosMind/1.0)" },
  });
  if (!res.ok) return "";
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) return "";
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length || buf.length > 12 * 1024 * 1024) return "";
  const dir = path.join(root, "static/images/notes");
  fs.mkdirSync(dir, { recursive: true });
  const name = `${id}-link.jpg`;
  let stored = buf;
  try {
    const sharp = (await import("sharp")).default;
    stored = await sharp(buf).rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .jpeg({ quality: 80, progressive: true, mozjpeg: true })
      .toBuffer();
  } catch { return ""; }
  fs.writeFileSync(path.join(dir, name), stored);
  console.log(`link cover ${name}: ${buf.length} -> ${stored.length} bytes`);
  return `/images/notes/${name}`;
}

/* Returns { url, title, description, siteName, domain, image } or null.
   Never throws: a note must publish even if the preview fails. */
export async function linkPreviewFor(text, root, id) {
  const url = firstUrl(text);
  if (!url) return null;
  try {
    const u = new URL(url);
    if (!isPublicHost(u.hostname)) return null;
    const m = await metadata(url);
    if (!m.title && !m.imageUrl) return null;
    const domain = u.hostname.replace(/^www\./, "");
    const image = await saveImage(m.imageUrl, root, id).catch(() => "");
    return {
      url,
      title: (m.title || domain).slice(0, 200),
      ...(m.description ? { description: m.description.slice(0, 300) } : {}),
      siteName: (m.siteName || domain).slice(0, 60),
      domain,
      ...(image ? { image } : {}),
    };
  } catch (e) {
    console.error(`link preview skipped for ${url}: ${e.message}`);
    return null;
  }
}
