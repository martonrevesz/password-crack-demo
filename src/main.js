import { sha256 } from "js-sha256";
import zxcvbn from "zxcvbn";
import "./style.css";

const $ = (id) => document.getElementById(id);
const pw = $("pw");

// Hány párhuzamos szálat indítsunk: annyit, ahány magja van a gépnek.
const THREADS = Math.max(1, Math.min(navigator.hardwareConcurrency || 4, 16));

let workers = [];
let perTries = [];
let startedAt = 0;
let finished = false;
let exhaustedCount = 0;

$("lock").addEventListener("click", start);
pw.addEventListener("keydown", (e) => { if (e.key === "Enter") start(); });

function stopWorkers() {
  for (const w of workers) { try { w.terminate(); } catch {} }
  workers = [];
}

function start() {
  const value = pw.value;
  if (!value) { pw.focus(); return; }

  // Állítsuk le az előző támadást.
  stopWorkers();

  // 1. A hash, amit a "weboldal" tárol.
  const hash = sha256(value);
  $("hash").textContent = hash;
  $("stored").classList.remove("hidden");

  // Erősségbecslés (a zxcvbn könyvtárral, amit a jelszómérők is használnak).
  const z = zxcvbn(value);
  const labels = ["nagyon gyenge", "gyenge", "elfogadható", "jó", "erős"];
  const colors = ["#e5484d", "#e5484d", "#f5a623", "#30a46c", "#30a46c"];
  const s = $("strength");
  s.classList.remove("hidden");
  const secs = z.crack_times_seconds.offline_fast_hashing_1e10_per_second;
  s.innerHTML =
    `Erősség: <b style="color:${colors[z.score]}">${labels[z.score]}</b>` +
    ` &middot; egy gyors támadónak kb. <b>${huTime(secs)}</b> kellene`;

  // 2 + 3. Nullázzuk a támadó panelt, és indítsuk a szálakat.
  $("attack").classList.remove("hidden");
  $("result").classList.add("hidden");
  $("feed").innerHTML = "";
  $("tries").textContent = "0";
  $("rate").textContent = "0";
  $("elapsed").textContent = "0.0 mp";
  $("phase").textContent = "indul…";
  $("threads").textContent =
    `${THREADS} párhuzamos szálon tippel egyszerre (a géped ${THREADS} ` +
    `processzormagját használva). Mindegyik szál a tippek más részét kódolja, ` +
    `így együtt kb. ${THREADS}-szor gyorsabbak.`;

  // Indítsunk THREADS darab workert; a hash-elést elosztják egymás között.
  finished = false;
  exhaustedCount = 0;
  perTries = new Array(THREADS).fill(0);
  startedAt = performance.now();
  for (let i = 0; i < THREADS; i++) {
    const w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    w.onmessage = (e) => onWorkerMessage(i, e.data);
    w.postMessage({ type: "start", hash, index: i, count: THREADS });
    workers.push(w);
  }

  $("attack").scrollIntoView({ behavior: "smooth", block: "start" });
}

const fmt = (n) => n.toLocaleString("hu-HU");
const elapsedSec = () => (performance.now() - startedAt) / 1000;
const totalTries = () => perTries.reduce((a, b) => a + b, 0);

function refreshStats() {
  const secs = elapsedSec();
  const total = totalTries();
  $("tries").textContent = fmt(total);
  $("rate").textContent = fmt(Math.round(total / Math.max(secs, 0.001)));
  $("elapsed").textContent = secs.toFixed(1) + " mp";
}

// Másodpercek -> emberi, magyar időtartam.
function huTime(s) {
  if (s < 1) return "egy másodpercnél kevesebb";
  if (s < 60) return `${Math.round(s)} másodperc`;
  if (s < 3600) return `${Math.round(s / 60)} perc`;
  if (s < 86400) return `${Math.round(s / 3600)} óra`;
  if (s < 2592000) return `${Math.round(s / 86400)} nap`;
  if (s < 31536000) return `${Math.round(s / 2592000)} hónap`;
  const years = s / 31536000;
  if (years < 1000) return `${Math.round(years)} év`;
  if (years < 1e6) return `${Math.round(years / 1000)} ezer év`;
  if (years < 1e9) return `${Math.round(years / 1e6)} millió év`;
  return "évmilliárdok";
}

function onWorkerMessage(i, d) {
  if (finished) return;
  perTries[i] = d.tries;

  if (d.type === "progress") {
    refreshStats();
    $("phase").textContent = d.phase;
    if (i === 0) pushFeed(d.sample); // egy szál mintája elég a kijelzőhöz
  } else if (d.type === "cracked") {
    finished = true;
    stopWorkers();
    refreshStats();
    $("phase").textContent = "FELTÖRVE";
    $("elapsed").textContent = elapsedSec().toFixed(2) + " mp";
    showCracked(d);
  } else if (d.type === "exhausted") {
    exhaustedCount++;
    // Csak akkor adtuk fel, ha MINDEN szál végigért.
    if (exhaustedCount >= THREADS) {
      finished = true;
      stopWorkers();
      refreshStats();
      $("phase").textContent = "feladta";
      showExhausted({ tries: totalTries(), seconds: elapsedSec() });
    }
  }
}

let lastFeedKey = "";
function pushFeed(sample) {
  if (!sample || !sample.length) return;
  const key = sample[sample.length - 1];
  if (key === lastFeedKey) return;
  lastFeedKey = key;
  const feed = $("feed");
  for (const g of sample) {
    const line = document.createElement("div");
    line.className = "guess";
    line.textContent = g;
    feed.appendChild(line);
  }
  while (feed.childNodes.length > 40) feed.removeChild(feed.firstChild);
  feed.scrollTop = feed.scrollHeight;
}

function showCracked(d) {
  const secs = elapsedSec();
  const total = totalTries();
  const r = $("result");
  r.className = "result cracked";
  r.innerHTML =
    `<div class="big">🔓 Jelszó feltörve</div>` +
    `<div class="pw">${escapeHtml(d.password)}</div>` +
    `<div class="meta"><b>${fmt(total)}</b> tipp után ` +
    `<b>${secs.toFixed(2)} másodperc</b> alatt megvan ` +
    `(~${fmt(Math.round(total / Math.max(secs, 0.001)))} tipp/mp, ` +
    `${THREADS} szálon), a <b>${d.phase}</b> szakaszban.</div>` +
    `<div class="lesson">Ennyire keveset véd egy gyenge jelszó.</div>`;
}

function showExhausted(d) {
  const r = $("result");
  r.className = "result safe";
  r.innerHTML =
    `<div class="big">🛡️ Nem sikerült feltörni</div>` +
    `<div class="meta">A támadó <b>${fmt(d.tries)}</b> tippet próbált ` +
    `${d.seconds.toFixed(1)} mp alatt, ${THREADS} párhuzamos szálon, és feladta. ` +
    `Ez a jelszó nincs a gyakori listákon, és túl hosszú a gyors ` +
    `próbálgatáshoz &mdash; pontosan így néz ki egy jó jelszó.</div>`;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
