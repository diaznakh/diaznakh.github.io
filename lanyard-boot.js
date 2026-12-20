/* Lanyard boot — lazy-loads Three.js + Lanyard when #about is near the viewport.
   Component: React Bits Lanyard (MIT + Commons Clause), Copyright (c) 2026 David Haz. */
(() => {
  const host = document.querySelector("[data-lanyard]");
  if (!host) return;

  const mount = host.querySelector("[data-lanyard-mount]");
  const fallback = host.querySelector(".lanyard-fallback");
  if (!mount) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  const frontImage = host.dataset.front || "assets/zaid-khan-portrait-2903-v2.webp";
  const personName = host.dataset.name || "Zaid Khan";
  const personId = host.dataset.id || "2023BCHE008";

  const createBackDataUrl = (name, id) => {
    const width = 1024;
    const height = 1440;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.fillStyle = "#141514";
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#1a1c18");
    grad.addColorStop(1, "#0e0f0d");
    ctx.fillStyle = grad;
    ctx.fillRect(48, 48, width - 96, height - 96);

    ctx.strokeStyle = "rgba(201, 255, 74, 0.45)";
    ctx.lineWidth = 4;
    ctx.strokeRect(64, 64, width - 128, height - 128);

    ctx.fillStyle = "#85877f";
    ctx.font = "500 36px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("ID BADGE", 120, 220);

    ctx.fillStyle = "#f4f4f0";
    ctx.font = "600 92px Georgia, 'Times New Roman', serif";
    ctx.fillText(name, 120, 360);

    ctx.fillStyle = "#85877f";
    ctx.font = "500 34px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Software Engineer · NIT Srinagar", 120, 440);

    ctx.fillStyle = "#85877f";
    ctx.font = "500 28px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("ID NUMBER", 120, 620);

    ctx.fillStyle = "#c9ff4a";
    ctx.font = "600 64px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(id, 120, 710);

    ctx.fillStyle = "rgba(201, 255, 74, 0.2)";
    ctx.fillRect(120, 760, 280, 4);

    ctx.fillStyle = "#5c5e56";
    ctx.font = "500 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Click or tap the badge to flip", 120, height - 140);

    return canvas.toDataURL("image/png");
  };

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    observer.disconnect();

    import("./lanyard.js")
      .then(({ mountLanyard }) => {
        const backImage = createBackDataUrl(personName, personId);
        const narrow = window.matchMedia("(max-width: 720px)").matches;
        const api = mountLanyard(mount, {
          frontImage,
          backImage,
          imageFit: "cover",
          cardColor: "#f3f3ee",
          orientation: "portrait",
          finish: "glossy",
          cornerRadius: 0.28,
          size: narrow ? 0.5 : 0.56,
          anchor: "center",
          strapLength: narrow ? 0.36 : 0.4,
          strapColor: "#111111",
          strapWidth: 0.7,
          metal: "silver",
          gravity: 1,
          damping: 0.55,
          elasticity: 0.45,
          breeze: 0.35,
          interactive: true,
          intro: !narrow
        });

        if (!api || typeof api.destroy !== "function") {
          started = false;
          return;
        }

        host.classList.add("is-lanyard-ready");
        if (fallback) fallback.setAttribute("aria-hidden", "true");
        const hint = host.querySelector(".lanyard-hint");
        if (hint) hint.hidden = false;
      })
      .catch(() => {
        started = false;
      });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) start();
    },
    { rootMargin: "180px 0px", threshold: 0.01 }
  );
  observer.observe(host);
})();
