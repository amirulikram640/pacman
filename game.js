(function () {
  "use strict";

  const TILE = 28;
  const MAZE_LINES = [
    "####################",
    "#..................#",
    "#.##.########.##.##.#",
    "#o..............o..#",
    "#.##.#.######.#.##.#",
    "#....#...##...#....#",
    "####.#.##..##.#.####",
    "####.#......#.######",
    "####.#.##GG##.######",
    "####......P.....####",
    "####.#.######.######",
    "####.#......#.######",
    "####.#.##..##.######",
    "#..................#",
    "#.##.###.##.###.##.#",
    "#o..#...#..#...#..o#",
    "#.##.#.#.##.#.#.##.#",
    "#....#...##...#....#",
    "####################",
  ];

  const ROWS = MAZE_LINES.length;
  const COLS = MAZE_LINES[0].length;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const livesEl = document.getElementById("lives");
  const statusEl = document.getElementById("status");
  const restartBtn = document.getElementById("restart");

  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;

  const WALL = "#";
  const DOT = ".";
  const POWER = "o";
  const GHOST_SPAWN = "G";
  const PAC_SPAWN = "P";

  const DIR = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
    none: { dx: 0, dy: 0 },
  };

  const keys = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    s: "down",
    a: "left",
    d: "right",
  };

  let maze;
  let dotsLeft;
  let score;
  let lives;
  let frightenedUntil;
  let gameOver;
  let won;
  let pac;
  let ghosts;
  let nextDirName;
  let pacSpawnCell;
  let ghostSpawnCells;

  function buildFreshMaze() {
    const grid = MAZE_LINES.map((row) => row.split(""));
    let count = 0;
    let pacCell = { c: 1, r: 1 };
    const ghostCells = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        if (ch === DOT || ch === POWER) count++;
        if (ch === PAC_SPAWN) {
          pacCell = { c, r };
          grid[r][c] = " ";
        }
        if (ch === GHOST_SPAWN) {
          ghostCells.push({ c, r });
          grid[r][c] = " ";
        }
      }
    }

    if (ghostCells.length === 0) ghostCells.push({ c: 10, r: 8 });

    maze = grid;
    dotsLeft = count;
    return { pacCell, ghostCells };
  }

  function allGhostHomeCells() {
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      const line = MAZE_LINES[r];
      for (let c = 0; c < COLS; c++) {
        if (line[c] === GHOST_SPAWN) out.push({ c, r });
      }
    }
    return out.length ? out : [{ c: 10, r: 8 }];
  }

  function ghostRespawn(g, index) {
    const cells = allGhostHomeCells();
    const gc = cells[index % cells.length];
    const center = cellCenter(gc.c, gc.r);
    g.x = center.x;
    g.y = center.y;
    g.dir = DIR.up;
  }

  function cellCenter(c, r) {
    return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
  }

  function tileAtPixel(x, y) {
    return {
      c: Math.floor(x / TILE),
      r: Math.floor(y / TILE),
    };
  }

  function isWall(c, r) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return maze[r][c] === WALL;
  }

  function canEnter(c, r) {
    return !isWall(c, r);
  }

  function resetActors(pacCell, ghostCells) {
    const pc = cellCenter(pacCell.c, pacCell.r);
    pac = {
      x: pc.x,
      y: pc.y,
      dir: DIR.none,
      mouth: 0,
    };
    nextDirName = null;

    const colors = ["#ff6b6b", "#4ecdc4", "#a66cff", "#ffb347"];
    ghosts = ghostCells.slice(0, 4).map((cell, i) => {
      const g = cellCenter(cell.c, cell.r);
      return {
        x: g.x,
        y: g.y,
        dir: [DIR.up, DIR.down, DIR.left, DIR.right][i % 4],
        color: colors[i % colors.length],
      };
    });

    while (ghosts.length < 4) {
      const base = ghostCells[0] || { c: 10, r: 8 };
      const off = ghosts.length * 0.35 * TILE;
      const g = cellCenter(base.c, base.r);
      ghosts.push({
        x: g.x + off,
        y: g.y,
        dir: DIR.up,
        color: colors[ghosts.length % colors.length],
      });
    }
  }

  function resetLevel() {
    const { pacCell, ghostCells } = buildFreshMaze();
    pacSpawnCell = pacCell;
    ghostSpawnCells = ghostCells;
    score = 0;
    lives = 3;
    frightenedUntil = 0;
    gameOver = false;
    won = false;
    statusEl.textContent = "";
    restartBtn.hidden = true;
    resetActors(pacSpawnCell, ghostSpawnCells);
    updateHud();
  }

  function updateHud() {
    scoreEl.textContent = "Score: " + score;
    livesEl.textContent = "Lives: " + lives;
  }

  function checkWin() {
    if (dotsLeft <= 0) {
      won = true;
      gameOver = true;
      statusEl.textContent = "You win!";
      restartBtn.hidden = false;
    }
  }

  function tryEatTile(c, r) {
    const ch = maze[r][c];
    if (ch === DOT) {
      maze[r][c] = " ";
      score += 10;
      dotsLeft--;
      updateHud();
      checkWin();
    } else if (ch === POWER) {
      maze[r][c] = " ";
      score += 50;
      dotsLeft--;
      frightenedUntil = performance.now() + 6500;
      updateHud();
      checkWin();
    }
  }

  function isFrightened() {
    return performance.now() < frightenedUntil;
  }

  function opposite(d) {
    return { dx: -d.dx, dy: -d.dy };
  }

  function dirsList() {
    return [DIR.up, DIR.down, DIR.left, DIR.right];
  }

  function pickGhostDir(g, targetCx, targetCy) {
    const tile = tileAtPixel(g.x, g.y);
    const atCenter =
      Math.abs(g.x - (tile.c * TILE + TILE / 2)) < 1.5 &&
      Math.abs(g.y - (tile.r * TILE + TILE / 2)) < 1.5;

    if (!atCenter) return g.dir;

    const opts = dirsList().filter((d) => {
      if (d.dx === -g.dir.dx && d.dy === -g.dir.dy) return false;
      return canEnter(tile.c + d.dx, tile.r + d.dy);
    });

    if (opts.length === 0) return opposite(g.dir);

    const frightened = isFrightened();
    if (frightened) {
      return opts[Math.floor(Math.random() * opts.length)];
    }

    let best = opts[0];
    let bestDist = Infinity;
    for (const d of opts) {
      const nc = tile.c + d.dx;
      const nr = tile.r + d.dy;
      const center = cellCenter(nc, nr);
      const dist =
        Math.abs(center.x - targetCx) + Math.abs(center.y - targetCy);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      } else if (dist === bestDist && Math.random() < 0.5) {
        best = d;
      }
    }
    return best;
  }

  function moveEntity(ent, speed, dir) {
    if (dir.dx === 0 && dir.dy === 0) return;
    const nx = ent.x + dir.dx * speed;
    const ny = ent.y + dir.dy * speed;
    const r = 10;
    const corners = [
      { x: nx - r, y: ny - r },
      { x: nx + r, y: ny - r },
      { x: nx - r, y: ny + r },
      { x: nx + r, y: ny + r },
    ];
    let blocked = false;
    for (const p of corners) {
      const t = tileAtPixel(p.x, p.y);
      if (isWall(t.c, t.r)) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      ent.x = nx;
      ent.y = ny;
    } else {
      const tile = tileAtPixel(ent.x, ent.y);
      const cx = tile.c * TILE + TILE / 2;
      const cy = tile.r * TILE + TILE / 2;
      if (dir.dx !== 0) ent.x = cx;
      if (dir.dy !== 0) ent.y = cy;
    }
  }

  function alignAndTurnPac() {
    const tile = tileAtPixel(pac.x, pac.y);
    const cx = tile.c * TILE + TILE / 2;
    const cy = tile.r * TILE + TILE / 2;
    const snap = 2.5;
    if (Math.abs(pac.x - cx) < snap && Math.abs(pac.y - cy) < snap) {
      pac.x = cx;
      pac.y = cy;
      tryEatTile(tile.c, tile.r);

      if (nextDirName) {
        const nd = DIR[nextDirName];
        if (nd && canEnter(tile.c + nd.dx, tile.r + nd.dy)) {
          pac.dir = nd;
          nextDirName = null;
        }
      }

      if (!canEnter(tile.c + pac.dir.dx, tile.r + pac.dir.dy)) {
        pac.dir = DIR.none;
      }
    }
  }

  /** Center-to-center distance (px) before Pac touches a ghost — smaller = must overlap more. */
  const PAC_GHOST_HIT_DIST = 11;

  function collidePacGhosts() {
    const fr = isFrightened();
    const hitDistSq = PAC_GHOST_HIT_DIST * PAC_GHOST_HIT_DIST;
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      const dx = pac.x - g.x;
      const dy = pac.y - g.y;
      if (dx * dx + dy * dy < hitDistSq) {
        if (fr) {
          score += 200;
          updateHud();
          ghostRespawn(g, i);
        } else {
          lives--;
          updateHud();
          if (lives <= 0) {
            gameOver = true;
            statusEl.textContent = "Game over";
            restartBtn.hidden = false;
          } else {
            statusEl.textContent = "Ready!";
            resetActors(pacSpawnCell, ghostSpawnCells);
            setTimeout(() => {
              statusEl.textContent = "";
            }, 900);
          }
          return;
        }
      }
    }
  }

  function drawMaze() {
    ctx.fillStyle = "#0a0a12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE;
        const y = r * TILE;
        const ch = maze[r][c];
        if (ch === WALL) {
          ctx.fillStyle = "#253898";
          ctx.strokeStyle = "#4a6cf7";
          ctx.lineWidth = 2;
          const pad = 1;
          ctx.fillRect(x + pad, y + pad, TILE - pad * 2, TILE - pad * 2);
          ctx.strokeRect(x + pad + 0.5, y + pad + 0.5, TILE - pad * 2 - 1, TILE - pad * 2 - 1);
        } else if (ch === DOT) {
          ctx.fillStyle = "#f5e6c8";
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === POWER) {
          ctx.fillStyle = "#fff3cd";
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPac() {
    pac.mouth = (pac.mouth + 0.35) % (Math.PI * 2);
    const open = 0.2 + 0.15 * Math.sin(pac.mouth);
    let start = 0;
    let end = Math.PI * 2;
    if (pac.dir === DIR.right) {
      start = open * Math.PI;
      end = (2 - open) * Math.PI;
    } else if (pac.dir === DIR.left) {
      start = (1 + open) * Math.PI;
      end = (1 - open) * Math.PI;
    } else if (pac.dir === DIR.up) {
      start = (1.5 + open) * Math.PI;
      end = (1.5 - open) * Math.PI;
    } else if (pac.dir === DIR.down) {
      start = (0.5 + open) * Math.PI;
      end = (0.5 - open) * Math.PI;
    } else {
      start = 0.15 * Math.PI;
      end = 1.85 * Math.PI;
    }

    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    ctx.moveTo(pac.x, pac.y);
    ctx.arc(pac.x, pac.y, 12, start, end, pac.dir === DIR.left);
    ctx.lineTo(pac.x, pac.y);
    ctx.fill();
  }

  function drawGhosts() {
    const frightened = isFrightened();
    for (const g of ghosts) {
      const base = frightened ? "#3148a8" : g.color;
      ctx.fillStyle = base;
      const radius = 11;
      const gx = g.x;
      const gy = g.y;
      ctx.beginPath();
      ctx.arc(gx, gy - 2, radius, Math.PI, 0);
      ctx.lineTo(gx + radius, gy + radius);
      for (let i = 0; i < 4; i++) {
        const px = gx + radius - (i * (radius * 2)) / 3;
        ctx.lineTo(px, gy + radius + 4);
      }
      ctx.lineTo(gx - radius, gy + radius);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(gx - 4, gy - 4, 3.5, 0, Math.PI * 2);
      ctx.arc(gx + 5, gy - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(gx - 3, gy - 3, 1.8, 0, Math.PI * 2);
      ctx.arc(gx + 6, gy - 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(now) {
    if (!gameOver) {
      const pacSpeed = 2.85;
      const ghostSpeed = isFrightened() ? 1.45 : 1.92;

      moveEntity(pac, pacSpeed, pac.dir);
      alignAndTurnPac();

      for (const g of ghosts) {
        g.dir = pickGhostDir(g, pac.x, pac.y);
        moveEntity(g, ghostSpeed, g.dir);
      }

      collidePacGhosts();
    }

    drawMaze();
    drawGhosts();
    drawPac();

    requestAnimationFrame(tick);
  }

  window.addEventListener("keydown", (e) => {
    const name = keys[e.key];
    if (!name) return;
    e.preventDefault();
    if (gameOver) return;
    nextDirName = name;
    if (pac.dir.dx === 0 && pac.dir.dy === 0) {
      const nd = DIR[name];
      const tile = tileAtPixel(pac.x, pac.y);
      if (nd && canEnter(tile.c + nd.dx, tile.r + nd.dy)) {
        pac.dir = nd;
        nextDirName = null;
      }
    }
  });

  restartBtn.addEventListener("click", () => {
    resetLevel();
  });

  resetLevel();
  requestAnimationFrame(tick);
})();
