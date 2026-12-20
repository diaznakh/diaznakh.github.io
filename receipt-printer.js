/* Original thermal receipt printer — portfolio contact panel.
   Bottom printer, paper feeds upward; short header + rotating quote. */
(() => {
  const stage = document.querySelector("[data-receipt-printer]");
  if (!stage) return;

  const printer = stage.querySelector(".receipt-printer");
  const feed = stage.querySelector(".receipt-feed");
  const paper = stage.querySelector(".receipt-paper");
  const reprint = stage.querySelector("[data-receipt-reprint]");
  const live = stage.querySelector("[data-receipt-live]");
  const quoteEl = stage.querySelector("[data-receipt-quote]");
  const authorEl = stage.querySelector("[data-receipt-quote-author]");
  if (!printer || !feed || !paper || !reprint) return;

  // Short, well-known quotes with standard attributions (science, engineering, life).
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
  const PRINT_MS = 2200;
  const INTRO_MS = 620;
  const TEAR_MS = 1650;
  const TEAR_DRAG = 56;
  const TEAR_FLICK = 900;
  const MAX_LIFT = 36;
  const MAX_TWIST = 12;

  let state = "idle";
  let printTimer = 0;
  let introTimer = 0;
  let tearTimer = 0;
  let printFrame = 0;
  let tearFrame = 0;
  let drag = null;
  let tornOnce = false;
  let paperHeight = 420;
  let pose = { x: 0, y: 0, rot: 0 };

  const pickQuote = () => QUOTES[Math.floor(Math.random() * QUOTES.length)];

  const applyQuote = () => {
    if (!quoteEl || !authorEl) return;
    const quote = pickQuote();
    quoteEl.textContent = `“${quote.text}”`;
    authorEl.textContent = quote.author;
  };

  const setFeed = (value) => {
    const progress = Math.max(0, Math.min(1, value));
    stage.style.setProperty("--rp-feed", String(progress));
    // Drive height in px for a continuous, jump-free feed.
    if (state === "printing" || state === "ready") {
      feed.style.height = `${progress * paperHeight}px`;
    } else if (state === "printed" || state === "tearing") {
      feed.style.height = `${paperHeight}px`;
    } else {
      feed.style.height = "0px";
    }
  };

  const setDrag = (x = 0, y = 0, rot = 0) => {
    pose = { x, y, rot };
    stage.style.setProperty("--rp-drag-x", `${x}px`);
    stage.style.setProperty("--rp-drag-y", `${y}px`);
    stage.style.setProperty("--rp-drag-rot", `${rot}deg`);
  };

  const setPaperOpacity = (value) => {
    paper.style.opacity = String(Math.max(0, Math.min(1, value)));
  };

  const easeInOutCubic = (t) => (t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const easeInCubic = (t) => t * t * t;

  const measurePaper = () => {
    const previousHeight = feed.style.height;
    const previousOverflow = feed.style.overflow;
    feed.style.height = "auto";
    feed.style.overflow = "visible";
    paperHeight = Math.max(220, Math.ceil(paper.scrollHeight) || 420);
    stage.style.setProperty("--rp-paper-h", `${paperHeight}px`);
    feed.style.height = previousHeight;
    feed.style.overflow = previousOverflow;
  };

  const setState = (next) => {
    state = next;
    stage.dataset.state = next;
    stage.classList.toggle("is-booted", next !== "idle");
    stage.classList.toggle("is-printing", next === "printing");
    stage.classList.toggle("is-printed", next === "printed");
    stage.classList.toggle("is-tearing", next === "tearing");
    stage.classList.toggle("is-torn", next === "torn");
    reprint.hidden = next !== "torn";
    feed.setAttribute("aria-hidden", next === "idle" || next === "ready" || next === "torn" ? "true" : "false");
  };

  const announce = (message) => {
    if (!live) return;
    live.textContent = message;
  };

  const clearTimers = () => {
    window.clearTimeout(printTimer);
    window.clearTimeout(introTimer);
    window.clearTimeout(tearTimer);
    if (printFrame) {
      cancelAnimationFrame(printFrame);
      printFrame = 0;
    }
    if (tearFrame) {
      cancelAnimationFrame(tearFrame);
      tearFrame = 0;
    }
  };

  const resetVisual = () => {
    paper.style.transform = "";
    paper.style.opacity = "";
    paper.style.filter = "";
    setDrag(0, 0, 0);
    feed.style.height = "0px";
    feed.style.overflow = "";
    stage.style.setProperty("--rp-feed", "0");
    stage.style.setProperty("--rp-curl", "0.45");
  };

  const markPrinted = () => {
    setState("printed");
    feed.style.height = `${paperHeight}px`;
    stage.style.setProperty("--rp-feed", "1");
    paper.setAttribute("aria-hidden", "false");
    announce("Receipt ready. Drag the paper up to tear it off, or click the printer after tearing to print again.");
  };

  const animatePrint = () => {
    const started = performance.now();
    const tick = (now) => {
      if (state !== "printing") return;
      const t = Math.min(1, (now - started) / PRINT_MS);
      // Steady thermal feed with a soft ease-out at the end.
      const eased = 1 - Math.pow(1 - t, 1.35);
      setFeed(eased);
      if (t < 1) {
        printFrame = requestAnimationFrame(tick);
      } else {
        printFrame = 0;
        markPrinted();
      }
    };
    printFrame = requestAnimationFrame(tick);
  };

  const startPrint = () => {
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
    }, tornOnce ? 140 : INTRO_MS);
  };

  const finishTear = () => {
    tearFrame = 0;
    setState("torn");
    feed.style.height = "0px";
    feed.style.overflow = "";
    stage.style.setProperty("--rp-feed", "0");
    stage.style.setProperty("--rp-curl", "0.45");
    paper.style.transform = "";
    paper.style.opacity = "";
    paper.style.filter = "";
    setDrag(0, 0, 0);
    paper.setAttribute("aria-hidden", "true");
    announce("Receipt torn off. Print again with the button or by clicking the printer.");
    try {
      reprint.focus({ preventScroll: true });
    } catch {
      reprint.focus();
    }
  };

  // Smooth peel → lift → fade. Used for drag-threshold completion and
  // programmatic/automatic tear (same motion either way).
  const tearOff = (vx = 0, vy = 0) => {
    if (state !== "printed") return;

    const start = { ...pose };
    clearTimers();
    drag = null;
    tornOnce = true;
    setState("tearing");
    feed.style.height = `${paperHeight}px`;
    feed.style.overflow = "visible";
    setPaperOpacity(1);
    paper.style.transform = "";
    announce("Tearing receipt.");

    if (reduceMotion.matches) {
      setPaperOpacity(0);
      finishTear();
      return;
    }

    const sideBias = Math.max(-1, Math.min(1, (vx || 0) / 480));
    const flickBoost = Math.max(0, Math.min(1.35, Math.abs(vy || 0) / 1400));
    const endX = start.x + sideBias * 72 + (Math.random() * 28 - 14);
    const endY = start.y - (paperHeight * (0.92 + flickBoost * 0.28) + 120);
    const endRot = start.rot + sideBias * 18 + (Math.random() * 10 - 5);
    const duration = TEAR_MS * (1 - flickBoost * 0.12);

    const started = performance.now();
    const tick = (now) => {
      if (state !== "tearing") return;
      const t = Math.min(1, (now - started) / duration);

      // Phase A (0–0.42): peel up from the slot with growing curl.
      // Phase B (0.42–1): accelerate away and fade out.
      const peelT = Math.min(1, t / 0.42);
      const flyT = Math.max(0, (t - 0.42) / 0.58);
      const peel = easeOutCubic(peelT);
      const fly = easeInCubic(flyT);
      const travel = t < 0.42
        ? peel * 0.28
        : 0.28 + easeInOutCubic(flyT) * 0.72;

      const x = start.x + (endX - start.x) * travel;
      const y = start.y + (endY - start.y) * travel;
      const rot = start.rot + (endRot - start.rot) * (0.35 * peel + 0.65 * fly);
      setDrag(x, y, rot);

      const curl = 0.45 + peel * 0.55 + fly * 0.35;
      stage.style.setProperty("--rp-curl", String(curl));

      // Stay fully visible while peeling; fade only on the flyaway.
      const opacity = t < 0.48 ? 1 : 1 - easeInCubic((t - 0.48) / 0.52);
      setPaperOpacity(opacity);
      paper.style.filter = `blur(${fly * 1.1}px)`;

      if (t < 1) {
        tearFrame = requestAnimationFrame(tick);
      } else {
        finishTear();
      }
    };

    tearFrame = requestAnimationFrame(tick);
  };

  const onPointerDown = (event) => {
    if (state !== "printed" || event.button > 0) return;
    event.preventDefault();
    paper.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      samples: [{ t: event.timeStamp, y: event.clientY }]
    };
  };

  const sampleUpSpeed = () => {
    if (!drag || drag.samples.length < 2) return 0;
    const last = drag.samples[drag.samples.length - 1];
    const prev = drag.samples[0];
    const dt = Math.max(16, last.t - prev.t);
    return ((prev.y - last.y) / dt) * 1000;
  };

  const onPointerMove = (event) => {
    if (!drag || drag.id !== event.pointerId || state !== "printed") return;
    const dx = event.clientX - drag.startX;
    const up = drag.startY - event.clientY;
    drag.samples.push({ t: event.timeStamp, y: event.clientY });
    if (drag.samples.length > 5) drag.samples.shift();

    if (up > TEAR_DRAG) {
      tearOff(dx * 22, -sampleUpSpeed());
      return;
    }

    const lift = -MAX_LIFT * Math.tanh(Math.max(up, 0) / (MAX_LIFT * 3.2));
    const twist = MAX_TWIST * Math.tanh(dx / 150);
    setDrag(twist * 0.55, lift, twist);
  };

  const onPointerUp = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const up = drag.startY - event.clientY;
    const flick = sampleUpSpeed();
    drag = null;

    if (flick > TEAR_FLICK || up > TEAR_DRAG) {
      tearOff(dx * 18, -flick);
      return;
    }

    setDrag(0, 0, 0);
  };

  const canPrint = () => state === "idle" || state === "torn";

  const requestPrint = () => {
    if (!canPrint()) return;
    startPrint();
  };

  paper.addEventListener("pointerdown", onPointerDown);
  paper.addEventListener("pointermove", onPointerMove);
  paper.addEventListener("pointerup", onPointerUp);
  paper.addEventListener("pointercancel", onPointerUp);

  // Programmatic/automatic tear uses the same slow peel path as a drag release.
  stage.addEventListener("receipt:tear", () => {
    if (state === "printed") tearOff(10, -500);
  });

  reprint.addEventListener("click", requestPrint);

  printer.addEventListener("click", () => {
    if (canPrint()) requestPrint();
  });

  printer.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!canPrint()) return;
    event.preventDefault();
    requestPrint();
  });

  window.addEventListener("resize", () => {
    if (state === "printed" || state === "printing") {
      measurePaper();
      if (state === "printed") feed.style.height = `${paperHeight}px`;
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
