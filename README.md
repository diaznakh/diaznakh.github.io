# Zaid Khan — Portfolio

Static engineering portfolio deployed through GitHub Pages.

## Content

- `index.html` — landing page and project overview
- `work/` — featured case studies and a dated public-repo archive
- `about/` — timeline, current focus, and education
- `projects/` — detailed engineering case studies
- `blog/` — individual technical articles
- `writing/` — complete writing archive
- `llms.txt` — machine-readable site description and key links
- `data/linkedin-posts.json` — manually maintained LinkedIn tracker
- `data/blog-posts.json` — shared writing metadata (local articles and external LinkedIn posts); run `node scripts/build-writing.cjs` after editing to refresh the React Bits article carousels (homepage writing, writing featured, writing archive), RSS, and sitemap
- `carousel.js` / `carousel.css` — vanilla port of the React Bits Carousel used in article sections
- `dither.js` / `dither.css` — vanilla port of the React Bits Dither background inside article carousel cards
- `data/resume.json` — résumé path and review date used by freshness checks

## Scripts

Root JavaScript lives beside matching CSS where needed. Grouped by role:

**Core page behavior**
- `script.js` — homepage UI, data loading, and reveals
- `boot.js` — deferred loader for shared page bootstrapping
- `article.js` — lightweight article reading progress
- `site-footer.js` — footer underline and Bengaluru IST clock

**Page-specific demos**
- `maze-redis-demo.js` — Maze/Redis article sandbox
- `maze-comparison.js` — A* and Dijkstra article visualizer
- `cpu-demo.js` — bounded 6502 case-study demo

**Sitewide chrome**
- `command-menu.js` — Cmd/Ctrl+K jump palette
- `keycaps.js` — keyboard affordances that open the command menu
- `sonner.js` — toast host for copy confirmations
- `code-block.js` — enhanced `pre`/`code` blocks
- `card-nav.js` — React Bits Card Nav port

**Interactive widgets**
- `receipt-printer.js` — contact-panel thermal printer
- `terminal-replay.js` — scripted CLI replay
- `code-morph.js` — token morph between snippets
- `pipeline.js` — staged pipeline readout
- `file-tree.js` — expandable folder explorer
- `trace.js` — collapsible latency/span waterfall
- `folder.js` — React Bits Folder port

**Visual / React Bits ports**
- `carousel.js` / `dither.js` — writing carousels and card backgrounds
- `decrypted-text.js` / `stroke-text.js` — text animations
- `spotlight-card.js` / `reflective-card.js` / `specular-button.js` — card and button effects
- `logo-loop.js` / `line-sidebar.js` — logo marquee and sidebar
- `neon-glyphs.js` / `pixel-snow.js` / `noise.js` — background effects

Build helper: `scripts/build-writing.cjs` refreshes writing carousels, RSS, and sitemap from `data/blog-posts.json`.

## Validation

Run the same checks used by GitHub Actions:

```sh
node scripts/build-writing.cjs --check
node tests/site-quality.cjs
node --test tests/*.test.cjs
```

GitHub Actions also checks external links, validates OG images, and runs
Lighthouse against the landing page, 6502 case study, Maze/Redis article, and
ResearchComb article (`/blog/building-researchcomb.html`). The build fails when
the résumé review date is older than 180 days.
