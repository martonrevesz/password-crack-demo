// Downloads a bigger, real password list for the command-line cracker, filters
// out profanity/NSFW entries and non-ASCII, and saves it to wordlists/.
//
//   npm run get-wordlist
//   node crack.js <jelszó> --list wordlists/top1M.txt
//
// Source: SecLists (https://github.com/danielmiessler/SecLists), MIT licensed.
// This is a list of COMMON PASSWORDS only -- no usernames, emails or any other
// personal data -- the standard corpus used for security education & defense.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Choose the size:  npm run get-wordlist        (1 millió, alap)
//                   npm run get-wordlist -- 10m (10 millió, "komolyabb")
const BASE = "https://raw.githubusercontent.com/danielmiessler/SecLists/master/Passwords/Common-Credentials";
const SIZES = {
  "1m":  { url: `${BASE}/Pwdb_top-1000000.txt`,  out: "top1M.txt" },
  "10m": { url: `${BASE}/Pwdb_top-10000000.txt`, out: "top10M.txt" }
};
const key = (process.argv[2] || "1m").toLowerCase();
const pick = SIZES[key] || SIZES["1m"];
const URL = pick.url;
const OUT = join(ROOT, "wordlists", pick.out);

const bad = [
  "fuck","fuk","fck","shit","cunt","pussy","bitch","whore","slut","blowjob",
  "nigger","nigga","faggot","fagget","rape","penis","vagina","porn","pr0n",
  "xxx","boob","b00b","titties","titty","horny","orgasm","masturb","dildo",
  "hentai","anal","cumshot","jizz","wank","asshole","motherfuck","dick",
  "cock","sexy","sex","nude","naked","erotic","boner","whank"
];

console.log(`Letöltés: ${URL}`);
const res = await fetch(URL);
if (!res.ok) {
  console.error(`Nem sikerült letölteni (HTTP ${res.status}).`);
  process.exit(1);
}
const text = await res.text();
const lines = text.split(/\r?\n/);

const out = [];
for (const raw of lines) {
  const w = raw.trim();
  if (!w || w.length > 32) continue;
  if (!/^[\x21-\x7e]+$/.test(w)) continue;      // printable ASCII, no spaces
  const lw = w.toLowerCase();
  if (bad.some((b) => lw.includes(b))) continue; // drop profanity/NSFW
  out.push(w);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out.join("\n") + "\n");
console.log(`Kész: ${OUT}`);
console.log(`${lines.length.toLocaleString("hu-HU")} sorból ${out.length.toLocaleString("hu-HU")} maradt (szűrés után).`);
console.log(`\nHasználat:\n  node crack.js <jelszó> --list wordlists/${pick.out}`);
