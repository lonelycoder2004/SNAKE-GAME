import { describe, expect, it } from "vitest";
import { createGame, step, queueDirection, tickMs, DIRS, COLS } from "./engine.js";

const fixedRng = () => 0; // food always spawns at the first free cell

describe("engine", () => {
  it("moves right by default and dies on the wall", () => {
    const g = createGame("medium", fixedRng);
    g.food = { x: 0, y: 0 };
    const head = g.snake[0];
    let events = [];
    for (let i = 0; i < COLS - head.x; i++) events = step(g);
    expect(events).toEqual([{ type: "die", reason: "wall" }]);
    expect(g.alive).toBe(false);
  });

  it("buffers quick turns instead of dropping them", () => {
    const g = createGame("medium", fixedRng);
    expect(queueDirection(g, DIRS.up)).toBe(true);
    expect(queueDirection(g, DIRS.left)).toBe(true);
    step(g);
    expect(g.dir).toBe(DIRS.up);
    step(g);
    expect(g.dir).toBe(DIRS.left);
  });

  it("ignores reversing into itself", () => {
    const g = createGame("medium", fixedRng);
    expect(queueDirection(g, DIRS.left)).toBe(false);
    expect(queueDirection(g, DIRS.right)).toBe(false);
  });

  it("grows and scores level points when eating", () => {
    const g = createGame("high", fixedRng);
    const h = g.snake[0];
    g.food = { x: h.x + 1, y: h.y };
    const len = g.snake.length;
    const events = step(g);
    expect(events[0]).toMatchObject({ type: "eat", points: 15 });
    expect(g.snake.length).toBe(len + 1);
    expect(g.score).toBe(15);
  });

  it("allows moving into the cell the tail is leaving", () => {
    const g = createGame("medium", fixedRng);
    g.food = { x: 0, y: 0 };
    g.snake = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
    g.dir = DIRS.left; // head came from (6,5)
    queueDirection(g, DIRS.down); // into (5,6): the tail's cell
    const events = step(g);
    expect(events).toEqual([]);
    expect(g.alive).toBe(true);
  });

  it("spawns a bonus after every fifth bite", () => {
    const g = createGame("medium", fixedRng);
    let spawned = false;
    for (let i = 0; i < 5; i++) {
      const h = g.snake[0];
      g.food = { x: h.x + 1, y: h.y };
      if (step(g).some(e => e.type === "bonus-spawn")) spawned = true;
    }
    expect(spawned).toBe(true);
    expect(g.bonus).not.toBeNull();
  });

  it("speeds up as the snake eats, with a floor", () => {
    const g = createGame("high");
    const start = tickMs(g);
    g.eaten = 10;
    expect(tickMs(g)).toBeLessThan(start);
    g.eaten = 1000;
    expect(tickMs(g)).toBe(55);
  });
});
