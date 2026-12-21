#!/usr/bin/env node
/**
 * One-shot HTML injector for the twelve UI components.
 * Safe to re-run: skips assets already present.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

const pages = [
  { file: "index.html", depth: 0 },
  { file: "404.html", depth: 0, absolute: true },
  { file: "about/index.html", depth: 1 },
  { file: "work/index.html", depth: 1 },
  { file: "writing/index.html", depth: 1 },
  { file: "blog/astar-vs-dijkstra.html", depth: 1 },
  { file: "blog/building-researchcomb.html", depth: 1 },
  { file: "blog/imitation-game-system-design.html", depth: 1 },
  { file: "blog/maze-redis-integration.html", depth: 1 },
  { file: "projects/redis-server/index.html", depth: 2 },
  { file: "projects/6502-emulator/index.html", depth: 2 },
  { file: "projects/maze-solver/index.html", depth: 2 },
  { file: "projects/ai-support-agent/index.html", depth: 2 },
  { file: "projects/researchcomb/index.html", depth: 2 }
];

const SITEWIDE_CSS = [
  "keycaps.css?v=1",
  "command-menu.css?v=1",
  "sonner.css?v=1",
  "code-block.css?v=1"
];
const SITEWIDE_JS = [
  "sonner.js?v=1",
  "command-menu.js?v=1",
  "keycaps.js?v=1",
  "site-footer.js?v=1",
  "code-block.js?v=1"
];

function prefix(depth, absolute) {
  if (absolute) return "/";
  return depth === 0 ? "" : "../".repeat(depth);
}

function ensureLinks(html, cssHrefs, jsHrefs) {
  let out = html;
  const cssBlock = cssHrefs
    .filter((href) => !out.includes(href.split("?")[0]))
    .map((href) => `  <link rel="stylesheet" href="${href}">`)
    .join("\n");
  const jsBlock = jsHrefs
    .filter((href) => !out.includes(href.split("?")[0]))
    .map((href) => `  <script src="${href}" defer></script>`)
    .join("\n");

  if (cssBlock) {
    // Insert before first script or before </head>
    if (/<script\b/i.test(out)) {
      out = out.replace(/(\s*)(<script\b)/i, `\n${cssBlock}$1$2`);
    } else {
      out = out.replace(/<\/head>/i, `${cssBlock}\n</head>`);
    }
  }
  if (jsBlock) {
    out = out.replace(/<\/head>/i, `${jsBlock}\n</head>`);
  }
  return out;
}

for (const page of pages) {
  const full = path.join(root, page.file);
  let html = fs.readFileSync(full, "utf8");
  const p = prefix(page.depth, page.absolute);
  const css = SITEWIDE_CSS.map((f) => `${p}${f}`);
  const js = SITEWIDE_JS.map((f) => `${p}${f}`);

  // Bump styles cache for footer enhancements
  html = html.replace(/styles\.css\?v=[^"]+/g, "styles.css?v=20261221-ui12");

  html = ensureLinks(html, css, js);

  // Keycaps slot near hero on homepage only handled separately.
  // Add keycaps trigger button host in footers if missing: insert before </footer> last link area — skip; homepage/hero handled manually.

  fs.writeFileSync(full, html);
  console.log("patched", page.file);
}
