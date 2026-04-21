function generateMaze(
  algo,
  shape,
  size,
  showSolution = false,
  returnData = false,
  cleanMode = false
) {
  const canvas = document.getElementById("mazeCanvas");
  const ctx = canvas.getContext("2d");

  let cols = size;
  let rows = size;

  if (shape === "Rectangle") {
    cols = Math.floor(size * 1.5);
    rows = Math.floor(size * 0.75);
  }

  const cellSize = Math.min(canvas.width / cols, canvas.height / rows);

  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      visited: false,
      walls: [true, true, true, true],
    }))
  );

  const mask = shapeMask(shape, cols, rows);

  // ✅ find valid start
  let start = null;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) {
        start = [r, c];
        break;
      }
    }
    if (start) break;
  }

  if (algo === "prim") primMaze(grid, cols, rows, mask, start);
  else if (algo === "kruskal") kruskalMaze(grid, cols, rows, mask);
  else backtrackMaze(grid, cols, rows, mask, start);

  // ✅ create entry & exit
  const { entry, exit } = createEntryExit(grid, mask, rows, cols);
  ensureSolvable(grid, mask, rows, cols, entry, exit);

  drawMaze(ctx, grid, cols, rows, cellSize, mask, shape, entry, exit);

  if (returnData) {
    return { grid, mask, rows, cols, cellSize, entry, exit };
  }
}

///////////////////////////////////////////////////////
// SHAPE MASK
///////////////////////////////////////////////////////
function shapeMask(shape, cols, rows) {
  const mask = Array.from({ length: rows }, () => Array(cols).fill(true));

  const cx = cols / 2;
  const cy = rows / 2;
  const r = Math.min(cols, rows) / 2 - 1;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;

      if (shape === "Circle") {
        if (dx * dx + dy * dy > r * r) mask[y][x] = false;
      }

      else if (shape === "Hexagon") {
        const qx = Math.abs(dx);
        const qy = Math.abs(dy);
        if (qx + qy * 0.6 > r) mask[y][x] = false;
      }

      else if (shape === "Pentagon") {
        const vertices = [];
        for (let i = 0; i < 5; i++) {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI / 5);
          vertices.push([
            cx + r * Math.cos(angle),
            cy + r * Math.sin(angle)
          ]);
        }

        let inside = false;
        for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
          const xi = vertices[i][0], yi = vertices[i][1];
          const xj = vertices[j][0], yj = vertices[j][1];

          const intersect =
            ((yi > y) !== (yj > y)) &&
            (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

          if (intersect) inside = !inside;
        }

        if (!inside) mask[y][x] = false;
      }
    }
  }

  return mask;
}

///////////////////////////////////////////////////////
// ENTRY & EXIT
///////////////////////////////////////////////////////
function createEntryExit(grid, mask, rows, cols) {
  let entry = null;
  let exit = null;

  // 🔹 1. Find TOP-LEFT valid cell (entry)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) {
        entry = { r, c };

        // open towards outside (top or left)
        if (r === 0 || !mask[r - 1][c]) {
          grid[r][c].walls[0] = false; // top
        } else {
          grid[r][c].walls[3] = false; // left
        }

        break;
      }
    }
    if (entry) break;
  }

  // 🔹 2. Find BOTTOM-RIGHT valid cell (exit)
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      if (mask[r][c]) {
        exit = { r, c };

        // open towards outside (bottom or right)
        if (r === rows - 1 || !mask[r + 1][c]) {
          grid[r][c].walls[2] = false; // bottom
        } else {
          grid[r][c].walls[1] = false; // right
        }

        break;
      }
    }
    if (exit) break;
  }

  return { entry, exit };
}
///////////////////////////////////////////////////////
// PRIM
///////////////////////////////////////////////////////
function primMaze(grid, cols, rows, mask, start) {
  const walls = [];
  const [sr, sc] = start;

  grid[sr][sc].visited = true;
  addWalls(sr, sc);

  while (walls.length) {
    const i = Math.floor(Math.random() * walls.length);
    const [r, c, dir] = walls.splice(i, 1)[0];
    const [nr, nc] = neighbor(r, c, dir);

    if (valid(nr, nc, rows, cols) && mask[nr][nc] && !grid[nr][nc].visited) {
      grid[r][c].walls[dir] = false;
      grid[nr][nc].walls[(dir + 2) % 4] = false;
      grid[nr][nc].visited = true;
      addWalls(nr, nc);
    }
  }

  function addWalls(r, c) {
    for (let d = 0; d < 4; d++) {
      const [nr, nc] = neighbor(r, c, d);
      if (valid(nr, nc, rows, cols) && mask[nr][nc] && !grid[nr][nc].visited) {
        walls.push([r, c, d]);
      }
    }
  }
}

///////////////////////////////////////////////////////
// BACKTRACK
///////////////////////////////////////////////////////
function backtrackMaze(grid, cols, rows, mask, start) {
  const stack = [start];
  grid[start[0]][start[1]].visited = true;

  const dirs = [
    [-1, 0, 0, 2],
    [0, 1, 1, 3],
    [1, 0, 2, 0],
    [0, -1, 3, 1],
  ];

  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const neighbors = [];

    for (const [dr, dc, w1, w2] of dirs) {
      const nr = r + dr;
      const nc = c + dc;

      if (
        valid(nr, nc, rows, cols) &&
        mask[nr][nc] &&
        !grid[nr][nc].visited
      ) {
        neighbors.push([nr, nc, w1, w2]);
      }
    }

    if (neighbors.length) {
      const [nr, nc, w1, w2] =
        neighbors[Math.floor(Math.random() * neighbors.length)];

      grid[r][c].walls[w1] = false;
      grid[nr][nc].walls[w2] = false;
      grid[nr][nc].visited = true;
      stack.push([nr, nc]);
    } else {
      stack.pop();
    }
  }
}

///////////////////////////////////////////////////////
// KRUSKAL
///////////////////////////////////////////////////////
function kruskalMaze(grid, cols, rows, mask) {
  const parent = Array.from({ length: rows * cols }, (_, i) => i);

  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => (parent[find(a)] = find(b));

  const edges = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mask[r][c]) continue;

      if (r < rows - 1 && mask[r + 1][c]) edges.push([[r, c], [r + 1, c], 2]);
      if (c < cols - 1 && mask[r][c + 1]) edges.push([[r, c], [r, c + 1], 1]);
    }
  }

  edges.sort(() => Math.random() - 0.5);

  for (const [[r1, c1], [r2, c2], dir] of edges) {
    const i1 = r1 * cols + c1;
    const i2 = r2 * cols + c2;

    if (find(i1) !== find(i2)) {
      union(i1, i2);
      grid[r1][c1].walls[dir] = false;
      grid[r2][c2].walls[(dir + 2) % 4] = false;
    }
  }
}

///////////////////////////////////////////////////////
// DRAW
///////////////////////////////////////////////////////
function drawMaze(ctx, grid, cols, rows, cell, mask, shape, entry, exit) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2;

  const mazeW = cols * cell;
  const mazeH = rows * cell;

  const offsetX = (ctx.canvas.width - mazeW) / 2;
  const offsetY = (ctx.canvas.height - mazeH) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mask[r][c]) continue;

      const x = c * cell;
      const y = r * cell;
      const w = grid[r][c].walls;

      ctx.beginPath();
      if (w[0]) ctx.moveTo(x, y), ctx.lineTo(x + cell, y);
      if (w[1]) ctx.moveTo(x + cell, y), ctx.lineTo(x + cell, y + cell);
      if (w[2]) ctx.moveTo(x + cell, y + cell), ctx.lineTo(x, y + cell);
      if (w[3]) ctx.moveTo(x, y + cell), ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  ctx.restore();

  // ✅ FIXED visuals (all inside maze now)
  drawEntryExit(ctx, entry, exit, cell, offsetX, offsetY);
  drawPlayer(ctx, entry, cell, offsetX, offsetY);
}
///////////////////////////////////////////////////////
// ARROWS
///////////////////////////////////////////////////////
function drawEntryExit(ctx, entry, exit, cell, offsetX, offsetY) {
  ctx.save();

  // 🟢 ENTRY (inside cell)
  ctx.fillStyle = "green";
  ctx.beginPath();
  ctx.moveTo(
    offsetX + entry.c * cell + cell * 0.2,
    offsetY + entry.r * cell + cell / 2
  );
  ctx.lineTo(
    offsetX + entry.c * cell + cell * 0.8,
    offsetY + entry.r * cell + cell * 0.2
  );
  ctx.lineTo(
    offsetX + entry.c * cell + cell * 0.8,
    offsetY + entry.r * cell + cell * 0.8
  );
  ctx.fill();

  // 🔴 EXIT (inside cell)
  ctx.fillStyle = "red";
  ctx.beginPath();
  ctx.moveTo(
    offsetX + exit.c * cell + cell * 0.8,
    offsetY + exit.r * cell + cell / 2
  );
  ctx.lineTo(
    offsetX + exit.c * cell + cell * 0.2,
    offsetY + exit.r * cell + cell * 0.2
  );
  ctx.lineTo(
    offsetX + exit.c * cell + cell * 0.2,
    offsetY + exit.r * cell + cell * 0.8
  );
  ctx.fill();

  ctx.restore();
}
///////////////////////////////////////////////////////
function neighbor(r, c, d) {
  if (d === 0) return [r - 1, c];
  if (d === 1) return [r, c + 1];
  if (d === 2) return [r + 1, c];
  return [r, c - 1];
}
function drawPlayer(ctx, entry, cell, offsetX, offsetY) {
  ctx.save();

  ctx.fillStyle = "blue";
  ctx.beginPath();
  ctx.arc(
    offsetX + entry.c * cell + cell / 2,
    offsetY + entry.r * cell + cell / 2,
    cell * 0.25,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.restore();
}

function valid(r, c, rows, cols) {
  return r >= 0 && c >= 0 && r < rows && c < cols;
}
function ensureSolvable(grid, mask, rows, cols, entry, exit) {
  if (!entry || !exit) return; // safety

  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));

  function dfs(r, c) {
    if (
      r < 0 || c < 0 ||
      r >= rows || c >= cols ||
      !mask[r][c] ||
      visited[r][c]
    ) return;

    visited[r][c] = true;

    const dirs = [
      [-1, 0, 0],
      [0, 1, 1],
      [1, 0, 2],
      [0, -1, 3]
    ];

    for (const [dr, dc, d] of dirs) {
      if (!grid[r][c].walls[d]) {
        dfs(r + dr, c + dc);
      }
    }
  }

  dfs(entry.r, entry.c);

  // if exit unreachable → carve simple path
  if (!visited[exit.r][exit.c]) {
    let r = entry.r;
    let c = entry.c;

    while (r !== exit.r || c !== exit.c) {
      if (r < exit.r) {
        grid[r][c].walls[2] = false;
        r++;
        grid[r][c].walls[0] = false;
      } else if (r > exit.r) {
        grid[r][c].walls[0] = false;
        r--;
        grid[r][c].walls[2] = false;
      } else if (c < exit.c) {
        grid[r][c].walls[1] = false;
        c++;
        grid[r][c].walls[3] = false;
      } else if (c > exit.c) {
        grid[r][c].walls[3] = false;
        c--;
        grid[r][c].walls[1] = false;
      }
    }
  }
}
let timer = 0;
let interval = null;
let gameStarted = false;
let maxTime = 30; // change based on difficulty

function startGame() {
  if (gameStarted) return;

  gameStarted = true;
  timer = 0;

  interval = setInterval(() => {
    timer++;
    document.getElementById("timer").innerText = "Time: " + timer;

    if (timer >= maxTime) {
      endGame(false); // LOST
    }
  }, 1000);
}

function endGame(win) {
  clearInterval(interval);
  gameStarted = false;

  const modal = document.getElementById("gameModal");
  const title = document.getElementById("modalTitle");
  const text = document.getElementById("modalText");

  if (win) {
    title.innerText = "🎉 Yay! You Won!";
    text.innerText = "Great job solving the maze!";
  } else {
    title.innerText = "😢 Oops! You Lost";
    text.innerText = "Time ran out!";
  }

  modal.classList.remove("hidden");
}

function restartGame() {
  document.getElementById("gameModal").classList.add("hidden");

  // regenerate maze
  generateMaze(currentAlgo, currentShape, currentSize);

  startGame();
}

function goHome() {
  window.location.href = "index";
}