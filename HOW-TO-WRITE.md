# How to write a new article

Calmly. One file, in Markdown, like always.

## 1. Copy the template

```sh
cp articles/_template.md articles/my-new-article.md
```

The file name becomes the address: `articles/my-new-article.md` lives
at `/blog/my-new-article/`. Use lowercase words separated by `-`.
No dates in the file name — the date lives in the frontmatter.

## 2. Fill in the frontmatter

At the top of the file:

```md
---
title: "The Title of the Article"
date: 2026-12-01
tags: [linux, meditation]
category: personal
---
```

- `title` — the chapter title, as it appears in the Contents.
- `date` — `YYYY-MM-DD`. Chapters are numbered in the order of this
  date, oldest first: the first thing ever written is Chapter I.
- `tags` — a few words, in brackets, separated by commas. Tags get
  their own pages (`/tags/linux/`).
- `category` — required, exactly one of `personal` or `academic`.
  This is where the article appears in the frontend toggle
  (Personal Blog | Academic Blog | Notes):
  - `personal` → listed in `/blog/personal/`. Meditation,
    transcendence, love, detox, life, Unix as a philosophy of life,
    long personal things that come to mind to move forward.
  - `academic` → listed in `/blog/academic/`. Code, science,
    Linux, Unix technical/academic (not Unix as life philosophy).
  - Hybrid article? Pick the dominant intent; it lives in one list.
  - Missing or misspelled category: the build prints a warning and
    the article appears in neither list. Its own page
    (`/blog/my-new-article/`) still exists, but nobody finds it from
    the toggle. There is no `/blog/` index page on purpose — it
    returns 404; only `/blog/personal/`, `/blog/academic/` and each
    article's own `/blog/<file-name>/` exist.

## 3. Write the article

Below the frontmatter, plain Markdown. Headings (`##`), **bold**,
*italic*, lists, `code`, blockquotes, links — all the usual.

- Images: put the file in `static/images/` and write
  `![A caption for the image](/images/the-file.png)`.
  The caption becomes the caption under the image, like in a book.
- A table of contents inside an article is just a list of links:
  `1. [My section](#my-section)` — the headings get their anchors
  automatically.
- Don't worry about the layout. The generator handles the chapter
  number, the date, the tags, the previous/next chapter links.

## 4. Build, push, and it is published

```sh
npm run build
git add -A
git commit -m "lol"
git push
```

`npm run build` writes the site to `dist/` and copies it to the root
of the repo, which is what GitHub Pages serves. Pages picks it up in
a minute or two.

## 5. Editing or deleting

- To edit: change the file, `npm run build`, commit, push.
- To delete: remove the file, `npm run build`, commit, push. The chapter disappears
  from the Contents; the other chapters keep their numbers only if
  nothing older than them was removed — chapter numbers follow the
  dates, so removing an old chapter renumbers the ones after it.
  That is by design: the book is numbered by the order it was written.

## Other pages

- **About**: edit `content/about.md` (Markdown, same as an article
  without frontmatter).
- **Publications**: add a paper to `content/papers.json`. Each paper
  is one small block: title, year, synopsis, and links with `free`
  or `paywall` next to each. See the file for the shape.
- **Contact**: edit `content/contact.json` — every link lives there,
  grouped.
- **Donate**: `build.mjs` holds its text for now; it is a coming-soon
  page until the way to support the work exists.
