import { createGame, step, tickMs, queueDirection, autopilot, DIRS } from "./engine.js";
import { Renderer, CELL } from "./renderer.js";
import { sfx } from "./audio.js";

const COUNTDOWN_STEP = 520;
const DYING_MS = 1000;

/**
 * Owns the running game, the animation loop and the canvas.
 * React talks to it through methods; it reports back through `onEvent`.
 *
 * phase: "idle" (demo snake behind menus) | "countdown" | "playing" | "paused" | "dying" | "over"
 */
export class GameController {
  constructor(canvas, { onEvent, reducedMotion }) {
    this.renderer = new Renderer(canvas);
    this.onEvent = onEvent;
    this.reducedMotion = reducedMotion;
    this.phase = "idle";
    this.game = null;
    this.demo = createGame("high");
    this.particles = [];
    this.popups = [];
    this.flash = 0;
    this.acc = 0;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
  }

  setPalette(palette) {
    this.renderer.setPalette(palette);
  }

  // ---- commands -----------------------------------------------------------

  start(levelId) {
    this.game = createGame(levelId);
    this.particles = [];
    this.popups = [];
    this.phase = "countdown";
    this.countdownLeft = 3;
    this.acc = 0;
    this.emit("countdown", { value: 3 });
    sfx.count();
  }

  turn(dirName) {
    const dir = DIRS[dirName];
    if (!dir || !this.game) return;
    // Turns pressed during the countdown are honoured as the first move.
    if (this.phase === "playing" || this.phase === "countdown") queueDirection(this.game, dir);
  }

  pause() {
    if (this.phase !== "playing" && this.phase !== "countdown") return false;
    this.resumeTo = this.phase;
    this.phase = "paused";
    sfx.pause();
    return true;
  }

  resume() {
    if (this.phase !== "paused") return false;
    // Always give a short countdown back so the player can re-orient.
    this.phase = "countdown";
    this.countdownLeft = 3;
    this.acc = 0;
    this.emit("countdown", { value: 3 });
    sfx.count();
    return true;
  }

  toIdle() {
    this.phase = "idle";
    this.game = null;
    this.demo = createGame("high");
  }

  // ---- loop ---------------------------------------------------------------

  emit(type, detail = {}) {
    this.onEvent?.({ type, ...detail });
  }

  loop = now => {
    const dt = Math.min(100, now - this.last);
    this.last = now;
    this.update(dt, now);
    this.render(now);
    this.frame = requestAnimationFrame(this.loop);
  };

  update(dt, now) {
    if (this.phase === "idle") {
      this.acc += dt;
      if (this.acc > 120) {
        this.acc = 0;
        autopilot(this.demo);
        step(this.demo);
        if (!this.demo.alive || this.demo.snake.length > 40) this.demo = createGame("high");
      }
    } else if (this.phase === "countdown") {
      this.acc += dt;
      if (this.acc >= COUNTDOWN_STEP) {
        this.acc = 0;
        this.countdownLeft -= 1;
        if (this.countdownLeft > 0) {
          this.emit("countdown", { value: this.countdownLeft });
          sfx.count();
        } else {
          this.phase = "playing";
          this.emit("countdown", { value: 0 });
          sfx.go();
        }
      }
    } else if (this.phase === "playing") {
      this.acc += dt;
      const ms = tickMs(this.game);
      if (this.acc >= ms) {
        this.acc -= ms;
        this.handle(step(this.game));
      }
    } else if (this.phase === "dying") {
      this.dyingT += dt;
      if (this.dyingT >= DYING_MS) {
        this.phase = "over";
        this.emit("over", { score: this.game.score, length: this.game.snake.length });
      }
    }

    // effects
    const fx = this.reducedMotion ? 3 : 1;
    for (const p of this.particles) {
      p.x += p.vx * dt / 16;
      p.y += p.vy * dt / 16;
      p.vy += 0.02 * dt / 16;
      p.life -= dt / 450 * fx;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.popups) {
      p.y -= dt / 60;
      p.life -= dt / 800;
    }
    this.popups = this.popups.filter(p => p.life > 0);
    this.flash = Math.max(0, this.flash - dt / 300);
  }

  handle(events) {
    for (const e of events) {
      if (e.type === "eat" || e.type === "bonus-eat") {
        const cx = e.x * CELL + (e.type === "bonus-eat" ? 8 : 4);
        const cy = e.y * CELL + 4;
        if (!this.reducedMotion) {
          const n = e.type === "bonus-eat" ? 16 : 8;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const v = 0.6 + Math.random() * 0.6;
            this.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
          }
        }
        this.popups.push({ x: cx, y: cy - 6, text: `+${e.points}`, life: 1 });
        if (e.type === "bonus-eat") {
          sfx.bonusEat();
          this.emit("bonus", { active: false });
        } else {
          sfx.eat();
        }
        this.emit("score", { score: this.game.score, points: e.points, bonus: e.type === "bonus-eat" });
      } else if (e.type === "bonus-spawn") {
        sfx.bonusSpawn();
        this.emit("bonus", { active: true });
      } else if (e.type === "bonus-expire") {
        this.emit("bonus", { active: false });
      } else if (e.type === "die") {
        this.phase = "dying";
        this.dyingT = 0;
        this.flash = this.reducedMotion ? 0 : 0.5;
        sfx.die();
        this.emit("die", { reason: e.reason, score: this.game.score });
      }
    }
  }

  render(now) {
    if (this.meterEl) this.meterEl.style.transform = `scaleX(${this.bonusProgress()})`;
    const live = this.phase !== "idle" && this.game;
    this.renderer.draw({
      game: live ? this.game : this.demo,
      alpha: live ? 1 : 0.22,
      ghosting: !this.reducedMotion,
      dyingT: this.phase === "dying" ? this.dyingT : null,
      particles: this.particles,
      popups: this.popups,
      flash: this.flash,
      now
    });
  }

  /** Bonus time left as 0..1, for the status bar meter. */
  bonusProgress() {
    const b = this.game?.bonus;
    return b ? b.ttl / 28 : 0;
  }
}
