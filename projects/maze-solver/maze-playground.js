(function () {
  "use strict";

  // Hover affordances live in CSS under (hover: hover) and (pointer: fine).
  // Any future pointer-follow effects must gate on event.pointerType === "mouse".

  const COLS = 19;
  const ROWS = 8;
  const TOTAL = COLS * ROWS;
  const N = 1;
  const E = 2;
  const S = 4;
  const W = 8;
  const VISITED = 16;
  const DIRECTIONS = [
    { dx: 0, dy: -1, path: N, opposite: S },
    { dx: 1, dy: 0, path: E, opposite: W },
    { dx: 0, dy: 1, path: S, opposite: N },
    { dx: -1, dy: 0, path: W, opposite: E }
  ];

  // Fixed seeds chosen so A* explores clearly fewer nodes than Dijkstra on the same grid.
  const PRESETS = {
    shortcut: {
      label: "Shortcut",
      build() {
        return generateMaze(1642);
      }
    },
    branchy: {
      label: "Branchy",
      build() {
        return generateMaze(734);
      }
    },
    winding: {
      label: "Winding",
      build() {
        return generateMaze(522);
      }
    }
  };

  function point(index) {
    return { x: index % COLS, y: Math.floor(index / COLS) };
  }

  function indexOf(x, y) {
    return y * COLS + x;
  }

  function mulberry32(seed) {
    let t = seed >>> 0;
    return function next() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateMaze(seed) {
    const random = typeof seed === "number" ? mulberry32(seed) : Math.random;
    const cells = new Uint8Array(TOTAL);
    const start = Math.floor(random() * TOTAL);
    const stack = [start];
    cells[start] |= VISITED;
    while (stack.length) {
      const current = stack[stack.length - 1];
      const { x, y } = point(current);
      const options = DIRECTIONS.filter(({ dx, dy }) => {
        const nx = x + dx;
        const ny = y + dy;
        return nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !(cells[indexOf(nx, ny)] & VISITED);
      });
      if (!options.length) {
        stack.pop();
        continue;
      }
      const direction = options[Math.floor(random() * options.length)];
      const next = indexOf(x + direction.dx, y + direction.dy);
      cells[current] |= direction.path;
      cells[next] |= direction.opposite | VISITED;
      stack.push(next);
    }
    const loops = Math.floor(TOTAL / 8);
    for (let count = 0; count < loops; count += 1) {
      if (random() < 0.5) {
        const x = Math.floor(random() * (COLS - 1));
        const y = Math.floor(random() * ROWS);
        cells[indexOf(x, y)] |= E;
        cells[indexOf(x + 1, y)] |= W;
      } else {
        const x = Math.floor(random() * COLS);
        const y = Math.floor(random() * (ROWS - 1));
        cells[indexOf(x, y)] |= S;
        cells[indexOf(x, y + 1)] |= N;
      }
    }
    return Array.from(cells);
  }

  function neighbours(cells, node) {
    const { x, y } = point(node);
    const result = [];
    if ((cells[node] & N) && y > 0) result.push(node - COLS);
    if ((cells[node] & E) && x < COLS - 1) result.push(node + 1);
    if ((cells[node] & S) && y < ROWS - 1) result.push(node + COLS);
    if ((cells[node] & W) && x > 0) result.push(node - 1);
    return result;
  }

  function solve(cells, useHeuristic) {
    const goal = TOTAL - 1;
    const distance = new Float64Array(TOTAL).fill(Infinity);
    const previous = new Int32Array(TOTAL).fill(-1);
    const closed = new Uint8Array(TOTAL);
    const open = [{ index: 0, priority: 0 }];
    const explored = [];
    distance[0] = 0;

    while (open.length) {
      open.sort((a, b) => a.priority - b.priority);
      const current = open.shift().index;
      if (closed[current]) continue;
      closed[current] = 1;
      explored.push(current);
      if (current === goal) break;
      for (const next of neighbours(cells, current)) {
        if (closed[next]) continue;
        const candidate = distance[current] + 1;
        if (candidate >= distance[next]) continue;
        distance[next] = candidate;
        previous[next] = current;
        const { x, y } = point(next);
        const heuristic = useHeuristic ? COLS - 1 - x + (ROWS - 1 - y) : 0;
        open.push({ index: next, priority: candidate + heuristic });
      }
    }

    const path = [];
    for (let cursor = goal; cursor !== -1; cursor = previous[cursor]) path.push(cursor);
    path.reverse();
    const reached = path[0] === 0 && path[path.length - 1] === goal;
    return {
      explored,
      path: reached ? path : [],
      pathLength: reached ? Math.max(0, path.length - 1) : 0
    };
  }

  function sizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.width * (ROWS / COLS) * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return { width: rect.width, height: rect.width * (ROWS / COLS), ratio };
  }

  function draw(canvas, cells, result, shown, finished) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height, ratio } = sizeCanvas(canvas);
    const cellW = width / COLS;
    const cellH = height / ROWS;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = "#0b0c0b";
    ctx.fillRect(0, 0, width, height);

    if (result) {
      ctx.fillStyle = "#34402d";
      result.explored.slice(0, shown).forEach((node) => {
        const { x, y } = point(node);
        ctx.fillRect(x * cellW + 1, y * cellH + 1, cellW - 2, cellH - 2);
      });
      if (finished && result.path.length) {
        ctx.fillStyle = "#c9ff4a";
        result.path.forEach((node) => {
          const { x, y } = point(node);
          ctx.fillRect(
            x * cellW + cellW * 0.27,
            y * cellH + cellH * 0.27,
            cellW * 0.46,
            cellH * 0.46
          );
        });
      }
    }

    ctx.strokeStyle = "rgba(241,240,233,.65)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    cells.forEach((paths, node) => {
      const { x, y } = point(node);
      const left = x * cellW;
      const top = y * cellH;
      const right = left + cellW;
      const bottom = top + cellH;
      if (!(paths & N)) {
        ctx.moveTo(left, top);
        ctx.lineTo(right, top);
      }
      if (!(paths & W)) {
        ctx.moveTo(left, top);
        ctx.lineTo(left, bottom);
      }
      if (!(paths & S)) {
        ctx.moveTo(left, bottom);
        ctx.lineTo(right, bottom);
      }
      if (!(paths & E)) {
        ctx.moveTo(right, top);
        ctx.lineTo(right, bottom);
      }
    });
    ctx.stroke();

    [0, TOTAL - 1].forEach((node, index) => {
      const { x, y } = point(node);
      ctx.beginPath();
      ctx.fillStyle = index ? "#f1f0e9" : "#c9ff4a";
      ctx.arc(
        x * cellW + cellW / 2,
        y * cellH + cellH / 2,
        Math.min(cellW, cellH) * 0.22,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
  }

  function initPlayground() {
    const root = document.querySelector("[data-maze-playground]");
    if (!root) return;

    const dijkstraCanvas = root.querySelector("[data-maze-dijkstra]");
    const astarCanvas = root.querySelector("[data-maze-astar]");
    const dijkstraStat = root.querySelector("[data-maze-dijkstra-stat]");
    const astarStat = root.querySelector("[data-maze-astar-stat]");
    const status = root.querySelector("[data-maze-status]");
    const speedInput = root.querySelector("[data-maze-speed]");
    const speedLabel = root.querySelector("[data-maze-speed-label]");
    const presetSelect = root.querySelector("[data-maze-preset]");
    const generateButton = root.querySelector("[data-maze-generate]");
    const stepButton = root.querySelector("[data-maze-step]");
    const playButton = root.querySelector("[data-maze-play]");
    const resetButton = root.querySelector("[data-maze-reset]");

    if (!dijkstraCanvas || !astarCanvas || !generateButton || !stepButton || !playButton) return;

    let cells = [];
    let solutions = null;
    let shown = 0;
    let finished = false;
    let playing = false;
    let timer = 0;
    let lastTick = 0;

    const reduceMotion = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function speedDelay() {
      const value = Number(speedInput?.value || 3);
      // 1 = slow, 5 = fast
      return Math.max(12, 120 - value * 20);
    }

    function updateSpeedLabel() {
      if (!speedLabel || !speedInput) return;
      const labels = ["", "Slow", "Steady", "Medium", "Quick", "Fast"];
      speedLabel.textContent = labels[Number(speedInput.value)] || "Medium";
    }

    function setStatus(text) {
      if (status) status.textContent = text;
    }

    function updateStats() {
      if (!solutions) {
        if (dijkstraStat) dijkstraStat.textContent = "Ready";
        if (astarStat) astarStat.textContent = "Ready";
        return;
      }
      const write = (el, result) => {
        if (!el) return;
        const exploredNow = Math.min(shown, result.explored.length);
        if (finished) {
          el.textContent = `${result.explored.length} explored · ${result.pathLength} path`;
        } else {
          el.textContent = `${exploredNow} explored`;
        }
      };
      write(dijkstraStat, solutions.dijkstra);
      write(astarStat, solutions.astar);
    }

    function render() {
      draw(dijkstraCanvas, cells, solutions?.dijkstra, shown, finished);
      draw(astarCanvas, cells, solutions?.astar, shown, finished);
      updateStats();
    }

    function stopPlay() {
      if (timer) cancelAnimationFrame(timer);
      timer = 0;
      playing = false;
      if (playButton) {
        playButton.textContent = "Animate";
        playButton.setAttribute("aria-pressed", "false");
      }
      generateButton.disabled = false;
      if (presetSelect) presetSelect.disabled = false;
    }

    function maximumExplored() {
      if (!solutions) return 0;
      return Math.max(solutions.dijkstra.explored.length, solutions.astar.explored.length);
    }

    function finishSearch() {
      shown = maximumExplored();
      finished = true;
      stopPlay();
      render();
      setStatus(
        `Done · A* ${solutions.astar.explored.length} explored / ${solutions.astar.pathLength} path · Dijkstra ${solutions.dijkstra.explored.length} explored / ${solutions.dijkstra.pathLength} path`
      );
    }

    function prepare(nextCells, label) {
      stopPlay();
      cells = nextCells;
      solutions = {
        dijkstra: solve(cells, false),
        astar: solve(cells, true)
      };
      shown = 0;
      finished = false;
      render();
      setStatus(`${label} · ${COLS}×${ROWS} shared grid · step or animate both solvers`);
    }

    function generateFromControl() {
      const preset = presetSelect?.value || "random";
      if (preset === "random") {
        prepare(generateMaze(), "New random maze");
        return;
      }
      const selected = PRESETS[preset];
      if (selected) prepare(selected.build(), `${selected.label} preset`);
    }

    function stepOnce() {
      if (!solutions) return;
      if (finished) return;
      shown = Math.min(shown + 1, maximumExplored());
      if (shown >= maximumExplored()) finishSearch();
      else {
        finished = false;
        render();
        setStatus(`Step ${shown} / ${maximumExplored()}`);
      }
    }

    function tick(now) {
      if (!playing) return;
      if (now - lastTick >= speedDelay()) {
        lastTick = now;
        stepOnce();
      }
      if (playing && !finished) timer = requestAnimationFrame(tick);
    }

    function togglePlay() {
      if (!solutions) return;
      if (finished) {
        shown = 0;
        finished = false;
        render();
      }
      if (reduceMotion()) {
        finishSearch();
        setStatus("Reduced motion on · jumped to the final comparison");
        return;
      }
      if (playing) {
        stopPlay();
        setStatus(`Paused at step ${shown} / ${maximumExplored()}`);
        return;
      }
      playing = true;
      playButton.textContent = "Pause";
      playButton.setAttribute("aria-pressed", "true");
      generateButton.disabled = true;
      if (presetSelect) presetSelect.disabled = true;
      lastTick = performance.now();
      timer = requestAnimationFrame(tick);
      setStatus("Animating both searches on the same maze…");
    }

    function resetSearch() {
      if (!solutions) return;
      stopPlay();
      shown = 0;
      finished = false;
      render();
      setStatus("Search reset · maze unchanged");
    }

    generateButton.addEventListener("click", generateFromControl);
    stepButton.addEventListener("click", () => {
      stopPlay();
      stepOnce();
    });
    playButton.addEventListener("click", togglePlay);
    resetButton?.addEventListener("click", resetSearch);
    speedInput?.addEventListener("input", () => {
      updateSpeedLabel();
    });
    presetSelect?.addEventListener("change", generateFromControl);

    window.addEventListener("resize", () => render());

    updateSpeedLabel();
    prepare(PRESETS.shortcut.build(), "Shortcut preset");
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initPlayground, { once: true });
    } else {
      initPlayground();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      COLS,
      ROWS,
      TOTAL,
      generateMaze,
      solve,
      neighbours,
      PRESETS,
      point,
      indexOf
    };
  }
})();
