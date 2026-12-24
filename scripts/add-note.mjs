#!/usr/bin/env node
/* Add a note to content/notes.json with a fresh short hash.
   Usage:
     node scripts/add-note.mjs "the note text, verbatim"
     node scripts/add-note.mjs --quote <hash-or-url> "the re-nota text"
     node scripts/add-note.mjs --image <path> [--image <path> ...] "text"
   Images: max 8 per note, copied to static/images/notes/.
   Note images auto-compress (max width 1200, quality 80, only
   kept if smaller than the original; gif copied as-is).
   Then: npm run build, commit "note", push. The note lives at
   https://its-yayo.github.io/notes/<hash>/ and in /notes/.
   Workflow: Yayo sends "nota: <texto>" or "re-nota <url>: <texto>"
   in chat; the assistant runs this, builds, publishes, and returns
   the link. Text is stored exactly as given, never edited.
   A URL in the text gets an X-style static link card
   (metadata + cover saved locally, see link-preview.mjs).
   A re-nota snapshots the quoted note { id, text, date } so the
   bubble survives even if the original is deleted. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { linkPreviewFor } from "./link-preview.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "content/notes.json");
const args = process.argv.slice(2);
let quoteRef = null;
const imagePaths = [];
const words = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--quote") {
    quoteRef = args[++i];
    if (!quoteRef) {
      console.error("usage: node scripts/add-note.mjs --quote <hash-or-url> \"note text\"");
      process.exit(1);
    }
  } else if (args[i] === "--image") {
    const p = args[++i];
    if (!p) { console.error("usage: --image <path>"); process.exit(1); }
    imagePaths.push(p);
  } else {
    words.push(args[i]);
  }
}
const text = words.join(" ").trim();
if (!text) {
  console.error('usage: node scripts/add-note.mjs [--quote <hash-or-url>] "note text"');
  process.exit(1);
}
let notes = [];
try { notes = JSON.parse(fs.readFileSync(file, "utf-8")); } catch {}
if (!Array.isArray(notes)) notes = [];

let quote;
if (quoteRef) {
  const m = String(quoteRef).match(/notes\/([a-z0-9]{4,32})\/?/i);
  const qid = m ? m[1] : String(quoteRef).trim();
  const orig = notes.find((n) => n.id === qid);
  if (!orig) {
    console.error(`quoted note not found: ${qid}`);
    process.exit(1);
  }
  quote = { id: orig.id, text: orig.text, date: orig.date };
}

const taken = new Set(notes.map((n) => n.id));
const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
let id = "";
do {
  id = Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");
} while (taken.has(id));
if (imagePaths.length > 8) {
  console.error("max 8 images per note");
  process.exit(1);
}
const images = [];
if (imagePaths.length) {
  const dir = path.join(root, "static/images/notes");
  fs.mkdirSync(dir, { recursive: true });
  let sharp = null;
  try { sharp = (await import("sharp")).default; } catch {}
  for (let i = 0; i < imagePaths.length; i++) {
    const src = imagePaths[i];
    const ext = path.extname(src).toLowerCase();
    if (![".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"].includes(ext) || !fs.existsSync(src)) {
      console.error(`bad image: ${src}`);
      process.exit(1);
    }
    const name = `${id}-${i + 1}${ext}`;
    const dest = path.join(dir, name);
    const original = fs.readFileSync(src);
    let stored = original;
    if (sharp && ext !== ".gif") {
      try {
        let pipe = sharp(original).rotate().resize({ width: 1200, withoutEnlargement: true });
        if (ext === ".jpg" || ext === ".jpeg") pipe = pipe.jpeg({ quality: 80, progressive: true, mozjpeg: true });
        else if (ext === ".png") pipe = pipe.png({ quality: 80, palette: true, compressionLevel: 9 });
        else if (ext === ".webp") pipe = pipe.webp({ quality: 80 });
        else if (ext === ".avif") pipe = pipe.avif({ quality: 55 });
        const compressed = await pipe.toBuffer();
        if (compressed.length < original.length) stored = compressed;
      } catch (e) {
        console.error(`compression skipped for ${src}: ${e.message}`);
      }
    }
    fs.writeFileSync(dest, stored);
    console.log(`image ${name}: ${original.length} -> ${stored.length} bytes`);
    images.push(`/images/notes/${name}`);
  }
}
const link = await linkPreviewFor(text, root, id);
const note = { id, text, date: new Date().toISOString(), ...(quote ? { quote } : {}), ...(images.length ? { images } : {}), ...(link ? { link } : {}) };
notes.push(note);
fs.writeFileSync(file, JSON.stringify(notes, null, 2) + "\n");
console.log(`note ${id} -> https://its-yayo.github.io/notes/${id}/`);
