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
- `js/carousel.js` / `css/carousel.css` — vanilla port of the React Bits Carousel used in article sections
- `js/dither.js` / `css/dither.css` — vanilla port of the React Bits Dither background inside article carousel cards
- `data/resume.json` — résumé path and review date used by freshness checks

## Scripts & styles

Shared stylesheets live in `css/`. Shared JavaScript lives in `js/`. Project playgrounds keep local assets under `projects/maze-solver/` and `projects/redis-server/`. Grouped by role:

**Core page behavior**
- `js/script.js` — homepage UI, data loading, and reveals
- `js/boot.js` — deferred loader for shared page bootstrapping
- `js/article.js` — lightweight article reading progress
- `js/site-footer.js` — footer underline and Bengaluru IST clock

**Page-specific demos**
- `js/maze-redis-demo.js` — Maze/Redis article sandbox
- `js/maze-comparison.js` — A* and Dijkstra article visualizer
- `js/cpu-demo.js` — bounded 6502 case-study demo

**Sitewide chrome**
- `js/command-menu.js` — Cmd/Ctrl+K jump palette
- `js/keycaps.js` — keyboard affordances that open the command menu
- `js/sonner.js` — toast host for copy confirmations
- `js/code-block.js` — enhanced `pre`/`code` blocks
- `js/card-nav.js` — React Bits Card Nav port

**Interactive widgets**
- `js/receipt-printer.js` — contact-panel thermal printer
- `js/terminal-replay.js` — scripted CLI replay
- `js/code-morph.js` — token morph between snippets
- `js/pipeline.js` — staged pipeline readout
- `js/file-tree.js` — expandable folder explorer
- `js/trace.js` — collapsible latency/span waterfall
- `js/folder.js` — React Bits Folder port

**Visual / React Bits ports**
- `js/carousel.js` / `js/dither.js` — writing carousels and card backgrounds
- `js/decrypted-text.js` / `js/stroke-text.js` — text animations
- `js/spotlight-card.js` / `js/reflective-card.js` / `js/specular-button.js` — card and button effects
- `js/logo-loop.js` / `js/line-sidebar.js` — logo marquee and sidebar
- `js/neon-glyphs.js` / `js/pixel-snow.js` / `js/noise.js` — background effects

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
