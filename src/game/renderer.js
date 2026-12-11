import { COLS, ROWS } from "./engine.js";

// Everything is drawn in "LCD pixels": one board cell is 8x8 LCD pixels,
// and each LCD pixel is SCALE device pixels on the backing canvas.
export const CELL = 8;
export const SCALE = 4;
export const WIDTH = COLS * CELL;
export const HEIGHT = ROWS * CELL;

// 16x8 two-frame critter sprite for the bonus ("#" = ink).
const CRITTER = [
  [
    "................",
    "...#........#...",
    "....#......#....",
    "...##########...",
    "..###.####.###..",
    "..############..",
    "...#..#..#..#...",
    "..#..#....#..#.."
  ],
  [
    "................",
    "....#......#....",
    "....#......#....",
    "...##########...",
    "..###.####.###..",
    "..############..",
    "...#..#..#..#...",
    "...#.#....#.#..."
  ]
];

function makeGridPattern(ctx, bg) {
  const tile = document.createElement("canvas");
  tile.width = SCALE;
  tile.height = SCALE;
  const t = tile.getContext("2d");
  t.fillStyle = bg;
  t.globalAlpha = 0.28;
  t.fillRect(SCALE - 1, 0, 1, SCALE);
  t.fillRect(0, SCALE - 1, SCALE, 1);
  return ctx.createPattern(tile, "repeat");
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = WIDTH * SCALE;
    canvas.height = HEIGHT * SCALE;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.setPalette({ bg: "#9bbc0f", ink: "#1f3a0b" });
  }

  setPalette({ bg, ink }) {
    this.bg = bg;
    this.ink = ink;
    this.grid = makeGridPattern(this.ctx, bg);
    this.cleared = false;
  }

  px(x, y, w = 1, h = 1) {
    this.ctx.fillRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE);
  }

  /**
   * @param scene { game, ghosting, alpha, dyingT, particles, popups, now, flash }
   */
  draw(scene) {
    const { ctx } = this;
    const { game, now } = scene;

    // LCD response time: instead of clearing, wash the previous frame out quickly.
    ctx.globalAlpha = scene.ghosting && this.cleared ? 0.42 : 1;
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.cleared = true;

    // Faint "off" pixels give the panel some texture.
    ctx.globalAlpha = 0.03;
    ctx.fillStyle = this.ink;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) this.px(x * CELL + 1, y * CELL + 1, 6, 6);
    }

    if (game) {
      ctx.globalAlpha = scene.alpha ?? 1;
      ctx.fillStyle = this.ink;
      this.drawFood(game, now);
      this.drawBonus(game, now);
      const blinkOff = scene.dyingT != null && Math.floor(scene.dyingT / 130) % 2 === 1;
      if (!blinkOff) this.drawSnake(game);
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = this.ink;
    for (const p of scene.particles || []) {
      ctx.globalAlpha = Math.max(0, p.life);
      this.px(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    for (const p of scene.popups || []) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.font = `${8 * SCALE}px Silkscreen, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const x = Math.min(Math.max(p.x, 14), WIDTH - 14);
      ctx.fillText(p.text, x * SCALE, Math.max(6, p.y) * SCALE);
    }
    ctx.globalAlpha = 1;

    if (scene.flash) {
      ctx.globalAlpha = scene.flash;
      ctx.fillStyle = this.ink;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.globalAlpha = 1;
    }

    // Pixel separation lines, like a real dot-matrix panel.
    ctx.fillStyle = this.grid;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawSnake(game) {
    const { snake, dir } = game;
    const last = snake.length - 1;
    for (let i = last; i >= 0; i--) {
      const s = snake[i];
      const ox = s.x * CELL;
      const oy = s.y * CELL;
      const inset = i === last && last > 1 ? 2 : 1; // tapered tail
      this.px(ox + inset, oy + inset, CELL - inset * 2, CELL - inset * 2);

      const prev = snake[i - 1];
      if (prev) {
        // Bridge the gap towards the next segment so the body reads as one shape.
        const bx = Math.min(s.x, prev.x) * CELL;
        const by = Math.min(s.y, prev.y) * CELL;
        if (prev.x !== s.x) this.px(bx + 6, by + 2, 4, 4);
        else this.px(bx + 2, by + 6, 4, 4);
      }
      if (i > 0 && i < last && i % 2 === 0) {
        // Scale pattern: a hollow pixel pair on every other segment.
        this.ctx.fillStyle = this.bg;
        this.px(ox + 3, oy + 3, 2, 2);
        this.ctx.fillStyle = this.ink;
      }
    }

    // Head: eyes, plus an open mouth when food is right ahead.
    const h = snake[0];
    const map = (fx, fy) => {
      if (dir.x === 1) return [fx, fy];
      if (dir.x === -1) return [7 - fx, fy];
      if (dir.y === 1) return [fy, fx];
      return [fy, 7 - fx];
    };
    const f = game.food;
    const mouthOpen = f && ((dir.x && f.y === h.y && (f.x - h.x) * dir.x > 0 && Math.abs(f.x - h.x) <= 2) ||
      (dir.y && f.x === h.x && (f.y - h.y) * dir.y > 0 && Math.abs(f.y - h.y) <= 2));
    this.ctx.fillStyle = this.bg;
    for (const [fx, fy] of [[4, 2], [4, 5]]) {
      const [x, y] = map(fx, fy);
      this.px(h.x * CELL + x, h.y * CELL + y, 1, 1);
    }
    if (mouthOpen) {
      for (const [fx, fy] of [[6, 3], [6, 4]]) {
        const [x, y] = map(fx, fy);
        this.px(h.x * CELL + x, h.y * CELL + y, 1, 1);
      }
    }
    this.ctx.fillStyle = this.ink;
  }

  drawFood(game, now) {
    const f = game.food;
    if (!f) return;
    const big = Math.floor(now / 320) % 2 === 0;
    const ox = f.x * CELL;
    const oy = f.y * CELL;
    if (big) {
      this.px(ox + 2, oy + 3, 4, 3);
      this.px(ox + 3, oy + 2, 2, 5);
    } else {
      this.px(ox + 3, oy + 3, 2, 3);
      this.px(ox + 2, oy + 4, 4, 1);
    }
    this.px(ox + 4, oy + 1, 1, 1); // stalk
  }

  drawBonus(game, now) {
    const b = game.bonus;
    if (!b) return;
    if (b.ttl < 8 && Math.floor(now / 110) % 2) return; // blinks before it escapes
    const frame = CRITTER[Math.floor(now / 200) % 2];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 16; x++) {
        if (frame[y][x] === "#") this.px(b.x * CELL + x, b.y * CELL + y, 1, 1);
      }
    }
  }
}
