#!/usr/bin/env node
/* Add a note to content/notes.json with a fresh short hash.
   Usage: node scripts/add-note.mjs "the note text, verbatim"
   Then: npm run build, commit "lol", push. The note lives at
   https://its-yayo.github.io/notes/<hash>/ and in /notes/.
   Workflow: Yayo sends "nota: <texto>" in chat; the assistant runs
   this, builds, publishes, and returns the link. Text is stored
   exactly as given, never edited. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "content/notes.json");
const text = process.argv.slice(2).join(" ").trim();
if (!text) {
  console.error('usage: node scripts/add-note.mjs "note text"');
  process.exit(1);
}
let notes = [];
try { notes = JSON.parse(fs.readFileSync(file, "utf-8")); } catch {}
if (!Array.isArray(notes)) notes = [];
const taken = new Set(notes.map((n) => n.id));
const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
let id = "";
do {
  id = Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");
} while (taken.has(id));
const note = { id, text, date: new Date().toISOString() };
notes.push(note);
fs.writeFileSync(file, JSON.stringify(notes, null, 2) + "\n");
console.log(`note ${id} -> https://its-yayo.github.io/notes/${id}/`);
