/* Spec Grid — hover/focus highlights the matching system metric. */
(() => {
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

  document.querySelectorAll("[data-spec-grid]").forEach(mount);
})();
