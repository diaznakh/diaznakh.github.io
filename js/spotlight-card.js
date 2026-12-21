/* Spotlight Card — ported from React Bits (https://reactbits.dev/components/spotlight-card), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Vanilla CSS/DOM port. Mouse-only (pointerType === "mouse" + fine pointer).
 * No WebGL. Acid-lime spotlight on dark card surfaces.
 */
(() => {
  const AUTO_SELECTORS = [
    ".capability-grid article",
    ".education-card",
    ".about-index .experience-list > article",
    ".case-architecture",
    ".case-facts > div",
    ".case-results dl > div",
    ".case-decisions > article",
    ".now-card",
    "[data-spotlight-card]"
  ].join(",");

  const LIGHT_SELECTORS = [
    ".case-facts > div",
    ".case-results dl > div",
    ".case-decisions > article"
  ].join(",");

  const canUsePointer = () =>
    window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

  const prefersReducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const enhance = (card) => {
    if (card.dataset.scMounted === "1") return;
    card.dataset.scMounted = "1";
    if (!card.hasAttribute("data-spotlight-card")) {
      card.setAttribute("data-spotlight-card", "");
    }

    if (card.matches(LIGHT_SELECTORS) && !card.hasAttribute("data-sc-theme")) {
      card.setAttribute("data-sc-theme", "light");
    }

    if (!canUsePointer() || prefersReducedMotion()) return;

    let frame = 0;
    let x = 0;
    let y = 0;

    const paint = () => {
      frame = 0;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty("--sc-x", `${x - bounds.left}px`);
      card.style.setProperty("--sc-y", `${y - bounds.top}px`);
    };

    const isMouseEvent = (event) => event.pointerType === "mouse";

    card.addEventListener("pointerenter", (event) => {
      if (!isMouseEvent(event)) return;
      card.classList.add("is-spotlight-active");
    });

    card.addEventListener("pointermove", (event) => {
      if (!isMouseEvent(event)) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    });

    card.addEventListener("pointerleave", (event) => {
      if (!isMouseEvent(event)) return;
      card.classList.remove("is-spotlight-active");
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
  };

  const boot = () => {
    document.querySelectorAll(AUTO_SELECTORS).forEach(enhance);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
