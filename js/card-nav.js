/* Card Nav — ported from React Bits (https://reactbits.dev/components/card-nav), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 */
(() => {
  const shell = document.querySelector("[data-card-nav]");
  if (!shell) return;

  const root = shell.querySelector(".card-nav");
  const panel = shell.querySelector(".card-nav__panel");
  const bar = shell.querySelector(".card-nav__bar");
  const menuBtn = shell.querySelector(".card-nav__menu");
  const content = shell.querySelector(".card-nav__content");
  const cardsWrap = shell.querySelector(".card-nav__cards");
  const cta = shell.querySelector(".card-nav__cta");
  if (!root || !panel || !bar || !menuBtn || !content || !cardsWrap) return;

  document.body.classList.add("has-card-nav");

  const NARROW = 560;
  const CELL = 14;
  const OPEN_MS = 340;
  const CLOSE_MS = 280;
  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Site palette (ink / paper / acid)
  const vars = {
    "--cn-max": "800px",
    "--cn-bar": "60px",
    "--cn-inset": "8px",
    "--cn-gap": "8px",
    "--cn-radius": "18px",
    "--cn-logo": "28px",
    "--cn-card": "176px",
    "--cn-panel": "rgba(12, 13, 12, 0.78)",
    "--cn-edge": "rgba(241, 240, 233, 0.12)",
    "--cn-highlight": "rgba(241, 240, 233, 0.08)",
    "--cn-shadow": "0 24px 48px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
    "--cn-text": "#f1f0e9",
    "--cn-muted": "rgba(241, 240, 233, 0.56)",
    "--cn-hover": "rgba(241, 240, 233, 0.08)",
    "--cn-ring": "rgba(201, 255, 74, 0.85)",
    "--cn-tile": "linear-gradient(180deg, #1a1b18 0%, #111310 100%)",
    "--cn-tile-rim":
      "inset 0 0 0 1px rgba(241, 240, 233, 0.08), inset 0 1px 0 rgba(241, 240, 233, 0.1), 0 4px 10px -4px rgba(0, 0, 0, 0.6)",
    "--cn-cta": "#c9ff4a",
    "--cn-cta-ink": "#0c0d0c",
    "--cn-cta-shadow": "inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 6px 16px -6px rgba(0, 0, 0, 0.45)",
    "--cn-cta-hover": "brightness(1.08)",
    "--cn-blur": "blur(20px) saturate(1.4)"
  };
  Object.entries(vars).forEach(([key, value]) => root.style.setProperty(key, value));

  // GitHub CTA stays on the bar only — never clone into the expanded menu.
  shell.querySelectorAll(".card-nav__cta--wide").forEach((node) => node.remove());

  const cardEls = Array.from(cardsWrap.querySelectorAll(".card-nav__card"));
  let open = false;
  let shown = false;
  let narrow = false;
  const state = { height: 0, bar: 60 };

  // Pixel-grid mask — created lazily on first Menu open (zero load cost).
  // Offscreen 1px/cell canvas drives mask-image with crisp pixel scaling.
  let mask = null;
  let progress = 0;
  let animDir = 0;
  let raf = 0;
  let last = 0;

  const setLinkTabIndex = () => {
    content.querySelectorAll(".card-nav__link").forEach((link) => {
      link.tabIndex = open ? 0 : -1;
    });
    if (cta) cta.tabIndex = 0;
  };

  const clearMask = () => {
    panel.style.removeProperty("-webkit-mask-image");
    panel.style.removeProperty("mask-image");
    panel.style.removeProperty("-webkit-mask-size");
    panel.style.removeProperty("mask-size");
    panel.style.removeProperty("-webkit-mask-repeat");
    panel.style.removeProperty("mask-repeat");
    panel.style.removeProperty("-webkit-mask-position");
    panel.style.removeProperty("mask-position");
    panel.removeAttribute("data-pixel-mask");
  };

  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  };

  const ensureMask = () => {
    if (mask) return mask;
    const canvas = document.createElement("canvas");
    mask = {
      canvas,
      ctx: canvas.getContext("2d", { alpha: true, willReadFrequently: true }),
      cols: 0,
      rows: 0,
      barRows: 0,
      order: [],
      pixels: null
    };
    return mask;
  };

  const rebuildGrid = (reshuffle) => {
    const m = ensureMask();
    const width = Math.max(1, panel.offsetWidth);
    const fullHeight = Math.max(state.bar, state.bar + Math.max(0, state.height));
    const cols = Math.max(1, Math.ceil(width / CELL));
    const rows = Math.max(1, Math.ceil(fullHeight / CELL));
    const barRows = Math.max(1, Math.min(rows, Math.ceil(state.bar / CELL)));
    const sizeChanged = m.cols !== cols || m.rows !== rows || m.barRows !== barRows;

    if (sizeChanged) {
      m.cols = cols;
      m.rows = rows;
      m.barRows = barRows;
      m.canvas.width = cols;
      m.canvas.height = rows;
      m.pixels = m.ctx.createImageData(cols, rows);
    }

    if (reshuffle || !m.order.length || sizeChanged) {
      const cells = [];
      for (let y = barRows; y < rows; y++) {
        for (let x = 0; x < cols; x++) cells.push(y * cols + x);
      }
      m.order = shuffle(cells);
    }
    return m;
  };

  const paintMask = (p) => {
    const m = rebuildGrid(false);
    const { ctx, cols, barRows, order, pixels } = m;
    const data = pixels.data;
    data.fill(0);

    // Keep the top bar fully visible while the dropdown footprint dissolves.
    for (let y = 0; y < barRows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 255;
      }
    }

    const count = order.length;
    const lit = count === 0 ? 0 : Math.round(Math.max(0, Math.min(1, p)) * count);
    for (let k = 0; k < lit; k++) {
      const i = order[k] * 4;
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 255;
    }

    ctx.putImageData(pixels, 0, 0);
    // Tiny canvas (1px/cell) — toDataURL is cheap and keeps edges crisp via mask-size.
    const url = `url(${m.canvas.toDataURL("image/png")})`;
    panel.dataset.pixelMask = "";
    panel.style.setProperty("-webkit-mask-image", url);
    panel.style.setProperty("mask-image", url);
    panel.style.setProperty("-webkit-mask-size", "100% 100%");
    panel.style.setProperty("mask-size", "100% 100%");
    panel.style.setProperty("-webkit-mask-repeat", "no-repeat");
    panel.style.setProperty("mask-repeat", "no-repeat");
    panel.style.setProperty("-webkit-mask-position", "0 0");
    panel.style.setProperty("mask-position", "0 0");
  };

  const applyExpandedLayout = (expanded) => {
    state.bar = parseFloat(getComputedStyle(panel).getPropertyValue("--cn-bar")) || 60;
    panel.style.height = `${state.bar + (expanded ? Math.max(0, state.height) : 0)}px`;
    cardEls.forEach((card) => {
      if (!card || card.hidden) return;
      card.style.transform = "";
      card.style.opacity = "";
    });
  };

  const finishClose = () => {
    progress = 0;
    animDir = 0;
    shown = false;
    root.removeAttribute("data-shown");
    clearMask();
    applyExpandedLayout(false);
  };

  const finishOpen = () => {
    progress = 1;
    animDir = 0;
    clearMask();
    applyExpandedLayout(true);
  };

  const tick = (now) => {
    raf = 0;
    const dt = last ? Math.min(64, now - last) : 16.67;
    last = now;

    if (animDir === 0) return;

    const rate = animDir > 0 ? 1 / OPEN_MS : 1 / CLOSE_MS;
    progress = Math.max(0, Math.min(1, progress + animDir * rate * dt));
    paintMask(progress);

    if (animDir > 0 && progress >= 1) {
      finishOpen();
      return;
    }
    if (animDir < 0 && progress <= 0) {
      finishClose();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  const cancelAnim = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    last = 0;
  };

  const refresh = () => {
    state.height = content.offsetHeight;
    applyExpandedLayout(shown || open || progress > 0);
    if (!reduce && (animDir !== 0 || (shown && progress < 1 && progress > 0))) {
      paintMask(progress);
    }
  };

  const setOpen = (next) => {
    if (next === open && animDir === 0) return;

    open = next;
    menuBtn.setAttribute("aria-expanded", String(next));
    content.setAttribute("aria-hidden", String(!next));
    const openWord = menuBtn.querySelector(".card-nav__word--open");
    const closeWord = menuBtn.querySelector(".card-nav__word--close");

    if (next) {
      shown = true;
      root.dataset.open = "";
      root.dataset.shown = "";
      if (openWord) openWord.setAttribute("aria-hidden", "true");
      if (closeWord) closeWord.setAttribute("aria-hidden", "false");
    } else {
      root.removeAttribute("data-open");
      if (openWord) openWord.setAttribute("aria-hidden", "false");
      if (closeWord) closeWord.setAttribute("aria-hidden", "true");
    }
    setLinkTabIndex();

    if (reduce) {
      cancelAnim();
      if (next) {
        state.height = content.offsetHeight;
        finishOpen();
      } else {
        finishClose();
      }
      return;
    }

    state.height = content.offsetHeight;
    applyExpandedLayout(true);

    if (next) {
      const startingFresh = progress <= 0 && animDir === 0;
      rebuildGrid(startingFresh);
      animDir = 1;
      if (progress >= 1) {
        finishOpen();
        return;
      }
    } else {
      if (progress <= 0 && animDir === 0) {
        finishClose();
        return;
      }
      if (progress >= 1) rebuildGrid(false);
      animDir = -1;
    }

    cancelAnim();
    if (animDir !== 0) {
      paintMask(progress);
      wake();
    }
  };

  menuBtn.addEventListener("click", () => setOpen(!open));
  content.querySelectorAll(".card-nav__link").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  const measure = () => {
    narrow = root.offsetWidth < NARROW;
    if (narrow) root.dataset.narrow = "";
    else root.removeAttribute("data-narrow");
    setLinkTabIndex();
    refresh();
  };
  measure();
  new ResizeObserver(measure).observe(root);
  new ResizeObserver(refresh).observe(content);

  document.addEventListener("pointerdown", (event) => {
    if (!open || shell.contains(event.target)) return;
    setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !open) return;
    setOpen(false);
    menuBtn.focus();
  });

  const updateScrollBlend = () => {
    if (window.scrollY < 24) shell.dataset.atTop = "";
    else delete shell.dataset.atTop;
  };
  if (window.scrollY < 24) shell.dataset.atTop = "";
  window.addEventListener("scroll", updateScrollBlend, { passive: true });

  if (!reduce) {
    const width = panel.offsetWidth;
    const height = panel.offsetHeight || 60;
    const radius = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 18;
    panel.animate(
      [
        { clipPath: `inset(0px ${Math.max(0, (width - height) / 2)}px round ${height / 2}px)`, opacity: 0 },
        { clipPath: `inset(0px 0px round ${radius}px)`, opacity: 1 }
      ],
      { duration: 820, easing: EASE_OUT, fill: "backwards" }
    );
    Array.from(bar.children).forEach((child, index) => {
      child.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        { duration: 560, delay: 220 + index * 70, easing: EASE_OUT, fill: "backwards" }
      );
    });
  }

  refresh();
  setLinkTabIndex();
})();
