/* Line Sidebar — ported from React Bits (https://reactbits.dev/components/line-sidebar), MIT + Commons Clause, Copyright (c) 2026 David Haz.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, and distribute the Software as part of
 * an application, website, or product, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * Commons Clause Restriction: You may use this Software, including for any
 * commercial purpose, so long as you do not sell, sublicense, or redistribute
 * the components themselves — whether alone, in a bundle, or as a ported version.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Desktop (>=1200px) vertical reading rail for case studies and blog articles.
 * Mouse proximity lengthens ticks; scroll tracks the active section.
 */
(() => {
  const MIN_WIDTH = 1200;
  const MAX_ITEMS = 12;

  const prefersReducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const canUsePointer = () =>
    window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

  const slugify = (text) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "section";

  const findShell = () =>
    document.querySelector(".project-shell, .article-shell");

  const collectHeadings = (shell) => {
    const nodes = Array.from(shell.querySelectorAll("h2"));
    return nodes
      .filter((heading) => heading.textContent && heading.textContent.trim())
      .slice(0, MAX_ITEMS)
      .map((heading, index) => {
        if (!heading.id) {
          const base = slugify(heading.textContent.trim());
          let id = base;
          let n = 2;
          while (document.getElementById(id)) {
            id = `${base}-${n++}`;
          }
          heading.id = id;
        }
        return {
          id: heading.id,
          label: heading.textContent.trim().replace(/\.$/, ""),
          el: heading,
          index
        };
      });
  };

  const build = (sections) => {
    const nav = document.createElement("nav");
    nav.className = "line-sidebar";
    nav.setAttribute("aria-label", "On this page");
    nav.dataset.lineSidebar = "";

    const list = document.createElement("ul");
    list.className = "line-sidebar__list";

    const buttons = sections.map((section) => {
      const item = document.createElement("li");
      item.className = "line-sidebar__item";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "line-sidebar__btn";
      btn.dataset.target = section.id;
      btn.setAttribute("aria-label", `Jump to ${section.label}`);
      btn.innerHTML = `<span class="line-sidebar__tick" aria-hidden="true"></span><span class="line-sidebar__label">${section.label}</span>`;

      btn.addEventListener("click", () => {
        const target = document.getElementById(section.id);
        if (!target) return;
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start"
        });
      });

      item.appendChild(btn);
      list.appendChild(item);
      return btn;
    });

    nav.appendChild(list);
    document.body.appendChild(nav);
    return { nav, buttons };
  };

  const boot = () => {
    if (document.querySelector("[data-line-sidebar]")) return;
    if (window.innerWidth < MIN_WIDTH) return;

    const shell = findShell();
    if (!shell) return;
    if (!document.querySelector(".project-page, .article-page, .project-shell, .article-shell")) return;

    const sections = collectHeadings(shell);
    if (sections.length < 3) return;

    const { nav, buttons } = build(sections);
    let activeId = sections[0].id;
    let frame = 0;

    const setActive = (id) => {
      if (activeId === id) return;
      activeId = id;
      buttons.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.target === id);
      });
    };

    const updateActive = () => {
      frame = 0;
      const marker = window.scrollY + Math.min(180, window.innerHeight * 0.22);
      let current = sections[0].id;
      for (const section of sections) {
        const top = section.el.getBoundingClientRect().top + window.scrollY;
        if (top <= marker) current = section.id;
      }
      setActive(current);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateActive);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
      if (window.innerWidth < MIN_WIDTH) {
        nav.hidden = true;
      } else {
        nav.hidden = false;
        updateActive();
      }
    }, { passive: true });

    if (canUsePointer()) {
      nav.addEventListener("pointermove", (event) => {
        if (event.pointerType === "mouse") {
          buttons.forEach((btn) => {
            const bounds = btn.getBoundingClientRect();
            const midY = bounds.top + bounds.height / 2;
            const distance = Math.abs(event.clientY - midY);
            btn.classList.toggle("is-near", distance < 28);
            if (distance < 28) {
              const tick = btn.querySelector(".line-sidebar__tick");
              if (tick) {
                const width = Math.max(14, Math.min(34, 34 - distance * 0.55));
                tick.style.width = `${width}px`;
              }
            } else {
              const tick = btn.querySelector(".line-sidebar__tick");
              if (tick && !btn.classList.contains("is-active")) tick.style.width = "";
            }
          });
        }
      });

      nav.addEventListener("pointerleave", () => {
        buttons.forEach((btn) => {
          btn.classList.remove("is-near");
          const tick = btn.querySelector(".line-sidebar__tick");
          if (tick && !btn.classList.contains("is-active")) tick.style.width = "";
        });
      });
    }

    updateActive();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
