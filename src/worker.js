// The "attacker". Runs in a background thread so the page stays smooth while
// it hammers through guesses. The core idea in three lines:
//     for each guess:  hash(guess) === stolenHash ?  -> cracked!
// Everything else is just *which* guesses to try, and in what order.

import { sha256 } from "js-sha256";
import { COMMON } from "./wordlist.js";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";

let cancelled = false;

// A real leaked-password list (~99k common real passwords). Loaded once, then
// reused. This is the attacker's main weapon: nearly every genuinely common
// password is somewhere in a list like this (real ones have hundreds of millions).
let BIG = null;
async function ensureList() {
  if (BIG) return;
  try {
    // BASE_URL is "/" in dev and "/password-crack-demo/" on GitHub Pages, so the
    // list is found in both. Vite inlines this at build time.
    const res = await fetch(new URL(import.meta.env.BASE_URL + "common-passwords.txt", self.location.origin));
    const text = await res.text();
    BIG = text.split("\n").map((s) => s.trim()).filter(Boolean);
  } catch {
    BIG = [];
  }
}

self.onmessage = (e) => {
  if (e.data.type === "stop") { cancelled = true; return; }
  if (e.data.type === "start") {
    cancelled = false;
    // index / count let several of these workers split the job between them:
    // this one only hashes every Nth guess, so N threads together cover the
    // whole space about N times faster. That's exactly how real cracking rigs
    // use many CPU cores (and GPUs do it thousands of guesses at a time).
    crack(e.data.hash, e.data.index || 0, e.data.count || 1);
  }
};

async function crack(targetHash, index, count) {
  await ensureList();
  if (cancelled) return;
  const guesses = buildGuessSequence();
  let tries = 0;        // how many this thread actually hashed
  let ordinal = 0;      // position in the shared guess sequence
  const started = performance.now();

  // Work in chunks: do a burst of guesses, report progress, then hand control
  // back briefly so a "stop" message (new password) can get through.
  function chunk() {
    if (cancelled) return;
    const burst = 4000;
    let done = 0;
    while (done < burst) {
      const next = guesses.next();
      if (next.done) {
        // Ran out of guesses without a match -> it's a strong password.
        const secs = (performance.now() - started) / 1000;
        self.postMessage({
          type: "exhausted",
          tries,
          seconds: secs,
          rate: tries / Math.max(secs, 0.001)
        });
        return;
      }
      // Skip the guesses that belong to the other threads.
      if ((ordinal++ % count) !== index) continue;
      const guess = next.value.text;
      tries++;
      done++;
      if (sha256(guess) === targetHash) {
        const secs = (performance.now() - started) / 1000;
        self.postMessage({
          type: "cracked",
          password: guess,
          tries,
          seconds: secs,
          rate: tries / Math.max(secs, 0.001),
          phase: next.value.phase
        });
        return;
      }
    }
    const secs = (performance.now() - started) / 1000;
    self.postMessage({
      type: "progress",
      tries,
      seconds: secs,
      rate: tries / Math.max(secs, 0.001),
      sample: guessSample(guesses),
      phase: currentPhase
    });
    setTimeout(chunk, 0);
  }
  chunk();
}

// We expose the "current phase" and a recent sample for the live feed.
let currentPhase = "szótár";

function guessSample() {
  return lastGuesses.slice(-6);
}
let lastGuesses = [];

// A generator that yields guesses in smart order: plain words first, then
// words + simple mutations, then raw brute force. Weak passwords fall in the
// early, cheap phases; that's exactly why they're weak.
function* buildGuessSequence() {
  const yieldGuess = (text, phase) => {
    currentPhase = phase;
    lastGuesses.push(text);
    if (lastGuesses.length > 20) lastGuesses.shift();
    return { text, phase };
  };

  // Phase 0: the big real leaked-password list. This is what catches almost
  // every genuinely common password straight away.
  if (BIG) {
    for (const w of BIG) yield yieldGuess(w, "szivárgott lista");
  }

  // Phase 1: the raw common words (our small Hungarian-flavoured extra list).
  for (const w of COMMON) yield yieldGuess(w, "szótár");

  // Phase 2: each common word with everyday human tweaks:
  // capitalised, leetspeak, and with a number/year glued on the end.
  const suffixSet = new Set();
  // zero-padded two-digit endings first ("03", "07", "12"...) -- extremely
  // common (birth day/month/year-of-'0x'), and the previous version missed them.
  for (let n = 0; n <= 99; n++) suffixSet.add(String(n).padStart(2, "0"));
  // plain numbers 0..999 (covers "lili1", "lili12", "lili123", etc.)
  for (let n = 0; n <= 999; n++) suffixSet.add(String(n));
  // explicit birth years, both 4-digit and 2-digit forms.
  for (let y = 1970; y <= 2026; y++) {
    suffixSet.add(String(y));
    suffixSet.add(String(y).slice(-2));
  }
  ["!", "!!", "?", ".", "123", "1234", "12", "1!", "01", "00"].forEach((x) => suffixSet.add(x));
  const suffixes = [...suffixSet];

  for (const w of COMMON) {
    const variants = new Set([
      w,
      w[0].toUpperCase() + w.slice(1),
      leet(w),
      w[0].toUpperCase() + leet(w.slice(1))
    ]);
    for (const base of variants) {
      for (const s of suffixes) {
        yield yieldGuess(base + s, "szó + szám");
      }
    }
  }

  // Phase 3: pure brute force over lowercase letters + digits.
  // Capped at 4 characters so the demo reaches a clear "gave up" moment in a
  // few seconds. In real life attackers push this much further -- which only
  // makes short passwords *more* doomed, not less. The point stands: every
  // extra unpredictable character multiplies the work and quickly makes brute
  // force hopeless.
  const charset = (LOWER + DIGITS).split("");
  for (let len = 1; len <= 4; len++) {
    yield* bruteForce(charset, len, yieldGuess);
  }

  // Phase 4: "mask" attack -- a short lowercase stem + a year/number.
  // This is the realistic way a password like "zazi2023" falls: the stem looks
  // random, but "a few letters glued to a year" is a predictable *shape*, so the
  // attacker only has to brute force the short stem. (A real GPU does this in a
  // blink; here it takes a bit longer, but the idea is the same.)
  const maskSuffixes = [];
  for (let y = 1970; y <= 2026; y++) maskSuffixes.push(String(y));
  ["0", "1", "12", "123", "1234", "00", "01", "99", "69", "007"].forEach((s) => maskSuffixes.push(s));
  const letters = LOWER.split("");
  for (let len = 1; len <= 4; len++) {
    yield* maskAttack(letters, len, maskSuffixes, yieldGuess);
  }
}

// Every lowercase stem of the given length, each followed by every suffix.
function* maskAttack(letters, len, suffixes, yieldGuess) {
  const idx = new Array(len).fill(0);
  const n = letters.length;
  while (true) {
    let stem = "";
    for (let k = 0; k < len; k++) stem += letters[idx[k]];
    for (const suf of suffixes) {
      yield yieldGuess(stem + suf, `maszk: tő + évszám (${len} betű)`);
    }
    let p = len - 1;
    while (p >= 0) {
      idx[p]++;
      if (idx[p] < n) break;
      idx[p] = 0;
      p--;
    }
    if (p < 0) break;
  }
}

function* bruteForce(charset, len, yieldGuess) {
  const idx = new Array(len).fill(0);
  const n = charset.length;
  while (true) {
    let s = "";
    for (let k = 0; k < len; k++) s += charset[idx[k]];
    yield yieldGuess(s, `próbálgatás (${len} karakter)`);
    // increment the odometer
    let p = len - 1;
    while (p >= 0) {
      idx[p]++;
      if (idx[p] < n) break;
      idx[p] = 0;
      p--;
    }
    if (p < 0) break;
  }
}

function leet(w) {
  return w.replace(/a/g, "4").replace(/e/g, "3").replace(/o/g, "0")
          .replace(/i/g, "1").replace(/s/g, "5");
}
