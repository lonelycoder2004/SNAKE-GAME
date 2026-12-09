import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";


const firebaseConfig = {
  apiKey: "AIzaSyCc_yWC0HSSInnzqTaQk4CqEMu6J0hmCDE",
  authDomain: "snake-game-3df36.firebaseapp.com",
  projectId: "snake-game-3df36",
  storageBucket: "snake-game-3df36.firebasestorage.app",
  messagingSenderId: "646280789824",
  appId: "1:646280789824:web:631d1b03bd301fccfec4a5"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const googleProvider = new GoogleAuthProvider();
const googleSignInButton = document.getElementById("google-sign-in");
const authStatus = document.getElementById("auth-status");

function updateAuthUI(user) {
  if (!googleSignInButton || !authStatus) return;
  if (user) {
    authStatus.textContent = user.displayName || user.email || "SIGNED IN";
    googleSignInButton.textContent = "SIGN OUT";
  } else {
    authStatus.textContent = "NOT SIGNED IN";
    googleSignInButton.textContent = "SIGN IN WITH GOOGLE";
  }
}

googleSignInButton?.addEventListener("click", async () => {
  googleSignInButton.disabled = true;
  try {
    if (auth.currentUser) {
      await signOut(auth);
    } else {
      await signInWithPopup(auth, googleProvider);
    }
  } catch (error) {
    console.error("Google authentication failed:", error);
    authStatus.textContent = "SIGN-IN FAILED";
  } finally {
    googleSignInButton.disabled = false;
  }
});

onAuthStateChanged(auth, updateAuthUI);

async function saveBestScoreToFirestore() {
  const user = auth.currentUser;
  if (!user || score <= 0) return;

  try {
    const leaderboardRef = doc(db, "leaderboard", user.uid);
    const snapshot = await getDoc(leaderboardRef);
    const currentBest = snapshot.exists() ? Number(snapshot.data().score || 0) : 0;

    if (score <= currentBest) return;

    await setDoc(leaderboardRef, {
      uid: user.uid,
      displayName: user.displayName || "PLAYER",
      email: user.email || "",
      score,
      updatedAt: serverTimestamp()
    }, { merge: true });

    console.info("Best score saved to Firestore:", score);
  } catch (error) {
    console.error("Failed to save best score to Firestore:", error);
  }
}

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("high-score");
const finalScoreEl = document.getElementById("final-score");
const finalHighScoreEl = document.getElementById("final-high-score");
const gameOverTitle = document.getElementById("game-over-title");
const gameOverScore = document.getElementById("game-over-score");
const gameOverHigh = document.getElementById("game-over-high");
const message = document.getElementById("message");
const difficulty = document.getElementById("difficulty");
const startBtn = document.getElementById("start");
const pauseBtn = document.getElementById("pause");
const leaderboardButton = document.getElementById("leaderboard-button");
const gameOverLeaderboardButton = document.getElementById("game-over-leaderboard-button");
const mainMenu = document.getElementById("main-menu");
const menuPlay = document.getElementById("menu-play");
const menuLeaderboard = document.getElementById("menu-leaderboard");
const leaderboardPanel = document.getElementById("leaderboard");
const leaderboardList = document.getElementById("leaderboard-list");
const leaderboardEmpty = document.getElementById("leaderboard-empty");
const leaderboardBack = document.getElementById("leaderboard-back");
const menuItems = [menuPlay, menuLeaderboard];
let menuSelectionIndex = 0;
let leaderboardWasRunning = false;
let leaderboardWasPaused = false;
let leaderboardWasGameOver = false;

const cols = 30;
const rows = 20;
const cell = 8;
const speedLevels = {
  low: 180,
  medium: 145,
  high: 105
};

let difficultyLevel = localStorage.getItem("nokiaSnakeDifficulty") || "medium";
let baseSpeed = speedLevels[difficultyLevel] || speedLevels.medium;

let snake;
let food;
let dir;
let nextDir;
let score;
let highScore = Number(localStorage.getItem("nokiaSnakeHighScore") || 0);
const prefersReducedMotion = window.matchMedia("prefers-reduced-motion: reduce").matches;
let running = false;
let paused = false;
let timer = null;
let audioContext;
let difficultySelectionIndex = 0;
const difficultyButtons = Array.from(document.querySelectorAll("[data-level]"));

function setDifficultySelection(index) {
  difficultySelectionIndex = (index + difficultyButtons.length) % difficultyButtons.length;
  difficultyButtons.forEach((button, buttonIndex) => {
    const selected = buttonIndex === difficultySelectionIndex;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
}

function showDifficulty(showGameOver = false) {
  difficulty.hidden = false;
  message.hidden = true;

  gameOverTitle.hidden = !showGameOver;
  gameOverScore.hidden = !showGameOver;
  gameOverHigh.hidden = !showGameOver;

  if (showGameOver) {
    finalScoreEl.textContent = String(score).padStart(4, "0");
    finalHighScoreEl.textContent = String(highScore).padStart(4, "0");
  }

  const savedIndex = difficultyButtons.findIndex(button => button.dataset.level === difficultyLevel);
  setDifficultySelection(savedIndex >= 0 ? savedIndex : 1);
}

function hideDifficulty() {
  difficulty.hidden = true;
}

function setMenuSelection(index) {
  menuSelectionIndex = (index + menuItems.length) % menuItems.length;
  menuItems.forEach((button, buttonIndex) => {
    const selected = buttonIndex === menuSelectionIndex;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
}

function showMainMenu() {
  mainMenu.hidden = false;
  leaderboardPanel.hidden = true;
  difficulty.hidden = true;
  message.hidden = true;
  leaderboardButton.hidden = true;
  setMenuSelection(0);
}

function openPlayMenu() {
  mainMenu.hidden = true;
  leaderboardPanel.hidden = true;
  showDifficulty(false);
}

async function loadLeaderboard() {
  leaderboardList.innerHTML = "";
  leaderboardEmpty.hidden = false;
  leaderboardEmpty.textContent = "LOADING...";

  try {
    const leaderboardQuery = query(
      collection(db, "leaderboard"),
      orderBy("score", "desc"),
      limit(10)
    );
    const snapshot = await getDocs(leaderboardQuery);

    if (snapshot.empty) {
      leaderboardEmpty.hidden = false;
      leaderboardEmpty.textContent = "NO SCORES YET";
      return;
    }

    leaderboardEmpty.hidden = true;

    snapshot.docs.forEach((entry, index) => {
      const data = entry.data();
      const row = document.createElement("div");
      row.className = "leaderboard-row";

      const rank = document.createElement("span");
      rank.textContent = String(index + 1).padStart(2, "0");

      const name = document.createElement("span");
      name.textContent = data.displayName || "PLAYER";

      const scoreValue = document.createElement("strong");
      scoreValue.textContent = String(Number(data.score || 0)).padStart(4, "0");

      row.append(rank, name, scoreValue);
      leaderboardList.appendChild(row);
    });
  } catch (error) {
    console.error("Failed to load leaderboard:", error);
    leaderboardEmpty.hidden = false;
    leaderboardEmpty.textContent = "LEADERBOARD ERROR";
  }
}

function openLeaderboard() {
  leaderboardWasGameOver = false;
  mainMenu.hidden = true;
  leaderboardPanel.hidden = false;
  difficulty.hidden = true;
  message.hidden = true;
  void loadLeaderboard();
}

function openGameOverLeaderboard() {
  if (running || difficulty.hidden) return;
  leaderboardWasGameOver = true;
  openLeaderboard();
}

function openGameplayLeaderboard() {
  if (!running) return;

  leaderboardWasRunning = true;
  leaderboardWasPaused = paused;

  if (!paused) togglePause();
  openLeaderboard();
}

function closeLeaderboard() {
  leaderboardPanel.hidden = true;

  if (leaderboardWasRunning) {
    leaderboardWasRunning = false;
    if (!leaderboardWasPaused && paused) {
      togglePause();
    }
    leaderboardWasPaused = false;
    return;
  }

  if (leaderboardWasGameOver) {
    leaderboardWasGameOver = false;
    difficulty.hidden = false;
    return;
  }

  returnToMainMenu();
}

function returnToMainMenu() {
  leaderboardPanel.hidden = true;
  mainMenu.hidden = false;
  difficulty.hidden = true;
  message.hidden = true;
  leaderboardButton.hidden = true;
  setMenuSelection(1);
}

function runOpeningAnimation() {
  setTimeout(showMainMenu, 1850);
}

function resetGame() {
  clearTimeout(timer);
  if (canvas) canvas.style.opacity = "1";
  snake = [
    { x: 15, y: 10 },
    { x: 14, y: 10 },
    { x: 13, y: 10 },
    { x: 12, y: 10 }
  ];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  score = 0;
  food = randomFood();
  paused = false;
  updateScore();
  draw();
}

function randomFood() {
  let position;
  do {
    position = {
      x: Math.floor(Math.random() * cols),
      y: Math.floor(Math.random() * rows)
    };
  } while (snake?.some(part => part.x === position.x && part.y === position.y));
  return position;
}

function updateScore() {
  scoreEl.textContent = String(score).padStart(4, "0");
  highScoreEl.textContent = String(highScore).padStart(4, "0");
}

function speed() {
  return Math.max(55, baseSpeed - Math.floor(score / 5) * 8);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#9bbc0f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#243d0b";
  snake.forEach((part, index) => {
    ctx.fillRect(part.x * cell, part.y * cell, cell - 1, cell - 1);
    if (index === 0) {
      ctx.fillRect(part.x * cell + 2, part.y * cell + 2, 2, 2);
    }
  });

  ctx.fillRect(food.x * cell + 1, food.y * cell + 1, 6, 6);
  ctx.fillRect(food.x * cell + 3, food.y * cell - 1, 2, 2);

  if (!prefersReducedMotion && running && !paused) {
    const pulse = Math.sin(performance.now() / 180) > 0;
    ctx.globalAlpha = pulse ? 1 : 0.65;
    ctx.fillRect(food.x * cell + 2, food.y * cell + 2, 4, 4);
    ctx.globalAlpha = 1;
  }
}

function startGame() {
  initAudio();
  hideDifficulty();
  startBtn.hidden = true;
  pauseBtn.hidden = false;
  leaderboardButton.hidden = false;
  resetGame();
  running = true;
  message.textContent = "";
  message.hidden = true;
  scheduleTick();
  beep(440, 55);
}

function scheduleTick() {
  clearTimeout(timer);
  if (!running || paused) return;
  timer = setTimeout(tick, prefersReducedMotion ? Math.max(speed(), 120) : speed());
}

function tick() {
  if (!running || paused) return;
  dir = nextDir;
  const head = {
    x: snake[0].x + dir.x,
    y: snake[0].y + dir.y
  };

  const hitWall = head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows;
  const hitSelf = snake.some(part => part.x === head.x && part.y === head.y);

  if (hitWall || hitSelf) {
    gameOver();
    return;
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score += 10;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem("nokiaSnakeHighScore", String(highScore));
    }
    updateScore();
    food = randomFood();
    beep(660, 65);
  } else {
    snake.pop();
  }

  draw();
  scheduleTick();
}

function setDirection(x, y) {
  if (!running) return;
  if (dir.x === -x && dir.y === -y) return;
  if (nextDir.x === x && nextDir.y === y) return;
  nextDir = { x, y };
}

function togglePause() {
  if (!running) return;
  paused = !paused;
  message.hidden = !paused;
  message.textContent = paused ? "PAUSED" : "";
  pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
  if (paused) {
    clearTimeout(timer);
  } else {
    scheduleTick();
  }
}

function gameOver() {
  running = false;
  clearTimeout(timer);
  leaderboardButton.hidden = true;
  gameOverLeaderboardButton.hidden = false;
  message.hidden = true;
  pauseBtn.textContent = "PAUSE";
  startBtn.textContent = "START";
  startBtn.hidden = false;
  updateScore();
  showDifficulty(true);
  void saveBestScoreToFirestore();
  beep(180, 180);
  if (!prefersReducedMotion) drawGameOverFlash();
}

function initAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function beep(frequency, duration) {
  if (!audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "square";
  gain.gain.setValueAtTime(0.035, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration / 1000);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration / 1000);
}

const directions = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0]
};

document.addEventListener("keydown", event => {
  if (!mainMenu.hidden) {
    if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") {
      event.preventDefault();
      setMenuSelection(menuSelectionIndex - 1);
      return;
    }
    if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") {
      event.preventDefault();
      setMenuSelection(menuSelectionIndex + 1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      menuItems[menuSelectionIndex].click();
      return;
    }
    return;
  }

  if (!difficulty.hidden) {
    if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") {
      event.preventDefault();
      setDifficultySelection(difficultySelectionIndex - 1);
      return;
    }

    if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") {
      event.preventDefault();
      setDifficultySelection(difficultySelectionIndex + 1);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      difficultyButtons[difficultySelectionIndex].click();
      return;
    }

    return;
  }

  if (leaderboardPanel.hidden && event.key.toLowerCase() === "l") {
    event.preventDefault();
    openGameplayLeaderboard();
    return;
  }

  if (!leaderboardPanel.hidden && leaderboardWasRunning) {
    if (event.key === "Escape" || event.key.toLowerCase() === "l") {
      event.preventDefault();
      closeLeaderboard();
    }
    return;
  }

  if (directions[event.key]) {
    event.preventDefault();
    setDirection(...directions[event.key]);
    return;
  }

  if (event.key === " ") {
    event.preventDefault();
    if (!running) startGame();
    else togglePause();
  }

  if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    togglePause();
  }
});

menuPlay.addEventListener("click", openPlayMenu);
menuLeaderboard.addEventListener("click", openLeaderboard);
leaderboardBack.addEventListener("click", closeLeaderboard);
leaderboardButton.addEventListener("click", openGameplayLeaderboard);
gameOverLeaderboardButton.addEventListener("click", openGameOverLeaderboard);

difficultyButtons.forEach(button => {
  button.addEventListener("click", () => {
    difficultyLevel = button.dataset.level;
    baseSpeed = speedLevels[difficultyLevel];
    localStorage.setItem("nokiaSnakeDifficulty", difficultyLevel);

    const selectedIndex = difficultyButtons.indexOf(button);
    setDifficultySelection(selectedIndex);

    hideDifficulty();
    message.textContent = "PRESS START";
    message.hidden = false;
    gameOverTitle.hidden = true;
    gameOverScore.hidden = true;
    gameOverHigh.hidden = true;
  });
});

document.querySelectorAll("[data-dir]").forEach(button => {
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    const map = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    };
    setDirection(...map[button.dataset.dir]);
  });
});

startBtn.addEventListener("click", startGame);

window.addEventListener("blur", () => {
  if (running && !paused) togglePause();
});

pauseBtn.addEventListener("click", togglePause);

let touchStart = null;

canvas.addEventListener("touchstart", event => {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

canvas.addEventListener("touchend", event => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  touchStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;

  if (Math.abs(dx) > Math.abs(dy)) {
    setDirection(dx > 0 ? 1 : -1, 0);
  } else {
    setDirection(0, dy > 0 ? 1 : -1);
  }
}, { passive: true });

pauseBtn.hidden = true;
leaderboardButton.hidden = true;
gameOverLeaderboardButton.hidden = true;
mainMenu.hidden = true;
leaderboardPanel.hidden = true;
resetGame();
runOpeningAnimation();

function drawGameOverFlash() {
  let visible = true;
  let flashes = 0;
  const flash = () => {
    if (flashes >= 4) {
      draw();
      return;
    }
    visible = !visible;
    canvas.style.opacity = visible ? "1" : "0.35";
    flashes += 1;
    setTimeout(flash, 90);
  };
  flash();
}
