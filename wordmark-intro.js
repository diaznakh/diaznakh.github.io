/* ZK. logo intro — viewport formation → Card Nav converge. */
(() => {
  const logo = document.querySelector(".card-nav__logo.wordmark .wordmark-mark");
  if (!logo) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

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
  const HOLD_MS = 220;
  const MOVE_MS = 1180;

  const shell = document.querySelector("[data-card-nav]");
  const surface = shell?.getAttribute("data-surface") === "light" ? "light" : "dark";
  const root = document.documentElement;

  const layer = document.createElement("div");
  layer.className = `wordmark-intro-layer wordmark-intro-layer--${surface}`;
  layer.setAttribute("aria-hidden", "true");

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "wordmark-intro-mark");
  svg.setAttribute("focusable", "false");

  const circles = DOTS.map(([, , accent], index) => {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("class", accent ? "wordmark-dot accent" : "wordmark-dot");
    circle.style.setProperty("--intro-delay", `${HOLD_MS + DELAYS[index]}ms`);
    svg.append(circle);
    return circle;
  });

  layer.append(svg);
  root.classList.add("wordmark-intro-active");
  document.body.append(layer);

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    layer.remove();
    root.classList.remove("wordmark-intro-active");
    root.classList.add("wordmark-intro-done");
  };

  const start = () => {
    const rect = logo.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) {
      requestAnimationFrame(start);
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const formW = Math.min(vw * 0.78, vh * 0.56, 560);
    const formH = formW * (VB_H / VB_W);
    const formLeft = (vw - formW) / 2;
    const formTop = Math.max(84, (vh - formH) / 2 - vh * 0.03);
    const startR = (2.05 / VB_W) * formW;
    const endR = (2.05 / VB_W) * rect.width;

    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    svg.setAttribute("width", String(vw));
    svg.setAttribute("height", String(vh));

    circles.forEach((circle, index) => {
      const [cx, cy] = DOTS[index];
      const startX = formLeft + (cx / VB_W) * formW;
      const startY = formTop + (cy / VB_H) * formH;
      const endX = rect.left + (cx / VB_W) * rect.width;
      const endY = rect.top + (cy / VB_H) * rect.height;
      circle.setAttribute("cx", String(startX));
      circle.setAttribute("cy", String(startY));
      circle.setAttribute("r", String(startR));
      circle.style.setProperty("--intro-dx", `${endX - startX}px`);
      circle.style.setProperty("--intro-dy", `${endY - startY}px`);
      circle.style.setProperty("--intro-s", String(endR / startR));
    });

    layer.classList.add("is-ready");
    window.setTimeout(finish, HOLD_MS + Math.max(...DELAYS) + MOVE_MS + 40);
  };

  requestAnimationFrame(start);
})();
