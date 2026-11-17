// Command-line password cracker (the "separate program").
//
// Same demo idea as the web page, but it runs natively on Node.js, hashes with
// native SHA-256, and uses every CPU core via worker threads -- so it's much
// faster than the browser. Use it to show students how a "real" tool on a
// proper machine is far quicker than a web page (and a GPU would be faster still).
//
//   node crack.js jancsi12
//   node crack.js "lili03"
//   node crack.js --hash 61928b947a21cb5d0d8996cb23585475869157cc71bea62b8a3f9d13b1153cf2
//
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import { Worker } from "node:worker_threads";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);

// Pull out --list <path> and --max-minutes <N>; the rest is the target.
let listPath = path.join(__dirname, "public", "common-passwords.txt");
let maxMinutes = 5; // keep trying up to this long before giving up
const rest = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--list" && argv[i + 1]) { listPath = argv[++i]; }
  else if (argv[i] === "--max-minutes" && argv[i + 1]) { maxMinutes = parseFloat(argv[++i]) || maxMinutes; }
  else rest.push(argv[i]);
}
const maxMs = Math.max(1000, maxMinutes * 60 * 1000);

let targetHash;
let shown; // what we print as the target
if (rest[0] === "--hash" && rest[1]) {
  targetHash = rest[1].toLowerCase();
  shown = "(megadott hash)";
} else if (rest.length && !rest[0].startsWith("--")) {
  const pw = rest.join(" ");
  targetHash = createHash("sha256").update(pw).digest("hex");
  shown = `"${pw}"`;
} else {
  console.log("Használat:");
  console.log("  node crack.js <jelszó>");
  console.log("  node crack.js --hash <sha256-hex>");
  console.log("  node crack.js <jelszó> --list <nagyobb-lista.txt>");
  console.log("  node crack.js <jelszó> --max-minutes <perc>   (alap: 5)");
  process.exit(1);
}

const THREADS = Math.max(1, os.cpus().length);
const fmt = (n) => n.toLocaleString("hu-HU");

// Read the big list ONCE here, then split it into one slice per thread, so the
// workers don't each load the whole file into memory.
// Also keep the TOP entries (the most common ones) to glue years onto them
// later ("list + year" phase) -- doing that for the WHOLE list would be billions
// of guesses, but for the top N it is cheap and catches e.g. "liverpool2023".
const TOP_N = 50000;
let listSlices = Array.from({ length: THREADS }, () => []);
let topList = [];
let listCount = 0;
if (existsSync(listPath)) {
  const all = readFileSync(listPath, "utf8").split(/\r?\n/);
  const slices = Array.from({ length: THREADS }, () => []);
  for (let raw of all) {
    const w = raw.trim();
    if (!w) continue;
    slices[listCount % THREADS].push(w);
    if (listCount < TOP_N) topList.push(w);
    listCount++;
  }
  listSlices = slices;
} else {
  console.log(`⚠️  Lista nem található: ${listPath} (csak a generált fázisok futnak)\n`);
}

console.log("\n🔓  Jelszófeltörő — parancssori, natív (Node.js)\n");
console.log(`    Cél jelszó : ${shown}`);
console.log(`    Cél hash   : ${targetHash}`);
console.log(`    Lista      : ${path.basename(listPath)} (${fmt(listCount)} jelszó)`);
console.log(`    Szálak     : ${THREADS} (a géped összes magja)`);
console.log(`    Időkorlát  : ${maxMinutes} perc (addig próbálkozik, aztán feladja)\n`);

const startedAt = performance.now();
const perTries = new Array(THREADS).fill(0);
const workers = [];
let finished = false;
let done = 0;        // workers that finished (exhausted or timed out)
let anyTimeout = false;

const totalTries = () => perTries.reduce((a, b) => a + b, 0);

function render(phase, sample) {
  const secs = (performance.now() - startedAt) / 1000;
  const total = totalTries();
  const rate = Math.round(total / Math.max(secs, 0.001));
  process.stdout.write(
    `\r  ${fmt(total).padStart(13)} tipp | ${fmt(rate).padStart(12)} tipp/mp | ` +
    `${secs.toFixed(1).padStart(6)} mp | ${(phase || "").padEnd(26)} | ` +
    `${String(sample || "").slice(0, 16).padEnd(16)}`
  );
}

function stopAll() { for (const w of workers) w.terminate(); }

for (let i = 0; i < THREADS; i++) {
  const w = new Worker(path.join(__dirname, "crack.worker.js"), {
    workerData: { targetHash, index: i, count: THREADS, listSlice: listSlices[i], topList, maxMs }
  });
  w.on("message", (d) => {
    if (finished) return;
    perTries[i] = d.tries;
    if (d.type === "progress") {
      render(d.phase, d.sample);
    } else if (d.type === "cracked") {
      finished = true;
      render(d.phase, d.password);
      const secs = (performance.now() - startedAt) / 1000;
      console.log(`\n\n  ✅  FELTÖRVE:  ${d.password}`);
      console.log(`      ${fmt(totalTries())} tipp, ${secs.toFixed(2)} mp, ` +
                  `${THREADS} szál, "${d.phase}" fázis.\n`);
      stopAll();
      process.exit(0);
    } else if (d.type === "exhausted" || d.type === "timeout") {
      if (d.type === "timeout") anyTimeout = true;
      done++;
      if (done >= THREADS) {
        finished = true;
        const secs = (performance.now() - startedAt) / 1000;
        if (anyTimeout) {
          console.log(`\n\n  ⏱️  Feladva az ${maxMinutes} perces időkorlát után. ` +
                      `${fmt(totalTries())} tipp, ${secs.toFixed(1)} mp.`);
          console.log(`      Ennyi idő alatt ez a gép (CPU) nem találta meg — ` +
                      `egy GPU-s eszköz tovább jutna.\n`);
        } else {
          console.log(`\n\n  🛡️  Nem sikerült feltörni. ${fmt(totalTries())} tipp, ` +
                      `${secs.toFixed(1)} mp. Ez egy jó jelszó.\n`);
        }
        stopAll();
        process.exit(0);
      }
    }
  });
  w.on("error", (e) => { console.error("\nWorker hiba:", e); });
  workers.push(w);
}
