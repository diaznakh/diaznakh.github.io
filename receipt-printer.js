/* Original thermal receipt printer — portfolio contact panel.
   Bottom printer, paper feeds upward in smooth stepped advances, then stays. */
(() => {
  const stage = document.querySelector("[data-receipt-printer]");
  if (!stage) return;

  const printer = stage.querySelector(".receipt-printer");
  const feed = stage.querySelector(".receipt-feed");
  const paper = stage.querySelector(".receipt-paper");
  const live = stage.querySelector("[data-receipt-live]");
  const quoteEl = stage.querySelector("[data-receipt-quote]");
  const authorEl = stage.querySelector("[data-receipt-quote-author]");
  if (!printer || !feed || !paper) return;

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
  const INTRO_MS = 620;
  // Thermal-style feed: smooth advance chunks with brief dwells between them.
  const PRINT_STEPS = 12;
  const STEP_ADVANCE_MS = 155;
  const STEP_PAUSE_MS = 78;

  let state = "idle";
  let introTimer = 0;
  let printFrame = 0;
  let paperHeight = 420;

  const pickQuote = () => QUOTES[Math.floor(Math.random() * QUOTES.length)];

  const applyQuote = () => {
    if (!quoteEl || !authorEl) return;
    const quote = pickQuote();
    quoteEl.textContent = `“${quote.text}”`;
    authorEl.textContent = quote.author;
  };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const setFeed = (value) => {
    const progress = Math.max(0, Math.min(1, value));
    stage.style.setProperty("--rp-feed", String(progress));
    if (state === "printing" || state === "ready") {
      feed.style.height = `${progress * paperHeight}px`;
    } else if (state === "printed") {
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

  const setState = (next) => {
    state = next;
    stage.dataset.state = next;
    stage.classList.toggle("is-booted", next !== "idle");
    stage.classList.toggle("is-printing", next === "printing");
    stage.classList.toggle("is-printed", next === "printed");
    feed.setAttribute("aria-hidden", next === "idle" || next === "ready" ? "true" : "false");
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
  };

  const resetVisual = () => {
    feed.style.height = "0px";
    stage.style.setProperty("--rp-feed", "0");
  };

  const markPrinted = () => {
    setState("printed");
    feed.style.height = `${paperHeight}px`;
    stage.style.setProperty("--rp-feed", "1");
    paper.setAttribute("aria-hidden", "false");
    announce("Receipt printed.");
  };

  // Step targets with slight length variation (still summing to 1) so pauses
  // feel like a real head advancing line-by-line, without visual shake.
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
      } else {
        // Brief mechanical dwell — paper holds still between advances.
        if (now - phaseStarted >= STEP_PAUSE_MS) {
          from = targets[stepIndex];
          stepIndex += 1;
          phase = "advance";
          phaseStarted = now;
        }
      }

      printFrame = requestAnimationFrame(tick);
    };

    printFrame = requestAnimationFrame(tick);
  };

  const startPrint = () => {
    if (state !== "idle") return;
    clearTimers();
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
