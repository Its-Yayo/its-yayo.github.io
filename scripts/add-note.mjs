#!/usr/bin/env node
/* Add a note to content/notes.json with a fresh short hash.
   Usage:
     node scripts/add-note.mjs "the note text, verbatim"
     node scripts/add-note.mjs --quote <hash-or-url> "the re-nota text"
   Then: npm run build, commit "note", push. The note lives at
   https://its-yayo.github.io/notes/<hash>/ and in /notes/.
   Workflow: Yayo sends "nota: <texto>" or "re-nota <url>: <texto>"
   in chat; the assistant runs this, builds, publishes, and returns
   the link. Text is stored exactly as given, never edited.
   A re-nota snapshots the quoted note { id, text, date } so the
   bubble survives even if the original is deleted. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "content/notes.json");
const args = process.argv.slice(2);
let quoteRef = null;
const words = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--quote") {
    quoteRef = args[++i];
    if (!quoteRef) {
      console.error("usage: node scripts/add-note.mjs --quote <hash-or-url> \"note text\"");
      process.exit(1);
    }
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
const note = { id, text, date: new Date().toISOString(), ...(quote ? { quote } : {}) };
notes.push(note);
fs.writeFileSync(file, JSON.stringify(notes, null, 2) + "\n");
console.log(`note ${id} -> https://its-yayo.github.io/notes/${id}/`);
