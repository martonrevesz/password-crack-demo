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
import { Worker } from "node:worker_threads";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

let targetHash;
let shown; // what we print as the target
if (args[0] === "--hash" && args[1]) {
  targetHash = args[1].toLowerCase();
  shown = "(megadott hash)";
} else if (args.length && !args[0].startsWith("--")) {
  const pw = args.join(" ");
  targetHash = createHash("sha256").update(pw).digest("hex");
  shown = `"${pw}"`;
} else {
  console.log("Használat:");
  console.log("  node crack.js <jelszó>");
  console.log("  node crack.js --hash <sha256-hex>");
  process.exit(1);
}

const listPath = path.join(__dirname, "public", "common-passwords.txt");
const THREADS = Math.max(1, os.cpus().length);
const fmt = (n) => n.toLocaleString("hu-HU");

console.log("\n🔓  Jelszófeltörő — parancssori, natív (Node.js)\n");
console.log(`    Cél jelszó : ${shown}`);
console.log(`    Cél hash   : ${targetHash}`);
console.log(`    Szálak     : ${THREADS} (a géped összes magja)\n`);

const startedAt = performance.now();
const perTries = new Array(THREADS).fill(0);
const workers = [];
let finished = false;
let exhausted = 0;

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
    workerData: { targetHash, index: i, count: THREADS, listPath }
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
    } else if (d.type === "exhausted") {
      exhausted++;
      if (exhausted >= THREADS) {
        finished = true;
        const secs = (performance.now() - startedAt) / 1000;
        console.log(`\n\n  🛡️  Nem sikerült feltörni. ${fmt(totalTries())} tipp, ` +
                    `${secs.toFixed(1)} mp. Ez egy jó jelszó.\n`);
        stopAll();
        process.exit(0);
      }
    }
  });
  w.on("error", (e) => { console.error("\nWorker hiba:", e); });
  workers.push(w);
}
