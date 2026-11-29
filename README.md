# Jelszófeltörő demó (parancssori + GPU)

Egy kis oktatási eszköz, ami megmutatja a diákoknak, **hogyan törik fel egy
gyenge jelszót** — a terminálban élőben pörögnek a tippek, amíg meg nem találja.
Két fokozata van: egy **parancssori** (CPU-s) és egy **GPU-s** (hashcat) változat.

Minden a saját gépeden, offline fut. A program csak azt a jelszót töri, amit
**te magad** adsz meg — se célzott támadás, se hálózati adatküldés.

> Nincs npm-függősége: a parancssori rész kizárólag a Node.js beépített moduljait
> használja (natív SHA-256 + `worker_threads`).

## Mire van szükség

- **Parancssori rész:** [Node.js](https://nodejs.org/) 18+ (más semmi).
- **GPU-s rész:** Windows, NVIDIA GPU, [hashcat](https://hashcat.net/hashcat/)
  (külön letöltve) és egy kicsomagoló a `.7z`-hez (pl. 7-Zip).

---

## Parancssori változat

Ugyanaz a támadás natívan, a terminálban — natív SHA-256-tal és az összes magon:

```bash
node crack.js jancsi12
node crack.js "lili03"
node crack.js --hash 61928b947a21cb5d0d8996cb23585475869157cc71bea62b8a3f9d13b1153cf2
node crack.js "nehez-jelszo" --max-minutes 5
```

A tippek egy soron, élőben frissülnek (tippek száma, sebesség, aktuális fázis),
a végén kiírja a feltört jelszót — vagy hogy feladta.

### Időkorlát

**Nem adja fel fél perc alatt:** a mélyebb fázisokkal (5 karakteres próbálgatás,
5 betűs maszk) tovább próbálkozik, és csak a megadott idő után (alap: **5 perc**)
mondja, hogy feladta. Az időt a `--max-minutes` állítja (pl. `--max-minutes 1`
vagy `--max-minutes 0.5`). A gyenge jelszavak továbbra is azonnal elesnek — a
korlát csak a makacs eseteknél számít.

### Nagyobb lista bekötése

Alapból egy ~99 000 elemű listát használ (`data/common-passwords.txt`). Ennél
nagyobbat is bír — letöltesz egy valódi (SecLists, MIT) listát, és a `--list`
kapcsolóval ráküldöd:

```bash
npm run get-wordlist                                      # 1 millió  -> wordlists/top1M.txt
node crack.js "valami-jelszo" --list wordlists/top1M.txt

npm run get-wordlist -- 10m                               # 10 millió -> wordlists/top10M.txt
node crack.js "valami-jelszo" --list wordlists/top10M.txt
```

A `get-wordlist` **kiszűri** a trágár/NSFW szavakat, és csak a `wordlists/`
mappába tölt (ez nincs verziókövetve). A `--list`-tel bármilyen saját listát
(pl. a `rockyou.txt`) is megadhatsz. A nagy listát a főprogram **egyszer** olvassa
be, és szeletekre osztja a szálak között, hogy ne egyen fel túl sok memóriát.

> A 10 milliós lista (~90 MB) pár **GB** memóriát is elhasznál betöltéskor. Egy
> mai gépen rendben fut (teszten a 10M-ben mélyen lévő jelszó is ~4–5 mp alatt
> megvolt), de kevés RAM-nál inkább maradj az 1 milliósnál.
>
> Ha a `npm run get-wordlist` hálózati hibát ad, töltsd le kézzel a script
> tetején lévő címről, tedd a `wordlists/` mappába, és add meg a `--list`-tel.

---

## GPU-s változat (hashcat) — a csúcsfokozat

A `node crack.js` a **CPU-n** fut. A **videokártya (GPU)** viszont a SHA-256-ot
*ezrével párhuzamosan* számolja — ezt a [hashcat](https://hashcat.net/hashcat/)
nevű ingyenes, nyílt forrású eszköz tudja kihasználni.

Egy tesztgépen mérve (NVIDIA RTX 5070 Laptop GPU, OpenCL):

| Eszköz | SHA-256 sebesség | `harta6326` (5 betű + 4 szám) |
|---|---|---|
| `node crack.js` (CPU, 32 szál) | ~2 millió/mp | ~16 óra |
| **hashcat (RTX 5070)** | **~3,3–4,4 milliárd/mp** | **~34 másodperc** |

Tehát a GPU itt **~2000× gyorsabb** a CPU-nál. A `harta6326`-ot, amit a CPU
feladott, a GPU fél percen belül megtalálta.

### Beállítás

1. Töltsd le a hashcatet a <https://hashcat.net/hashcat/> oldalról, és csomagold
   ki a `tools\hashcat-8.0.0\` mappába (a `tools/` nincs verziókövetve).
2. Használd a kényelmi szkriptet (Windows PowerShell):

```powershell
.\gpu-crack.ps1 "harta6326"                               # maszk: 5 kisbetű + 4 szám
.\gpu-crack.ps1 "jelszo" -Wordlist "wordlists\top10M.txt" # szótáras GPU-futás
.\gpu-crack.ps1 "jelszo" -Mask "?l?l?l?l?l?l?d?d"          # saját maszk
```

A hashcat SHA-256 módja a `-m 1400`; a `-a 3` maszk-, a `-a 0` szótáras támadás.
A wrapper a `-O` (optimalizált kernel) kapcsolót is használja — ez gyorsabb,
cserébe ~55 karakterre korlátozza a jelszót (a demóhoz bőven elég).

**A hashcat sok figyelmeztetést ír ki — ezek nem hibák:**
- *„Failed to initialize … libamdhip64.so / AMD HIP"* → lényegtelen, AMD diszkrét
  kártyát keres, nincs ilyen. Zaj.
- *„CUDA SDK Toolkit not installed → Falling back to OpenCL"* → a GPU fut, csak
  OpenCL-en, nem a (gyorsabb) CUDA úton. A teljes sebességhez az [NVIDIA CUDA
  Toolkit](https://developer.nvidia.com/cuda-downloads) telepíthető (opcionális);
  OpenCL-en is milliárdos a sebesség.
- Amíg a log alján megjelenik a `…:jelszó` sor és a `Status: Cracked`, minden
  rendben — megtörte.

> **Tanulság a diákoknak:** épp ezért használnak a weboldalak **lassú** hasht
> (bcrypt), ami *szándékosan* költségessé tesz minden egyes tippet — így még egy
> GPU is csak pár ezret tud másodpercenként, nem milliárdot.

---

## A koncepció, amit tanítasz

A feltörés nem valami varázslatos visszafejtés. Ennyi: `tipp → hash → összevetés`,
nagyon gyorsan ismételve, a legvalószínűbb jelszavakkal kezdve. A program ugyanabban
a sorrendben próbálkozik, mint egy valódi támadó:

1. **Szivárgott lista** — egy valódi, ~99 000 elemű kiszivárgott jelszólista (a
   [SecLists](https://github.com/danielmiessler/SecLists)-ből). Szinte minden
   tényleg gyakori jelszó benne van, úgyhogy ezek azonnal elesnek.
2. **Szótár** — egy kisebb, magyaros extra lista (nevek, becenevek, szavak).
3. **Szó + szám** — a szótári szavak emberi csavarokkal (nagy kezdőbetű, „leet"
   írás pl. `a→4`, a végére ragasztott szám/évszám). Ez kapja el a rengeteg
   „egy szó meg még valami" jelszót (pl. `jancsi12`, `lili03`).
4. **Lista + évszám** (*dictionary + rules*) — a betöltött lista **legfelső
   ~50 000** szavához ragaszt évszámot/számot, így a `liverpool2023`-féle „gyakori
   szó + évszám" is elesik. (A teljes listára ezt nem tesszük rá — az milliárdnyi
   tipp lenne —, de a top-N gyors.)
5. **Próbálgatás (brute force)** — a betűk és számok minden kombinációja (5
   karakterig). Rövid jelszónál működik, de néhány kiszámíthatatlan karakterrel
   már reménytelen. Épp ez a robbanás az oka, hogy a hossz számít.
6. **Maszk (tő + évszám)** — egy rövid kisbetűs tő + egy évszám/szám (pl.
   `zazi2023`). A tő véletlenszerűnek *néz ki*, de a szerkezet kiszámítható, így a
   támadónak csak a pár betűs tövet kell végigpróbálnia.

### Párhuzamosság (több szál)

A program a géped minden processzormagján egyszerre tippel: annyi háttérszálat
(`worker_threads`) indít, ahány magod van, és elosztja köztük a munkát. Ezért
gyorsabb, és jó tanítási pont is: a valódi támadók sok magot és főleg **GPU-kat**
használnak, amik másodpercenként **milliárdnyi** tippet is lekódolnak. A lényeg:
a tippelést szinte tetszőlegesen fel lehet gyorsítani — egy *jó* jelszó attól még
túlél, mert a lehetőségek száma sokkal gyorsabban nő, mint a támadó sebessége.

## Mit mondj az osztály előtt

1. **A weboldal sosem a jelszavadat tárolja.** Egy *hasht* tárol — egy összekevert
   ujjlenyomatot (ezt mutatja a program is: `Cél hash: …`). „Ennyit lop el egy
   hacker. Ebből nem lehet visszafejteni a jelszót."
2. **Akkor hogyan törnek be? Tippelnek.** A támadó több millió valószínű jelszót
   hashel, és mindegyiket összeveti az ellopott ujjlenyomattal.
3. **Nézzétek, ahogy egy gyenge jelszó elbukik.** `node crack.js jancsi12` —
   másodpercek alatt megvan, mert *kitalálható* volt. Próbáljátok ki: `password`,
   `12345678`, egy keresztnév + születési év.
4. **A trükkös középmezőny.** Egy `zazi2023` vagy `liverpool2023` elsőre erősnek
   tűnik, de elesik a „lista + évszám"/maszk fázisban. A „véletlenszerű kinézet"
   nem elég — a *kiszámítható minta* a baj.
5. **A GPU, a nagyágyú.** `.\gpu-crack.ps1 "harta6326"` — amit a CPU ~16 órára
   mondott, a videokártya fél perc alatt megtöri. Így néz ki egy „komoly" támadó.
6. **Mi véd?** Hosszú + kiszámíthatatlan jelszó (pl. 4 random szó), és a weboldal
   oldaláról a **lassú hash (bcrypt)**.

Tanulság: **a hossz + a kiszámíthatatlanság mindent ver.** Egy hosszú, hétköznapi
szavakból álló jelmondat egyszerre erős és könnyen megjegyezhető.

## Őszinte megjegyzések (hogy egy éles eszű diák se lepjen meg)

- A program **SHA-256**-ot használ, ami egy *gyors* hash — pont ezért ilyen gyors
  a tippelés. A valódi oldalaknak **lassú** hasht (pl. **bcrypt**) kellene
  használniuk, ami minden egyes tippet a másodperc törtrészéig lassít a
  mikromásodperc helyett — ez „1 másodperc alatt feltörve"-ből „évek alatt"-ot csinál.
- A fő szólista ~99 000 valódi jelszó, de a valódi támadók **több száz milliós**
  listákkal dolgoznak — a valóság a gyenge jelszavaknál *rosszabb*, mint amit ez
  mutat, nem jobb.
- A CPU-s maszk fázis percekig is eltarthat; a `harta6326`-félét a gyakorlatban
  egy **GPU** töri meg (másodpercek). Vannak jelszavak (pl. 5 random betű + 4 szám),
  amik már a GPU területe — a CPU-demó ezeknél az időkorlátig próbálkozik, majd feladja.
- A „jó" jelszó itt csak annyit jelent, hogy a támadás kifogy a stratégiákból /
  eléri az időkorlátot. Ez tanítási jelzés, nem biztonsági garancia.

## Fájlok

- `crack.js` — a parancssori belépő: hasheli a jelszót, indítja a szálakat,
  mutatja az élő állapotot, kezeli a `--list` / `--max-minutes` kapcsolót.
- `crack.worker.js` — egy szál: a `tipp → hash → összevetés` ciklus és a fázisok.
- `src/wordlist.js` — a kisebb magyaros névlista.
- `data/common-passwords.txt` — az alap ~99k-s (szűrt) lista.
- `scripts/get-wordlist.mjs` — letölti + szűri a nagyobb (1M / 10M) listát.
- `gpu-crack.ps1` — a hashcat GPU-s futtatás kényelmi burkolója.

## Források, licencek, biztonság

- **Függőségek:** nincs npm-csomag — csak a Node.js beépített moduljai. `npm audit`:
  **0 sebezhetőség**. Semmi saját/kézzel írt kriptográfia (a hashelés a Node natív
  `crypto` modulja, a GPU-é a hashcat).
- **hashcat:** ingyenes, nyílt forrású (MIT), hivatalos forrás: hashcat.net. Nincs
  a repóban — külön töltöd le. A valódi jelszófeltörő eszközök legálisak; a
  felelősség a *felhasználáson* múlik: csak saját vagy engedéllyel vizsgált
  rendszeren szabad használni őket.
- **Jelszólista:** a [SecLists](https://github.com/danielmiessler/SecLists)-ből
  (**MIT**). Ez **csak gyakori jelszavakat** tartalmaz — se felhasználónév, se
  e-mail, se más személyes adat —, ez a biztonsági oktatás bevett, legális
  alapanyaga. A trágár/NSFW szavakat kiszűrtem (mert a tippek élőben kivetülhetnek).
- **Adatvédelem:** minden helyben, offline fut; a beírt jelszó nem megy sehová.
  Ez védekező/oktató célú használat.
