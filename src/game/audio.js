// Tiny square-wave synth. The context is created lazily on the first user gesture
// (required by Safari / iOS and Chrome autoplay rules).

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, ms, { at = 0, type = "square", volume = 0.04, slideTo } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + ms / 1000);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + ms / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.02);
}

export const sfx = {
  move: () => tone(1320, 18, { volume: 0.02 }),
  select: () => { tone(880, 40); tone(1320, 60, { at: 40 }); },
  back: () => tone(520, 50, { volume: 0.03 }),
  count: () => tone(660, 90),
  go: () => tone(990, 160),
  eat: () => tone(760, 55, { slideTo: 1100 }),
  bonusSpawn: () => { tone(1200, 50); tone(1500, 50, { at: 70 }); tone(1200, 50, { at: 140 }); },
  bonusEat: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, 60, { at: i * 55 })),
  best: () => [880, 1100, 1320, 1760].forEach((f, i) => tone(f, 80, { at: i * 80 })),
  pause: () => tone(440, 70, { volume: 0.03 }),
  die: () => { tone(330, 180, { slideTo: 90 }); tone(160, 320, { at: 180, slideTo: 50 }); }
};

export function vibrate(pattern, enabled) {
  if (enabled && typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
}
