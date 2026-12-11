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
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
      // Keep tracking from here so one continuous gesture can chain turns.
      start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: () => (start.current = null),
    onPointerCancel: () => (start.current = null)
  };
}

const ARROWS = { up: "▲", down: "▼", left: "◀", right: "▶" };

export default function Phone({
  brand, shell, theme, lcdRef, canvasRef, meterRef, status, soft, pressed, onKey, onSwipe, shake, dim, children
}) {
  const swipe = useSwipe(onSwipe);
  const press = id => e => {
    e.preventDefault();
    onKey(id);
  };
  const tilt = ["up", "down", "left", "right"].find(d => pressed[d]);

  return (
    <div className={`phone shell-${shell} ${shake ? "is-shaking" : ""}`}>
      <div className="phone-top">
        <div className="speaker" aria-hidden="true" />
        <div className="brand">
          {brand}
          <span>S-30</span>
        </div>
      </div>

      <div className="bezel">
        <div className={`lcd theme-${theme} ${dim ? "is-dim" : ""}`} ref={lcdRef} {...swipe}>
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

        <div className={`rocker ${tilt ? `tilt-${tilt}` : ""}`}>
          <div className="rocker-ring" />
          {Object.entries(ARROWS).map(([dir, glyph]) => (
            <button
              key={dir}
              type="button"
              tabIndex={-1}
              data-dir={dir}
              aria-label={`Move ${dir}`}
              className={`rocker-btn rocker-${dir} ${pressed[dir] ? "is-pressed" : ""}`}
              onPointerDown={press(dir)}
            >
              {glyph}
            </button>
          ))}
          <button
            type="button"
            tabIndex={-1}
            className={`rocker-ok ${pressed.ok ? "is-pressed" : ""}`}
            aria-label="OK"
            data-testid="ok"
            onPointerDown={press("ok")}
          >
            OK
          </button>
        </div>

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
