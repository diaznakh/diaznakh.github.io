/* ZK. logo intro — viewport formation → Card Nav converge. */
(() => {
  const logo = document.querySelector(".card-nav__logo.wordmark .wordmark-mark");
  if (!logo) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  const DOTS = [
    [4, 4, false], [10, 4, false], [16, 4, false], [22, 4, false],
    [20, 10, false], [14, 16, false], [8, 22, false],
    [4, 28, false], [10, 28, false], [16, 28, false], [22, 28, false],
    [30, 4, false], [30, 10, false], [30, 16, false], [30, 22, false], [30, 28, false],
    [36, 10, false], [42, 4, false], [36, 22, false], [42, 28, false],
    [48, 28, true]
  ];
  const DELAYS = [8, 36, 14, 58, 22, 70, 44, 18, 82, 28, 64, 40, 12, 76, 32, 54, 6, 90, 48, 24, 100];
  const VB_W = 52;
  const VB_H = 32;
  const BASE = 4;
  const HOLD_MS = 220;
  const MOVE_MS = 1180;
  const EASE = "cubic-bezier(0.17, 0.84, 0.28, 1)";

  const shell = document.querySelector("[data-card-nav]");
  const surface = shell?.getAttribute("data-surface") === "light" ? "light" : "dark";

  document.documentElement.classList.add("wordmark-intro-active");

  const layer = document.createElement("div");
  layer.className = `wordmark-intro-layer wordmark-intro-layer--${surface}`;
  layer.setAttribute("aria-hidden", "true");

  const nodes = DOTS.map(([, , accent], index) => {
    const el = document.createElement("span");
    el.className = accent ? "wordmark-intro-dot accent" : "wordmark-intro-dot";
    layer.append(el);
    return { el, delay: DELAYS[index] || 0, cx: DOTS[index][0], cy: DOTS[index][1] };
  });

  document.body.append(layer);

  const finish = () => {
    layer.remove();
    document.documentElement.classList.remove("wordmark-intro-active");
    document.documentElement.classList.add("wordmark-intro-done");
  };

  const run = () => {
    const rect = logo.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) {
      requestAnimationFrame(run);
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const formW = Math.min(vw * 0.78, vh * 0.56, 560);
    const formH = formW * (VB_H / VB_W);
    const formLeft = (vw - formW) / 2;
    const formTop = Math.max(84, (vh - formH) / 2 - vh * 0.03);

    const animations = nodes.map(({ el, delay, cx, cy }) => {
      const startX = formLeft + (cx / VB_W) * formW;
      const startY = formTop + (cy / VB_H) * formH;
      const endX = rect.left + (cx / VB_W) * rect.width;
      const endY = rect.top + (cy / VB_H) * rect.height;
      const startScale = ((2.05 * 2) / VB_W) * formW / BASE;
      const endScale = ((2.05 * 2) / VB_W) * rect.width / BASE;

      return el.animate(
        [
          { transform: `translate3d(${startX}px, ${startY}px, 0) scale(${startScale})` },
          { transform: `translate3d(${endX}px, ${endY}px, 0) scale(${endScale})` }
        ],
        {
          duration: MOVE_MS,
          delay: HOLD_MS + delay,
          easing: EASE,
          fill: "both"
        }
      );
    });

    const last = animations[animations.length - 1];
    if (last && last.finished) {
      last.finished.then(finish).catch(finish);
    } else {
      window.setTimeout(finish, HOLD_MS + Math.max(...DELAYS) + MOVE_MS + 48);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(run), { once: true });
  } else {
    requestAnimationFrame(run);
  }
})();
