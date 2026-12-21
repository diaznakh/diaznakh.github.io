const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (entry.name === ".git") return [];
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});
const files = walk(root);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
const read = (file) => fs.readFileSync(file, "utf8");

function localTarget(from, href) {
  const clean = href.split("#")[0].split("?")[0];
  if (!clean || /^(?:https?:|mailto:|tel:|data:)/i.test(clean)) return null;
  const decoded = decodeURIComponent(clean);
  const candidate = decoded.startsWith("/")
    ? path.join(root, decoded)
    : path.resolve(path.dirname(from), decoded);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) return path.join(candidate, "index.html");
  return candidate;
}

for (const file of htmlFiles) {
  const source = read(file);
  if (source.includes('aria-label="ZK. Home"')) {
    assert.match(source, /class="wordmark-mark"/, `${file} home wordmark is missing the SVG mark`);
    assert.equal([...source.matchAll(/class="wordmark-dot/g)].length, 21, `${file} home wordmark should use 21 dots`);
    assert.match(source, /aria-label="ZK\. Home"/, `${file} home link is missing its accessible name`);
  }
  assert.match(source, /^<!doctype html>/i, `${file} is missing a doctype`);
  assert.match(source, /<html\s+lang="en">/i, `${file} is missing a language`);
  assert.match(source, /<meta\s+name="viewport"/i, `${file} is missing a viewport meta tag`);
  assert.match(source, /<title>[^<]+<\/title>/i, `${file} is missing a title`);
  assert.match(source, /<meta\s+name="description"/i, `${file} is missing a description`);
  assert.ok(!source.includes("\\n"), `${file} contains a visible literal \\n`);

  for (const property of ["og:title", "og:description", "og:image"]) {
    assert.match(source, new RegExp(`<meta\\s+property="${property}"\\s+content="[^"]+"`, "i"), `${file} is missing ${property}`);
  }
  const ogImage = source.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
  if (ogImage?.startsWith("https://diaznakh.github.io/")) {
    const ogPath = new URL(ogImage).pathname.replace(/^\//, "");
    assert.ok(fs.existsSync(path.join(root, ogPath)), `${file} references missing OG image ${ogPath}`);
  }

  for (const match of source.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = localTarget(file, match[1]);
    if (target) assert.ok(fs.existsSync(target), `${path.relative(root, file)} links to missing ${match[1]}`);
  }

  for (const match of source.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    assert.match(match[0], /rel="[^"]*noreferrer[^"]*"/i, `${file} has an unsafe target=_blank link`);
  }
}

const styles = read(path.join(root, "styles.css"));
assert.ok(!styles.includes('@import "tailwindcss"'), "Remove the unresolved Tailwind import");

for (const project of ["6502-emulator", "ai-support-agent", "maze-solver", "redis-server"]) {
  const source = read(path.join(root, "projects", project, "index.html"));
  const previews = [...source.matchAll(/<figure\s+class="[^"]*\bcase-preview\b[^\"]*"/g)];
  assert.equal(previews.length, 1, `${project} should display exactly one case preview`);
}

JSON.parse(read(path.join(root, "data/linkedin-posts.json")));
const resume = JSON.parse(read(path.join(root, "data/resume.json")));
const resumeDate = Date.parse(`${resume.updatedISO}T00:00:00Z`);
assert.ok(Number.isFinite(resumeDate), "Resume metadata needs a valid updatedISO date");
const resumeAgeDays = (Date.now() - resumeDate) / 86_400_000;
assert.ok(resumeAgeDays >= -1, "Resume metadata cannot be dated in the future");
assert.ok(resumeAgeDays <= 180, "Resume is over 180 days old; review and upload the current version");
assert.ok(fs.existsSync(path.join(root, resume.href)), `Resume file is missing: ${resume.href}`);
const posts = JSON.parse(read(path.join(root, "data/linkedin-posts.json")));
assert.equal(new Set(posts.map((post) => post.url)).size, posts.length, "LinkedIn tracker contains duplicate URLs");

const rss = read(path.join(root, "rss.xml"));
const guids = [...rss.matchAll(/<guid[^>]*>([^<]+)<\/guid>/g)].map((match) => match[1]);
assert.equal(new Set(guids).size, guids.length, "RSS contains duplicate GUIDs");

const sitemap = read(path.join(root, "sitemap.xml"));
for (const file of htmlFiles.filter((file) => file.includes(`${path.sep}blog${path.sep}`))) {
  const publicPath = path.relative(root, file).split(path.sep).join("/");
  assert.ok(sitemap.includes(`https://diaznakh.github.io/${publicPath}`), `Sitemap is missing ${publicPath}`);
}
assert.ok(sitemap.includes("https://diaznakh.github.io/writing/"), "Sitemap is missing the writing archive");
assert.ok(sitemap.includes("https://diaznakh.github.io/work/"), "Sitemap is missing the work page");
assert.ok(sitemap.includes("https://diaznakh.github.io/about/"), "Sitemap is missing the about page");
assert.ok(fs.existsSync(path.join(root, "llms.txt")), "llms.txt is missing from the site root");

const toolkit = read(path.join(root, "index.html")).match(/<section class="stack-strip"[^>]*>[\s\S]*?<p>([^<]*)<\/p>/);
assert.equal(toolkit?.[1], "C · C++ · Python · Redis · MySQL · Linux · Bash · Git · NGINX · Ansible · Prometheus · Grafana · Make · pytest · STL", "Homepage toolkit must match the current résumé tools list");

const htmlCorpus = htmlFiles.map(read).join("\n");
for (const banned of ["KAS-OS", "Sound-Change", "Task-Management-REST-API", "KYAN-Website"]) {
  assert.ok(!htmlCorpus.includes(banned), `${banned} must not appear on the site`);
}

for (const project of ["6502-emulator", "ai-support-agent", "maze-solver", "redis-server", "researchcomb"]) {
  const source = read(path.join(root, "projects", project, "index.html"));
  assert.match(source, /class="case-problem"/, `${project} should open with the problem`);
  assert.match(source, /class="case-facts"/, `${project} should include a facts box`);
  assert.match(source, /class="case-learned"/, `${project} should end with what I learned`);
  assert.match(source, /mailto:diaznakh@gmail.com\?subject=Software%20engineering%20opportunity/, `${project} should include a prefilled contact mailto`);
}

assert.ok(!fs.existsSync(path.join(root, "wordmark-intro.js")), "wordmark-intro.js must be removed");
assert.ok(!fs.existsSync(path.join(root, "wordmark-intro.css")), "wordmark-intro.css must be removed");
for (const file of htmlFiles) {
  const source = read(file);
  assert.ok(!source.includes("wordmark-intro"), `${file} must not load the across-page ZK intro`);
  if (!source.includes("card-nav.js")) continue;
  assert.match(source, /card-nav__logo\s+wordmark/, `${file} must keep the Card Nav ZK wordmark logo`);
  assert.match(source, /class="wordmark-mark"/, `${file} must keep the dotted ZK wordmark SVG`);
  assert.match(source, /class="card-nav__cta"[^>]*href="https:\/\/github\.com\/diaznakh"/, `${file} must keep the bar GitHub CTA`);
  assert.ok(!source.includes("card-nav__cta--wide"), `${file} must not hardcode an expanded-menu GitHub CTA`);
}

const cardNavJs = read(path.join(root, "card-nav.js"));
assert.ok(!cardNavJs.includes("card-nav__cta--wide") || cardNavJs.includes("never clone"), "card-nav must not mount an expanded-menu GitHub CTA");
assert.match(cardNavJs, /cta--wide[\s\S]*remove\(\)/, "card-nav should strip any leftover wide GitHub CTA nodes");

const cardNavCss = read(path.join(root, "card-nav.css"));
assert.match(
  cardNavCss,
  /\.card-nav\[data-narrow\]\s+\.card-nav__menu\s*\{[^}]*grid-column:\s*1/s,
  "narrow card-nav must place Menu in grid column 1 (left)"
);
assert.match(
  cardNavCss,
  /\.card-nav\[data-narrow\]\s+\.card-nav__logo\s*\{[^}]*grid-column:\s*2/s,
  "narrow card-nav must place ZK logo in grid column 2 (center)"
);
assert.match(
  cardNavCss,
  /\.card-nav\[data-narrow\]\s+\.card-nav__cta\s*\{[^}]*grid-column:\s*3/s,
  "narrow card-nav must place GitHub CTA in grid column 3 (right)"
);
assert.match(
  cardNavCss,
  /\.card-nav\[data-narrow\]\s+\.card-nav__bar\s*\{[^}]*grid-template-columns:\s*1fr\s+auto\s+1fr/s,
  "narrow card-nav bar must use 1fr auto 1fr so the logo stays centered"
);

const specularJs = read(path.join(root, "specular-button.js"));
assert.match(specularJs, /MAX_ACTIVE_LIGHTS/, "specular buttons must cap concurrent logical lights");
assert.match(specularJs, /card-nav__cta/, "specular pool must prioritize the nav GitHub CTA");
assert.match(
  specularJs,
  /MAX_ACTIVE_LIGHTS\s*=\s*(1[6-9]|[2-9]\d|[1-9]\d{2,})/,
  "specular light pool must allow a full set of concurrent CTA edge animations (16+)"
);
assert.match(specularJs, /visibilityScore/, "specular pool should prefer the most visible waiting buttons");
assert.match(
  specularJs,
  /createSharedRenderer|getSharedRenderer|sharedRenderer/,
  "specular buttons must share one WebGL context and blit to per-button canvases"
);
assert.match(specularJs, /drawImage/, "shared specular renderer must blit into each button canvas");
assert.match(
  read(path.join(root, "neon-glyphs.js")),
  /rebuildAfterRestore/,
  "Neon Glyphs must rebuild GPU resources after webglcontextrestored"
);
assert.ok(
  !/0 0 0 1\.5px var\(--sb-rim\)|0 0 26px 2px var\(--sb-glow\)|--sb-rim:|--sb-glow:/.test(
    read(path.join(root, "specular-button.css"))
  ),
  "specular buttons must not use the PR #39 static neon CSS halo"
);

const specularCss = read(path.join(root, "specular-button.css"));
assert.match(
  specularCss,
  /\.project-case-actions a\.specular-button:not\(:first-child\)[\s\S]*?--sb-text-color:\s*#f1f0e9/,
  "secondary case-study CTAs must use paper text on ink pages"
);
assert.match(
  specularCss,
  /\.project-folder-meta \.specular-button\.project-open[\s\S]*?padding:\s*10px 18px(?!\s*10px\s*0)/,
  "folder project CTAs must keep equal left/right padding so labels stay inside the button"
);
assert.match(
  specularCss,
  /\.recruiter-actions a\.specular-button[\s\S]*?padding:\s*10px 18px/,
  "recruiter snapshot buttons must keep equal left/right padding"
);
assert.match(
  specularCss,
  /box-shadow:\s*0 10px 24px -14px rgba\(12,\s*13,\s*12,\s*0\.35\)/,
  "specular buttons keep soft depth shadow only; edge light is WebGL"
);

const folderCss = read(path.join(root, "folder.css"));
assert.match(folderCss, /\.project-folders\s*\{[^}]*align-items:\s*stretch/, "project folder grid must stretch cards for shared CTA baseline");
assert.match(folderCss, /grid-template-rows:\s*subgrid/, "folder cards must subgrid so titles, paragraphs, and CTAs share row tracks");
assert.match(folderCss, /\.project-folder-meta\s*\{[^}]*display:\s*contents/, "folder meta must hoist children into the card subgrid");
assert.match(
  folderCss,
  /@supports not \(grid-template-rows:\s*subgrid\)[\s\S]*margin-top:\s*auto/,
  "Explore case study buttons need a flex fallback baseline without subgrid"
);
assert.match(
  folderCss,
  /@supports not \(grid-template-rows:\s*subgrid\)[\s\S]*min-height:\s*calc\(1\.12em \* 2\)/,
  "without subgrid, titles reserve two lines so paragraphs start level"
);

for (const project of ["6502-emulator", "ai-support-agent", "maze-solver", "redis-server", "researchcomb"]) {
  const source = read(path.join(root, "projects", project, "index.html"));
  assert.match(source, /theme-color" content="#0c0d0c"/, `${project} theme-color must match ink`);
  assert.match(source, /data-surface="dark"/, `${project} Card Nav must use the dark surface`);
  assert.ok(
    !/data-surface="light"/.test(source),
    `${project} must not use light Card Nav surface`
  );
}

assert.match(styles, /\.hero\s*\{[^}]*background:\s*var\(--ink\)/, "hero must keep an ink background fallback");
assert.match(styles, /\.work\s*\{[^}]*background:\s*var\(--ink\)/, "homepage Work section must use the ink background");
assert.match(styles, /\.work-index\s*\{[^}]*background:\s*var\(--ink\)/, "Work index page must use the ink background");
assert.match(styles, /\.writing\s*\{[^}]*background:\s*var\(--ink\)/, "homepage Writing section must use the ink background");
assert.match(styles, /\.writing-index\s*\{[^}]*background:\s*var\(--ink\)/, "Writing index page must use the ink background");
assert.match(styles, /\.article-page\s*\{[^}]*background:\s*var\(--ink\)/, "article pages must use the ink background");
assert.match(styles, /\.project-page\s*\{[^}]*background:\s*var\(--ink\)/, "case study pages must use the ink background");
assert.match(styles, /--ink:#0c0d0c/, "site ink color must remain #0c0d0c");
assert.match(styles, /--paper:#f1f0e9/, "site paper color must remain #f1f0e9");
assert.match(styles, /--acid:#c9ff4a/, "site acid color must remain #c9ff4a");

// No page/section surfaces may paint a light --paper / white / off-white background.
const lightSurfaceRe =
  /\.(?:article-page|project-page|work-index|writing-index|about-index|hero|work|writing|case-story-grid\s+section|case-facts\s+div|case-evidence|project-outcomes\s+div)\s*\{[^}]*background(?:-color)?:\s*(?:var\(--paper\)|#f1f0e9|#f7f6ef|#fff(?:fff)?|#ffffff|#fcfbf8)\b/i;
assert.ok(
  !lightSurfaceRe.test(styles),
  "body/main/section surfaces must not use light --paper / white / off-white backgrounds"
);
assert.ok(
  !/\.article-page\s*\{[^}]*background:\s*#f1f0e9/.test(styles),
  "article-page must not keep the legacy paper background"
);
assert.ok(
  !/\.project-page\s*\{[^}]*background:\s*var\(--paper\)/.test(styles),
  "project-page must not keep the legacy paper background"
);

for (const file of htmlFiles) {
  const source = read(file);
  assert.match(source, /theme-color" content="#0c0d0c"/, `${file} theme-color must be ink #0c0d0c`);
  if (source.includes("data-card-nav") || source.includes("card-nav-shell")) {
    assert.match(source, /data-surface="dark"/, `${file} Card Nav must use dark surface`);
  }
}
assert.match(
  specularCss,
  /\.recruiter-actions a\.specular-button[\s\S]*?--sb-text-color:\s*#f1f0e9/,
  "recruiter snapshot Specular buttons must use paper text on the ink Work section"
);

const homepage = read(path.join(root, "index.html"));
assert.match(homepage, /data-stroke-heading/, "homepage hero must mount Stroke Text");
assert.match(homepage, /I build software/, "homepage hero wording must stay intact");
assert.match(homepage, /close to the metal\./, "homepage hero second line must stay intact");
assert.match(homepage, /stroke-text\.js/, "homepage must load the Stroke Text script");
assert.match(homepage, /stroke-text\.css/, "homepage must load the StrokeText styles");
assert.match(homepage, /receipt-printer\.css/, "homepage must load receipt printer styles");
assert.match(homepage, /receipt-printer\.js/, "homepage must load receipt printer script");
assert.match(homepage, /id="receipt"/, "homepage must include the receipt section");
assert.ok(homepage.indexOf('id="receipt"') > homepage.indexOf('id="contact"'), "receipt block must sit inside/after contact");
assert.match(homepage, /contact--with-receipt/, "contact should host the receipt layout");
assert.match(homepage, /class="receipt-panel"/, "receipt must be a distinct panel beside contact");
assert.ok(!homepage.includes("A printed snapshot of the work."), "standalone receipt heading must be removed");
assert.match(homepage, /THANK YOU FOR VISITING/, "receipt must close with the thank-you line");
const receiptHtml = homepage.slice(homepage.indexOf('id="receipt"'));
assert.match(receiptHtml, /Zaid Khan/, "receipt header must keep the name");
assert.match(receiptHtml, /National Institute of Technology Srinagar/, "receipt header must keep the college");
assert.match(receiptHtml, /data-receipt-quote/, "receipt must reserve a quote slot");
assert.match(receiptHtml, /class="receipt-contact"/, "receipt must include a contact block after the quote");
assert.match(receiptHtml, /diaznakh@gmail\.com/, "receipt contact must include email");
assert.match(receiptHtml, /github\.com\/diaznakh/, "receipt contact must include GitHub");
assert.match(receiptHtml, /zaid-khan-0873591ba/, "receipt contact must include LinkedIn handle");
assert.ok(!receiptHtml.includes(">WEB<") && !/receipt-contact[\s\S]*diaznakh\.github\.io/.test(receiptHtml), "receipt contact must omit the website row");
assert.ok(!/tel:|\+\d{8,}/.test(receiptHtml), "receipt must omit phone numbers");
assert.match(homepage, /rel="canonical" href="https:\/\/diaznakh\.github\.io\/"/, "homepage canonical URL must remain");
assert.match(homepage, /property="og:url" content="https:\/\/diaznakh\.github\.io\/"/, "homepage Open Graph URL must remain");
assert.ok(!receiptHtml.includes("2023BCHE008"), "receipt must omit enrolment number");
assert.ok(!receiptHtml.includes("AI-Powered Customer Support Agent"), "receipt must not list full projects");
assert.ok(!receiptHtml.includes("Operations Lead"), "receipt must not list full leadership");
assert.ok(!homepage.includes("#A78BFA") && !homepage.includes("#a78bfa"), "homepage must not use React Bits default purple");
const strokeJs = read(path.join(root, "stroke-text.js"));
assert.match(strokeJs, /prefers-reduced-motion/, "StrokeText must respect reduced motion");
assert.match(strokeJs, /Commons Clause/, "StrokeText port must keep the React Bits license notice");
assert.ok(!strokeJs.includes("#A78BFA") && !strokeJs.includes("#a78bfa"), "StrokeText must not use the default purple stroke");
const receiptJs = read(path.join(root, "receipt-printer.js"));
assert.match(receiptJs, /prefers-reduced-motion/, "receipt printer must respect reduced motion");
assert.match(receiptJs, /IntersectionObserver/, "receipt printer should start when scrolled into view");
assert.match(receiptJs, /QUOTES/, "receipt printer must rotate quotes");
assert.match(receiptJs, /Albert Einstein/, "quote set must include well-known attributions");
assert.match(receiptJs, /requestAnimationFrame\(tick\)/, "print motion must use continuous rAF frames");
assert.match(receiptJs, /PRINT_STEPS/, "print motion must advance in thermal-style steps");
assert.match(receiptJs, /STEP_PAUSE_MS/, "print motion must pause briefly between steps");
assert.match(receiptJs, /TEAR_THRESHOLD/, "receipt must require a pull distance before tearing");
assert.match(receiptJs, /pointerdown/, "printed receipt must be grabbable with pointer events");
assert.match(receiptJs, /settleAttached/, "early release must settle the receipt back attached");
assert.match(receiptJs, /startFall/, "release after tear must let the receipt fall");
assert.match(receiptJs, /drag\.torn\s*=\s*true/, "tear must latch irreversibly once the pull crosses the threshold");
assert.match(receiptJs, /is-torn/, "torn visual state must stay in sync with the latch");
assert.match(receiptJs, /lostpointercapture/, "lost pointer capture after tear must still end the drag");
assert.ok(/if\s*\(\s*torn\s*\)\s*\{[\s\S]*?startFall/.test(receiptJs), "latched tear must fall even if the pull is dragged back down");
assert.ok(!/TEAR_MS|autoTear|receipt:tear|data-receipt-reprint/i.test(receiptJs), "receipt must not auto-tear or reprint");
assert.match(read(path.join(root, "receipt-printer.css")), /\.is-torn/, "CSS must style the latched torn state");
assert.ok(!homepage.includes("Print again"), "Print again button must be removed");
assert.ok(!/reactbits|React Bits Pro/i.test(receiptJs), "receipt printer must be an original implementation");
assert.match(read(path.join(root, "receipt-printer.css")), /--rp-paper-w:\s*225px/, "receipt paper width stays at 225px");
assert.match(read(path.join(root, "receipt-printer.css")), /\.receipt-paper__inner\s*\{[^}]*padding:\s*28px/, "taller receipt should use extra vertical padding");
assert.ok(!homepage.includes("Drag the receipt up to tear it off"), "hint text above the printer must be removed");
assert.ok(!/receipt-panel[\s\S]{0,200}border:\s*1px/.test(read(path.join(root, "receipt-printer.css"))), "receipt panel must not use a boxed outline");
assert.ok(!/\.receipt-reprint/.test(read(path.join(root, "receipt-printer.css"))), "reprint styles must be removed");

const carouselJs = read(path.join(root, "carousel.js"));
const carouselCss = read(path.join(root, "carousel.css"));
assert.match(carouselJs, /Commons Clause/, "Carousel port must keep the React Bits license notice");
assert.match(carouselJs, /prefers-reduced-motion/, "Carousel must respect reduced motion");
assert.match(carouselCss, /pointer:\s*fine/, "Carousel hover styles must require a fine pointer");
assert.ok(!carouselJs.includes("#A78BFA") && !carouselJs.includes("#a78bfa"), "Carousel must not use React Bits default purple");
assert.ok(!carouselCss.includes("#A78BFA") && !carouselCss.includes("purple"), "Carousel CSS must stay on the site palette");
assert.match(homepage, /carousel\.js/, "homepage must load the Carousel script");
assert.match(homepage, /carousel\.css/, "homepage must load the Carousel styles");
assert.match(homepage, /data-rb-carousel/, "homepage writing section must mount the Carousel");
assert.match(homepage, /linkedin\.com\/posts\/diaznakh/, "homepage carousel must include the LinkedIn article");
assert.match(homepage, /data-fill-height="true"/, "homepage carousel must fill the LinkedIn tracker height");
assert.match(
  carouselJs,
  /filledViewportHeight = Math\.max\(180, available\)/,
  "fill-height must shrink or stretch to the LinkedIn-matched stage (never keep an overflowing natural aspect)"
);
assert.ok(!styles.includes("#0a66c2"), "LinkedIn mark must not use LinkedIn brand blue");
assert.match(styles, /\.linkedin-mark[^}]*background:var\(--acid\)/, "LinkedIn mark must use the acid accent");
assert.match(styles, /scroll-padding-top:\s*88px/, "fixed Card Nav needs scroll padding so section headings stay clear");
const writingPage = read(path.join(root, "writing/index.html"));
assert.match(writingPage, /data-surface="dark"/, "writing page Card Nav must use the dark surface on ink");
assert.match(writingPage, /theme-color" content="#0c0d0c"/, "writing page theme-color must match ink");
assert.match(writingPage, /data-rb-carousel/, "writing page must use the Carousel");
assert.equal((writingPage.match(/data-rb-carousel/g) || []).length, 2, "writing featured and archive must both use the Carousel");

const ditherJs = read(path.join(root, "dither.js"));
const ditherCss = read(path.join(root, "dither.css"));
assert.match(ditherJs, /Commons Clause/, "Dither port must keep the React Bits license notice");
assert.match(ditherJs, /prefers-reduced-motion/, "Dither must respect reduced motion");
assert.match(ditherJs, /pointerType\s*===\s*"mouse"/, "Dither pointer interaction must require mouse pointerType");
assert.match(ditherJs, /pointer-events:none|pointer-events:\s*none|pointerEvents/, "Dither must document non-interfering pointer handling");
assert.match(ditherCss, /pointer-events:\s*none/, "Dither canvas/host must not capture pointers");
assert.ok(!ditherJs.includes("#A78BFA") && !ditherJs.includes("#a78bfa"), "Dither must not use React Bits default purple");
assert.ok(!ditherCss.includes("#A78BFA") && !ditherCss.includes("purple"), "Dither CSS must stay on the site palette");
assert.match(ditherJs, /#0c0d0c/, "Dither palette must include site ink");
assert.match(ditherJs, /article-carousel-card/, "Dither must target article carousel cards");
assert.match(homepage, /dither\.js/, "homepage must load the Dither script");
assert.match(homepage, /dither\.css/, "homepage must load the Dither styles");
assert.match(writingPage, /dither\.js/, "writing page must load the Dither script");
assert.match(writingPage, /dither\.css/, "writing page must load the Dither styles");

const reflectiveJs = read(path.join(root, "reflective-card.js"));
assert.match(reflectiveJs, /rootMargin:\s*"280px 0px"/, "reflective card should lazy-boot near the viewport");
assert.match(reflectiveJs, /2023BCHE008|uTheme/, "reflective card script should remain present");
assert.match(read(path.join(root, "index.html")), /2023BCHE008/, "homepage Reflective Card must keep ID 2023BCHE008");

const redisPage = read(path.join(root, "projects/redis-server/index.html"));
assert.match(redisPage, /data-redis-playground/, "Mini Redis case study must mount the RESP playground");
assert.match(redisPage, /redis-playground\.js/, "Mini Redis case study must load playground script");
assert.match(redisPage, /redis-playground\.css/, "Mini Redis case study must load playground styles");
const redisPlaygroundJs = read(path.join(root, "projects/redis-server/redis-playground.js"));
assert.match(redisPlaygroundJs, /prefers-reduced-motion/, "Redis playground must respect reduced motion");
assert.match(redisPlaygroundJs, /pointerType\s*===\s*"mouse"/, "Redis playground must document mouse-only pointer gating");
assert.match(redisPlaygroundJs, /\bSAVE\b/, "Redis playground must support SAVE");
assert.match(redisPlaygroundJs, /KEYS/, "Redis playground must support KEYS");
assert.ok(!/#48b5ff|#ff54c4|#A78BFA|#a78bfa/i.test(redisPlaygroundJs), "Redis playground must stay on the site palette");
assert.match(
  read(path.join(root, "projects/redis-server/redis-playground.css")),
  /pointer:\s*fine/,
  "Redis playground hover styles must require a fine pointer"
);

const mazePage = read(path.join(root, "projects/maze-solver/index.html"));
assert.match(mazePage, /data-maze-playground/, "Maze case study must mount the shared-grid playground");
assert.match(mazePage, /maze-playground\.js/, "Maze case study must load playground script");
assert.match(mazePage, /maze-playground\.css/, "Maze case study must load playground styles");
const mazePlaygroundJs = read(path.join(root, "projects/maze-solver/maze-playground.js"));
const mazePlaygroundCss = read(path.join(root, "projects/maze-solver/maze-playground.css"));
assert.match(mazePlaygroundJs, /prefers-reduced-motion/, "Maze playground must respect reduced motion");
assert.match(mazePlaygroundJs, /pointerType\s*===\s*"mouse"/, "Maze playground must document mouse-only pointer gating");
assert.match(mazePlaygroundCss, /pointer:\s*fine/, "Maze playground hover styles must require a fine pointer");
assert.match(mazePlaygroundCss, /--acid|#c9ff4a/, "Maze playground CSS must use the acid accent");
assert.ok(!/#48b5ff|#ff54c4|#A78BFA|#a78bfa/i.test(mazePlaygroundJs + mazePlaygroundCss), "Maze playground must stay on the site palette");

const decryptedJs = read(path.join(root, "decrypted-text.js"));
const decryptedCss = read(path.join(root, "decrypted-text.css"));
assert.match(decryptedJs, /Commons Clause/, "DecryptedText port must keep the React Bits license notice");
assert.match(decryptedJs, /prefers-reduced-motion/, "DecryptedText must respect reduced motion");
assert.match(decryptedJs, /IntersectionObserver/, "DecryptedText must reveal on scroll via IntersectionObserver");
assert.ok(!decryptedJs.includes("#A78BFA") && !decryptedJs.includes("#a78bfa"), "DecryptedText must not use React Bits default purple");
assert.ok(!decryptedCss.includes("#A78BFA") && !decryptedCss.includes("purple"), "DecryptedText CSS must stay on the site palette");
assert.match(homepage, /decrypted-text\.js/, "homepage must load DecryptedText");
assert.match(homepage, /decrypted-text\.css/, "homepage must load DecryptedText styles");
assert.match(decryptedJs, /SPEED_MS\s*=\s*6[0-5]|SPEED_MS\s*=\s*55/, "DecryptedText scramble tick must stay in the ~55–65ms range");
assert.match(decryptedJs, /MAX_ITERATIONS\s*=\s*(1[5-9]|20)/, "DecryptedText sequential lock-in must span enough ticks for a visible scramble");

const spotlightJs = read(path.join(root, "spotlight-card.js"));
const spotlightCss = read(path.join(root, "spotlight-card.css"));
assert.match(spotlightJs, /Commons Clause/, "Spotlight Card port must keep the React Bits license notice");
assert.match(spotlightJs, /pointerType\s*===\s*"mouse"/, "Spotlight Card must require mouse pointerType");
assert.match(spotlightJs, /pointer:\s*fine|pointer: fine/, "Spotlight Card must gate on fine pointer media");
assert.match(spotlightCss, /pointer:\s*fine/, "Spotlight Card hover styles must require a fine pointer");
assert.match(spotlightCss, /#c9ff4a|var\(--acid/, "Spotlight Card must use acid-lime light");
assert.ok(!spotlightJs.includes("#A78BFA") && !spotlightCss.includes("purple"), "Spotlight Card must stay on the site palette");
assert.match(homepage, /spotlight-card\.js/, "homepage must load Spotlight Card");
assert.match(homepage, /capability-grid/, "homepage skills cards remain available for Spotlight Card");
assert.match(read(path.join(root, "about/index.html")), /spotlight-card\.js/, "about page must load Spotlight Card");

const logoLoopJs = read(path.join(root, "logo-loop.js"));
const logoLoopCss = read(path.join(root, "logo-loop.css"));
assert.match(logoLoopJs, /Commons Clause/, "Logo Loop port must keep the React Bits license notice");
assert.match(logoLoopJs, /prefers-reduced-motion/, "Logo Loop must respect reduced motion");
assert.match(logoLoopJs, /C\+\+17/, "Logo Loop must include C++17");
assert.match(logoLoopJs, /GitHub Actions/, "Logo Loop must include GitHub Actions");
assert.match(logoLoopCss, /mask-image|webkit-mask-image/, "Logo Loop must soft-fade the marquee edges");
assert.match(logoLoopCss, /animation-play-state:\s*paused/, "Logo Loop must pause on hover");
assert.ok(!logoLoopJs.includes("#A78BFA") && !logoLoopCss.includes("purple"), "Logo Loop must stay on the site palette");
assert.match(homepage, /data-logo-loop/, "homepage must mount Logo Loop");
assert.match(homepage, /logo-loop\.js/, "homepage must load Logo Loop");

const lineSidebarJs = read(path.join(root, "line-sidebar.js"));
const lineSidebarCss = read(path.join(root, "line-sidebar.css"));
assert.match(lineSidebarJs, /Commons Clause/, "Line Sidebar port must keep the React Bits license notice");
assert.match(lineSidebarJs, /1200/, "Line Sidebar must stay desktop-only at >=1200px");
assert.match(lineSidebarCss, /min-width:\s*1200px/, "Line Sidebar CSS must hide below 1200px");
assert.match(lineSidebarJs, /pointerType\s*===\s*"mouse"/, "Line Sidebar proximity must require mouse pointerType");
assert.match(redisPage, /line-sidebar\.js/, "case studies must load Line Sidebar");
assert.match(read(path.join(root, "blog/maze-redis-integration.html")), /line-sidebar\.js/, "blog articles must load Line Sidebar");
assert.ok(!homepage.includes("line-sidebar.js"), "homepage must not load Line Sidebar");

const noiseJs = read(path.join(root, "noise.js"));
const noiseCss = read(path.join(root, "noise.css"));
assert.match(noiseJs, /Commons Clause/, "Noise port must keep the React Bits license notice");
assert.match(noiseCss, /pointer-events:\s*none/, "Noise overlay must not capture pointers");
assert.match(noiseCss, /opacity:\s*0\.10/, "Noise opacity must be 10% (0.10)");
assert.match(noiseJs, /site-noise/, "Noise must inject the site-noise overlay");
assert.ok(!/getContext\(\s*['"]webgl/i.test(noiseJs), "Noise must not create a WebGL context");
assert.match(homepage, /noise\.js/, "homepage must load Noise");
assert.match(homepage, /noise\.css/, "homepage must load Noise styles");

assert.ok(!fs.existsSync(path.join(root, "target-cursor.js")), "target-cursor.js must be removed");
assert.ok(!fs.existsSync(path.join(root, "target-cursor.css")), "target-cursor.css must be removed");
for (const file of htmlFiles) {
  const source = read(file);
  assert.ok(!source.includes("target-cursor"), `${file} must not reference Target Cursor`);
}

for (const file of [
  "decrypted-text.js",
  "spotlight-card.js",
  "logo-loop.js",
  "line-sidebar.js",
  "noise.js"
]) {
  assert.ok(!/getContext\(\s*['"]webgl/i.test(read(path.join(root, file))), `${file} must not create a WebGL context`);
}

const budgets = {
  ".js": 45 * 1024,
  ".css": 80 * 1024, // room for the 404 pixel data-URI backdrop
  ".png": 750 * 1024,
  ".webp": 250 * 1024
};
for (const file of files) {
  const limit = budgets[path.extname(file)];
  if (limit) assert.ok(fs.statSync(file).size <= limit, `${path.relative(root, file)} exceeds its size budget`);
}

console.log(`Validated ${htmlFiles.length} HTML pages, ${files.length} files, JSON data, RSS, sitemap, links, and asset budgets.`);
