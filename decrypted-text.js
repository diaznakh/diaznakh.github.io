/* DecryptedText — ported from React Bits (https://reactbits.dev/text-animations/decrypted-text), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Lean vanilla port: IntersectionObserver scramble reveal once per element.
 * Site palette (--ink / --paper / --acid). Respects prefers-reduced-motion.
 */
(() => {
  const CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";
  const SPEED_MS = 60;
  const MAX_ITERATIONS = 18;
  const SELECTOR = [
    ".eyebrow",
    ".project-status",
    ".project-case-status",
    ".project-case-meta > span",
    ".capability-grid article > span",
    ".case-facts dt",
    ".case-results dt",
    ".project-outcomes dt",
    ".project-number",
    ".now-card-head",
    ".article-meta > span",
    "[data-decrypted-text]"
  ].join(",");

  const prefersReducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const scrambleChar = (original) => {
    if (/\s/.test(original)) return original;
    return CHARSET[(Math.random() * CHARSET.length) | 0];
  };

  const mount = (el) => {
    if (el.dataset.dtMounted === "1") return;
    el.dataset.dtMounted = "1";

    const text = (el.getAttribute("data-decrypted-text") || el.textContent || "").trim();
    if (!text) return;

    el.setAttribute("data-decrypted-text", text);
    el.setAttribute("aria-label", text);
    el.replaceChildren();

    const chars = Array.from(text).map((ch) => {
      const span = document.createElement("span");
      span.className = "dt-char" + (/\s/.test(ch) ? " is-space" : "");
      span.textContent = ch;
      span.dataset.final = ch;
      el.appendChild(span);
      return span;
    });

    const reveal = () => {
      if (el.dataset.dtDone === "1") return;
      el.dataset.dtDone = "1";

      if (prefersReducedMotion()) {
        chars.forEach((span) => {
          span.textContent = span.dataset.final;
          span.classList.remove("is-scrambled");
        });
        return;
      }

      let iteration = 0;
      const total = chars.length;
      const tick = () => {
        iteration += 1;
        const revealCount = Math.min(
          total,
          Math.ceil((iteration / MAX_ITERATIONS) * total)
        );

        chars.forEach((span, index) => {
          const final = span.dataset.final;
          if (/\s/.test(final)) {
            span.textContent = final;
            span.classList.remove("is-scrambled");
            return;
          }
          if (index < revealCount) {
            span.textContent = final;
            span.classList.remove("is-scrambled");
          } else {
            span.textContent = scrambleChar(final);
            span.classList.add("is-scrambled");
          }
        });

        if (revealCount < total) {
          window.setTimeout(tick, SPEED_MS);
        }
      };
      tick();
    };

    if (prefersReducedMotion()) {
      reveal();
      return;
    }

    if (!("IntersectionObserver" in window)) {
      reveal();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.disconnect();
          reveal();
          break;
        }
      },
      { threshold: 0.35, rootMargin: "0px 0px -8% 0px" }
    );
    observer.observe(el);
  };

  const boot = () => {
    document.querySelectorAll(SELECTOR).forEach(mount);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
