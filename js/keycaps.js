/* Keycaps — depress on click / Cmd-Ctrl-K; opens command menu. */
(() => {

  const loadCss = (file) => {
    const script = document.currentScript || [...document.scripts].find((node) => node.src && node.src.includes("keycaps.js"));
    if (!script?.src) return;
    const href = new URL("../css/keycaps.css?v=1", script.src).href;
    if (document.querySelector(`link[data-ui-css="keycaps.css"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.uiCss = "keycaps.css";
    document.head.appendChild(link);
  };
  loadCss("keycaps.css");
  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
  const modLabel = isMac ? "⌘" : "Ctrl";

  const depress = (root) => {
    root.classList.add("is-pressed");
    root.querySelectorAll(".keycap").forEach((cap) => cap.classList.add("is-down"));
    window.setTimeout(() => {
      root.classList.remove("is-pressed");
      root.querySelectorAll(".keycap").forEach((cap) => cap.classList.remove("is-down"));
    }, 140);
  };

  const mount = (host) => {
    if (!host || host.dataset.keycapsMounted === "1") return;
    host.dataset.keycapsMounted = "1";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "keycaps";
    btn.setAttribute("aria-label", `Open command menu (${modLabel} + K)`);
    btn.innerHTML = `<span class="keycap" data-key="mod">${modLabel}</span><span class="keycaps__plus" aria-hidden="true">+</span><span class="keycap" data-key="k">K</span>`;
    btn.addEventListener("click", () => {
      depress(btn);
      document.dispatchEvent(new CustomEvent("zk:command-menu", { detail: { open: true } }));
    });
    host.replaceChildren(btn);
  };

  document.querySelectorAll("[data-keycaps]").forEach(mount);

  document.addEventListener("keydown", (event) => {
    const key = event.key?.toLowerCase();
    if (key !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey) return;
    document.querySelectorAll(".keycaps").forEach(depress);
  });
})();
