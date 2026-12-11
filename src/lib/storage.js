// localStorage helpers. Reads the keys used by the first version so nobody loses their best score.

const read = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota: ignore */
  }
};

export function loadBest() {
  const v = read("snake.best", null);
  if (v != null) return Number(v) || 0;
  return Number(localStorage.getItem("nokiaSnakeHighScore") || 0);
}
export const saveBest = v => write("snake.best", v);

export const THEMES = [
  { id: "classic", label: "CLASSIC" },
  { id: "amber", label: "AMBER" },
  { id: "ice", label: "ICE" },
  { id: "mono", label: "MONO" }
];
export const SHELLS = [
  { id: "graphite", label: "GRAPHITE" },
  { id: "sand", label: "SAND" },
  { id: "coral", label: "CORAL" },
  { id: "mint", label: "MINT" }
];

export function loadSettings() {
  const legacyLevel = localStorage.getItem("nokiaSnakeDifficulty");
  return {
    level: legacyLevel && !legacyLevel.startsWith('"') ? legacyLevel : "medium",
    sound: true,
    vibration: true,
    theme: "classic",
    shell: "graphite",
    ...read("snake.settings", {})
  };
}
export const saveSettings = s => write("snake.settings", s);
