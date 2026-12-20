/* Original thermal receipt printer — portfolio end section.
   Inspired by tear-off receipt printer UX; implemented from scratch for this site. */
(() => {
  const stage = document.querySelector("[data-receipt-printer]");
  if (!stage) return;

  const printer = stage.querySelector(".receipt-printer");
  const feed = stage.querySelector(".receipt-feed");
  const paper = stage.querySelector(".receipt-paper");
  const reprint = stage.querySelector("[data-receipt-reprint]");
  const live = stage.querySelector("[data-receipt-live]");
  if (!printer || !feed || !paper || !reprint) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const PRINT_MS = 2600;
  const INTRO_MS = 760;
  const TEAR_DRAG = 72;
  const TEAR_FLICK = 900;
  const MAX_LIFT = 30;
  const MAX_TWIST = 11;

  let state = "idle";
  let printTimer = 0;
  let introTimer = 0;
  let tearTimer = 0;
  let drag = null;
  let tornOnce = false;
  let paperHeight = 720;

  const setFeed = (value) => {
    stage.style.setProperty("--rp-feed", String(value));
  };

  const setDrag = (x = 0, y = 0, rot = 0) => {
    stage.style.setProperty("--rp-drag-x", `${x}px`);
    stage.style.setProperty("--rp-drag-y", `${y}px`);
    stage.style.setProperty("--rp-drag-rot", `${rot}deg`);
  };

  const measurePaper = () => {
    paperHeight = Math.max(320, Math.ceil(paper.scrollHeight) || 720);
    stage.style.setProperty("--rp-paper-h", `${paperHeight}px`);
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
  };

  const resetVisual = () => {
    paper.style.transform = "";
    paper.style.opacity = "";
    feed.style.transitionDuration = "";
    setDrag(0, 0, 0);
    setFeed(0);
  };

  const markPrinted = () => {
    setFeed(1);
    setState("printed");
    paper.setAttribute("aria-hidden", "false");
    announce("Receipt ready. Drag upward to tear it off.");
  };

  const startPrint = () => {
    clearTimers();
    drag = null;
    resetVisual();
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
      announce("Printing résumé receipt.");
      feed.style.transitionDuration = `${PRINT_MS}ms`;
      void feed.offsetWidth;
      setFeed(1);
      printTimer = window.setTimeout(() => {
        feed.style.transitionDuration = "";
        markPrinted();
      }, PRINT_MS + 30);
    }, tornOnce ? 180 : INTRO_MS);
  };

  const finishTear = () => {
    setState("torn");
    setFeed(0);
    paper.setAttribute("aria-hidden", "true");
    announce("Receipt torn off. Print again with the button or by clicking the printer.");
    try {
      reprint.focus({ preventScroll: true });
    } catch {
      reprint.focus();
    }
  };

  const tearOff = (vx = 0, vy = 0) => {
    if (state !== "printed") return;
    clearTimers();
    drag = null;
    tornOnce = true;
    setState("tearing");
    setDrag(0, 0, 0);

    if (reduceMotion.matches) {
      paper.style.opacity = "0";
      finishTear();
      return;
    }

    const tilt = Math.max(-16, Math.min(16, vx * 0.04 + (Math.random() * 12 - 6)));
    const lift = Math.min(-140, -200 + Math.max(vy, -1600) * 0.07);
    paper.style.transform = `translate3d(${tilt * 2.2}px, ${lift}%, 0) rotate(${tilt}deg)`;
    paper.style.opacity = "0";
    tearTimer = window.setTimeout(finishTear, 540);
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
    if (state === "printed" || state === "printing") measurePaper();
  });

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
