/* Command Menu — Cmd/Ctrl+K fuzzy jump palette across the site. */
(() => {

  const loadCss = (file) => {
    const script = document.currentScript || [...document.scripts].find((node) => node.src && node.src.includes("command-menu.js"));
    if (!script?.src) return;
    const href = new URL("../css/command-menu.css?v=1", script.src).href;
    if (document.querySelector(`link[data-ui-css="command-menu.css"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.uiCss = "command-menu.css";
    document.head.appendChild(link);
  };
  const idle = (fn) => {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 900 });
    else window.setTimeout(fn, 1);
  };
  idle(() => loadCss("command-menu.css"));
  const EMAIL = "diaznakh@gmail.com";

  const siteRoot = () => {
    const pathName = location.pathname || "/";
    if (pathName.endsWith("/404.html") || pathName === "/404.html") return "/";
    const script = [...document.scripts].find((node) => /command-menu\.js/.test(node.src));
    if (script?.src) {
      try {
        const scriptUrl = new URL(script.src, location.href);
        // Directory that contains command-menu.js is the site root.
        const rootUrl = new URL(".", scriptUrl);
        return rootUrl.href;
      } catch { /* fall through */ }
    }
    return new URL(".", location.href).href;
  };

  const rootUrl = siteRoot();
  const abs = (href) => {
    if (/^(https?:|mailto:)/i.test(href)) return href;
    if (href.startsWith("#")) return href;
    return new URL(href, rootUrl).pathname.endsWith("/") || href.endsWith(".html") || href.endsWith(".pdf") || href.endsWith(".xml")
      ? new URL(href, rootUrl).href.replace(location.origin, "") || new URL(href, rootUrl).pathname
      : new URL(href, rootUrl).pathname;
  };

  // Prefer root-relative paths so navigation works from any depth.
  const rel = (href) => {
    if (/^(https?:|mailto:)/i.test(href)) return href;
    try {
      const url = new URL(href, rootUrl);
      return url.pathname + url.search + url.hash;
    } catch {
      return href;
    }
  };

  const ITEMS = [
    { id: "home", label: "Home", meta: "Page", href: rel("./") },
    { id: "work", label: "Work", meta: "Page", href: rel("work/") },
    { id: "writing", label: "Writing", meta: "Page", href: rel("writing/") },
    { id: "about", label: "About", meta: "Page", href: rel("about/") },
    { id: "redis", label: "Mini Redis Server", meta: "Project", href: rel("projects/redis-server/") },
    { id: "6502", label: "6502 Emulator", meta: "Project", href: rel("projects/6502-emulator/") },
    { id: "maze", label: "A* vs Dijkstra Maze", meta: "Project", href: rel("projects/maze-solver/") },
    { id: "support", label: "AI Customer Support Agent", meta: "Project", href: rel("projects/ai-support-agent/") },
    { id: "researchcomb", label: "ResearchComb", meta: "Project", href: rel("projects/researchcomb/") },
    { id: "blog-astar", label: "A* vs Dijkstra field note", meta: "Article", href: rel("blog/astar-vs-dijkstra.html") },
    { id: "blog-maze-redis", label: "Maze ↔ Redis integration", meta: "Article", href: rel("blog/maze-redis-integration.html") },
    { id: "blog-researchcomb", label: "Building ResearchComb", meta: "Article", href: rel("blog/building-researchcomb.html") },
    { id: "blog-imitation", label: "Imitation Game system design", meta: "Article", href: rel("blog/imitation-game-system-design.html") },
    { id: "resume", label: "Résumé PDF", meta: "Download", href: rel("assets/zaid-khan-resume.pdf"), external: true },
    { id: "github", label: "GitHub", meta: "External", href: "https://github.com/diaznakh", external: true },
    { id: "linkedin", label: "LinkedIn", meta: "External", href: "https://www.linkedin.com/in/zaid-khan-0873591ba/", external: true },
    { id: "email", label: `Copy email (${EMAIL})`, meta: "Action", action: "copy-email" }
  ];
  const fuzzy = (query, text) => {
    const q = query.trim().toLowerCase();
    if (!q) return 1;
    const t = text.toLowerCase();
    if (t.includes(q)) return 2 + (t.startsWith(q) ? 1 : 0);
    let ti = 0;
    for (const ch of q) {
      ti = t.indexOf(ch, ti);
      if (ti === -1) return 0;
      ti += 1;
    }
    return 1;
  };

  let open = false;
  let active = 0;
  let filtered = ITEMS.slice();
  let rootEl;
  let input;
  let list;

  const toast = (message) => {
    if (window.ZKSonner?.toast) window.ZKSonner.toast(message);
    else document.dispatchEvent(new CustomEvent("zk:toast", { detail: { message } }));
  };

  const copyText = async (value, okMessage) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(okMessage);
    } catch {
      toast("Copy failed");
    }
  };

  const render = () => {
    if (!list) return;
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("li");
      empty.className = "cmd-menu__empty";
      empty.textContent = "No matches";
      list.append(empty);
      return;
    }
    filtered.forEach((item, index) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cmd-menu__item";
      btn.id = `cmd-item-${item.id}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", index === active ? "true" : "false");
      btn.innerHTML = `<span></span><span class="cmd-menu__meta"></span>`;
      btn.children[0].textContent = item.label;
      btn.children[1].textContent = item.meta;
      btn.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        if (active !== index) {
          active = index;
          render();
        }
      });
      btn.addEventListener("click", () => run(item));
      li.append(btn);
      list.append(li);
    });
    const selected = list.querySelector('[aria-selected="true"]');
    selected?.scrollIntoView({ block: "nearest" });
  };

  const run = async (item) => {
    closeMenu();
    if (item.action === "copy-email") {
      await copyText(EMAIL, "Email copied");
      return;
    }
    if (item.external) {
      if (item.id === "resume") {
        location.href = item.href;
        return;
      }
      window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    location.href = item.href;
  };

  const applyFilter = () => {
    const q = input?.value || "";
    filtered = ITEMS
      .map((item) => ({ item, score: fuzzy(q, `${item.label} ${item.meta}`) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label))
      .map((row) => row.item);
    active = 0;
    render();
  };

  const openMenu = () => {
    loadCss("command-menu.css");
    if (!rootEl) mount();
    open = true;
    rootEl.classList.add("is-open");
    rootEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("cmd-menu-open");
    input.value = "";
    applyFilter();
    window.setTimeout(() => input.focus(), 10);
  };

  const closeMenu = () => {
    if (!open || !rootEl) return;
    open = false;
    rootEl.classList.remove("is-open");
    rootEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cmd-menu-open");
  };

  const mount = () => {
    if (rootEl) return;
    rootEl = document.createElement("div");
    rootEl.className = "cmd-menu";
    rootEl.id = "command-menu";
    rootEl.setAttribute("role", "dialog");
    rootEl.setAttribute("aria-modal", "true");
    rootEl.setAttribute("aria-label", "Command menu");
    rootEl.setAttribute("aria-hidden", "true");
    rootEl.innerHTML = `
      <div class="cmd-menu__panel">
        <input class="cmd-menu__search" type="search" placeholder="Jump to a page, project, or action…" aria-label="Filter commands" autocomplete="off" spellcheck="false">
        <ul class="cmd-menu__list" role="listbox" aria-label="Commands"></ul>
        <div class="cmd-menu__hint"><span>↑↓ Navigate</span><span>Enter Open · Esc Close</span></div>
      </div>`;
    document.body.appendChild(rootEl);
    input = rootEl.querySelector(".cmd-menu__search");
    list = rootEl.querySelector(".cmd-menu__list");
    rootEl.addEventListener("click", (event) => {
      if (event.target === rootEl) closeMenu();
    });
    input.addEventListener("input", applyFilter);
  };

  idle(() => {
    document.addEventListener("keydown", (event) => {
      const key = event.key;
      if ((event.metaKey || event.ctrlKey) && !event.altKey && key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) closeMenu();
        else openMenu();
        return;
      }
      if (!open) return;
      if (key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (key === "ArrowDown") {
        event.preventDefault();
        if (!filtered.length) return;
        active = (active + 1) % filtered.length;
        render();
        return;
      }
      if (key === "ArrowUp") {
        event.preventDefault();
        if (!filtered.length) return;
        active = (active - 1 + filtered.length) % filtered.length;
        render();
        return;
      }
      if (key === "Enter") {
        event.preventDefault();
        if (filtered[active]) run(filtered[active]);
      }
    });

    document.addEventListener("zk:command-menu", (event) => {
      if (event?.detail?.open === false) closeMenu();
      else openMenu();
    });

    // Expose copy helper for code-block / others via toast path already
    window.ZKCommandMenu = { open: openMenu, close: closeMenu };
  });
})();
