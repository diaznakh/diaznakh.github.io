/* Stroke Text — ported from React Bits (https://reactbits.dev/text-animations/stroke-text), MIT + Commons Clause, Copyright (c) 2026 David Haz.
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
 * Lean vanilla port for this static site (no GSAP). Mounts on [data-stroke-heading]
 * or individual [data-stroke-text] roots. Defaults match React Bits sequence at 1.5×
 * playback: fill wipe from left, draw ~1.067s, fill delay ~0.133s, stagger ~0.033s,
 * stroke width 1.4. Site colors replace the default purple stroke.
 */
(() => {
  // 50% faster than the React Bits defaults (1.6 / 0.2 / 0.05): each duration × 2/3.
  const DRAW_DURATION = 1.6 * (2 / 3);
  const FILL_DELAY = 0.2 * (2 / 3);
  const STAGGER = 0.05 * (2 / 3);
  const FILL_MIN = 0.4 * (2 / 3);
  const STROKE_WIDTH = 1.4;
  const DEFAULT_EASE = "power2.out";

  const easeMap = {
    "power2.out": (t) => 1 - (1 - t) * (1 - t),
    "power2.inOut": (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
  };

  const uid = (() => {
    let n = 0;
    return (prefix) => `${prefix}-${++n}`;
  })();

  const prefersReducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const resolveColor = (value, host) => {
    if (!value) return value;
    if (!value.includes("var(")) return value;
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;color:" + value;
    host.appendChild(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved || value;
  };

  const getWipeFrames = (box, wipeFrom) => {
    const end = { x: box.x, y: box.y, width: box.width, height: box.height };
    if (wipeFrom === "right") return { start: { ...end, x: box.x + box.width, width: 0 }, end };
    if (wipeFrom === "top") return { start: { ...end, height: 0 }, end };
    if (wipeFrom === "bottom") return { start: { ...end, y: box.y + box.height, height: 0 }, end };
    return { start: { ...end, width: 0 }, end };
  };

  const readNumber = (el, name, fallback) => {
    const raw = el.getAttribute(name);
    if (raw == null || raw === "") return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  };

  const measureBox = (strokeText, fontSize, strokeWidth) => {
    let bbox;
    try {
      bbox = strokeText.getBBox();
    } catch {
      return null;
    }
    if (!bbox || !bbox.width) return null;
    const pad = Math.max(Number(strokeWidth) || 1, fontSize * 0.1);
    return {
      x: bbox.x - pad,
      y: bbox.y - pad,
      width: bbox.width + pad * 2,
      height: bbox.height + pad * 2
    };
  };

  const applyRect = (rect, frame) => {
    if (!rect || !frame) return;
    rect.setAttribute("x", String(frame.x));
    rect.setAttribute("y", String(frame.y));
    rect.setAttribute("width", String(frame.width));
    rect.setAttribute("height", String(frame.height));
  };

  const setDash = (nodes, dash, offset) => {
    nodes.forEach((node) => {
      node.style.strokeDasharray = String(dash);
      node.style.strokeDashoffset = String(offset);
      node.style.strokeOpacity = "1";
    });
  };

  function createLine(host, config) {
    const characters = Array.from(config.text);
    const wipeId = uid("stroke-text-wipe");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("stroke-text__svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("preserveAspectRatio", "xMinYMid meet");

    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    const clipPath = document.createElementNS("http://www.w3.org/2000/svg", "clipPath");
    clipPath.setAttribute("id", wipeId);
    clipPath.setAttribute("clipPathUnits", "userSpaceOnUse");
    const wipeRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    wipeRect.setAttribute("data-wipe-rect", "");
    clipPath.appendChild(wipeRect);
    defs.appendChild(clipPath);
    svg.appendChild(defs);

    const fontStyle = {
      fontFamily: config.fontFamily,
      fontSize: `${config.fontSize}px`,
      fontWeight: String(config.fontWeight),
      fontStyle: config.fontStyle || "normal",
      letterSpacing: `${config.letterSpacing}px`
    };

    const applyFont = (textEl) => {
      Object.assign(textEl.style, fontStyle);
    };

    const strokeText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    strokeText.classList.add("stroke-text__stroke");
    strokeText.setAttribute("x", "0");
    strokeText.setAttribute("y", "0");
    strokeText.setAttribute("fill", "none");
    strokeText.setAttribute("stroke", config.strokeColor);
    strokeText.setAttribute("stroke-width", String(config.strokeWidth));
    strokeText.setAttribute("stroke-linejoin", "round");
    strokeText.setAttribute("stroke-linecap", "round");
    applyFont(strokeText);

    const fillText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    fillText.classList.add("stroke-text__fill");
    fillText.setAttribute("x", "0");
    fillText.setAttribute("y", "0");
    fillText.setAttribute("fill", config.fillColor);
    fillText.setAttribute("stroke", "none");
    fillText.setAttribute("clip-path", `url(#${wipeId})`);
    applyFont(fillText);

    const strokeChars = [];
    characters.forEach((char) => {
      const strokeTspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      strokeTspan.setAttribute("data-stroke-char", "");
      strokeTspan.textContent = char;
      strokeText.appendChild(strokeTspan);
      strokeChars.push(strokeTspan);

      const fillTspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      fillTspan.setAttribute("data-fill-char", "");
      fillTspan.textContent = char;
      fillText.appendChild(fillTspan);
    });

    svg.appendChild(strokeText);
    svg.appendChild(fillText);
    host.appendChild(svg);

    return {
      root: host,
      svg,
      strokeText,
      fillText,
      wipeRect,
      strokeChars,
      config,
      box: null,
      dash: Math.max(config.fontSize * 7, 200)
    };
  }

  function updateMetrics(line, fontSize, letterSpacing) {
    const { svg, strokeText, fillText, wipeRect, config } = line;
    config.fontSize = fontSize;
    config.letterSpacing = letterSpacing;
    line.dash = Math.max(fontSize * 7, 200);

    const fontStyle = {
      fontFamily: config.fontFamily,
      fontSize: `${fontSize}px`,
      fontWeight: String(config.fontWeight),
      fontStyle: config.fontStyle || "normal",
      letterSpacing: `${letterSpacing}px`
    };
    Object.assign(strokeText.style, fontStyle);
    Object.assign(fillText.style, fontStyle);

    const box = measureBox(strokeText, fontSize, config.strokeWidth);
    if (!box) {
      svg.style.visibility = "hidden";
      return false;
    }

    const prev = line.box;
    line.box = box;
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
    svg.style.visibility = "";
    line.root.style.setProperty("--stroke-text-width", `${box.width}px`);
    // Keep an in-progress wipe intact across measure passes; start/end states
    // are applied by setStart / setFinished / the animation tick instead.
    if (!prev) applyRect(wipeRect, getWipeFrames(box, config.wipeFrom).start);
    return true;
  }

  function setFinished(line) {
    if (!line.box) return;
    setDash(line.strokeChars, line.dash, 0);
    applyRect(line.wipeRect, getWipeFrames(line.box, line.config.wipeFrom).end);
  }

  function setStart(line) {
    if (!line.box) return;
    setDash(line.strokeChars, line.dash, line.dash);
    applyRect(line.wipeRect, getWipeFrames(line.box, line.config.wipeFrom).start);
  }

  const freezeAt = (() => {
    try {
      const value = new URLSearchParams(window.location.search).get("strokeAt");
      if (value === "draw") return 0.85 * (2 / 3);
      if (value === "fill") return 2.35 * (2 / 3);
      if (value === "done") return 5;
      if (value != null && value !== "" && Number.isFinite(Number(value))) return Number(value);
    } catch {
      /* ignore */
    }
    return null;
  })();

  function applyElapsed(lines, schedule, elapsed, drawEase, fillEase, fillDuration) {
    schedule.forEach((item) => {
      if (item.kind === "stroke") {
        const local = Math.min(1, Math.max(0, (elapsed - item.start) / DRAW_DURATION));
        const eased = drawEase(local);
        item.node.style.strokeDashoffset = String(item.line.dash * (1 - eased));
        return;
      }
      if (!item.line.box) return;
      const local = Math.min(1, Math.max(0, (elapsed - item.start) / fillDuration));
      const eased = fillEase(local);
      const frames = getWipeFrames(item.line.box, item.line.config.wipeFrom);
      applyRect(item.line.wipeRect, {
        x: frames.start.x + (frames.end.x - frames.start.x) * eased,
        y: frames.start.y + (frames.end.y - frames.start.y) * eased,
        width: frames.start.width + (frames.end.width - frames.start.width) * eased,
        height: frames.start.height + (frames.end.height - frames.start.height) * eased
      });
    });
  }

  function buildSchedule(lines, fillAt) {
    const schedule = [];
    // Stagger within each line; lines draw in parallel so a two-line hero
    // stays readable while outlines appear.
    lines.forEach((line) => {
      line.strokeChars.forEach((node, index) => {
        schedule.push({ node, line, start: index * STAGGER, kind: "stroke" });
      });
      schedule.push({ line, start: fillAt, kind: "wipe" });
    });
    return schedule;
  }

  function animateLines(lines) {
    const reduced = prefersReducedMotion();
    lines.forEach((line) => {
      if (reduced) setFinished(line);
      else setStart(line);
    });
    if (reduced) return () => {};

    const drawEase = easeMap[DEFAULT_EASE] || easeMap["power2.out"];
    const fillEase = easeMap["power2.inOut"];
    const fillDuration = Math.max(FILL_MIN, DRAW_DURATION * 0.5);
    const fillAt = DRAW_DURATION + FILL_DELAY;
    const schedule = buildSchedule(lines, fillAt);
    const total = Math.max(
      ...schedule.map((item) =>
        item.kind === "stroke" ? item.start + DRAW_DURATION : item.start + fillDuration
      ),
      0.01
    );

    if (freezeAt != null) {
      applyElapsed(lines, schedule, freezeAt, drawEase, fillEase, fillDuration);
      if (freezeAt >= total) lines.forEach(setFinished);
      return () => {};
    }

    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now;
      const elapsed = (now - start) / 1000;
      applyElapsed(lines, schedule, elapsed, drawEase, fillEase, fillDuration);
      if (elapsed < total) raf = requestAnimationFrame(tick);
      else lines.forEach(setFinished);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }

  function mountHeading(heading) {
    const fallback = heading.querySelector(".hero-title__fallback");
    if (!fallback) return;

    const lineNodes = [...fallback.childNodes].filter((node) => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent.trim().length;
      if (node.nodeType !== Node.ELEMENT_NODE) return false;
      const tag = node.tagName.toLowerCase();
      return tag !== "br";
    });

    if (!lineNodes.length) return;

    const linesWrap = document.createElement("span");
    linesWrap.className = "hero-title__lines";
    linesWrap.setAttribute("aria-hidden", "true");

    const computed = getComputedStyle(heading);
    const baseFamily = computed.fontFamily || "Arial, Helvetica, sans-serif";
    const baseWeight = computed.fontWeight || "700";

    const lineConfigs = lineNodes.map((node) => {
      const isEm = node.nodeType === Node.ELEMENT_NODE && node.tagName.toLowerCase() === "em";
      const text = node.textContent.replace(/\s+/g, " ").trim();
      const fillColor = resolveColor(isEm ? "var(--acid)" : "var(--paper)", heading);
      const strokeColor = fillColor;
      return {
        text,
        isEm,
        fillColor,
        strokeColor,
        fontFamily: isEm ? 'Georgia, "Times New Roman", serif' : baseFamily,
        fontWeight: isEm ? "400" : baseWeight,
        fontStyle: isEm ? "italic" : "normal",
        strokeWidth: STROKE_WIDTH,
        wipeFrom: "left",
        fontSize: parseFloat(computed.fontSize) || 64,
        letterSpacing: parseFloat(computed.letterSpacing) || 0
      };
    });

    const lines = lineConfigs.map((config) => {
      const host = document.createElement("span");
      host.className = "stroke-text" + (config.isEm ? " stroke-text--em" : "");
      host.setAttribute("data-stroke-text", "");
      linesWrap.appendChild(host);
      return createLine(host, config);
    });

    heading.appendChild(linesWrap);
    heading.classList.add("is-stroke-ready");

    let stop = () => {};
    let measured = false;

    const sync = (restart) => {
      const next = getComputedStyle(heading);
      const fontSize = parseFloat(next.fontSize) || 64;
      let letterSpacing = parseFloat(next.letterSpacing);
      if (!Number.isFinite(letterSpacing)) letterSpacing = fontSize * -0.075;

      let ok = true;
      lines.forEach((line) => {
        if (!updateMetrics(line, fontSize, letterSpacing)) ok = false;
      });
      if (!ok) return;

      if (!measured || restart || freezeAt != null) {
        stop();
        stop = animateLines(lines);
        measured = true;
      } else if (prefersReducedMotion()) {
        lines.forEach(setFinished);
      } else {
        // Keep finished fill after a late resize; avoid replaying the intro.
        const anyDrawing = lines.some((line) =>
          line.strokeChars.some((node) => Number.parseFloat(node.style.strokeDashoffset) > 1)
        );
        if (!anyDrawing) lines.forEach(setFinished);
      }
    };

    const boot = () => sync(true);
    boot();
    document.fonts?.ready?.then(boot).catch(() => {});

    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => sync(false), 80);
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    observer?.observe(heading);
    window.addEventListener("resize", onResize, { passive: true });
  }

  function mountStandalone(root) {
    const text = root.getAttribute("data-text") || root.textContent || "";
    if (!text.trim()) return;
    root.textContent = "";
    root.classList.add("stroke-text");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", text);

    const computed = getComputedStyle(root);
    const config = {
      text: text.replace(/\s+/g, " ").trim(),
      fillColor: resolveColor(root.getAttribute("data-fill-color") || "var(--paper)", root),
      strokeColor: resolveColor(root.getAttribute("data-stroke-color") || "var(--paper)", root),
      fontFamily: root.getAttribute("data-font-family") || computed.fontFamily || "inherit",
      fontWeight: root.getAttribute("data-font-weight") || computed.fontWeight || "700",
      fontStyle: root.getAttribute("data-font-style") || computed.fontStyle || "normal",
      strokeWidth: readNumber(root, "data-stroke-width", STROKE_WIDTH),
      wipeFrom: root.getAttribute("data-wipe-from") || "left",
      fontSize: parseFloat(computed.fontSize) || 64,
      letterSpacing: parseFloat(computed.letterSpacing) || 0
    };

    const line = createLine(root, config);
    const sync = (restart) => {
      const next = getComputedStyle(root.parentElement || root);
      const fontSize = parseFloat(next.fontSize) || config.fontSize;
      let letterSpacing = parseFloat(next.letterSpacing);
      if (!Number.isFinite(letterSpacing)) letterSpacing = 0;
      if (!updateMetrics(line, fontSize, letterSpacing)) return;
      if (restart) animateLines([line]);
      else setFinished(line);
    };
    sync(true);
    document.fonts?.ready?.then(() => sync(true)).catch(() => {});
  }

  const heading = document.querySelector("[data-stroke-heading]");
  if (heading) mountHeading(heading);
  else {
    document.querySelectorAll("[data-stroke-text]").forEach(mountStandalone);
  }
})();
