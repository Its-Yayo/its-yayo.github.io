#!/usr/bin/env node
/* Retroactively add link preview cards to existing notes that
   contain a URL but have no card yet. Safe to re-run. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { linkPreviewFor, firstUrl } from "./link-preview.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "content/notes.json");
const notes = JSON.parse(fs.readFileSync(file, "utf-8"));
let changed = 0;
for (const note of notes) {
  if (note.link || !firstUrl(note.text)) continue;
  const link = await linkPreviewFor(note.text, root, note.id);
  if (link) { note.link = link; changed++; console.log(`card for ${note.id}: ${link.title}`); }
}
if (changed) fs.writeFileSync(file, JSON.stringify(notes, null, 2) + "\n");
console.log(changed ? `${changed} card(s) added` : "nothing to backfill");
