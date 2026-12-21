/* Target Cursor — ported from React Bits (https://reactbits.dev/animations/target-cursor), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Desktop mouse-only acid-lime corner reticle. Snaps around interactive targets.
 * Disabled for touch, coarse pointers, and prefers-reduced-motion. Restores the
 * system cursor over text inputs and iframes.
 */
(() => {
  const TARGET_SELECTOR = [
    "a",
    "button",
    "[role='button']",
    ".folder-root",
    ".project-folder-card",
    ".project-card",
    "[data-specular-button]",
    "[data-spotlight-card]",
    ".card-nav__link",
    ".card-nav__menu",
    ".card-nav__cta",
    ".linkedin-post",
    ".article-carousel-link",
    ".case-facts a",
    ".line-sidebar__btn",
    "summary",
    "label"
  ].join(",");

  const FIELD_SELECTOR = "input, textarea, select, [contenteditable='true'], iframe, .maze-board, canvas";

  const isMouseEvent = (event) => event.pointerType === "mouse";

  const canEnable = () => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return false;
    return true;
  };

  if (!canEnable()) return;

  const root = document.createElement("div");
  root.className = "target-cursor";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <span class="target-cursor__bracket target-cursor__bracket--tl"></span>
    <span class="target-cursor__bracket target-cursor__bracket--tr"></span>
    <span class="target-cursor__bracket target-cursor__bracket--bl"></span>
    <span class="target-cursor__bracket target-cursor__bracket--br"></span>
    <span class="target-cursor__dot"></span>
  `;
  document.documentElement.appendChild(root);
  document.documentElement.classList.add("has-target-cursor");

  const brackets = {
    tl: root.querySelector(".target-cursor__bracket--tl"),
    tr: root.querySelector(".target-cursor__bracket--tr"),
    bl: root.querySelector(".target-cursor__bracket--bl"),
    br: root.querySelector(".target-cursor__bracket--br")
  };

  let mouseActive = false;
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let locked = null;
  let frame = 0;
  const pad = 6;
  const roam = 36;
  const corner = 11;

  const resetBrackets = () => {
    brackets.tl.style.cssText = "";
    brackets.tr.style.cssText = "";
    brackets.bl.style.cssText = "";
    brackets.br.style.cssText = "";
    root.style.width = `${roam}px`;
    root.style.height = `${roam}px`;
  };

  const lockTo = (el) => {
    const bounds = el.getBoundingClientRect();
    const width = Math.max(bounds.width + pad * 2, corner * 2 + 8);
    const height = Math.max(bounds.height + pad * 2, corner * 2 + 8);
    const cx = bounds.left + bounds.width / 2;
    const cy = bounds.top + bounds.height / 2;
    root.style.left = `${cx}px`;
    root.style.top = `${cy}px`;
    root.style.width = `${width}px`;
    root.style.height = `${height}px`;
    root.classList.add("is-locked");

    const radius = Math.min(14, Number.parseFloat(getComputedStyle(el).borderRadius) || 0);
    brackets.tl.style.borderTopLeftRadius = `${radius}px`;
    brackets.tr.style.borderTopRightRadius = `${radius}px`;
    brackets.bl.style.borderBottomLeftRadius = `${radius}px`;
    brackets.br.style.borderBottomRightRadius = `${radius}px`;
  };

  const paint = () => {
    frame = 0;
    if (!mouseActive) return;

    if (locked && document.contains(locked)) {
      lockTo(locked);
      return;
    }

    root.classList.remove("is-locked");
    resetBrackets();
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };

  const isField = (node) => {
    if (!node || node === document.documentElement || node === document.body) return false;
    return Boolean(node.closest?.(FIELD_SELECTOR));
  };

  const findTarget = (node) => {
    if (!node || node === document.documentElement || node === document.body) return null;
    if (isField(node)) return null;
    const target = node.closest?.(TARGET_SELECTOR);
    if (!target) return null;
    if (target.closest?.(".site-noise, .target-cursor, .neon-glyphs-canvas")) return null;
    return target;
  };

  document.addEventListener(
    "pointermove",
    (event) => {
      if (!isMouseEvent(event)) {
        mouseActive = false;
        root.classList.remove("is-visible");
        document.documentElement.classList.remove("has-target-cursor");
        return;
      }

      mouseActive = true;
      document.documentElement.classList.add("has-target-cursor");
      x = event.clientX;
      y = event.clientY;
      root.classList.add("is-visible");

      const under = document.elementFromPoint(event.clientX, event.clientY);
      if (isField(under)) {
        locked = null;
        root.classList.add("is-hidden-for-field");
        document.documentElement.classList.add("has-target-cursor-field");
        schedule();
        return;
      }

      root.classList.remove("is-hidden-for-field");
      document.documentElement.classList.remove("has-target-cursor-field");
      locked = findTarget(under);
      schedule();
    },
    { passive: true }
  );

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!isMouseEvent(event)) return;
      root.classList.add("is-pressed");
    },
    { passive: true }
  );

  document.addEventListener(
    "pointerup",
    (event) => {
      if (!isMouseEvent(event)) return;
      root.classList.remove("is-pressed");
    },
    { passive: true }
  );

  document.addEventListener(
    "pointerleave",
    () => {
      mouseActive = false;
      locked = null;
      root.classList.remove("is-visible", "is-locked", "is-pressed");
    },
    { passive: true }
  );

  window.addEventListener(
    "scroll",
    () => {
      if (locked) schedule();
    },
    { passive: true }
  );

  resetBrackets();
})();
