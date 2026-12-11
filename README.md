# 🐍 Snake: retro handheld

> ## 🎮 [PLAY THE GAME](https://lonelycoder2004.github.io/SNAKE-GAME/)
>
> **Live demo → https://lonelycoder2004.github.io/SNAKE-GAME/**

A pocket-phone take on Snake: dot-matrix LCD, soft keys, a round rocker, bonus critters and a global leaderboard. Built with **React + Vite**, deployed to GitHub Pages.

## Features

- Dot-matrix LCD renderer with pixel ghosting, eat particles, score pop-ups and a death blink + shake
- Animated boot sequence, menus that slide like a real handset, demo snake playing behind the main menu
- 3 levels (Easy / Normal / Hard) with different speeds and points; speed rises as you eat
- Bonus critter every 5 bites, with a countdown meter in the status bar
- 3-2-1 countdown on start and on resume
- Turn buffering, so quick double turns are never lost
- Screen themes (Classic, Amber, Ice, Mono) and body colours (Graphite, Sand, Coral, Mint)
- Google sign-in, global top 10, your world rank; local best works offline
- Fully responsive: the phone always fits the screen, with a side panel on desktop
- Haptics on Android, safe-area aware on iPhone, installable to the home screen

## Controls

| Action | Keyboard (Windows / Linux / macOS) | Touch |
|---|---|---|
| Move / navigate | Arrow keys, WASD (by key position, so AZERTY etc. work) | Swipe on the screen, or the rocker |
| Select | Enter / Return | OK |
| Pause / resume | Space, P | OK or right soft key |
| Back | Esc, Backspace / Delete | Left soft key |
| Leaderboard | L | Menu → Leaderboard |
| Sound | M | ♪ button |

Shortcuts with ⌘ / Ctrl / ⌥ are never captured, so ⌘L, ⌘R, ⌘W and the like keep working on macOS.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright, desktop + mobile)
npm run build      # production build in dist/
```

## Project layout

```
src/
  game/engine.js       pure game rules (unit-tested)
  game/renderer.js     canvas LCD renderer
  game/controller.js   animation loop, countdown, effects
  game/audio.js        Web Audio sound effects
  lib/firebase.js      auth + leaderboard (lazy-loaded)
  lib/platform.js      keyboard mapping, macOS key labels
  components/          Phone, LCD screens, side panel cards
  App.jsx              screen state machine and input
```

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`: unit and browser tests, then Firestore rules deploy, then Vite build, then GitHub Pages.
Pull requests run the tests only.

In **Settings → Pages**, the source must be **GitHub Actions**.
