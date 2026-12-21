/* Carousel — ported from React Bits (https://reactbits.dev/components/carousel), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Vanilla port for this static site. Defaults match React Bits (tilt, dots, frame,
 * no arrows/autoplay/loop). Theme "site" remaps colors to --ink / --paper / --acid.
 * Hover brightness only under (hover: hover) and (pointer: fine) via CSS.
 */
(() => {
  const EFFECTS = ["tilt", "slide", "scale", "fade", "cube"];
  const STIFFNESS = 150;
  const DAMPING = 24;

  const THEMES = {
    dark: {
      "--carousel-frame": "rgba(38, 35, 46, 0.66)",
      "--carousel-frame-edge": "rgba(255, 255, 255, 0.08)",
      "--carousel-frame-highlight": "rgba(255, 255, 255, 0.07)",
      "--carousel-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
      "--carousel-tile": "linear-gradient(180deg, #3a3644 0%, #27242f 100%)",
      "--carousel-tile-edge": "rgba(255, 255, 255, 0.07)",
      "--carousel-tile-highlight": "rgba(255, 255, 255, 0.12)",
      "--carousel-tile-shadow": "0 4px 10px -4px rgba(0, 0, 0, 0.7)",
      "--carousel-ink": "#f4f4f5",
      "--carousel-muted": "rgba(244, 244, 245, 0.6)",
      "--carousel-faint": "rgba(255, 255, 255, 0.22)",
      "--carousel-soft": "rgba(255, 255, 255, 0.42)",
      "--carousel-badge": "rgba(255, 255, 255, 0.08)",
      "--carousel-hover": "brightness(1.12)",
      "--carousel-press": "brightness(0.8)"
    },
    light: {
      "--carousel-frame": "rgba(240, 240, 243, 0.8)",
      "--carousel-frame-edge": "rgba(24, 24, 27, 0.07)",
      "--carousel-frame-highlight": "rgba(255, 255, 255, 0.95)",
      "--carousel-frame-shadow": "0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)",
      "--carousel-tile": "linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)",
      "--carousel-tile-edge": "rgba(24, 24, 27, 0.08)",
      "--carousel-tile-highlight": "rgba(255, 255, 255, 1)",
      "--carousel-tile-shadow": "0 4px 10px -5px rgba(24, 24, 27, 0.25)",
      "--carousel-ink": "#27272a",
      "--carousel-muted": "rgba(39, 39, 42, 0.6)",
      "--carousel-faint": "rgba(24, 24, 27, 0.16)",
      "--carousel-soft": "rgba(24, 24, 27, 0.34)",
      "--carousel-badge": "rgba(24, 24, 27, 0.05)",
      "--carousel-hover": "brightness(0.97)",
      "--carousel-press": "brightness(0.92)"
    },
    site: {
      // Frame stays lighter than the card face so the 10px inset reads on every side.
      "--carousel-frame": "rgba(36, 38, 33, 0.96)",
      "--carousel-frame-edge": "rgba(241, 240, 233, 0.2)",
      "--carousel-frame-highlight": "rgba(201, 255, 74, 0.1)",
      "--carousel-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.75), 0 6px 16px -8px rgba(0, 0, 0, 0.45)",
      "--carousel-tile": "linear-gradient(145deg, rgba(201, 255, 74, 0.1), #0c0d0c 60%)",
      "--carousel-tile-edge": "rgba(241, 240, 233, 0.22)",
      "--carousel-tile-highlight": "rgba(201, 255, 74, 0.08)",
      "--carousel-tile-shadow": "0 4px 12px -4px rgba(0, 0, 0, 0.65)",
      "--carousel-ink": "#f1f0e9",
      "--carousel-muted": "#aeb0a8",
      // Inactive dots must stay readable on the dark frame (0.22 washed out at wide desktop).
      "--carousel-faint": "rgba(241, 240, 233, 0.45)",
      "--carousel-soft": "rgba(201, 255, 74, 0.55)",
      "--carousel-badge": "rgba(201, 255, 74, 0.14)",
      "--carousel-hover": "brightness(1.08)",
      "--carousel-press": "brightness(0.86)"
    }
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const wrap = (value, count) => ((value % count) + count) % count;
  const nearest = (offset, count) => wrap(offset + count / 2, count) - count / 2;
  const readBool = (root, name, fallback) => {
    const raw = root.getAttribute(name);
    if (raw == null) return fallback;
    return raw !== "false" && raw !== "0";
  };
  const readNumber = (root, name, fallback) => {
    const raw = root.getAttribute(name);
    if (raw == null || raw === "") return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  };
  const readString = (root, name, fallback) => {
    const raw = root.getAttribute(name);
    return raw == null || raw === "" ? fallback : raw;
  };

  const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const edgeMask = (size) => {
    const stops = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((t) => [
      smootherstep(t).toFixed(3),
      (t * size).toFixed(1)
    ]);
    const left = stops.map(([alpha, x]) => `rgba(0, 0, 0, ${alpha}) ${x}px`);
    const right = [...stops].reverse().map(([alpha, x]) => `rgba(0, 0, 0, ${alpha}) calc(100% - ${x}px)`);
    return `linear-gradient(to right, ${[...left, ...right].join(", ")})`;
  };

  const band = (value, max) => {
    if (value < 0) return -0.3 * (1 - Math.exp(value / 0.55));
    if (value > max) return max + 0.3 * (1 - Math.exp((max - value) / 0.55));
    return value;
  };

  const pose = (index, position, s) => {
    const offset = s.loop ? nearest(index - position, s.count) : index - position;
    const distance = Math.abs(offset);
    const near = Math.min(distance, 1);
    const result = {
      transform: "none",
      opacity: 1,
      visible: true,
      layer: 10 - Math.min(9, Math.round(distance * 2)),
      shade: 0,
      focus: 1
    };
    if (s.mode === "fade") {
      const half = Math.min(1, near * 2);
      result.visible = distance < 1;
      result.opacity = 1 - near * near * (3 - 2 * near);
      result.transform = `scale(${1 - 0.04 * near})`;
      result.focus = 1 - half * half * (3 - 2 * half);
      return result;
    }
    if (s.mode === "cube") {
      const half = s.cardWidth / 2;
      const turn = Math.sin(Math.PI * (position - Math.floor(position)));
      result.visible = distance < 1;
      result.transform = `scale(${1 - 0.12 * turn}) translateZ(${-half}px) rotateY(${clamp(offset, -1, 1) * 90}deg) translateZ(${half}px)`;
      result.shade = near * s.shade;
      return result;
    }
    let x = offset * s.span;
    result.visible = x > -(s.inset + s.cardWidth + 2) && x < s.width + s.bleed * 2 - s.inset + 2;
    result.focus = 1 - near * near * (3 - 2 * near);
    if (s.mode === "tilt") {
      result.visible = result.visible && distance < 1;
      result.transform = `translate3d(${x}px, 0, 0) rotateY(${-clamp(offset, -1, 1) * 90}deg)`;
    } else if (s.mode === "scale") {
      x -= Math.sign(offset) * near * s.cardWidth * 0.06;
      result.transform = `translate3d(${x}px, 0, 0) scale(${1 - 0.12 * near})`;
      result.opacity = 1 - 0.5 * near;
    } else {
      result.transform = `translate3d(${x}px, 0, 0)`;
    }
    return result;
  };

  const chevronSvg = (flip) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", flip ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    return svg;
  };

  function mountCarousel(root) {
    if (root.dataset.ready === "true") return;

    const items = Array.from(root.querySelectorAll(":scope > [data-carousel-item]"));
    const count = items.length;
    if (!count) return;

    const baseWidthAttr = readString(root, "data-base-width", "300");
    const baseWidthNum = Number(baseWidthAttr);
    const baseWidth = Number.isFinite(baseWidthNum) ? baseWidthNum : baseWidthAttr;
    const aspectRatio = clamp(readNumber(root, "data-aspect-ratio", 1.25), 0.3, 4);
    const peek = readNumber(root, "data-peek", 0);
    const gap = readNumber(root, "data-gap", 16);
    const radius = readNumber(root, "data-radius", 12);
    const frame = readBool(root, "data-frame", true);
    const effect = readString(root, "data-effect", "tilt");
    const indicator = readString(root, "data-indicator", "dots");
    const arrows = readBool(root, "data-arrows", false);
    const autoplay = readBool(root, "data-autoplay", false);
    const autoplayDelay = readNumber(root, "data-autoplay-delay", 3000);
    const pauseOnHover = readBool(root, "data-pause-on-hover", false);
    const loop = readBool(root, "data-loop", false);
    const draggable = readBool(root, "data-draggable", true);
    const round = readBool(root, "data-round", false);
    const initialIndex = readNumber(root, "data-initial-index", 0);
    const themeName = readString(root, "data-theme", "site");
    const fillHeight = readBool(root, "data-fill-height", false);
    const label = root.getAttribute("aria-label") || "Carousel";
    const mode = EFFECTS.includes(effect) ? effect : "tilt";
    const stacked = mode === "fade" || mode === "cube";
    const theme = THEMES[themeName] || THEMES.site;
    const controlsNeeded = count > 1 && (indicator !== "none" || arrows);
    const insideControls = frame && !round;
    const isNarrow = () => window.matchMedia("(max-width: 820px)").matches;
    // Narrow screens need taller cards so title, description, link, and dots stay readable.
    const activeAspect = () => (isNarrow() ? Math.min(aspectRatio, 0.78) : aspectRatio);
    const fillActive = () => fillHeight && !isNarrow();

    const maxWidth =
      typeof baseWidth === "number" && round && frame
        ? 20 + (baseWidth - 20) * Math.min(1, 1 / aspectRatio)
        : baseWidth;

    let width = typeof maxWidth === "number" ? Math.max(1, maxWidth - (frame ? 20 : 0)) : 300;
    let filledViewportHeight = 0;
    let active = clamp(Math.round(initialIndex), 0, count - 1);
    let reported = active;

    const slideRefs = [];
    const shadeRefs = [];
    const fillRefs = [];
    let counterEl = null;
    let engine = null;
    let previousActive = active;

    const computeLayout = () => {
      const ratio = activeAspect();
      const side = stacked || (round && frame) ? 0 : clamp(peek, 0, width * 0.2);
      const slot = Math.max(40, width - side * 2);
      const diameter = frame ? slot : Math.min(slot, slot / ratio);
      const cardWidth = round ? diameter : slot;
      let cardHeight = round ? diameter : slot / ratio;
      if (fillActive() && filledViewportHeight > 0) {
        cardHeight = Math.max(180, filledViewportHeight);
      }
      const clipped = !frame && !stacked;
      const bleed = clipped ? Math.round(Math.min(48, cardWidth * 0.12)) : 0;
      const inset = bleed + (width - cardWidth) / 2;
      return {
        count,
        mode,
        width,
        bleed,
        inset,
        cardWidth,
        cardHeight,
        clipped,
        span: cardWidth + Math.max(0, gap),
        loop: loop && count > 1,
        autoplay: autoplay && count > 1,
        autoplayDelay: Math.max(600, autoplayDelay),
        pauseOnHover,
        draggable: draggable && count > 1,
        bars: indicator === "bars",
        shade: themeName === "light" ? 0.3 : 0.6
      };
    };

    let settings = computeLayout();

    const container = document.createElement("div");
    container.className = `carousel-container${frame ? " has-frame" : ""}${round ? " is-round" : ""}${fillHeight ? " is-fill-height" : ""}`;
    container.setAttribute("role", "region");
    container.setAttribute("aria-roledescription", "carousel");
    container.setAttribute("aria-label", label);
    container.tabIndex = 0;
    Object.entries(theme).forEach(([key, value]) => container.style.setProperty(key, value));
    container.style.setProperty("--carousel-radius", `${round ? 9999 : Math.max(0, radius)}px`);
    if (typeof maxWidth === "number") {
      container.style.width = "100%";
      container.style.maxWidth = fillHeight ? "100%" : `${maxWidth}px`;
    } else {
      container.style.width = maxWidth;
      container.style.maxWidth = "100%";
    }
    const applyFillChrome = () => {
      if (!fillHeight) return;
      if (fillActive()) {
        root.style.display = "flex";
        root.style.flexDirection = "column";
        root.style.height = "100%";
        root.style.minHeight = "0";
        container.style.flex = "1 1 auto";
        container.style.height = "100%";
        container.style.maxHeight = "100%";
        container.style.minHeight = "0";
        container.style.alignItems = "stretch";
        stage.style.flex = "1 1 auto";
        stage.style.minHeight = "0";
        stage.style.height = "100%";
        stage.style.width = "100%";
        return;
      }
      root.style.display = "";
      root.style.flexDirection = "";
      root.style.height = "";
      root.style.minHeight = "";
      container.style.flex = "";
      container.style.height = "";
      container.style.maxHeight = "";
      container.style.minHeight = "";
      container.style.alignItems = "";
      stage.style.flex = "";
      stage.style.minHeight = "";
      stage.style.height = "";
      stage.style.width = "";
    };

    const stage = document.createElement("div");
    stage.className = "carousel-stage";
    applyFillChrome();

    const viewport = document.createElement("div");
    viewport.className = "carousel-viewport";
    viewport.setAttribute("aria-live", settings.autoplay ? "off" : "polite");

    items.forEach((item, index) => {
      const slide = document.createElement("div");
      slide.className = "carousel-slide";
      slide.setAttribute("role", "group");
      slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", `${index + 1} of ${count}`);
      if (index === active) slide.dataset.current = "true";

      const card = document.createElement("div");
      card.className = `carousel-card is-custom article-carousel-card${round ? " is-round" : ""}`;
      while (item.firstChild) card.append(item.firstChild);
      const rim = document.createElement("span");
      rim.className = "carousel-card-rim";
      rim.setAttribute("aria-hidden", "true");
      card.append(rim);
      slide.append(card);

      if (mode === "cube") {
        const shade = document.createElement("span");
        shade.className = "carousel-shade";
        shade.setAttribute("aria-hidden", "true");
        slide.append(shade);
        shadeRefs[index] = shade;
      }

      slide.addEventListener("click", () => {
        if (index !== active) engine?.goTo(index);
      });

      slideRefs[index] = slide;
      viewport.append(slide);
      item.remove();
    });

    stage.append(viewport);

    const controls = document.createElement("div");
    controls.className = "carousel-controls";

    const syncControls = () => {
      const atStart = !settings.loop && active === 0;
      const atEnd = !settings.loop && active === count - 1;
      controls.querySelectorAll("[data-carousel-prev]").forEach((btn) => {
        btn.disabled = atStart;
      });
      controls.querySelectorAll("[data-carousel-next]").forEach((btn) => {
        btn.disabled = atEnd;
      });
      controls.querySelectorAll(".carousel-dot").forEach((dot, index) => {
        const on = index === active;
        dot.classList.toggle("is-active", on);
        if (on) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      controls.querySelectorAll(".carousel-bar").forEach((bar, index) => {
        if (index === active) bar.setAttribute("aria-current", "true");
        else bar.removeAttribute("aria-current");
      });
      if (counterEl) counterEl.textContent = String(active + 1).padStart(2, "0");
      slideRefs.forEach((slide, index) => {
        if (!slide) return;
        if (index === active) slide.dataset.current = "true";
        else delete slide.dataset.current;
      });
    };

    if (arrows) {
      const prev = document.createElement("button");
      prev.type = "button";
      prev.className = "carousel-arrow";
      prev.dataset.carouselPrev = "";
      prev.setAttribute("aria-label", "Previous slide");
      prev.append(chevronSvg(true));
      prev.addEventListener("click", () => engine?.step(-1));
      controls.append(prev);
    }

    if (indicator === "dots") {
      const dots = document.createElement("div");
      dots.className = "carousel-dots";
      for (let index = 0; index < count; index++) {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `carousel-dot${index === active ? " is-active" : ""}`;
        dot.setAttribute("aria-label", `Go to slide ${index + 1}`);
        if (index === active) dot.setAttribute("aria-current", "true");
        const mark = document.createElement("span");
        mark.className = "carousel-dot-mark";
        mark.setAttribute("aria-hidden", "true");
        dot.append(mark);
        dot.addEventListener("click", () => engine?.goTo(index));
        dots.append(dot);
      }
      controls.append(dots);
    } else if (indicator === "bars") {
      const bars = document.createElement("div");
      bars.className = "carousel-bars";
      for (let index = 0; index < count; index++) {
        const bar = document.createElement("button");
        bar.type = "button";
        bar.className = "carousel-bar";
        bar.setAttribute("aria-label", `Go to slide ${index + 1}`);
        const track = document.createElement("span");
        track.className = "carousel-bar-track";
        const fill = document.createElement("span");
        fill.className = "carousel-bar-fill";
        fill.style.transform = `scaleX(${index < active ? 1 : index === active && !settings.autoplay ? 1 : 0})`;
        fillRefs[index] = fill;
        track.append(fill);
        bar.append(track);
        bar.addEventListener("click", () => engine?.goTo(index));
        bars.append(bar);
      }
      controls.append(bars);
    } else if (indicator === "counter") {
      const counter = document.createElement("div");
      counter.className = "carousel-counter";
      counterEl = document.createElement("span");
      counterEl.className = "carousel-counter-current";
      counterEl.textContent = String(active + 1).padStart(2, "0");
      const slash = document.createElement("span");
      slash.textContent = "/";
      const total = document.createElement("span");
      total.textContent = String(count).padStart(2, "0");
      counter.append(counterEl, slash, total);
      controls.append(counter);
    }

    if (arrows) {
      const next = document.createElement("button");
      next.type = "button";
      next.className = "carousel-arrow";
      next.dataset.carouselNext = "";
      next.setAttribute("aria-label", "Next slide");
      next.append(chevronSvg(false));
      next.addEventListener("click", () => engine?.step(1));
      controls.append(next);
    }

    if (controlsNeeded && insideControls) stage.append(controls);
    if (frame) {
      const rim = document.createElement("span");
      rim.className = "carousel-frame-rim";
      rim.setAttribute("aria-hidden", "true");
      stage.append(rim);
    }
    container.append(stage);
    if (controlsNeeded && !insideControls) container.append(controls);

    root.replaceChildren(container);
    root.dataset.ready = "true";

    const applyLayoutStyles = () => {
      settings = computeLayout();
      container.style.setProperty("--carousel-scale", String(clamp(settings.cardWidth / 300, 0.86, 1)));
      controls.style.width = `${settings.cardWidth}px`;
      viewport.style.height = `${settings.cardHeight}px`;
      viewport.style.marginInline = settings.bleed ? `${-settings.bleed}px` : "";
      viewport.style.perspective =
        mode === "cube" ? `${Math.round(settings.cardWidth * 2.6)}px` : mode === "tilt" ? "1000px" : "";
      // Clip absolute slides to the viewport so an oversized card cannot paint
      // over in-frame dots (fill-height shrink path + flex fallback).
      viewport.style.overflowX = settings.clipped ? "clip" : "hidden";
      viewport.style.overflowY = "hidden";
      const mask = settings.clipped ? edgeMask(settings.inset) : "";
      viewport.style.maskImage = mask;
      viewport.style.webkitMaskImage = mask;
      if (settings.draggable) viewport.dataset.draggable = "true";
      else delete viewport.dataset.draggable;
      slideRefs.forEach((slide) => {
        if (!slide) return;
        slide.style.left = `${settings.inset}px`;
        slide.style.width = `${settings.cardWidth}px`;
        slide.style.height = `${settings.cardHeight}px`;
      });
    };

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const state = {
      p: active,
      v: 0,
      target: active,
      shown: active,
      elapsed: 0,
      hovered: false,
      focused: false,
      visible: true,
      drag: null,
      wheeling: false,
      wheelTimer: 0,
      suppress: false,
      last: 0
    };
    let raf = 0;
    let alive = true;

    const unit = (s) => (s.mode === "fade" || s.mode === "cube" ? s.cardWidth : s.span);
    const limit = (s, value) => (s.loop ? value : clamp(value, 0, s.count - 1));

    const apply = () => {
      const s = settings;
      for (let i = 0; i < s.count; i++) {
        const slide = slideRefs[i];
        if (!slide) continue;
        const next = pose(i, state.p, s);
        slide.style.transform = next.transform;
        slide.style.opacity = String(next.opacity);
        slide.style.visibility = next.visible ? "visible" : "hidden";
        slide.style.zIndex = String(next.layer);
        slide.style.setProperty("--carousel-focus", String(next.focus));
        const shade = shadeRefs[i];
        if (shade) shade.style.opacity = String(next.shade);
      }
      if (!s.bars) return;
      const progress = s.autoplay ? clamp(state.elapsed / s.autoplayDelay, 0, 1) : 1;
      for (let i = 0; i < s.count; i++) {
        const fill = fillRefs[i];
        if (fill) fill.style.transform = `scaleX(${i < state.shown ? 1 : i === state.shown ? progress : 0})`;
      }
    };

    const announce = () => {
      const s = settings;
      if (!s.count) return;
      const index = s.loop
        ? wrap(Math.round(state.target), s.count)
        : clamp(Math.round(state.target), 0, s.count - 1);
      if (index === state.shown) return;
      state.shown = index;
      active = index;
      syncControls();
      if (reported !== active) {
        reported = active;
        if (counterEl && !reduce && previousActive !== active) {
          const delta = settings.loop && count > 1 ? nearest(active - previousActive, count) : active - previousActive;
          counterEl.animate?.(
            [
              { transform: `translateY(${delta > 0 ? 70 : -70}%)`, opacity: 0 },
              { transform: "translateY(0)", opacity: 1 }
            ],
            { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
          );
        }
        previousActive = active;
        root.dispatchEvent(new CustomEvent("rb-carousel-change", { detail: { index: active } }));
      }
    };

    const paused = (s) =>
      (s.pauseOnHover && state.hovered) ||
      state.focused ||
      Boolean(state.drag) ||
      state.wheeling ||
      !state.visible ||
      document.hidden;

    const tick = (now) => {
      raf = 0;
      if (!alive) return;
      const s = settings;
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;
      let busy = false;
      if (!state.drag?.moved && !state.wheeling) {
        if (reduce) {
          state.p = state.target;
          state.v = 0;
        } else {
          const steps = Math.ceil(dt * 240);
          const h = dt / steps;
          for (let k = 0; k < steps; k++) {
            state.v += (STIFFNESS * (state.target - state.p) - DAMPING * state.v) * h;
            state.p += state.v * h;
          }
          if (Math.abs(state.target - state.p) < 0.0004 && Math.abs(state.v) < 0.004) {
            state.p = state.target;
            state.v = 0;
          } else {
            busy = true;
          }
        }
        if (!busy && s.loop && s.count) {
          state.target = wrap(Math.round(state.target), s.count);
          state.p = state.target;
        }
      }
      if (s.autoplay && !paused(s)) {
        state.elapsed += dt * 1000;
        if (state.elapsed >= s.autoplayDelay) step(1, true);
        busy = true;
      }
      apply();
      if (busy) raf = requestAnimationFrame(tick);
      else state.last = 0;
    };

    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(tick);
    };

    const moveTo = (target) => {
      state.target = target;
      state.elapsed = 0;
      announce();
      apply();
      wake();
    };

    const step = (direction, auto = false) => {
      const s = settings;
      if (s.count < 2) return;
      let next = Math.round(state.target) + direction;
      if (!s.loop) {
        if (auto && next > s.count - 1) next = 0;
        next = clamp(next, 0, s.count - 1);
      }
      moveTo(next);
    };

    const goTo = (index) => {
      const s = settings;
      if (!s.count) return;
      const goal = clamp(Math.round(index), 0, s.count - 1);
      const current = Math.round(state.target);
      moveTo(s.loop ? current + nearest(goal - wrap(current, s.count), s.count) : goal);
    };

    engine = { goTo, step };

    const onPointerDown = (event) => {
      const s = settings;
      if (!s.draggable || (event.pointerType === "mouse" && event.button !== 0)) return;
      state.drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        p: state.p,
        from: 0,
        moved: false,
        samples: []
      };
    };

    const onPointerMove = (event) => {
      const drag = state.drag;
      if (!drag || event.pointerId !== drag.id) return;
      const s = settings;
      if (!drag.moved) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          state.drag = null;
          return;
        }
        drag.moved = true;
        drag.x = event.clientX;
        drag.p = state.p;
        drag.from = Math.round(state.target);
        viewport.setPointerCapture?.(event.pointerId);
        viewport.dataset.dragging = "true";
      }
      const raw = drag.p - (event.clientX - drag.x) / unit(s);
      state.p = s.loop ? raw : band(raw, s.count - 1);
      state.v = 0;
      state.target = Math.round(limit(s, state.p));
      drag.samples.push([event.timeStamp, event.clientX]);
      if (drag.samples.length > 8) drag.samples.shift();
      announce();
      apply();
    };

    const onPointerUp = (event) => {
      const drag = state.drag;
      if (!drag || event.pointerId !== drag.id) return;
      state.drag = null;
      delete viewport.dataset.dragging;
      if (!drag.moved) {
        wake();
        return;
      }
      state.suppress = true;
      window.setTimeout(() => {
        state.suppress = false;
      }, 0);
      const s = settings;
      const sample = drag.samples.find(([time]) => event.timeStamp - time < 90) ?? [event.timeStamp, event.clientX];
      const elapsed = Math.max(16, event.timeStamp - sample[0]);
      const velocity = clamp(((sample[1] - event.clientX) / elapsed) * (1000 / unit(s)), -12, 12);
      const travelled = state.p - drag.from;
      let target = Math.round(state.p + velocity * 0.2);
      if (target === drag.from) {
        if (Math.abs(velocity) > 0.8) target += Math.sign(velocity);
        else if (Math.abs(travelled) > 0.18) target += Math.sign(travelled);
      }
      if (!s.loop) target = clamp(target, 0, s.count - 1);
      const insideTrack = s.loop || (state.p >= 0 && state.p <= s.count - 1);
      state.v = insideTrack ? velocity : 0;
      moveTo(target);
    };

    const onClickCapture = (event) => {
      if (!state.suppress) return;
      event.preventDefault();
      event.stopPropagation();
      state.suppress = false;
    };

    const onWheel = (event) => {
      const s = settings;
      if (!s.draggable || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const raw = state.p + event.deltaX / unit(s);
      state.p = s.loop ? raw : clamp(raw, -0.15, s.count - 0.85);
      state.v = 0;
      state.wheeling = true;
      state.target = Math.round(limit(s, state.p));
      announce();
      apply();
      window.clearTimeout(state.wheelTimer);
      state.wheelTimer = window.setTimeout(() => {
        state.wheeling = false;
        moveTo(Math.round(limit(settings, state.p)));
      }, 120);
    };

    const onKeyDown = (event) => {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      const keys = {
        ArrowRight: () => step(1),
        ArrowLeft: () => step(-1),
        Home: () => goTo(0),
        End: () => goTo(count - 1)
      };
      if (!keys[event.key]) return;
      event.preventDefault();
      keys[event.key]();
    };

    const onEnter = () => {
      state.hovered = true;
    };
    const onLeave = () => {
      state.hovered = false;
      wake();
    };
    const onFocusIn = () => {
      try {
        state.focused = container.matches(":focus-visible") || Boolean(container.querySelector(":focus-visible"));
      } catch {
        state.focused = false;
      }
    };
    const onFocusOut = (event) => {
      if (container.contains(event.relatedTarget)) return;
      state.focused = false;
      wake();
    };
    const onVisibility = () => {
      if (document.hidden) return;
      state.last = 0;
      wake();
    };

    const stageContentSize = () => {
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      return {
        width: Math.max(1, Math.round(stage.clientWidth - padX)),
        height: Math.max(1, Math.round(stage.clientHeight - padY))
      };
    };

    const syncFillHeight = () => {
      if (!fillActive()) {
        filledViewportHeight = 0;
        return;
      }
      // Reserve room for in-frame dots (and the stage gap). Always fit the
      // LinkedIn-matched stage — wide desktops make the natural aspect taller
      // than the row, so we must shrink as well as stretch.
      const controlsH = controlsNeeded && insideControls ? (controls.offsetHeight || 32) + 12 : 0;
      const available = Math.round(stageContentSize().height - controlsH);
      filledViewportHeight = Math.max(180, available);
    };

    const resizeObserver = new ResizeObserver(() => {
      // Size cards from the stage content box only (exclude frame padding). Observing the
      // fill slot for height must never widen the card past the frame inset.
      width = stageContentSize().width;
      applyFillChrome();
      syncFillHeight();
      applyLayoutStyles();
      if (!settings.loop && settings.count) {
        state.target = clamp(Math.round(state.target), 0, settings.count - 1);
        state.p = clamp(state.p, -0.3, settings.count - 0.7);
      }
      announce();
      apply();
      wake();
    });
    resizeObserver.observe(stage);
    if (fillHeight && root.parentElement) resizeObserver.observe(root.parentElement);

    const visibility = new IntersectionObserver((entries) => {
      state.visible = entries.some((entry) => entry.isIntersecting);
      if (state.visible) wake();
    });
    visibility.observe(container);

    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("pointermove", onPointerMove);
    viewport.addEventListener("pointerup", onPointerUp);
    viewport.addEventListener("pointercancel", onPointerUp);
    viewport.addEventListener("click", onClickCapture, true);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("mouseenter", onEnter);
    container.addEventListener("mouseleave", onLeave);
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener("focusout", onFocusOut);
    document.addEventListener("visibilitychange", onVisibility);

    applyLayoutStyles();
    syncControls();
    apply();
    wake();
  }

  const boot = () => {
    document.querySelectorAll("[data-rb-carousel]").forEach(mountCarousel);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
