const platform =
  (typeof navigator !== "undefined" &&
    (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent)) ||
  "";

export const isApple = /Mac|iPhone|iPad|iPod/i.test(platform);

/** Key cap labels that match what is printed on the user's keyboard. */
export const KEYS = isApple
  ? { enter: "return", esc: "esc", back: "delete", space: "space", enterGlyph: "⏎", backGlyph: "⌫" }
  : { enter: "Enter", esc: "Esc", back: "Backspace", space: "Space", enterGlyph: "↵", backGlyph: "⌫" };

/**
 * Translate a KeyboardEvent into a game intent.
 * Uses `code` for letters so WASD works on AZERTY/Dvorak/etc, and leaves every
 * shortcut with ⌘ / Ctrl / ⌥ alone (⌘L, ⌘R, ⌘W… keep working on macOS).
 */
export function intentFromKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  switch (e.code) {
    case "ArrowUp": case "KeyW": case "Numpad8": return "up";
    case "ArrowDown": case "KeyS": case "Numpad2": return "down";
    case "ArrowLeft": case "KeyA": case "Numpad4": return "left";
    case "ArrowRight": case "KeyD": case "Numpad6": return "right";
    case "Enter": case "NumpadEnter": return "ok";
    case "Space": return "space";
    case "Escape": case "Backspace": case "Delete": return "back";
    case "KeyP": return "pause";
    case "KeyL": return "leaderboard";
    case "KeyM": return "mute";
    default:
      break;
  }
  // Fallback for keyboards/browsers that report an empty `code` (some virtual keyboards).
  const k = e.key;
  if (k === "ArrowUp") return "up";
  if (k === "ArrowDown") return "down";
  if (k === "ArrowLeft") return "left";
  if (k === "ArrowRight") return "right";
  if (k === "Enter") return "ok";
  if (k === " ") return "space";
  if (k === "Escape") return "back";
  return null;
}
