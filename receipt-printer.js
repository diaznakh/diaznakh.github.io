/* Original thermal receipt printer — portfolio contact panel.
   Stepped upward print, then optional user grab/tear from the slot. */
(() => {
  const stage = document.querySelector("[data-receipt-printer]");
  if (!stage) return;

  const printer = stage.querySelector(".receipt-printer");
  const feed = stage.querySelector(".receipt-feed");
  const paper = stage.querySelector(".receipt-paper");
  const stub = stage.querySelector("[data-receipt-stub]");
  const live = stage.querySelector("[data-receipt-live]");
  const quoteEl = stage.querySelector("[data-receipt-quote]");
  const authorEl = stage.querySelector("[data-receipt-quote-author]");
  if (!printer || !feed || !paper) return;

  const QUOTES = [
    { text: "Imagination is more important than knowledge.", author: "Albert Einstein" },
    { text: "The best way to predict the future is to invent it.", author: "Alan Kay" },
    { text: "Talk is cheap. Show me the code.", author: "Linus Torvalds" },
    { text: "Premature optimization is the root of all evil.", author: "Donald Knuth" },
    { text: "Any sufficiently advanced technology is indistinguishable from magic.", author: "Arthur C. Clarke" },
    { text: "Stay hungry. Stay foolish.", author: "Stewart Brand" },
    { text: "Simplicity is prerequisite for reliability.", author: "Edsger W. Dijkstra" },
    { text: "Controlling complexity is the essence of computer programming.", author: "Brian Kernighan" },
    { text: "Life is like riding a bicycle. To keep your balance, you must keep moving.", author: "Albert Einstein" },
    { text: "The only true wisdom is in knowing you know nothing.", author: "Socrates" },
    { text: "I have not failed. I've just found 10,000 ways that won't work.", author: "Thomas A. Edison" },
    { text: "Programs must be written for people to read.", author: "Harold Abelson" },
    { text: "The most important property of a program is whether it accomplishes the intention of its user.", author: "C.A.R. Hoare" },
    { text: "First, solve the problem. Then, write the code.", author: "John Johnson" },
    { text: "In the middle of difficulty lies opportunity.", author: "Albert Einstein" },
    { text: "What we know is a drop, what we don't know is an ocean.", author: "Isaac Newton" },
    { text: "The journey of a thousand miles begins with one step.", author: "Lao Tzu" },
    { text: "We can only see a short distance ahead, but we can see plenty there that needs to be done.", author: "Alan Turing" },
    { text: "Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.", author: "Antoine de Saint-Exupéry" },
    { text: "The important thing is not to stop questioning.", author: "Albert Einstein" }
  ];

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const INTRO_MS = 620;
  const PRINT_STEPS = 12;
  const STEP_ADVANCE_MS = 155;
  const STEP_PAUSE_MS = 78;
  // User must pull this far (px) before a release counts as a tear.
  const TEAR_THRESHOLD = 64;
  const CLAIM_DRAG_PX = 10;
  const SETTLE_MS = 320;
  const GRAVITY = 1750;

  let state = "idle";
  let introTimer = 0;
  let printFrame = 0;
  let motionFrame = 0;
  let paperHeight = 420;
  let drag = null;
  let pose = { x: 0, y: 0, rot: 0 };

  const pickQuote = () => QUOTES[Math.floor(Math.random() * QUOTES.length)];

  const applyQuote = () => {
    if (!quoteEl || !authorEl) return;
    const quote = pickQuote();
    quoteEl.textContent = `“${quote.text}”`;
    authorEl.textContent = quote.author;
  };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const setPose = (x = 0, y = 0, rot = 0) => {
    pose = { x, y, rot };
    stage.style.setProperty("--rp-drag-x", `${x}px`);
    stage.style.setProperty("--rp-drag-y", `${y}px`);
    stage.style.setProperty("--rp-drag-rot", `${rot}deg`);
  };

  const setTear = (value) => {
    const tear = Math.max(0, Math.min(1, value));
    stage.style.setProperty("--rp-tear", String(tear));
  };

  const setFeed = (value) => {
    const progress = Math.max(0, Math.min(1, value));
    stage.style.setProperty("--rp-feed", String(progress));
    if (state === "printing" || state === "ready") {
      feed.style.height = `${progress * paperHeight}px`;
    } else if (state === "printed" || state === "dragging" || state === "falling") {
      feed.style.height = `${paperHeight}px`;
    } else {
      feed.style.height = "0px";
    }
  };

  const measurePaper = () => {
    const previousHeight = feed.style.height;
    const previousOverflow = feed.style.overflow;
    feed.style.height = "auto";
    feed.style.overflow = "visible";
    paperHeight = Math.max(340, Math.ceil(paper.scrollHeight) || 650);
    stage.style.setProperty("--rp-paper-h", `${paperHeight}px`);
    feed.style.height = previousHeight;
    feed.style.overflow = previousOverflow;
  };

  const setTornVisual = (torn) => {
    stage.classList.toggle("is-torn", Boolean(torn));
  };

  const setStubVisible = (visible) => {
    stage.classList.toggle("has-stub", Boolean(visible));
    if (stub) stub.setAttribute("aria-hidden", visible ? "false" : "true");
  };

  const setState = (next) => {
    state = next;
    stage.dataset.state = next;
    stage.classList.toggle("is-booted", next !== "idle");
    stage.classList.toggle("is-printing", next === "printing");
    stage.classList.toggle("is-printed", next === "printed");
    stage.classList.toggle("is-dragging", next === "dragging");
    stage.classList.toggle("is-falling", next === "falling");
    stage.classList.toggle("is-gone", next === "gone");
    if (next !== "dragging" && next !== "falling") setTornVisual(false);
    const hideFeed = next === "idle" || next === "ready" || next === "gone";
    feed.setAttribute("aria-hidden", hideFeed ? "true" : "false");
  };

  const announce = (message) => {
    if (!live) return;
    live.textContent = message;
  };

  const clearTimers = () => {
    window.clearTimeout(introTimer);
    if (printFrame) {
      cancelAnimationFrame(printFrame);
      printFrame = 0;
    }
    if (motionFrame) {
      cancelAnimationFrame(motionFrame);
      motionFrame = 0;
    }
  };

  const resetVisual = () => {
    clearFreePaper();
    paper.style.opacity = "";
    paper.style.filter = "";
    feed.style.height = "0px";
    feed.style.overflow = "";
    stage.style.setProperty("--rp-feed", "0");
    stage.style.setProperty("--rp-curl", "0.45");
    setPose(0, 0, 0);
    setTear(0);
    setStubVisible(false);
    setTornVisual(false);
  };

  const markPrinted = () => {
    setState("printed");
    feed.style.height = `${paperHeight}px`;
    feed.style.overflow = "visible";
    stage.style.setProperty("--rp-feed", "1");
    setPose(0, 0, 0);
    setTear(0);
    paper.style.opacity = "";
    paper.setAttribute("aria-hidden", "false");
    announce("Receipt printed. Grab and pull to tear it from the printer.");
  };

  const buildStepTargets = () => {
    const weights = [];
    let sum = 0;
    for (let i = 0; i < PRINT_STEPS; i += 1) {
      const wobble = 0.82 + ((i * 17) % 7) * 0.045;
      weights.push(wobble);
      sum += wobble;
    }
    const targets = [];
    let acc = 0;
    for (let i = 0; i < PRINT_STEPS; i += 1) {
      acc += weights[i] / sum;
      targets.push(i === PRINT_STEPS - 1 ? 1 : acc);
    }
    return targets;
  };

  const animatePrint = () => {
    const targets = buildStepTargets();
    let stepIndex = 0;
    let from = 0;
    let phase = "advance";
    let phaseStarted = performance.now();
    setFeed(0);

    const tick = (now) => {
      if (state !== "printing") return;

      if (phase === "advance") {
        const t = Math.min(1, (now - phaseStarted) / STEP_ADVANCE_MS);
        const to = targets[stepIndex];
        setFeed(from + (to - from) * easeOutCubic(t));
        if (t >= 1) {
          setFeed(to);
          if (stepIndex >= PRINT_STEPS - 1) {
            printFrame = 0;
            markPrinted();
            return;
          }
          phase = "pause";
          phaseStarted = now;
        }
      } else if (now - phaseStarted >= STEP_PAUSE_MS) {
        from = targets[stepIndex];
        stepIndex += 1;
        phase = "advance";
        phaseStarted = now;
      }

      printFrame = requestAnimationFrame(tick);
    };

    printFrame = requestAnimationFrame(tick);
  };

  const startPrint = () => {
    if (state !== "idle") return;
    clearTimers();
    drag = null;
    resetVisual();
    applyQuote();
    measurePaper();
    paper.setAttribute("aria-hidden", "false");

    if (reduceMotion.matches) {
      setState("ready");
      markPrinted();
      return;
    }

    setState("ready");
    introTimer = window.setTimeout(() => {
      setState("printing");
      announce("Printing receipt.");
      feed.style.height = "0px";
      void feed.offsetHeight;
      animatePrint();
    }, INTRO_MS);
  };

  const settleAttached = () => {
    if (reduceMotion.matches) {
      setPose(0, 0, 0);
      setTear(0);
      setState("printed");
      return;
    }

    const start = { ...pose };
    const startTear = Number(stage.style.getPropertyValue("--rp-tear")) || 0;
    const started = performance.now();
    setState("printed");

    const tick = (now) => {
      const t = Math.min(1, (now - started) / SETTLE_MS);
      const e = easeOutCubic(t);
      setPose(start.x * (1 - e), start.y * (1 - e), start.rot * (1 - e));
      setTear(startTear * (1 - e));
      if (t < 1) {
        motionFrame = requestAnimationFrame(tick);
      } else {
        motionFrame = 0;
        setPose(0, 0, 0);
        setTear(0);
      }
    };
    motionFrame = requestAnimationFrame(tick);
  };

  const finishGone = () => {
    motionFrame = 0;
    drag = null;
    clearFreePaper();
    setState("gone");
    feed.style.height = "0px";
    feed.style.overflow = "";
    paper.setAttribute("aria-hidden", "true");
    paper.style.opacity = "";
    paper.style.filter = "";
    setPose(0, 0, 0);
    setTear(0);
    stage.style.setProperty("--rp-feed", "0");
    announce("Receipt torn off.");
  };

  const clearFreePaper = () => {
    if (paper.parentElement !== feed) {
      feed.appendChild(paper);
    }
    paper.style.position = "";
    paper.style.left = "";
    paper.style.top = "";
    paper.style.width = "";
    paper.style.margin = "";
    paper.style.transform = "";
    paper.style.transformOrigin = "";
    paper.style.zIndex = "";
    paper.style.pointerEvents = "";
    paper.style.opacity = "";
    paper.style.filter = "";
    paper.style.background = "";
    paper.style.color = "";
    paper.style.boxShadow = "";
    paper.style.clipPath = "";
  };

  const startFall = (vx = 0, vy = 0) => {
    clearTimers();
    drag = null;
    const release = { ...pose };
    setTear(1);
    setTornVisual(true);
    setStubVisible(true);

    // Feed perspective makes position:fixed local — reparent to body.
    // Measure the untransformed layout box first, then re-apply the drag pose
    // so release does not jump from AABB vs transform mismatch.
    // Capture painted colors/clip before leaving .receipt-stage (CSS vars live there).
    const painted = getComputedStyle(paper);
    const paperBg = painted.backgroundColor;
    const paperInk = painted.color;
    const paperShadow = painted.boxShadow;
    const paperClip = painted.clipPath;

    setPose(0, 0, 0);
    stage.style.setProperty("--rp-curl", "0");
    paper.style.transform = "none";
    const layoutRect = paper.getBoundingClientRect();
    document.body.appendChild(paper);
    paper.style.position = "fixed";
    paper.style.left = `${layoutRect.left}px`;
    paper.style.top = `${layoutRect.top}px`;
    paper.style.width = `${layoutRect.width}px`;
    paper.style.margin = "0";
    paper.style.transformOrigin = "50% 100%";
    paper.style.transform = `translate3d(${release.x}px, ${release.y}px, 0) rotate(${release.rot}deg)`;
    paper.style.zIndex = "9999";
    paper.style.pointerEvents = "none";
    // Stay fully opaque and white while falling — no fade, no lost stage vars.
    paper.style.opacity = "1";
    paper.style.filter = "none";
    paper.style.background = paperBg || "#fcfbf8";
    paper.style.color = paperInk || "#25252a";
    paper.style.boxShadow = paperShadow || "none";
    if (paperClip && paperClip !== "none") paper.style.clipPath = paperClip;
    setState("falling");
    feed.style.height = "0px";
    feed.style.overflow = "hidden";
    announce("Receipt falling away.");

    if (reduceMotion.matches) {
      finishGone();
      return;
    }

    let x = release.x;
    let y = release.y;
    let rot = release.rot;
    let velX = vx * 0.35 + (release.x === 0 ? (Math.random() * 60 - 30) : Math.sign(release.x) * 55);
    let velY = Math.max(90, Math.min(240, Math.abs(vy) * 0.22 + 100));
    let velR = rot * 0.55 + (Math.random() * 48 - 24);
    let last = performance.now();
    const killY = window.innerHeight + layoutRect.height + 80;

    const tick = (now) => {
      if (state !== "falling") return;
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      velY += GRAVITY * dt;
      x += velX * dt;
      y += velY * dt;
      rot += velR * dt;
      paper.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`;

      if (y < killY) {
        motionFrame = requestAnimationFrame(tick);
      } else {
        finishGone();
      }
    };

    motionFrame = requestAnimationFrame(tick);
  };

  const latchTear = () => {
    if (!drag || drag.torn) return;
    drag.torn = true;
    setTornVisual(true);
    setStubVisible(true);
    setTear(1);
    announce("Receipt torn from the printer.");
  };

  const applyDragPose = (dx, up) => {
    // Once torn, stay detached: never drop below the tear lift or un-tear.
    if (drag?.torn || up >= TEAR_THRESHOLD) {
      latchTear();
      const minUp = TEAR_THRESHOLD;
      const heldUp = Math.max(minUp, up);
      const lift = -Math.min(paperHeight * 0.55, heldUp * 1.05);
      const twist = Math.max(-18, Math.min(18, dx * 0.08));
      setPose(dx * 0.35 + twist * 0.4, lift, twist);
      setTear(1);
      stage.style.setProperty("--rp-curl", "0.95");
      return;
    }

    // Pre-tear: peel with the pull, but keep the bottom flush (no torn clip yet).
    const lift = -Math.min(paperHeight * 0.55, Math.max(0, up) * 1.05);
    const twist = Math.max(-18, Math.min(18, dx * 0.08));
    const tear = Math.max(0, Math.min(0.99, up / TEAR_THRESHOLD));
    setPose(dx * 0.35 + twist * 0.4, lift, twist);
    setTear(tear);
    stage.style.setProperty("--rp-curl", String(0.45 + tear * 0.5));
  };

  const onPointerDown = (event) => {
    if (state !== "printed" || event.button > 0) return;
    if (motionFrame) {
      cancelAnimationFrame(motionFrame);
      motionFrame = 0;
    }
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      claimed: false,
      torn: false,
      samples: [{ t: event.timeStamp, y: event.clientY, x: event.clientX }]
    };
  };

  const sampleReleaseVelocity = () => {
    if (!drag || drag.samples.length < 2) return { vx: 0, vy: 0 };
    const last = drag.samples[drag.samples.length - 1];
    const prev = drag.samples[0];
    const dt = Math.max(16, last.t - prev.t) / 1000;
    return {
      vx: (last.x - prev.x) / dt,
      // Screen Y grows downward; falling needs positive vy.
      vy: (last.y - prev.y) / dt
    };
  };

  const onPointerMove = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (state !== "printed" && state !== "dragging") return;

    const dx = event.clientX - drag.startX;
    const up = drag.startY - event.clientY;
    const dist = Math.hypot(dx, Math.max(0, up));

    drag.samples.push({ t: event.timeStamp, y: event.clientY, x: event.clientX });
    if (drag.samples.length > 6) drag.samples.shift();

    // Don't steal the gesture until the visitor clearly pulls the paper.
    if (!drag.claimed) {
      if (dist < CLAIM_DRAG_PX || up < CLAIM_DRAG_PX * 0.6) return;
      drag.claimed = true;
      setState("dragging");
      try {
        paper.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }

    event.preventDefault();
    applyDragPose(dx, up);
  };

  const endDrag = (event) => {
    if (!drag || drag.id !== event.pointerId) return;

    // pointercancel / lostpointercapture often report 0,0 — use last sample.
    let clientX = event.clientX;
    let clientY = event.clientY;
    const canceled = event.type === "pointercancel" || event.type === "lostpointercapture";
    if (canceled && drag.samples.length) {
      const last = drag.samples[drag.samples.length - 1];
      clientX = last.x;
      clientY = last.y;
    }

    const up = drag.startY - clientY;
    const { vx, vy } = sampleReleaseVelocity();
    const claimed = drag.claimed;
    const torn = drag.torn || up >= TEAR_THRESHOLD;
    drag = null;

    try {
      if (paper.hasPointerCapture?.(event.pointerId)) {
        paper.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* ignore */
    }

    if (!claimed || (state !== "dragging" && state !== "falling")) {
      if (torn && state !== "falling" && state !== "gone") {
        startFall(vx, vy);
        return;
      }
      setTornVisual(false);
      setState("printed");
      setPose(0, 0, 0);
      setTear(0);
      return;
    }

    // Latched tear is irreversible: always fall, even if dragged back down.
    if (torn) {
      startFall(vx, vy);
      return;
    }

    // Not far enough: settle back into the slot.
    settleAttached();
  };

  paper.addEventListener("pointerdown", onPointerDown);
  paper.addEventListener("pointermove", onPointerMove, { passive: false });
  paper.addEventListener("pointerup", endDrag);
  paper.addEventListener("pointercancel", endDrag);
  paper.addEventListener("lostpointercapture", endDrag);

  window.addEventListener("resize", () => {
    if (state === "printed" || state === "printing" || state === "dragging") {
      measurePaper();
      if (state === "printed" || state === "dragging") {
        feed.style.height = `${paperHeight}px`;
      }
    }
  });

  applyQuote();
  measurePaper();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || state !== "idle") continue;
        startPrint();
        observer.disconnect();
        break;
      }
    }, { threshold: 0.22, rootMargin: "0px 0px -6% 0px" });
    observer.observe(stage);
  } else {
    startPrint();
  }

  reduceMotion.addEventListener?.("change", () => {
    if (!reduceMotion.matches) return;
    if (state === "printing" || state === "ready") {
      clearTimers();
      markPrinted();
    }
  });
})();
