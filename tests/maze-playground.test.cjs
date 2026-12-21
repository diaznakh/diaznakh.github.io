const assert = require("node:assert/strict");
const {
  COLS,
  ROWS,
  TOTAL,
  generateMaze,
  solve,
  neighbours,
  PRESETS,
  indexOf
} = require("../projects/maze-solver/maze-playground.js");

assert.equal(TOTAL, COLS * ROWS);
assert.equal(TOTAL, 152);

for (const [name, preset] of Object.entries(PRESETS)) {
  const cells = preset.build();
  assert.equal(cells.length, TOTAL, name + " cell count");
  const dijkstra = solve(cells, false);
  const astar = solve(cells, true);
  assert.ok(dijkstra.pathLength > 0, name + " Dijkstra finds a path");
  assert.ok(astar.pathLength > 0, name + " A* finds a path");
  assert.equal(dijkstra.pathLength, astar.pathLength, name + " same path length");
  assert.ok(
    astar.explored.length < dijkstra.explored.length,
    name + " A* should explore fewer nodes than Dijkstra"
  );
}

const random = generateMaze(42);
assert.equal(random.length, TOTAL);
const randomSolve = solve(random, true);
assert.ok(randomSolve.pathLength > 0);
assert.equal(randomSolve.path[0], 0);
assert.equal(randomSolve.path[randomSolve.path.length - 1], TOTAL - 1);

const shortcut = PRESETS.shortcut.build();
const startNeighbours = neighbours(shortcut, 0);
assert.ok(startNeighbours.length > 0);
assert.equal(indexOf(2, 3), 3 * COLS + 2);

console.log("Maze playground generation and solver tests passed.");
