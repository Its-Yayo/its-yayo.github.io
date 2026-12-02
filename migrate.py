#!/usr/bin/env python3
"""Migrate Jekyll _posts into articles/ for Yayo's Mind.

Reads _posts/*.md, keeps the body verbatim, normalises the frontmatter:
- title: from frontmatter, or derived from the filename slug
- date: from the filename (YYYY-MM-DD)
- tags: from frontmatter, kept as-is
- slug: lowercase filename slug, apostrophes stripped
Image paths are rewritten to /images/<file> (arch.png, gopro.jpg,
f-test_img.png exist; space.jpg, turing.jpg, tesla.avif, void.png do
NOT exist in the repo — the references are kept as-is and flagged).
"""
import os
import re
import sys

SRC = os.path.expanduser("~/workspace/yayos-mind-src/_posts")
DST = os.path.expanduser("~/workspace/yayos-mind/articles")
os.makedirs(DST, exist_ok=True)

TITLE_OVERRIDES = {
    "basic-doc-for-async-programming": "Basic Doc for Async Programming",
    "life-and-it's-tricks": "Life and It's Tricks",
    "how-i-learned-flask-in-2-days-": "How I Learned Flask in 2 Days",
}

IMAGE_FILES = {
    "arch.png", "gopro.jpg", "f-test_img.png",
    "space.jpg", "turing.jpg", "tesla.avif", "void.png",
}

def slugify_filename(name):
    slug = name[:-3]  # strip .md
    slug = slug[11:]  # strip YYYY-MM-DD-
    slug = slug.replace("'", "").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", slug).strip("-")
    return slug

def titleize(slug):
    small = {"a", "an", "the", "and", "or", "of", "to", "in", "for", "on", "is", "it", "its", "my"}
    words = slug.replace("-", " ").split()
    out = []
    for i, w in enumerate(words):
        if i > 0 and w in small:
            out.append(w)
        else:
            out.append(w[:1].upper() + w[1:])
    return " ".join(out)

def parse_frontmatter(text):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.DOTALL)
    if not m:
        return {}, text
    raw, body = m.group(1), m.group(2)
    fm = {}
    for line in raw.splitlines():
        if ":" not in line:
            continue
        key, val = line.split(":", 1)
        fm[key.strip()] = val.strip()
    return fm, body

def parse_tags(val):
    val = val.strip()
    if val.startswith("[") and val.endswith("]"):
        inner = val[1:-1]
        tags = [t.strip().strip('"').strip("'") for t in inner.split(",")]
        return [t for t in tags if t]
    return [val] if val else []

missing_images = set()
migrated = []

for fname in sorted(os.listdir(SRC)):
    if not fname.endswith(".md"):
        continue
    date = fname[:10]
    slug = slugify_filename(fname)
    with open(os.path.join(SRC, fname), encoding="utf-8") as f:
        text = f.read()
    fm, body = parse_frontmatter(text)
    title = fm.get("title", "").strip().strip('"').strip("'")
    if not title:
        title = TITLE_OVERRIDES.get(slug) or titleize(slug)
    tags = parse_tags(fm.get("tags", ""))

    # Rewrite image paths to /images/<file>
    def img_sub(m):
        path = m.group(2)
        base = os.path.basename(path)
        if base in IMAGE_FILES:
            if base in ("space.jpg", "turing.jpg", "tesla.avif", "void.png"):
                missing_images.add(base)
            return f"{m.group(1)}/images/{base}{m.group(3)}"
        return m.group(0)
    body = re.sub(r"(!\[[^\]]*\]\()([^)]+)(\))", img_sub, body)

    out = ["---"]
    out.append(f'title: "{title}"')
    out.append(f"date: {date}")
    if tags:
        out.append("tags: [" + ", ".join(tags) + "]")
    out.append("---")
    out.append(body.lstrip("\n"))
    with open(os.path.join(DST, slug + ".md"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))
    migrated.append((date, slug, title, tags))

print(f"migrated {len(migrated)} articles")
for date, slug, title, tags in migrated:
    print(f"  {date}  {slug}  ({len(tags)} tags)")
if missing_images:
    print("MISSING IMAGES (referenced but not in repo):", sorted(missing_images))
