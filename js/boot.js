(() => {
  const bootSrc = document.currentScript && document.currentScript.src;
  const load = () => {
    if (load.done) return;
    load.done = true;
    const script = document.createElement("script");
    script.src = bootSrc
      ? new URL("script.js?v=20261014-late", bootSrc).href
      : "js/script.js?v=20261014-late";
    document.body.appendChild(script);
  };
  ["pointerdown", "keydown", "touchstart"].forEach((type) => {
    window.addEventListener(type, load, { once: true, passive: true });
  });
  window.addEventListener("load", () => setTimeout(load, 10000));
})();
