/* Spec Grid — hover/focus highlights the matching system metric. */
(() => {

  const loadCss = (file) => {
    const script = document.currentScript || [...document.scripts].find((node) => node.src && node.src.includes("spec-grid.js"));
    if (!script?.src) return;
    const href = new URL("spec-grid.css?v=2", script.src).href;
    if (document.querySelector(`link[data-ui-css="spec-grid.css"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.uiCss = "spec-grid.css";
    document.head.appendChild(link);
  };
  const idle = (fn) => {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 900 });
    else window.setTimeout(fn, 1);
  };
  const canHover = () => window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

  const mount = (root) => {
    if (root.dataset.sgMounted === "1") return;
    root.dataset.sgMounted = "1";
    const cells = [...root.querySelectorAll(".spec-grid__cell")];
    if (!cells.length) return;

    const setActive = (cell) => {
      cells.forEach((node) => node.classList.toggle("is-active", node === cell));
    };

    cells.forEach((cell) => {
      if (!cell.hasAttribute("tabindex")) cell.tabIndex = 0;
      cell.addEventListener("focus", () => setActive(cell));
      cell.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" || !canHover()) return;
        setActive(cell);
      });
      cell.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          setActive(cell);
        }
      });
    });
  };

  loadCss("spec-grid.css");
  idle(() => {
    document.querySelectorAll("[data-spec-grid]").forEach(mount);
  });
})();
