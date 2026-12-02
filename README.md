# Yayo's Mind

Rebuilt from zero as a book, not a website.

## What this is

Plain static HTML, built by one small script (`build.mjs`) from Markdown
articles. No Jekyll, no Ruby, no framework, no database. The site is
published by GitHub Pages: the built site lives at the root of
`master`, and Pages serves it from there.

- `articles/` — one Markdown file per chapter (blog post).
- `content/about.md` — the About page, in Markdown.
- `content/contact.json` — every contact link, grouped.
- `content/papers.json` — the papers list for Publications (empty for now).
- `static/` — the design: `style.css`, `site.js`, images, favicon.
- `build.mjs` — the generator. Read it; it is short on purpose.
- `dist/` — the built site (generated, never edited by hand).

## Build it

```sh
npm install
npm run build    # writes dist/ and copies it to the root
npm run serve    # preview at http://localhost:4173
```

Push to `master` and GitHub Pages serves it in a minute or two.

`npm run build` writes `dist/` and copies it to the root, so the
built site is what gets committed. Pages serves `master` from the
root — no workflow, no Jekyll.

## Write a new article

See [HOW-TO-WRITE.md](HOW-TO-WRITE.md). Short version: copy
`articles/_template.md`, write in Markdown, push. The chapter appears
in the Contents, with its number, tags and page.

## Design

Everforest Dark Hard, dark only. Lora for the text and the titles,
Cascadia Code for code. The blog is a table of contents; an article is a
chapter; the whole site opens like a book.

## Contributions

No, thanks. This is just the code of my site, nothing else. See
LICENSE — all rights reserved.
