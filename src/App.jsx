import { useCallback, useEffect, useRef, useState } from "react";
import Phone from "./components/Phone.jsx";
import {
  BootScreen, MenuScreen, LevelsScreen, SettingsScreen, LeaderboardScreen,
  PausedScreen, OverScreen, Countdown, levelItems
} from "./components/Screens.jsx";
import { AccountCard, AccountChip, LeaderboardCard, ControlsCard } from "./components/Side.jsx";
import { GameController } from "./game/controller.js";
import { LEVEL_ORDER } from "./game/engine.js";
import { sfx, setMuted, unlockAudio, vibrate } from "./game/audio.js";
import { intentFromKey } from "./lib/platform.js";
import { loadBest, saveBest, loadSettings, saveSettings, THEMES, SHELLS } from "./lib/storage.js";
// Firebase is ~600 KB: load it after first paint so the game boots instantly.
const loadCloud = () => import("./lib/firebase.js");

export const BRAND = "SNAKE";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;
const cycle = (list, id, d) => list[(list.findIndex(x => x.id === id) + d + list.length) % list.length].id;

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [screen, setScreen] = useState("boot");
  const [cursor, setCursor] = useState(0);
  const [lbReturn, setLbReturn] = useState("menu");
  const [score, setScore] = useState(0);
  const [scorePulse, setScorePulse] = useState(0);
  const [best, setBest] = useState(loadBest);
  const [countdown, setCountdown] = useState(null);
  const [bonus, setBonus] = useState(false);
  const [shake, setShake] = useState(false);
  const [result, setResult] = useState(null);
  const [pressed, setPressed] = useState({});
  const [user, setUser] = useState(undefined);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [board, setBoard] = useState({ status: "idle", entries: [] });
  const [cloud, setCloud] = useState({ best: null, rank: null });

  const canvasRef = useRef(null);
  const lcdRef = useRef(null);
  const meterRef = useRef(null);
  const ctl = useRef(null);
  const runStartBest = useRef(0);
  const cheeredBest = useRef(false);
  const sessionOk = useRef(false);

  // ---- settings ------------------------------------------------------------
  const updateSettings = useCallback(patch => {
    setSettings(s => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  useEffect(() => setMuted(!settings.sound), [settings.sound]);

  // Feed the LCD palette (from CSS) to the canvas renderer whenever the theme changes.
  useEffect(() => {
    const el = lcdRef.current;
    if (!el || !ctl.current) return;
    const css = getComputedStyle(el);
    ctl.current.setPalette({ bg: css.getPropertyValue("--lcd-bg").trim(), ink: css.getPropertyValue("--lcd-ink").trim() });
  }, [settings.theme]);

  // ---- cloud ---------------------------------------------------------------
  const refreshBoard = useCallback(async () => {
    setBoard(b => ({ ...b, status: "loading" }));
    try {
      const api = await loadCloud();
      setBoard({ status: "ready", entries: await api.fetchLeaderboard(10) });
    } catch (err) {
      console.error("Leaderboard failed:", err);
      setBoard(b => ({ ...b, status: "error" }));
    }
  }, []);

  const refreshMine = useCallback(async u => {
    if (!u) return setCloud({ best: null, rank: null });
    try {
      const api = await loadCloud();
      const mine = await api.fetchBest(u.uid);
      setCloud({ best: mine, rank: mine ? await api.fetchRank(mine) : null });
    } catch (err) {
      console.error("Profile stats failed:", err);
    }
  }, []);

  const submit = useCallback(async (u, value) => {
    setResult(r => r && { ...r, cloud: "saving" });
    try {
      const api = await loadCloud();
      const res = await api.submitScore(u, value);
      const rank = await api.fetchRank(res.best).catch(() => null);
      setResult(r => r && { ...r, cloud: res.saved ? "saved" : "kept", rank });
      setCloud({ best: res.best, rank });
      if (res.saved) refreshBoard();
    } catch (err) {
      console.error("Saving score failed:", err);
      setResult(r => r && { ...r, cloud: "error" });
    }
  }, [refreshBoard]);

  useEffect(() => {
    refreshBoard();
    let unsubscribe = () => {};
    let alive = true;
    loadCloud().then(api => {
      if (!alive) return;
      unsubscribe = api.watchUser(u => {
        setUser(u);
        setAuthBusy(false);
        refreshMine(u);
      });
    }).catch(err => {
      console.error("Firebase failed to load:", err);
      setUser(null);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [refreshBoard, refreshMine, submit]);

  const signIn = useCallback(async () => {
    setAuthError("");
    setAuthBusy(true);
    try {
      await (await loadCloud()).signIn();
    } catch (err) {
      console.error("Sign-in failed:", err);
      setAuthError(err.code === "auth/unauthorized-domain"
        ? "This domain is not authorised in Firebase Auth settings."
        : "Sign-in failed. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }, []);
  const signOut = useCallback(async () => (await loadCloud()).signOut(), []);

  // ---- game controller -----------------------------------------------------
  const onGameEvent = useRef(null);
  onGameEvent.current = e => {
    switch (e.type) {
      case "countdown":
        setCountdown(e.value);
        if (e.value === 0) setTimeout(() => setCountdown(c => (c === 0 ? null : c)), 450);
        break;
      case "score":
        setScore(e.score);
        setScorePulse(n => n + 1);
        vibrate(e.bonus ? [20, 30, 20] : 12, settings.vibration);
        if (e.score > best) {
          setBest(e.score);
          saveBest(e.score);
          if (runStartBest.current > 0 && !cheeredBest.current) {
            cheeredBest.current = true;
            setTimeout(sfx.best, 120);
          }
        }
        break;
      case "bonus":
        setBonus(e.active);
        break;
      case "die":
        if (!reducedMotion) {
          setShake(true);
          setTimeout(() => setShake(false), 500);
        }
        vibrate([70, 50, 140], settings.vibration);
        break;
      case "over": {
        const newBest = e.score > 0 && e.score > runStartBest.current;
        let cloudState = "none";
        if (e.score > 0) cloudState = user ? "saving" : "signed-out";
        setResult({ score: e.score, newBest, cloud: cloudState, rank: null });
        setScreen("over");
        setCursor(0);
        setBonus(false);
        // Only games started while signed in have a session, so only those can be posted.
        if (e.score > 0 && user && sessionOk.current) submit(user, e.score);
        else if (e.score > 0 && user) setResult(r => r && { ...r, cloud: "error" });
        break;
      }
      default:
    }
  };

  useEffect(() => {
    const c = new GameController(canvasRef.current, { onEvent: e => onGameEvent.current(e), reducedMotion });
    c.meterEl = meterRef.current;
    ctl.current = c;
    const css = getComputedStyle(lcdRef.current);
    c.setPalette({ bg: css.getPropertyValue("--lcd-bg").trim(), ink: css.getPropertyValue("--lcd-ink").trim() });
    const t = setTimeout(() => setScreen(s => (s === "boot" ? "menu" : s)), reducedMotion ? 500 : 2100);
    return () => {
      clearTimeout(t);
      c.destroy();
    };
  }, []);
  // The score meter element only exists while playing.
  useEffect(() => {
    if (ctl.current) ctl.current.meterEl = meterRef.current;
  });

  // ---- actions -------------------------------------------------------------
  const go = (next, at = 0) => {
    setScreen(next);
    setCursor(at);
  };

  const startGame = level => {
    updateSettings({ level });
    runStartBest.current = best;
    cheeredBest.current = false;
    sessionOk.current = false;
    if (user) {
      loadCloud()
        .then(api => api.startSession(user))
        .then(() => { sessionOk.current = true; })
        .catch(err => console.error("Starting session failed:", err));
    }
    setScore(0);
    setBonus(false);
    setResult(null);
    ctl.current.start(level);
    go("play");
  };
  const pauseGame = () => {
    if (ctl.current.pause()) {
      setCountdown(null);
      go("paused");
      return true;
    }
    return false;
  };
  const resumeGame = () => {
    if (ctl.current.resume()) go("play");
  };
  const quitToMenu = () => {
    ctl.current.toIdle();
    setCountdown(null);
    setBonus(false);
    go("menu");
  };
  const openLeaderboard = from => {
    if (from === "play") {
      if (!pauseGame()) return;
      from = "paused";
    }
    setLbReturn(from);
    go("leaderboard");
    refreshBoard();
  };
  const levelIndex = Math.max(0, LEVEL_ORDER.indexOf(settings.level));

  const items = (() => {
    switch (screen) {
      case "menu":
        return [
          { id: "play", label: "PLAY", run: () => go("levels", levelIndex) },
          { id: "leaderboard", label: "LEADERBOARD", run: () => openLeaderboard("menu") },
          { id: "settings", label: "SETTINGS", run: () => go("settings") }
        ];
      case "levels":
        return levelItems().map(it => ({ ...it, run: () => startGame(it.level) }));
      case "settings": {
        const rows = [
          { id: "sound", label: "SOUND", value: settings.sound ? "ON" : "OFF", change: () => updateSettings({ sound: !settings.sound }) },
          canVibrate && { id: "vibration", label: "BUZZ", value: settings.vibration ? "ON" : "OFF", change: () => updateSettings({ vibration: !settings.vibration }) },
          { id: "theme", label: "SCREEN", value: THEMES.find(t => t.id === settings.theme)?.label, change: d => updateSettings({ theme: cycle(THEMES, settings.theme, d) }) },
          { id: "shell", label: "BODY", value: SHELLS.find(t => t.id === settings.shell)?.label, change: d => updateSettings({ shell: cycle(SHELLS, settings.shell, d) }) }
        ].filter(Boolean);
        return rows.map(r => ({ ...r, run: () => r.change(1) }));
      }
      case "paused":
        return [
          { id: "resume", label: "RESUME", run: resumeGame },
          { id: "restart", label: "RESTART", run: () => startGame(settings.level) },
          { id: "scores", label: "SCORES", run: () => openLeaderboard("paused") },
          { id: "quit", label: "QUIT", run: quitToMenu }
        ];
      case "over":
        return [
          { id: "again", label: "AGAIN", run: () => startGame(settings.level) },
          result?.cloud === "signed-out" && { id: "save", label: "SAVE", run: signIn },
          { id: "level", label: "LEVEL", run: () => go("levels", levelIndex) },
          { id: "scores", label: "SCORES", run: () => openLeaderboard("over") },
          { id: "menu", label: "MENU", run: quitToMenu }
        ].filter(Boolean);
      default:
        return [];
    }
  })();

  const softKeys = {
    boot: { left: "", right: "" },
    menu: { left: "", mid: "", right: "SELECT" },
    levels: { left: "BACK", right: "START" },
    settings: { left: "BACK", right: "CHANGE" },
    leaderboard: { left: "BACK", right: "REFRESH" },
    play: { left: "MENU", right: "PAUSE" },
    paused: { left: "BACK", right: "SELECT" },
    over: { left: "MENU", right: "SELECT" }
  }[screen];

  const back = () => {
    switch (screen) {
      case "levels":
      case "settings":
        sfx.back();
        if (ctl.current.phase !== "idle") ctl.current.toIdle();
        go("menu", screen === "levels" ? 0 : 2);
        break;
      case "leaderboard":
        sfx.back();
        go(lbReturn, lbReturn === "menu" ? 1 : lbReturn === "paused" ? 2 : 0);
        break;
      case "over":
        sfx.back();
        quitToMenu();
        break;
      case "play":
        pauseGame();
        break;
      case "paused":
        resumeGame();
        break;
      default:
    }
  };

  const activate = (i = cursor) => {
    const item = items[i];
    if (!item) return;
    sfx.select();
    setCursor(i);
    item.run();
  };

  const softRight = () => {
    if (screen === "play") pauseGame();
    else if (screen === "leaderboard") refreshBoard();
    else activate();
  };

  const move = d => {
    const len = screen === "leaderboard" ? board.entries.length : items.length;
    if (!len) return;
    sfx.move();
    setCursor(c => (c + d + len) % len);
  };

  const flashKey = id => {
    setPressed(p => ({ ...p, [id]: true }));
    setTimeout(() => setPressed(p => ({ ...p, [id]: false })), 130);
  };

  /** Single entry point for keyboard, phone keys and swipes. */
  const handleIntent = (intent, { visual = true, touch = false } = {}) => {
    unlockAudio();
    if (visual) {
      const keyId = { space: "ok", back: "softL", pause: "softR" }[intent] || intent;
      if (["up", "down", "left", "right", "ok", "softL", "softR"].includes(keyId)) flashKey(keyId);
    }
    if (intent === "mute") return updateSettings({ sound: !settings.sound });

    if (screen === "boot") return go("menu");

    if (screen === "play") {
      if (["up", "down", "left", "right"].includes(intent)) {
        if (touch) vibrate(8, settings.vibration); // tiny tick so you feel every turn
        return ctl.current.turn(intent);
      }
      if (["ok", "space", "pause", "softR", "back", "softL"].includes(intent)) return pauseGame();
      if (intent === "leaderboard") return openLeaderboard("play");
      return;
    }

    if (intent === "leaderboard" && screen !== "leaderboard") return openLeaderboard(screen === "paused" ? "paused" : "menu");
    if (intent === "pause" && screen === "paused") return resumeGame();
    if (intent === "up") return move(-1);
    if (intent === "down") return move(1);
    if ((intent === "left" || intent === "right") && screen === "settings") {
      sfx.move();
      return items[cursor]?.change(intent === "left" ? -1 : 1);
    }
    if (intent === "back" || intent === "softL") {
      if (screen === "menu") return;
      return back();
    }
    if (intent === "softR") return softRight();
    if (intent === "ok" || intent === "space") {
      if (screen === "leaderboard") return refreshBoard();
      return activate();
    }
  };
  const intentRef = useRef(handleIntent);
  intentRef.current = handleIntent;

  // ---- global input --------------------------------------------------------
  useEffect(() => {
    const onKey = e => {
      const intent = intentFromKey(e);
      if (!intent) return;
      // Let focused controls outside the phone (sign-in, refresh…) keep Enter/Space.
      const outsidePhone = !e.target.closest?.(".phone");
      if ((intent === "ok" || intent === "space") && outsidePhone && e.target.closest?.("button, a, input, select, textarea")) return;
      if (e.target.closest?.("input, textarea, select")) return;
      e.preventDefault();
      if (e.repeat && !["up", "down", "left", "right"].includes(intent)) return;
      intentRef.current(intent);
    };
    const autoPause = () => {
      if (ctl.current?.phase === "playing" || ctl.current?.phase === "countdown") intentRef.current("pause", { visual: false });
    };
    const onVisibility = () => document.hidden && autoPause();
    const unlock = () => unlockAudio();
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", autoPause);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", autoPause);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  // ---- render --------------------------------------------------------------
  const listProps = {
    items,
    cursor,
    onHover: setCursor,
    onPick: i => activate(i)
  };
  const playing = screen === "play" || screen === "paused";

  return (
    <div className={`app shell-bg-${settings.shell}`}>
      <header className="topbar">
        <div className="logo">
          <span className="logo-mark" aria-hidden="true" />
          <span>{BRAND}</span>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={() => updateSettings({ sound: !settings.sound })}
            aria-label={settings.sound ? "Mute sound" : "Unmute sound"}
            aria-pressed={!settings.sound}
            title="Sound (M)"
          >
            {settings.sound ? "♪" : "♪̸"}
          </button>
          <div className="topbar-account">
            <AccountChip user={user} busy={authBusy} onSignIn={signIn} onSignOut={signOut} />
          </div>
        </div>
      </header>

      <main className="stage">
        <h1 className="sr-only">{BRAND}: a retro handheld snake game</h1>
        <div className="phone-wrap">
          <Phone
            brand={BRAND}
            shell={settings.shell}
            theme={settings.theme}
            lcdRef={lcdRef}
            canvasRef={canvasRef}
            meterRef={meterRef}
            status={{ playing, score, best, scorePulse, bonus }}
            soft={softKeys}
            pressed={pressed}
            shake={shake}
            dim={screen === "paused"}
            playing={screen === "play"}
            onKey={id => intentRef.current(id, { visual: false, touch: true })}
            onSwipe={dir => intentRef.current(dir, { touch: true })}
          >
            {screen === "boot" && <BootScreen brand={BRAND} />}
            {screen === "menu" && <MenuScreen {...listProps} best={best} />}
            {screen === "levels" && <LevelsScreen {...listProps} />}
            {screen === "settings" && <SettingsScreen {...listProps} />}
            {screen === "leaderboard" && <LeaderboardScreen board={board} cursor={cursor} me={user?.uid} />}
            {screen === "paused" && <PausedScreen {...listProps} />}
            {screen === "over" && result && <OverScreen {...listProps} result={result} best={best} />}
            {screen === "play" && <Countdown value={countdown} />}
          </Phone>
        </div>

        <aside className="side">
          <AccountCard
            user={user}
            busy={authBusy}
            error={authError}
            cloud={cloud}
            best={best}
            onSignIn={signIn}
            onSignOut={signOut}
          />
          <LeaderboardCard board={board} me={user?.uid} onRefresh={refreshBoard} />
          <ControlsCard />
        </aside>
      </main>

      <footer className="footer">
        Made with React · <a href="https://github.com/lonelycoder2004/SNAKE-GAME">Source on GitHub</a>
      </footer>
    </div>
  );
}
