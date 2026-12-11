import { useEffect, useRef, useState } from "react";
import { LEVELS, LEVEL_ORDER } from "../game/engine.js";

const pad = n => String(n).padStart(4, "0");

/** A vertical LCD menu. Items: { id, label, value?, meta? } */
export function LcdList({ items, cursor, onPick, onHover, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
  }, [cursor]);
  return (
    <div className={`lcd-list ${className}`} ref={ref} role="menu">
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          tabIndex={-1}
          role="menuitem"
          data-testid={`item-${item.id}`}
          aria-current={i === cursor}
          className={`lcd-item ${i === cursor ? "is-selected" : ""}`}
          onMouseEnter={() => onHover?.(i)}
          onMouseDown={e => e.preventDefault()}
          onClick={() => onPick(i)}
        >
          <span className="lcd-caret" aria-hidden="true">▶</span>
          <span className="lcd-item-label">{item.label}</span>
          {item.value != null && <span className="lcd-item-value">◀ {item.value} ▶</span>}
          {item.meta}
        </button>
      ))}
    </div>
  );
}

export function BootScreen({ brand }) {
  return (
    <div className="screen screen-boot" data-testid="screen-boot">
      <div className="boot-logo">
        <span className="boot-snake" aria-hidden="true" />
        {brand}
      </div>
      <div className="boot-bar"><span /></div>
      <div className="boot-tag">POCKET EDITION</div>
    </div>
  );
}

export function MenuScreen({ items, cursor, onPick, onHover, best }) {
  return (
    <div className="screen screen-menu" data-testid="screen-menu">
      <h2 className="lcd-title lcd-title-big">SNAKE</h2>
      <LcdList items={items} cursor={cursor} onPick={onPick} onHover={onHover} />
      <div className="lcd-foot">BEST {pad(best)}</div>
    </div>
  );
}

export function levelItems() {
  return LEVEL_ORDER.map((id, i) => ({
    id: `level-${id}`,
    level: id,
    label: LEVELS[id].label,
    meta: (
      <span className="speed" aria-label={`speed ${i + 1} of 3`}>
        {[0, 1, 2].map(n => <i key={n} className={n <= i ? "on" : ""} />)}
        <em>×{LEVELS[id].points}</em>
      </span>
    )
  }));
}

export function LevelsScreen(props) {
  return (
    <div className="screen screen-levels" data-testid="screen-levels">
      <h2 className="lcd-title">SELECT LEVEL</h2>
      <LcdList {...props} />
      <div className="lcd-foot">POINTS PER BITE</div>
    </div>
  );
}

export function SettingsScreen(props) {
  return (
    <div className="screen screen-settings" data-testid="screen-settings">
      <h2 className="lcd-title">SETTINGS</h2>
      <LcdList {...props} className="lcd-list-settings" />
    </div>
  );
}

export function LeaderboardScreen({ board, cursor, me }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.children[cursor]?.scrollIntoView({ block: "nearest" });
  }, [cursor]);
  return (
    <div className="screen screen-leaderboard" data-testid="screen-leaderboard">
      <h2 className="lcd-title">TOP SNAKES</h2>
      {board.status === "loading" && !board.entries.length && <p className="lcd-note blink">LOADING…</p>}
      {board.status === "error" && <p className="lcd-note">OFFLINE — TRY AGAIN</p>}
      {board.status === "ready" && !board.entries.length && <p className="lcd-note">NO SCORES YET</p>}
      <ol className="lcd-board" ref={ref}>
        {board.entries.map((e, i) => (
          <li key={e.uid} className={`${e.uid === me ? "is-me" : ""} ${i === cursor ? "is-cursor" : ""}`}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <span className="name">{e.name}</span>
            <strong>{pad(e.score)}</strong>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function PausedScreen(props) {
  return (
    <div className="screen screen-paused" data-testid="screen-paused">
      <h2 className="lcd-title blink-slow">PAUSED</h2>
      <LcdList {...props} />
    </div>
  );
}

function CountUp({ to }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(to);
    let raf;
    const t0 = performance.now();
    const run = t => {
      const k = Math.min(1, (t - t0) / 700);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{pad(n)}</>;
}

const CLOUD_TEXT = {
  saving: "SAVING…",
  saved: "SAVED ONLINE ✓",
  kept: "ONLINE BEST KEPT",
  "signed-out": "SIGN IN FIRST TO SAVE",
  error: "COULD NOT SAVE",
  none: ""
};

export function OverScreen({ result, best, items, cursor, onPick, onHover }) {
  return (
    <div className="screen screen-over" data-testid="screen-over">
      <div className="over-info">
        <h2 className="lcd-title over-title">GAME OVER</h2>
        <div className="over-score" data-testid="final-score"><CountUp to={result.score} /></div>
        {result.newBest ? <div className="badge blink">NEW BEST!</div> : <div className="over-best">BEST {pad(best)}</div>}
        <div className="over-cloud" data-testid="cloud-status">
          {CLOUD_TEXT[result.cloud]}
          {result.rank ? ` · #${result.rank}` : ""}
        </div>
      </div>
      <LcdList items={items} cursor={cursor} onPick={onPick} onHover={onHover} className="over-list" />
    </div>
  );
}

export function Countdown({ value }) {
  if (value == null) return null;
  return (
    <div className="countdown" data-testid="countdown" aria-live="assertive">
      <span key={value}>{value === 0 ? "GO!" : value}</span>
    </div>
  );
}
