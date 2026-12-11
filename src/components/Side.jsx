import { KEYS, isApple } from "../lib/platform.js";

const pad = n => String(n).padStart(4, "0");

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function Avatar({ user, size = 40 }) {
  const initial = (user.displayName || user.email || "?").trim()[0]?.toUpperCase();
  return user.photoURL ? (
    <img className="avatar" src={user.photoURL} alt="" width={size} height={size} referrerPolicy="no-referrer" />
  ) : (
    <span className="avatar avatar-fallback" style={{ width: size, height: size }}>{initial}</span>
  );
}

export function SignInButton({ onClick, busy, compact }) {
  return (
    <button type="button" className={`btn-google ${compact ? "is-compact" : ""}`} onClick={onClick} disabled={busy}>
      <GoogleG />
      <span>{busy ? "Connecting…" : compact ? "Sign in" : "Sign in with Google"}</span>
    </button>
  );
}

/** Compact account control for the top bar (shown on small screens). */
export function AccountChip({ user, busy, onSignIn, onSignOut }) {
  if (user === undefined) return <span className="chip chip-loading" aria-hidden="true" />;
  if (!user) return <SignInButton compact busy={busy} onClick={onSignIn} />;
  return (
    <button type="button" className="chip" onClick={onSignOut} title="Sign out">
      <Avatar user={user} size={26} />
      <span className="chip-name">{(user.displayName || "Player").split(" ")[0]}</span>
      <span className="chip-out">Sign out</span>
    </button>
  );
}

export function AccountCard({ user, busy, error, cloud, best, onSignIn, onSignOut }) {
  return (
    <section className="card card-account" aria-labelledby="acc-title">
      <h3 id="acc-title" className="card-title">Player</h3>
      {user === undefined && <div className="skeleton" />}
      {user === null && (
        <>
          <p className="card-text">Sign in to put your best run on the global leaderboard. Your local best is kept either way.</p>
          <SignInButton busy={busy} onClick={onSignIn} />
        </>
      )}
      {user && (
        <div className="account">
          <Avatar user={user} size={44} />
          <div className="account-meta">
            <strong>{user.displayName || "Player"}</strong>
            <span>Shown publicly as a short name</span>
          </div>
          <button type="button" className="btn-ghost" onClick={onSignOut} disabled={busy}>Sign out</button>
        </div>
      )}
      <dl className="stats">
        <div><dt>Device best</dt><dd>{pad(best)}</dd></div>
        <div><dt>Online best</dt><dd>{user && cloud.best != null ? pad(cloud.best) : "—"}</dd></div>
        <div><dt>World rank</dt><dd>{user && cloud.rank ? `#${cloud.rank}` : "—"}</dd></div>
      </dl>
      {error && <p className="card-error" role="alert">{error}</p>}
    </section>
  );
}

export function LeaderboardCard({ board, me, onRefresh }) {
  return (
    <section className="card card-board" aria-labelledby="lb-title">
      <div className="card-head">
        <h3 id="lb-title" className="card-title">Top snakes</h3>
        <button type="button" className="btn-icon" onClick={onRefresh} aria-label="Refresh leaderboard" disabled={board.status === "loading"}>
          <span className={board.status === "loading" ? "spin" : ""}>↻</span>
        </button>
      </div>
      {board.status === "error" && <p className="card-text">Leaderboard is offline right now.</p>}
      {board.status === "ready" && !board.entries.length && <p className="card-text">No scores yet. Be the first!</p>}
      <ol className="board">
        {board.entries.map((e, i) => (
          <li key={e.uid} className={e.uid === me ? "is-me" : ""}>
            <span className={`rank rank-${i + 1}`}>{i + 1}</span>
            <span className="name">{e.name}{e.uid === me && <em> you</em>}</span>
            <strong>{e.score.toLocaleString()}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

const Kbd = ({ children }) => <kbd>{children}</kbd>;

export function ControlsCard() {
  return (
    <section className="card card-controls" aria-labelledby="ctl-title">
      <h3 id="ctl-title" className="card-title">Controls</h3>
      <ul className="controls only-keyboard">
        <li><span><Kbd>↑</Kbd><Kbd>←</Kbd><Kbd>↓</Kbd><Kbd>→</Kbd></span><em>Move / navigate</em></li>
        <li><span><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd></span><em>Move (any layout)</em></li>
        <li><span><Kbd>{KEYS.enterGlyph} {KEYS.enter}</Kbd></span><em>Select</em></li>
        <li><span><Kbd>{KEYS.space}</Kbd><Kbd>P</Kbd></span><em>Pause / resume</em></li>
        <li><span><Kbd>{KEYS.esc}</Kbd><Kbd>{KEYS.backGlyph} {KEYS.back}</Kbd></span><em>Back</em></li>
        <li><span><Kbd>L</Kbd></span><em>Leaderboard</em></li>
        <li><span><Kbd>M</Kbd></span><em>Sound on / off</em></li>
      </ul>
      <ul className="controls only-touch">
        <li><span className="gesture">Swipe</span><em>on the screen to turn</em></li>
        <li><span className="gesture">Rocker</span><em>tap ▲ ▼ ◀ ▶ to turn</em></li>
        <li><span className="gesture">OK</span><em>select / pause</em></li>
        <li><span className="gesture">Soft keys</span><em>actions shown on screen</em></li>
      </ul>
      {isApple && <p className="card-text small">⌘ shortcuts are never captured, so ⌘L, ⌘R and ⌘W keep working.</p>}
    </section>
  );
}
