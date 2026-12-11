import { useEffect, useRef, useState } from "react";

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return <span>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}</span>;
}

const pad = n => String(n).padStart(4, "0");

function StatusBar({ playing, score, best, scorePulse, bonus, meterRef }) {
  if (!playing) {
    return (
      <div className="lcd-status" aria-hidden="true">
        <span className="signal"><i /><i /><i /><i /></span>
        <Clock />
        <span className="battery"><i /><i /><i /></span>
      </div>
    );
  }
  return (
    <div className="lcd-status" aria-live="polite">
      <span className="stat">
        <small>SC</small>
        <strong key={scorePulse} className="bump" data-testid="score">{pad(score)}</strong>
      </span>
      <span className={`bonus-meter ${bonus ? "on" : ""}`} aria-hidden={!bonus}>
        <span ref={meterRef} />
      </span>
      <span className="stat">
        <small>HI</small>
        <strong data-testid="high-score">{pad(best)}</strong>
      </span>
    </div>
  );
}

function useSwipe(onDir) {
  const start = useRef(null);
  return {
    onPointerDown: e => {
      if (e.pointerType === "mouse") return;
      start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: e => {
      if (!start.current) return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
      // Keep tracking from here so one continuous gesture can chain turns.
      start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: () => (start.current = null),
    onPointerCancel: () => (start.current = null)
  };
}

const ARROWS = { up: "▲", down: "▼", left: "◀", right: "▶" };

/**
 * One big circular touch area instead of four small buttons.
 * The direction comes from the angle between the touch point and the centre, so the
 * whole pad counts (no gaps, no misses), and sliding your thumb round the pad
 * changes direction without lifting it. The middle is OK.
 */
function Rocker({ onKey, pressedDir, pressedOk }) {
  const ref = useRef(null);
  const active = useRef(null); // "ok" | direction | null
  const [held, setHeld] = useState(null);

  const read = e => {
    const r = ref.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy) / (r.width / 2);
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return { dist, dir };
  };

  const onPointerDown = e => {
    e.preventDefault();
    e.stopPropagation();
    ref.current.setPointerCapture?.(e.pointerId);
    const { dist, dir } = read(e);
    const hit = dist < 0.3 ? "ok" : dir;
    active.current = hit;
    setHeld(hit);
    onKey(hit);
  };
  const onPointerMove = e => {
    if (!active.current || active.current === "ok") return;
    const { dist, dir } = read(e);
    // Small dead zone in the centre so a wobbling thumb does not jitter.
    if (dist > 0.25 && dir !== active.current) {
      active.current = dir;
      setHeld(dir);
      onKey(dir);
    }
  };
  const release = () => {
    active.current = null;
    setHeld(null);
  };

  const tilt = held && held !== "ok" ? held : pressedDir;
  const okDown = held === "ok" || pressedOk;

  return (
    <div
      ref={ref}
      className={`rocker ${tilt ? `tilt-${tilt}` : ""}`}
      role="group"
      aria-label="Direction pad"
      data-testid="rocker"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div className="rocker-ring" />
      {Object.entries(ARROWS).map(([dir, glyph]) => (
        <span key={dir} data-dir={dir} aria-hidden="true" className={`rocker-btn rocker-${dir} ${tilt === dir ? "is-pressed" : ""}`}>
          {glyph}
        </span>
      ))}
      <span className={`rocker-ok ${okDown ? "is-pressed" : ""}`} aria-hidden="true">OK</span>
    </div>
  );
}

export default function Phone({
  brand, shell, theme, playing, lcdRef, canvasRef, meterRef, status, soft, pressed, onKey, onSwipe, shake, dim, children
}) {
  const swipe = useSwipe(onSwipe);
  const press = id => e => {
    e.preventDefault();
    e.stopPropagation();
    onKey(id);
  };
  const tilt = ["up", "down", "left", "right"].find(d => pressed[d]);

  return (
    <div className={`phone shell-${shell} ${shake ? "is-shaking" : ""} ${playing ? "is-playing" : ""}`} {...swipe}>
      <div className="phone-top">
        <div className="speaker" aria-hidden="true" />
        <div className="brand">
          {brand}
          <span>S-30</span>
        </div>
      </div>

      <div className="bezel">
        <div className={`lcd theme-${theme} ${dim ? "is-dim" : ""}`} ref={lcdRef}>
          <StatusBar {...status} meterRef={meterRef} />
          <div className="lcd-field">
            <canvas ref={canvasRef} aria-label="Snake playfield" role="img" />
            {children}
          </div>
          <div className="lcd-soft" aria-hidden="true">
            <span>{soft.left}</span>
            <span className="soft-mid">{soft.mid}</span>
            <span>{soft.right}</span>
          </div>
          <div className="glass" aria-hidden="true" />
        </div>
      </div>

      <div className="keypad">
        <button
          type="button"
          tabIndex={-1}
          className={`soft-key soft-l ${pressed.softL ? "is-pressed" : ""}`}
          aria-label={soft.left || "Left soft key"}
          data-testid="soft-left"
          onPointerDown={press("softL")}
        >
          <span />
        </button>

        <Rocker onKey={onKey} pressedDir={tilt} pressedOk={pressed.ok} />

        <button
          type="button"
          tabIndex={-1}
          className={`soft-key soft-r ${pressed.softR ? "is-pressed" : ""}`}
          aria-label={soft.right || "Right soft key"}
          data-testid="soft-right"
          onPointerDown={press("softR")}
        >
          <span />
        </button>
      </div>

      <div className="phone-chin" aria-hidden="true">
        <span className="led" />
        <span className="mic" />
      </div>
    </div>
  );
}
