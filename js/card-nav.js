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
  const COVER = "#0c0d0c"; // --ink: hard-edged cover cells (no mask-image bilinear blur)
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

  // Pixel-grid reveal — lazy on first Menu open.
  // Full CSS-px canvas overlay paints hard ink fillRect covers over unlit cells.
  // Avoids CSS mask-image (Chromium bilinear-blurs scaled/composited masks).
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
    if (mask?.layer) {
      mask.layer.remove();
      mask.attached = false;
    }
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

  const cellRect = (x, y, cssW, cssH) => {
    const x0 = x * CELL;
    const y0 = y * CELL;
    return {
      x: x0,
      y: y0,
      w: Math.min(CELL, cssW - x0),
      h: Math.min(CELL, cssH - y0)
    };
  };

  const ensureMask = () => {
    if (mask) return mask;
    const layer = document.createElement("canvas");
    layer.className = "card-nav__pixel-mask";
    layer.setAttribute("aria-hidden", "true");
    const ctx = layer.getContext("2d", { alpha: true, willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    mask = {
      layer,
      ctx,
      cols: 0,
      rows: 0,
      barRows: 0,
      cssW: 0,
      cssH: 0,
      order: [],
      lit: -1,
      attached: false
    };
    return mask;
  };

  const rebuildGrid = (reshuffle) => {
    const m = ensureMask();
    const cssW = Math.max(1, Math.round(panel.offsetWidth));
    const cssH = Math.max(
      1,
      Math.round(Math.max(state.bar, state.bar + Math.max(0, state.height)))
    );
    const cols = Math.max(1, Math.ceil(cssW / CELL));
    const rows = Math.max(1, Math.ceil(cssH / CELL));
    const barRows = Math.max(1, Math.min(rows, Math.ceil(state.bar / CELL)));
    const sizeChanged =
      m.cols !== cols || m.rows !== rows || m.barRows !== barRows || m.cssW !== cssW || m.cssH !== cssH;

    if (sizeChanged) {
      m.cols = cols;
      m.rows = rows;
      m.barRows = barRows;
      m.cssW = cssW;
      m.cssH = cssH;
      m.lit = -1;
      // Bitmap == panel CSS box → 1:1 mapping, razor-sharp fillRect cells.
      m.layer.width = cssW;
      m.layer.height = cssH;
      m.layer.style.width = `${cssW}px`;
      m.layer.style.height = `${cssH}px`;
      m.ctx.imageSmoothingEnabled = false;
    }

    if (reshuffle || !m.order.length || sizeChanged) {
      const cells = [];
      for (let y = barRows; y < rows; y++) {
        for (let x = 0; x < cols; x++) cells.push(y * cols + x);
      }
      m.order = shuffle(cells);
      m.lit = -1;
    }
    return m;
  };

  const paintMask = (p) => {
    const m = rebuildGrid(false);
    const { ctx, layer, cols, rows, barRows, order, cssW, cssH } = m;
    const count = order.length;
    const lit = count === 0 ? 0 : Math.round(Math.max(0, Math.min(1, p)) * count);

    // Transparent where revealed; hard ink covers where still hidden.
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = COVER;

    const covered = new Uint8Array(cols * rows);
    covered.fill(1);
    for (let y = 0; y < barRows; y++) {
      for (let x = 0; x < cols; x++) covered[y * cols + x] = 0;
    }
    for (let k = 0; k < lit; k++) covered[order[k]] = 0;

    for (let y = barRows; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!covered[y * cols + x]) continue;
        const r = cellRect(x, y, cssW, cssH);
        if (r.w > 0 && r.h > 0) ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    if (!m.attached) {
      panel.appendChild(layer);
      m.attached = true;
    }
    m.lit = lit;
    panel.dataset.pixelMask = "";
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
