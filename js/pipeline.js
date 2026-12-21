/* Pipeline — step pulse with active-stage detail readout. */
(() => {

  const loadCss = (file) => {
    const script = document.currentScript || [...document.scripts].find((node) => node.src && node.src.includes("pipeline.js"));
    if (!script?.src) return;
    const href = new URL("../css/pipeline.css?v=1", script.src).href;
    if (document.querySelector(`link[data-ui-css="pipeline.css"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.uiCss = "pipeline.css";
    document.head.appendChild(link);
  };
  loadCss("pipeline.css");
  const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  const parseStages = (raw) => {
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  };

  const mount = (root) => {
    if (root.dataset.pipelineMounted === "1") return;
    root.dataset.pipelineMounted = "1";
    const stages = parseStages(root.dataset.stages || "[]");
    if (!stages.length) return;

    const track = document.createElement("div");
    track.className = "pipeline__track";
    track.setAttribute("role", "list");
    stages.forEach((stage, index) => {
      const node = document.createElement("div");
      node.className = "pipeline-node pipeline__node";
      node.setAttribute("role", "listitem");
      node.dataset.index = String(index);
      node.tabIndex = 0;
      node.innerHTML = `<span></span><strong></strong>`;
      node.querySelector("span").textContent = String(index + 1).padStart(2, "0");
      node.querySelector("strong").textContent = stage.label || `Step ${index + 1}`;
      track.appendChild(node);
    });

    const pulse = document.createElement("div");
    pulse.className = "pipeline__pulse is-run";
    pulse.innerHTML = "<i aria-hidden=\"true\"></i>";
    pulse.setAttribute("aria-hidden", "true");

    const detail = document.createElement("p");
    detail.className = "pipeline__detail";
    detail.setAttribute("aria-live", "polite");

    root.replaceChildren(track, pulse, detail);

    let active = 0;
    let timer = 0;

    const setActive = (index) => {
      active = (index + stages.length) % stages.length;
      track.querySelectorAll(".pipeline__node").forEach((node, i) => {
        node.classList.toggle("is-active", i === active);
      });
      detail.textContent = stages[active].detail || stages[active].label || "";
    };

    const advance = () => {
      setActive(active + 1);
      timer = window.setTimeout(advance, reduce() ? 2400 : 1600);
    };

    track.querySelectorAll(".pipeline__node").forEach((node) => {
      const activate = () => {
        window.clearTimeout(timer);
        setActive(Number(node.dataset.index) || 0);
        timer = window.setTimeout(advance, reduce() ? 2800 : 2200);
      };
      node.addEventListener("click", activate);
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      });
      node.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse") return;
        if (!(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)) return;
        activate();
      });
    });

    setActive(0);
    timer = window.setTimeout(advance, reduce() ? 1800 : 1200);
  };

  document.querySelectorAll("[data-pipeline]").forEach(mount);
})();
