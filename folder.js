/* Folder — ported from React Bits (https://reactbits.dev/components/folder), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Lean flap/solid port for this static site: no WebGL glass, no drag. Mouse tilt/peek
 * only when event.pointerType === "mouse". Touch and keyboard open/close and activate items.
 */
(() => {
  const MAX_ITEMS = 6;
  const STEP = 1 / 240;
  const FLAP_REST = [
    { x: 0.16, rise: 0, r: 3 },
    { x: -0.17, rise: 0.05, r: -3.5 },
    { x: 0, rise: 0.1, r: 0.5 },
    { x: 0.25, rise: 0.08, r: 5 },
    { x: -0.25, rise: 0.09, r: -5.5 },
    { x: 0.08, rise: 0.12, r: 1.5 }
  ];
  const SPREAD_TURN = [4, -5, 3, -6, 5, -3];
  const SPREAD_DROP = [0.03, -0.04, 0.05, -0.02, 0.04, -0.05];
  const FLAP_ANGLES = { open: -64, receive: -30, peek: -15, rest: 0 };

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const mixRgb = (rgb, target, amount) => rgb.map((c, i) => Math.round(c + (target[i] - c) * amount));
  const rgbString = (rgb) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  const luma = (rgb) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;

  const parseColor = (() => {
    let context = null;
    const cache = new Map();
    return (value) => {
      const key = String(value);
      if (cache.has(key)) return cache.get(key);
      let rgb = [201, 255, 74];
      context ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      if (context) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = "#c9ff4a";
        context.fillStyle = key;
        context.fillRect(0, 0, 1, 1);
        rgb = Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
      }
      cache.set(key, rgb);
      return rgb;
    };
  })();

  const multiply = (a, b) => {
    const out = new Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[row] * b[col * 4] + a[4 + row] * b[col * 4 + 1] + a[8 + row] * b[col * 4 + 2] + a[12 + row] * b[col * 4 + 3];
      }
    }
    return out;
  };
  const chain = (...list) => list.reduce(multiply);
  const move = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const stretch = (x, y) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const turnX = (degrees) => {
    const r = (degrees * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  };
  const turnY = (degrees) => {
    const r = (degrees * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  };
  const turnZ = (degrees) => {
    const r = (degrees * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  };
  const matrixCss = (m) => `matrix3d(${m.map((v) => (Math.abs(v) < 1e-7 ? 0 : Number(v.toFixed(6)))).join(", ")})`;

  const measureFolder = (scale, labelWidth, hasLabel, tabPosition) => {
    const w = 224 * scale;
    const h = 176 * scale;
    const tabH = 20 * scale;
    const r = 12 * scale;
    const shoulder = tabH * 0.75;
    const frontTop = tabH + h * 0.3;
    const corners = [r, r, r, r];
    const maxTab = w - corners[0] - corners[1] - shoulder * 2 - 10 * scale;
    const tabW = clamp(hasLabel ? labelWidth + 14 * scale + shoulder : w * 0.34, Math.min(w * 0.3, maxTab), maxTab);
    const tabX =
      tabPosition === "left"
        ? corners[0] + 5 * scale + shoulder
        : tabPosition === "center"
          ? (w - tabW) / 2
          : w - corners[1] - 5 * scale - shoulder - tabW;
    const docW = w * 0.54;
    return {
      scale,
      w,
      h,
      tabH,
      r,
      shoulder,
      corners,
      tabW,
      tabX,
      frontTop,
      frontH: tabH + h - frontTop,
      docW,
      docH: docW * 1.22
    };
  };

  const backPath = (g) => {
    const { w, h, tabX, tabW, tabH, shoulder } = g;
    const [tl, tr, br, bl] = g.corners;
    const top = tabH;
    const bottom = tabH + h;
    return [
      `M 0 ${top + tl}`,
      `Q 0 ${top} ${tl} ${top}`,
      `L ${tabX - shoulder} ${top}`,
      `C ${tabX} ${top} ${tabX} 0 ${tabX + shoulder} 0`,
      `L ${tabX + tabW - shoulder} 0`,
      `C ${tabX + tabW} 0 ${tabX + tabW} ${top} ${tabX + tabW + shoulder} ${top}`,
      `L ${w - tr} ${top}`,
      `Q ${w} ${top} ${w} ${top + tr}`,
      `L ${w} ${bottom - br}`,
      `Q ${w} ${bottom} ${w - br} ${bottom}`,
      `L ${bl} ${bottom}`,
      `Q 0 ${bottom} 0 ${bottom - bl}`,
      "Z"
    ].join(" ");
  };

  const placeFlap = (rank, count, phase, layout, g, pointer) => {
    const rest = FLAP_REST[rank] ?? FLAP_REST[FLAP_REST.length - 1];
    const floor = g.tabH + g.h - 5 * g.scale - g.docH / 2;
    const mid = (count - 1) / 2;
    if (phase === "open") {
      const lift = g.tabH - g.h * 0.12;
      const gap = 10 * g.scale;
      // Keep the fan inside the card so leftmost/rightmost papers do not clip the viewport
      const fit = Math.min(0.82, (g.w * 1.85 - gap * (count - 1)) / (count * g.docW));
      const step = g.docW * fit + gap;
      const tidy = layout === "row";
      return {
        x: g.w / 2 + (rank - mid) * step,
        y: lift + (tidy ? 0 : SPREAD_DROP[rank] * g.h * 0.55),
        z: 24,
        r: tidy ? 0 : SPREAD_TURN[rank] * 0.45,
        ry: 0,
        s: fit
      };
    }
    const part = phase === "receive" ? 1.7 : phase === "peek" ? 1.3 : 1;
    const x = g.w / 2 + rest.x * g.w * part;
    if (phase === "rest") return { x, y: floor - rest.rise * g.h, z: 0, r: rest.r, ry: 0, s: 1 };
    const near = phase === "peek" && pointer != null ? Math.max(0, 1 - Math.abs(pointer - x) / (g.w * 0.32)) : 0;
    const rise = rest.rise + (phase === "receive" ? 0.03 : 0.1);
    return { x, y: floor - rise * g.h - near * near * g.h * 0.09, z: 0, r: rest.r * 1.6, ry: 0, s: 1 };
  };

  const spring = (value) => ({ value, velocity: 0 });
  const integrate = (item, target, omega, zeta, dt) => {
    const k = omega * omega;
    const d = 2 * zeta * omega;
    const steps = Math.max(1, Math.ceil(dt / STEP));
    const step = dt / steps;
    for (let i = 0; i < steps; i++) {
      item.velocity += (k * (target - item.value) - d * item.velocity) * step;
      item.value += item.velocity * step;
    }
    return Math.abs(target - item.value) > 0.01 || Math.abs(item.velocity) > 0.01;
  };
  const snap = (item, value) => {
    item.value = value;
    item.velocity = 0;
  };

  const docHtml = (item) => {
    const title = item.title || "";
    const description = item.description || "";
    const cta = item.cta || "";
    const finished = Boolean(title || cta);
    if (finished) {
      return `<div class="folder-doc folder-doc--finished">${
        title ? `<span class="folder-doc-title"></span>` : ""
      }${description ? `<span class="folder-doc-text"></span>` : ""}${
        cta ? `<span class="folder-doc-cta"></span>` : ""
      }</div>`;
    }
    return `<div class="folder-doc"><span class="folder-doc-heading"></span><span class="folder-doc-line" style="width:92%"></span><span class="folder-doc-line" style="width:84%"></span><span class="folder-doc-line" style="width:88%"></span><span class="folder-doc-block"></span><span class="folder-doc-line" style="width:80%"></span><span class="folder-doc-line" style="width:62%"></span></div>`;
  };

  function mountFolder(root) {
    if (root.dataset.folderReady) return;
    root.dataset.folderReady = "1";

    let entries = [];
    try {
      entries = JSON.parse(root.dataset.items || "[]").slice(0, MAX_ITEMS);
    } catch {
      entries = [];
    }
    if (!entries.length) {
      entries = [
        { title: "Overview", description: root.dataset.description || "" },
        { title: "Open case study", cta: "Explore ↗", href: root.dataset.href || "#" }
      ];
    }

    const label = root.dataset.label || "";
    const color = root.dataset.color || "#c9ff4a";
    const paperColor = root.dataset.paper || "#f1f0e9";
    const tabPosition = root.dataset.tab || "right";
    const layout = root.dataset.layout || "spread";
    const scale = Math.max(0.3, Number(root.dataset.size) || 1);
    const bounce = clamp(Number(root.dataset.bounce) || 0.4, 0, 1);
    const speed = clamp(Number(root.dataset.speed) || 1, 0.2, 3);
    const tiltAmt = clamp(Number(root.dataset.tilt) || 0.5, 0, 1.5);
    const peekEnabled = root.dataset.peek !== "false";
    const intro = root.dataset.intro !== "false";
    const closeOutside = root.dataset.closeOutside !== "false";
    const zoomOnClick = root.dataset.zoom !== "false";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const measureEl = document.createElement("span");
    measureEl.className = "folder-tab-text folder-measure";
    measureEl.setAttribute("aria-hidden", "true");
    measureEl.textContent = label;
    root.append(measureEl);
    let labelWidth = measureEl.offsetWidth;
    let g = measureFolder(scale, labelWidth, Boolean(label), tabPosition);

    const rgb = parseColor(color);
    const paper = parseColor(paperColor);
    const backTone = mixRgb(rgb, [0, 0, 0], 0.16);

    const applyVars = () => {
      g = measureFolder(scale, labelWidth, Boolean(label), tabPosition);
      root.style.setProperty("--folder-rgb", rgb.join(", "));
      root.style.setProperty("--folder-base", rgbString(rgb));
      root.style.setProperty("--folder-front-top", rgbString(mixRgb(rgb, [255, 255, 255], 0.12)));
      root.style.setProperty("--folder-front-bottom", rgbString(mixRgb(rgb, [0, 0, 0], 0.06)));
      root.style.setProperty("--folder-inside-top", rgbString(mixRgb(rgb, [0, 0, 0], 0.08)));
      root.style.setProperty("--folder-inside-bottom", rgbString(backTone));
      root.style.setProperty("--folder-tab-ink", luma(backTone) > 0.6 ? "rgba(0, 0, 0, 0.72)" : "rgba(255, 255, 255, 0.92)");
      root.style.setProperty("--folder-paper", rgbString(paper));
      root.style.setProperty("--folder-paper-ink", rgbString(mixRgb(paper, [0, 0, 0], 0.11)));
      root.style.setProperty("--folder-paper-ink-strong", rgbString(mixRgb(paper, [0, 0, 0], 0.28)));
      root.style.setProperty("--folder-paper-text", rgbString(mixRgb(paper, [0, 0, 0], 0.72)));
      root.style.setProperty("--folder-w", `${g.w}px`);
      root.style.setProperty("--folder-h", `${g.h}px`);
      root.style.setProperty("--folder-tab-h", `${g.tabH}px`);
      root.style.setProperty("--folder-front-y", `${g.frontTop}px`);
      root.style.setProperty("--folder-front-h", `${g.frontH}px`);
      root.style.setProperty("--folder-r", `${g.r}px`);
      root.style.setProperty("--folder-front-radius", `${g.r}px`);
      root.style.setProperty("--folder-doc-w", `${g.docW}px`);
      root.style.setProperty("--folder-doc-h", `${g.docH}px`);
      root.style.setProperty("--folder-depth", `${Math.round(Math.max(g.w, g.h) * 5)}px`);
      root.style.setProperty("--folder-scale", String(scale));
    };
    applyVars();

    root.classList.add("folder-root");
    root.dataset.mode = "flap";
    root.dataset.variant = "solid";
    root.dataset.theme = "light";

    const stage = document.createElement("div");
    stage.className = "folder-stage";
    stage.tabIndex = 0;
    stage.setAttribute("role", "button");
    stage.setAttribute("aria-expanded", "false");
    stage.setAttribute("aria-label", label ? `${label} folder` : "Project folder");

    const ground = document.createElement("span");
    ground.className = "folder-layer folder-ground";
    ground.setAttribute("aria-hidden", "true");

    const shape = backPath(g);
    const back = document.createElement("div");
    back.className = "folder-layer folder-back";
    back.setAttribute("aria-hidden", "true");
    back.innerHTML = `<div class="folder-back-fill"></div><svg class="folder-back-rim" width="${g.w}" height="${g.tabH + g.h}" viewBox="0 0 ${g.w} ${g.tabH + g.h}"><path class="folder-focus" d="${shape}"/></svg>`;
    const fill = back.querySelector(".folder-back-fill");
    fill.style.clipPath = `path('${shape}')`;
    if (label) {
      const tab = document.createElement("span");
      tab.className = "folder-tab-text";
      tab.style.left = `${g.tabX}px`;
      tab.style.width = `${g.tabW}px`;
      tab.textContent = label;
      back.append(tab);
    }

    const itemNodes = [];
    entries.forEach((item, index) => {
      const node = document.createElement("div");
      node.className = "folder-layer folder-item";
      node.dataset.folderItem = String(index);
      node.innerHTML = docHtml(item);
      const titleEl = node.querySelector(".folder-doc-title");
      const textEl = node.querySelector(".folder-doc-text");
      const ctaEl = node.querySelector(".folder-doc-cta");
      if (titleEl) titleEl.textContent = item.title || "";
      if (textEl) textEl.textContent = item.description || "";
      if (ctaEl) ctaEl.textContent = item.cta || "";
      node.tabIndex = -1;
      itemNodes.push(node);
    });

    const front = document.createElement("div");
    front.className = "folder-layer folder-front";
    front.dataset.face = "outer";
    front.setAttribute("aria-hidden", "true");
    front.innerHTML = `<div class="folder-face folder-face-outer"></div>`;

    stage.append(ground, back, ...itemNodes, front);
    root.append(stage);

    let open = false;
    let focus = -1;
    let hovered = false;
    let pointerX = 0;
    let pointerY = 0;
    let hoveredItem = -1;
    let mouseActive = false;
    const state = {
      raf: 0,
      last: 0,
      front: spring(0),
      rx: spring(0),
      ry: spring(0),
      lift: spring(0),
      squash: spring(1),
      items: entries.map(() => ({
        x: spring(0),
        y: spring(0),
        z: spring(0),
        r: spring(0),
        ry: spring(0),
        s: spring(1),
        hover: spring(0),
        mx: spring(0),
        my: spring(0),
        alpha: spring(1),
        localX: 0,
        localY: 0
      })),
      intro: { phase: intro && !reduce ? "wait" : "done", start: 0 },
      appear: intro && !reduce ? 0 : 1
    };

    const setOpen = (next) => {
      if (next === open) return;
      open = next;
      stage.setAttribute("aria-expanded", String(next));
      if (next) root.dataset.open = "";
      else {
        root.removeAttribute("data-open");
        focus = -1;
      }
      itemNodes.forEach((node, index) => {
        const interactive = next || focus === index;
        node.tabIndex = interactive ? 0 : -1;
        if (interactive) node.setAttribute("role", "button");
        else node.removeAttribute("role");
      });
      wake();
    };

    const paint = () => {
      const angle = state.front.value;
      // Flap hinge at the folder bottom (React Bits): rest sits at frontTop covering
      // the lower pages; open turnX drops the front downward toward the viewer.
      const frontMatrix = chain(
        move(g.w / 2, g.tabH + g.h, 2 * g.scale),
        turnY(state.ry.value * 0.35),
        turnX(state.rx.value * 0.25),
        turnX(angle),
        move(-g.w / 2, -g.frontH, 0),
        stretch(state.squash.value, 2 - state.squash.value)
      );
      front.style.transform = matrixCss(frontMatrix);
      front.style.setProperty("--folder-glint", String(clamp((-angle / 64) * 0.18, 0, 0.18)));
      front.style.setProperty("--folder-dim", String(clamp((-angle / 64) * 0.12, 0, 0.12)));
      ground.style.transform = matrixCss(chain(move(0, g.tabH + g.h * 0.92 + state.lift.value * 8, -40), stretch(1.05 - state.lift.value * 0.08, 1)));
      back.style.transform = matrixCss(
        chain(move(g.w / 2, g.tabH + g.h / 2, -2), turnY(state.ry.value * 0.2), turnX(state.rx.value * 0.15), move(-g.w / 2, -(g.tabH + g.h / 2), 0))
      );
      root.style.opacity = String(state.appear);

      state.items.forEach((item, index) => {
        const node = itemNodes[index];
        if (!node) return;
        const matrix = chain(
          move(item.x.value, item.y.value, item.z.value),
          turnZ(item.r.value),
          turnY(item.ry.value),
          turnX(item.mx.value * 8),
          turnY(item.my.value * -8),
          stretch(item.s.value * (1 + item.hover.value * 0.04), item.s.value * (1 + item.hover.value * 0.04)),
          move(-g.docW / 2, -g.docH / 2, 0)
        );
        node.style.transform = matrixCss(matrix);
        node.style.opacity = String(item.alpha.value);
        // When open, papers sit above the front flap so CTA labels stay readable
        const baseZ = open ? 50 : 10;
        node.style.zIndex = String(baseZ + index + (focus === index ? 40 : 0) + Math.round(item.hover.value * 5));
        node.style.setProperty("--folder-lift", String(item.hover.value));
        node.dataset.open = open ? "1" : "0";
      });
    };

    const frame = (now) => {
      state.raf = 0;
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;
      let alive = false;

      if (state.intro.phase === "run") {
        const t = (now / 1000 - state.intro.start) * speed;
        state.appear = clamp(t / 0.45, 0, 1);
        if (t < 0.55) {
          state.front.value = FLAP_ANGLES.open * (1 - clamp((t - 0.15) / 0.4, 0, 1));
        } else {
          state.intro.phase = "done";
          snap(state.front, 0);
        }
        alive = true;
      }

      const phase = open ? "open" : mouseActive && hovered && peekEnabled ? "peek" : "rest";
      const frontTarget = open ? FLAP_ANGLES.open : mouseActive && hovered && peekEnabled ? FLAP_ANGLES.peek : FLAP_ANGLES.rest;
      const zeta = open ? 1 - 0.55 * bounce : 1;
      if (reduce) snap(state.front, frontTarget);
      else alive = integrate(state.front, frontTarget, 14 * speed, zeta, dt) || alive;

      const tiltX = mouseActive && hovered ? pointerY * tiltAmt * 6 : 0;
      const tiltY = mouseActive && hovered ? pointerX * tiltAmt * 8 : 0;
      if (reduce) {
        snap(state.rx, 0);
        snap(state.ry, 0);
        snap(state.lift, open ? 1 : 0);
        snap(state.squash, 1);
      } else {
        alive = integrate(state.rx, tiltX, 10 * speed, 0.9, dt) || alive;
        alive = integrate(state.ry, tiltY, 10 * speed, 0.9, dt) || alive;
        alive = integrate(state.lift, open ? 1 : hovered && mouseActive ? 0.35 : 0, 12 * speed, 0.85, dt) || alive;
        alive = integrate(state.squash, open ? 1 : 1, 16 * speed, 0.8, dt) || alive;
      }

      const count = entries.length;
      const pointer = mouseActive ? g.w / 2 + pointerX * (g.w * 0.45) : null;
      state.items.forEach((item, index) => {
        let pose = placeFlap(index, count, phase, layout, g, pointer);
        if (focus === index && open) {
          pose = { x: g.w / 2, y: g.tabH - g.h * 0.08, z: 60, r: 0, ry: 0, s: 1.35 };
        }
        const itemZeta = 1 - 0.4 * bounce;
        if (reduce) {
          snap(item.x, pose.x);
          snap(item.y, pose.y);
          snap(item.z, pose.z);
          snap(item.r, pose.r);
          snap(item.ry, pose.ry);
          snap(item.s, pose.s);
          snap(item.hover, hoveredItem === index && mouseActive ? 1 : 0);
          snap(item.mx, 0);
          snap(item.my, 0);
          snap(item.alpha, 1);
        } else {
          alive = integrate(item.x, pose.x, 16 * speed, itemZeta, dt) || alive;
          alive = integrate(item.y, pose.y, 16 * speed, itemZeta, dt) || alive;
          alive = integrate(item.z, pose.z, 16 * speed, itemZeta, dt) || alive;
          alive = integrate(item.r, pose.r, 14 * speed, itemZeta, dt) || alive;
          alive = integrate(item.ry, pose.ry, 14 * speed, itemZeta, dt) || alive;
          alive = integrate(item.s, pose.s, 16 * speed, itemZeta, dt) || alive;
          alive = integrate(item.hover, hoveredItem === index && mouseActive ? 1 : 0, 18 * speed, 0.85, dt) || alive;
          alive =
            integrate(item.mx, hoveredItem === index && mouseActive ? item.localX : 0, 14 * speed, 0.9, dt) || alive;
          alive =
            integrate(item.my, hoveredItem === index && mouseActive ? item.localY : 0, 14 * speed, 0.9, dt) || alive;
          alive = integrate(item.alpha, 1, 12 * speed, 1, dt) || alive;
        }
      });

      paint();
      if (alive || state.intro.phase === "run") state.raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!state.raf) {
        state.last = 0;
        state.raf = requestAnimationFrame(frame);
      }
    };

    const beginIntro = () => {
      if (state.intro.phase !== "wait") return;
      state.intro.phase = "run";
      state.intro.start = performance.now() / 1000;
      root.style.opacity = "0";
      wake();
    };

    if (state.intro.phase === "wait") {
      root.style.opacity = "0";
      if (typeof IntersectionObserver === "undefined") beginIntro();
      else {
        const observer = new IntersectionObserver(
          (entriesObs) => {
            if (!entriesObs.some((e) => e.isIntersecting)) return;
            observer.disconnect();
            beginIntro();
          },
          { threshold: 0.2 }
        );
        observer.observe(root);
      }
    } else wake();

    const activateItem = (index) => {
      const item = entries[index];
      if (!item) return;
      if (!open) {
        setOpen(true);
        return;
      }
      if (item.href) {
        const external = item.external === true || /^https?:\/\//i.test(item.href) || /^mailto:/i.test(item.href);
        if (external) {
          window.open(item.href, "_blank", "noopener,noreferrer");
        } else {
          window.location.href = item.href;
        }
        return;
      }
      if (zoomOnClick) {
        focus = focus === index ? -1 : index;
        wake();
      }
    };

    stage.addEventListener("click", (event) => {
      if (event.target.closest("[data-folder-item]")) return;
      if (focus >= 0) {
        focus = -1;
        wake();
        return;
      }
      setOpen(!open);
    });
    stage.addEventListener("keydown", (event) => {
      if (event.target !== stage) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpen(!open);
      }
    });

    itemNodes.forEach((node, index) => {
      node.addEventListener("click", (event) => {
        event.stopPropagation();
        activateItem(index);
      });
      node.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        activateItem(index);
      });
    });

    stage.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") {
        mouseActive = false;
        return;
      }
      mouseActive = true;
      const box = root.getBoundingClientRect();
      pointerX = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1.5, 1.5);
      pointerY = clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1.5, 1.5);
      const target = event.target.closest?.("[data-folder-item]");
      hoveredItem = target && root.contains(target) ? Number(target.getAttribute("data-folder-item")) : -1;
      if (target && hoveredItem >= 0) {
        const rect = target.getBoundingClientRect();
        const item = state.items[hoveredItem];
        if (item) {
          item.localX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
          item.localY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
        }
      }
      if (!hovered) {
        hovered = true;
      }
      wake();
    });
    stage.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse") return;
      hovered = false;
      hoveredItem = -1;
      mouseActive = false;
      wake();
    });
    stage.addEventListener("pointerdown", (event) => {
      // Touch/pen open via click handler; ignore mouse-only extras.
      if (event.pointerType === "mouse") mouseActive = true;
    });

    document.addEventListener("pointerdown", (event) => {
      if (root.contains(event.target)) return;
      if (focus >= 0) {
        focus = -1;
        wake();
      }
      if (open && closeOutside) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (focus >= 0) {
        focus = -1;
        wake();
        return;
      }
      if (open && closeOutside) setOpen(false);
    });

    document.fonts?.ready.then(() => {
      labelWidth = measureEl.offsetWidth;
      applyVars();
      const path = backPath(g);
      fill.style.clipPath = `path('${path}')`;
      const svg = back.querySelector(".folder-back-rim");
      if (svg) {
        svg.setAttribute("width", String(g.w));
        svg.setAttribute("height", String(g.tabH + g.h));
        svg.setAttribute("viewBox", `0 0 ${g.w} ${g.tabH + g.h}`);
        const focusPath = svg.querySelector(".folder-focus");
        if (focusPath) focusPath.setAttribute("d", path);
      }
      const tab = back.querySelector(".folder-tab-text:not(.folder-measure)");
      if (tab) {
        tab.style.left = `${g.tabX}px`;
        tab.style.width = `${g.tabW}px`;
      }
      wake();
    });
  }

  document.querySelectorAll("[data-folder]").forEach(mountFolder);
})();
