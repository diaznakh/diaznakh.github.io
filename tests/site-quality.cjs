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

const introJs = read(path.join(root, "wordmark-intro.js"));
const introCss = read(path.join(root, "wordmark-intro.css"));
assert.match(introJs, /prefers-reduced-motion:\s*reduce/, "wordmark intro must respect reduced motion");
assert.match(introCss, /pointer-events:\s*none/, "wordmark intro overlay must not capture pointer events");
assert.match(introCss, /prefers-reduced-motion:\s*reduce/, "wordmark intro CSS must respect reduced motion");
assert.equal([...introJs.matchAll(/\[\s*48,\s*28,\s*true\s*\]/g)].length, 1, "wordmark intro must include the accent logo dot");
for (const file of htmlFiles) {
  const source = read(file);
  if (!source.includes("card-nav.js")) continue;
  assert.match(source, /wordmark-intro\.css/, `${file} is missing the wordmark intro stylesheet`);
  assert.match(source, /wordmark-intro\.js/, `${file} is missing the wordmark intro script`);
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
