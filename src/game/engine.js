// Pure game logic: no DOM, no timers. Easy to unit-test and to drive from any loop.

export const COLS = 30;
export const ROWS = 20;

export const LEVELS = {
  low: { id: "low", label: "EASY", tick: 170, points: 5 },
  medium: { id: "medium", label: "NORMAL", tick: 135, points: 10 },
  high: { id: "high", label: "HARD", tick: 100, points: 15 }
};
export const LEVEL_ORDER = ["low", "medium", "high"];

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const BONUS_EVERY = 5; // a bonus critter appears after every 5th food
const BONUS_TTL = 28; // ticks it stays on screen
const MAX_QUEUED_TURNS = 3;

export function createGame(levelId = "medium", rng = Math.random) {
  const level = LEVELS[levelId] || LEVELS.medium;
  const game = {
    level,
    rng,
    snake: [
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 },
      { x: 5, y: 10 }
    ],
    dir: DIRS.right,
    queue: [],
    food: null,
    bonus: null,
    eaten: 0,
    score: 0,
    alive: true
  };
  game.food = spawnCell(game);
  return game;
}

const same = (a, b) => a.x === b.x && a.y === b.y;
const opposite = (a, b) => a.x === -b.x && a.y === -b.y;

/** Buffer a turn. Several quick presses within one tick are all honoured, in order. */
export function queueDirection(game, dir) {
  const last = game.queue.length ? game.queue[game.queue.length - 1] : game.dir;
  if (same(last, dir) || opposite(last, dir)) return false;
  if (game.queue.length >= MAX_QUEUED_TURNS) return false;
  game.queue.push(dir);
  return true;
}

export function tickMs(game) {
  return Math.max(55, Math.round(game.level.tick - game.eaten * 2.5));
}

function occupied(game, x, y) {
  return game.snake.some(p => p.x === x && p.y === y);
}

function spawnCell(game, width = 1) {
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x <= COLS - width; x++) {
      let ok = true;
      for (let w = 0; w < width; w++) {
        if (occupied(game, x + w, y)) ok = false;
        if (game.food && game.food.x === x + w && game.food.y === y) ok = false;
      }
      if (ok) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(game.rng() * free.length)];
}

export function bonusPoints(game) {
  if (!game.bonus) return 0;
  return Math.max(game.level.points, Math.round((game.level.points * game.bonus.ttl) / 4));
}

/**
 * Advance one tick. Returns a list of events:
 * { type: "eat", x, y, points } | { type: "bonus-spawn" } | { type: "bonus-eat", x, y, points }
 * | { type: "bonus-expire" } | { type: "die", reason }
 */
export function step(game) {
  if (!game.alive) return [];
  const events = [];

  if (game.queue.length) game.dir = game.queue.shift();
  const head = game.snake[0];
  const next = { x: head.x + game.dir.x, y: head.y + game.dir.y };

  if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
    game.alive = false;
    return [{ type: "die", reason: "wall" }];
  }

  const eating = game.food && same(next, game.food);
  // The tail moves out of the way this tick unless we are growing.
  const body = eating ? game.snake : game.snake.slice(0, -1);
  if (body.some(p => same(p, next))) {
    game.alive = false;
    return [{ type: "die", reason: "self" }];
  }

  game.snake.unshift(next);

  if (eating) {
    game.eaten += 1;
    game.score += game.level.points;
    events.push({ type: "eat", x: next.x, y: next.y, points: game.level.points });
    game.food = null;
    game.food = spawnCell(game);
    if (game.eaten % BONUS_EVERY === 0 && !game.bonus) {
      const cell = spawnCell(game, 2);
      if (cell) {
        game.bonus = { ...cell, ttl: BONUS_TTL };
        events.push({ type: "bonus-spawn" });
      }
    }
  } else {
    game.snake.pop();
  }

  if (game.bonus) {
    const b = game.bonus;
    if (next.y === b.y && (next.x === b.x || next.x === b.x + 1)) {
      const points = bonusPoints(game);
      game.score += points;
      events.push({ type: "bonus-eat", x: b.x, y: b.y, points });
      game.bonus = null;
    } else if (--b.ttl <= 0) {
      game.bonus = null;
      events.push({ type: "bonus-expire" });
    }
  }

  return events;
}

/** Cheap autopilot used for the animated main-menu background. */
export function autopilot(game) {
  const head = game.snake[0];
  const target = game.food || { x: COLS / 2, y: ROWS / 2 };
  const options = Object.values(DIRS)
    .filter(d => !opposite(d, game.dir))
    .map(d => ({ d, x: head.x + d.x, y: head.y + d.y }))
    .filter(o => o.x >= 0 && o.x < COLS && o.y >= 0 && o.y < ROWS)
    .filter(o => !game.snake.slice(0, -1).some(p => p.x === o.x && p.y === o.y))
    .map(o => ({ ...o, dist: Math.abs(o.x - target.x) + Math.abs(o.y - target.y) + game.rng() * 1.5 }))
    .sort((a, b) => a.dist - b.dist);
  if (options.length) game.queue = [options[0].d];
}
