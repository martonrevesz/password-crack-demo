// One worker thread of the command-line cracker. Same idea as the browser
// version, but it hashes with Node's NATIVE SHA-256 (C++/OpenSSL), which is a
// lot faster than hashing in JavaScript in a browser tab.
//
// The guess order (phases) matches the web demo on purpose, so the two tools
// teach the same thing; only the speed differs.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";
import { COMMON } from "./src/wordlist.js";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const { targetHash, index, count, listPath } = workerData;

// Load the big leaked-password list once (read from disk, no network).
let BIG = [];
try {
  BIG = readFileSync(listPath, "utf8").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
} catch { /* keep going without it */ }

const sha = (s) => createHash("sha256").update(s).digest("hex");

function leet(w) {
  return w.replace(/a/g, "4").replace(/e/g, "3").replace(/o/g, "0")
          .replace(/i/g, "1").replace(/s/g, "5");
}

function* bruteForce(charset, len) {
  const idx = new Array(len).fill(0);
  const n = charset.length;
  while (true) {
    let s = "";
    for (let k = 0; k < len; k++) s += charset[idx[k]];
    yield { text: s, phase: `próbálgatás (${len} karakter)` };
    let p = len - 1;
    while (p >= 0) { idx[p]++; if (idx[p] < n) break; idx[p] = 0; p--; }
    if (p < 0) break;
  }
}

function* maskAttack(letters, len, suffixes) {
  const idx = new Array(len).fill(0);
  const n = letters.length;
  while (true) {
    let stem = "";
    for (let k = 0; k < len; k++) stem += letters[idx[k]];
    for (const suf of suffixes) yield { text: stem + suf, phase: `maszk: tő + évszám (${len} betű)` };
    let p = len - 1;
    while (p >= 0) { idx[p]++; if (idx[p] < n) break; idx[p] = 0; p--; }
    if (p < 0) break;
  }
}

function* buildGuessSequence() {
  // Phase 0: the big real leaked-password list.
  for (const w of BIG) yield { text: w, phase: "szivárgott lista" };

  // Phase 1: our small extra list.
  for (const w of COMMON) yield { text: w, phase: "szótár" };

  // Phase 2: common words + human tweaks (caps / leet / number / year).
  const suffixSet = new Set();
  for (let n = 0; n <= 99; n++) suffixSet.add(String(n).padStart(2, "0"));
  for (let n = 0; n <= 999; n++) suffixSet.add(String(n));
  for (let y = 1970; y <= 2026; y++) { suffixSet.add(String(y)); suffixSet.add(String(y).slice(-2)); }
  ["!", "!!", "?", ".", "123", "1234", "12", "1!", "01", "00"].forEach((x) => suffixSet.add(x));
  const suffixes = [...suffixSet];
  for (const w of COMMON) {
    const variants = new Set([
      w, w[0].toUpperCase() + w.slice(1), leet(w), w[0].toUpperCase() + leet(w.slice(1))
    ]);
    for (const base of variants) for (const s of suffixes) yield { text: base + s, phase: "szó + szám" };
  }

  // Phase 3: brute force, lowercase + digits, up to 4 chars.
  const charset = (LOWER + DIGITS).split("");
  for (let len = 1; len <= 4; len++) yield* bruteForce(charset, len);

  // Phase 4: mask — short lowercase stem + year/number.
  const maskSuffixes = [];
  for (let y = 1970; y <= 2026; y++) maskSuffixes.push(String(y));
  ["0", "1", "12", "123", "1234", "00", "01", "99", "69", "007"].forEach((s) => maskSuffixes.push(s));
  const letters = LOWER.split("");
  for (let len = 1; len <= 4; len++) yield* maskAttack(letters, len, maskSuffixes);
}

let tries = 0;
let ordinal = 0;
let found = false;
const started = performance.now();

for (const g of buildGuessSequence()) {
  // Only hash the guesses that belong to this thread.
  if ((ordinal++ % count) !== index) continue;
  tries++;
  if (sha(g.text) === targetHash) {
    found = true;
    parentPort.postMessage({
      type: "cracked", password: g.text, tries, phase: g.phase,
      seconds: (performance.now() - started) / 1000
    });
    break; // the main thread will terminate every worker
  }
  // Report roughly every 16k hashes.
  if ((tries & 0x3fff) === 0) {
    parentPort.postMessage({
      type: "progress", tries, sample: g.text, phase: g.phase,
      seconds: (performance.now() - started) / 1000
    });
  }
}

if (!found) {
  parentPort.postMessage({ type: "exhausted", tries, seconds: (performance.now() - started) / 1000 });
}
