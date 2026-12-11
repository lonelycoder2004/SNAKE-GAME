import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  limit,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  serverTimestamp
} from "firebase/firestore";

// Firebase web config is public by design; access is enforced by firestore.rules.
const firebaseConfig = {
  apiKey: "AIzaSyCc_yWC0HSSInnzqTaQk4CqEMu6J0hmCDE",
  authDomain: "snake-game-3df36.firebaseapp.com",
  projectId: "snake-game-3df36",
  storageBucket: "snake-game-3df36.firebasestorage.app",
  messagingSenderId: "646280789824",
  appId: "1:646280789824:web:631d1b03bd301fccfec4a5"
};

// reCAPTCHA Enterprise (Cloud Fraud Defense) site key for Firebase App Check (public, like the config above).
// Leave empty to skip App Check. Do not turn on enforcement in the console until this is set and deployed.
const RECAPTCHA_SITE_KEY = "6LfbEEUuAAAAACYQ5vnBiTeTPGjHad9bv-Syqjwl";

const app = initializeApp(firebaseConfig);

if (RECAPTCHA_SITE_KEY) {
  // On localhost, print a debug token to the console; register it in Firebase Console > App Check.
  if (import.meta.env.DEV) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true
  });
}
export const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

export const watchUser = callback => onAuthStateChanged(auth, callback);

export async function signIn() {
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    // Popups are blocked in some in-app browsers and installed iOS web apps: fall back to a redirect.
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(error.code)) {
      await signInWithRedirect(auth, provider);
      return;
    }
    if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(error.code)) return;
    throw error;
  }
}

export const signOut = () => fbSignOut(auth);

/** Public display name: first name + last initial, so full names are not broadcast. */
export function publicName(user) {
  const raw = (user?.displayName || "PLAYER").trim();
  const parts = raw.split(/\s+/);
  const name = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  return name.slice(0, 24);
}

export async function fetchLeaderboard(size = 10) {
  const snap = await getDocs(query(collection(db, "leaderboard"), orderBy("score", "desc"), limit(size)));
  return snap.docs.map(d => ({ uid: d.id, name: d.data().displayName || "PLAYER", score: Number(d.data().score || 0) }));
}

export async function fetchRank(score) {
  if (!score) return null;
  const snap = await getCountFromServer(query(collection(db, "leaderboard"), where("score", ">", score)));
  return snap.data().count + 1;
}

export async function fetchBest(uid) {
  const snap = await getDoc(doc(db, "leaderboard", uid));
  return snap.exists() ? Number(snap.data().score || 0) : 0;
}

/**
 * Records when a game starts, using the server's clock. firestore.rules only accept a score
 * that could have been earned in the time since then, so a made-up score can't be posted instantly.
 */
export async function startSession(user) {
  await setDoc(doc(db, "sessions", user.uid), { startedAt: serverTimestamp() });
}

/** Saves the score if it beats the player's cloud best. Returns { saved, best }. */
export async function submitScore(user, score) {
  const best = await fetchBest(user.uid);
  if (score <= best) return { saved: false, best };
  // The score and the session are written together: the session is used up, so it can't be reused.
  // A full overwrite (no merge) also drops the old `email` field older versions stored.
  const batch = writeBatch(db);
  batch.set(doc(db, "leaderboard", user.uid), { uid: user.uid, displayName: publicName(user), score, updatedAt: serverTimestamp() });
  batch.delete(doc(db, "sessions", user.uid));
  await batch.commit();
  return { saved: true, best: score };
}
