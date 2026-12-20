const assert = require("node:assert/strict");
const { validatePosts, renderWriting, replaceRegion } = require("../scripts/build-writing.cjs");
const posts = require("../data/blog-posts.json");
const addition = { title: 'CPU <flags> & "state"', summary: "A & B", category: "Systems", path: "blog/cpu-flags.html", date: "2026-09-06", updated: "2026-09-06", minutes: 4 };
const external = {
  title: 'Launch <post> & "notes"',
  summary: "A & B",
  category: "LinkedIn",
  url: "https://www.linkedin.com/posts/example-activity-1",
  date: "2026-11-01",
  updated: "2026-11-01"
};
const sorted = validatePosts([...posts, addition, external]);
assert.equal(sorted[0].url, external.url);
assert.equal(sorted.find((post) => post.path === addition.path).path, addition.path);
const rendered = renderWriting(sorted);
for (const post of sorted.filter((post) => post.path)) {
  for (const name of ["cards", "featured", "archive", "rss", "sitemap"]) {
    assert.ok(rendered[name].includes(post.path), name + " must include every local article");
  }
}
assert.ok(rendered.cards.includes(external.url), "homepage carousel must include LinkedIn articles");
assert.ok(rendered.featured.includes(external.url), "featured carousel must include LinkedIn articles");
assert.ok(rendered.archive.includes(external.url), "archive carousel must include LinkedIn articles");
assert.ok(!rendered.sitemap.includes("linkedin.com"));
assert.ok(rendered.rss.includes(external.url));
assert.match(rendered.featured, /Launch &lt;post&gt; &amp; &quot;notes&quot;/);
assert.ok(rendered.featured.includes('target="_blank" rel="noreferrer"'));
assert.match(rendered.featured, /Read on LinkedIn/);
assert.match(rendered.cards, /CPU &lt;flags&gt; &amp; &quot;state&quot;/);
assert.match(rendered.cards, /data-rb-carousel/);
assert.match(rendered.featured, /data-effect="tilt"/);
assert.match(rendered.cards, /data-aspect-ratio="1.15"/);
assert.match(rendered.cards, /data-fill-height="true"/);
assert.ok(!rendered.featured.includes('data-fill-height="true"'));
assert.match(rendered.archive, /data-theme="site"/);
assert.match(rendered.rss, /Sat, 05 Sep 2026 18:30:00 GMT/);
assert.match(rendered.rss, /https:\/\/diaznakh\.github\.io\/writing\//);
assert.throws(() => validatePosts([...posts, posts[0]]), /Duplicate/);
assert.throws(() => validatePosts([{ ...addition, date: "2026-02-30" }]), /date/);
assert.throws(() => validatePosts([{ ...addition, path: "blog/../../index.html" }]), /path/);
assert.throws(() => validatePosts([{ ...addition, url: external.url }]), /path or an external url/);
assert.throws(() => validatePosts([{ ...external, url: "https://example.com/post" }]), /url/);
assert.equal(replaceRegion("before<!-- generated:x:start -->old<!-- generated:x:end -->after", "x", "new"), "before<!-- generated:x:start -->\nnew\n<!-- generated:x:end -->after");
assert.throws(() => replaceRegion("no markers", "x", "new"), /region/);
console.log("Writing generation, ordering, escaping, and validation passed.");
