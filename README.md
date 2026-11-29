# Jelszófeltörő demó (osztályterembe)

**🔗 Élő demó: <https://martonrevesz.github.io/password-crack-demo/>**

Egy pici weboldal, ami megmutatja a diákoknak, **hogyan törik fel egy gyenge
jelszót** &mdash; élőben, ahogy a tippek pörögnek a képernyőn. Minden a
böngésződben fut &mdash; a beírt jelszó nem megy sehová, nem küldi el szervernek.

> Online csak ez a böngészős demó érhető el. A gyorsabb parancssori (`crack.js`)
> és a GPU-s (hashcat) változat lokális eszköz — azt a saját gépeden futtatod.

## Indítás

```bash
npm install      # egyszer
npm run dev
```

Utána nyisd meg a kiírt címet (http://localhost:5180/). Írj be egy jelszót,
kattints a **Lezárom** gombra, és nézd.

> Ha az 5180-as port foglalt, írd át a `vite.config.js` fájlban.

## Parancssori (gyorsabb) változat

Ugyanaz a támadás, de külön Node programként, a terminálban — natív SHA-256-tal
és az összes magon:

```bash
node crack.js jancsi12
node crack.js "lili03"
node crack.js --hash 61928b947a21cb5d0d8996cb23585475869157cc71bea62b8a3f9d13b1153cf2
node crack.js "nehez-jelszo" --max-minutes 5
```

A parancssori változat **nem adja fel fél perc alatt**: a mélyebb fázisokkal
(5 karakteres próbálgatás, 5 betűs maszk) tovább próbálkozik, és csak a megadott
időkorlát után (alap: **5 perc**) mondja, hogy feladta. Az időt a `--max-minutes`
állítja (pl. `--max-minutes 1` vagy `--max-minutes 0.5`). A gyenge jelszavak
továbbra is azonnal elesnek — a korlát csak a makacs eseteknél számít.

A parancssori változatban van egy extra **„lista + évszám"** fázis is
(*dictionary + rules*): a betöltött lista **legfelső ~50 000** (leggyakoribb)
szavához évszámot/számot ragaszt, így a `liverpool2023`-féle „gyakori szó +
évszám" jelszavakat is elkapja. (A teljes listára ezt nem tesszük rá, mert az
milliárdnyi tipp lenne; a top-N viszont gyors.)

Mennyivel gyorsabb? Egy tesztgépen (32 szál):

| Hol fut | Sebesség | `zazi2023` |
|---|---|---|
| Böngésző | ~0,8 millió tipp/mp | ~41 mp |
| `node crack.js` | ~2 millió tipp/mp | ~17 mp |

Tehát a külön program itt **~2–2,5×** gyorsabb — nem a sokszoros, amit elsőre
várnál, mert a szűk keresztmetszet nem is a hashelés, hanem a tippek
*legyártása* (ezt mindkét változat JS-ben csinálja). A **nagy** ugrás a
videokártyás eszközöké (pl. **hashcat**): azok **milliárdos** nagyságrendben
tippelnek másodpercenként — ott a `zazi2023` a másodperc törtrésze alatt
elesne. Ezt jó szemléltetni a diákoknak, de ehhez már dedikált eszköz kell.

### Nagyobb lista bekötése

A parancssori változat bírja a nagyobb listát is (a böngészős nem — ott a méret
és a memória korlátoz). Letöltesz egy ~1 milliós, valódi (SecLists, MIT) listát,
majd a `--list` kapcsolóval ráküldöd:

```bash
npm run get-wordlist                                   # 1 millió  -> wordlists/top1M.txt
node crack.js "valami-jelszo" --list wordlists/top1M.txt

npm run get-wordlist -- 10m                             # 10 millió -> wordlists/top10M.txt
node crack.js "valami-jelszo" --list wordlists/top10M.txt
```

A `get-wordlist` is **kiszűri** a trágár/NSFW szavakat, és csak a `wordlists/`
mappába tölt (ez nincs verziókövetve). A `--list`-tel bármilyen saját listát
(pl. a `rockyou.txt`) is megadhatsz. A nagy listát a főprogram **egyszer**
olvassa be, és szeletekre osztja a szálak között, hogy ne egyen fel túl sok
memóriát.

> A 10 milliós lista (~90 MB) már pár **GB** memóriát is elhasznál betöltéskor
> (szálanként egy szelet). Egy mai gépen rendben fut (teszten a 10M-ben mélyen
> lévő jelszó is ~4–5 mp alatt megvolt), de egy gyenge/kevés RAM-os gépen inkább
> maradj az 1 milliósnál.

> Ha a `npm run get-wordlist` hálózati hibát ad, töltsd le kézzel a script
> tetején lévő címről, tedd a `wordlists/` mappába, és add meg a `--list`-tel.

## GPU-s változat (hashcat) — a csúcsfokozat

A böngészős és a `node crack.js` is **CPU-n** fut. A **videokártya (GPU)** viszont
a SHA-256-ot *ezrével párhuzamosan* számolja — ezt a [hashcat](https://hashcat.net/hashcat/)
nevű ingyenes, nyílt forrású eszköz tudja kihasználni.

Ezen a gépen mérve (NVIDIA RTX 5070 Laptop GPU, OpenCL):

| Eszköz | SHA-256 sebesség | `harta6326` (5 betű + 4 szám) |
|---|---|---|
| `node crack.js` (CPU, 32 szál) | ~2 millió/mp | ~16 óra |
| **hashcat (RTX 5070)** | **~3,3–4,4 milliárd/mp** | **~34 másodperc** |

Tehát a GPU itt **~2000× gyorsabb** a CPU-nál. A `harta6326`-ot, amit a CPU-demó
feladott, a GPU fél percen belül megtalálta.

### Beállítás

1. Töltsd le a hashcatet a <https://hashcat.net/hashcat/> oldalról, és csomagold
   ki a `tools\hashcat-8.0.0\` mappába (a `tools/` nincs verziókövetve).
2. Használd a kényelmi szkriptet (Windows PowerShell):

```powershell
.\gpu-crack.ps1 "harta6326"                              # maszk: 5 kisbetű + 4 szám
.\gpu-crack.ps1 "jelszo" -Wordlist "wordlists\top10M.txt" # szótáras GPU-futás
.\gpu-crack.ps1 "jelszo" -Mask "?l?l?l?l?l?l?d?d"         # saját maszk
```

A hashcat SHA-256 módja a `-m 1400`; a `-a 3` maszk-, a `-a 0` szótáras támadás.
A wrapper a `-O` (optimalizált kernel) kapcsolót is használja — ez gyorsabb
(nálunk ~3,3 → ~4,4 milliárd/mp), cserébe ~55 karakterre korlátozza a jelszót
(a demóhoz bőven elég).

**A hashcat sok figyelmeztetést ír ki — ezek nem hibák:**
- *„Failed to initialize … libamdhip64.so / AMD HIP"* → lényegtelen, AMD diszkrét
  kártyát keres, nincs ilyen. Zaj.
- *„CUDA SDK Toolkit not installed → Falling back to OpenCL"* → a GPU fut, csak
  OpenCL-en, nem a CUDA úton. A teljes sebességhez az [NVIDIA CUDA
  Toolkit](https://developer.nvidia.com/cuda-downloads) telepíthető (opcionális);
  OpenCL-en is milliárdos a sebesség.
- Amíg a log alján megjelenik a `…:jelszó` sor és a `Status: Cracked`, minden
  rendben — megtörte.

> **Tanulság a diákoknak:** épp ezért használnak a weboldalak **lassú** hasht
> (bcrypt), ami *szándékosan* költségessé tesz minden egyes tippet — így még egy
> GPU is csak pár ezret tud másodpercenként, nem milliárdot.

## Mit mondj az osztály előtt

1. **A weboldal sosem a jelszavadat tárolja.** Egy *hasht* tárol &mdash; egy
   összekevert ujjlenyomatot. Mutasd meg a hosszú karaktersort a 2. lépésben.
   "Ennyit lop el egy hacker. Ebből nem lehet visszafejteni a jelszót."
2. **Akkor hogyan törnek be? Tippelnek.** A támadó több millió valószínű jelszót
   kódol le (hashel), és mindegyiket összeveti az ellopott ujjlenyomattal.
3. **Nézzétek, ahogy egy gyenge jelszó elbukik.** Próbáld ki: `jancsi12`,
   `password`, `12345678`, egy keresztnév + születési év. Másodpercek alatt megvan
   &mdash; mert *kitalálható* volt, nem mert ügyesen feltörték az oldalt.
4. **A trükkös középmezőny.** Egy `zazi2023` elsőre erősnek tűnik, de pár
   másodperc–perc alatt elesik a **maszk** fázisban (rövid tő + évszám). Jó
   alkalom elmondani: a „véletlenszerű kinézet" nem elég, a *minta* a baj.
5. **Most egy igazán jót.** Próbálj valami hosszút és szokatlant, pl.
   `kék-traktor-97-alma` vagy egy véletlenszerű `xQ7#mvz2La`. A támadó végigmegy
   az összes listán, a próbálgatáson és a maszkokon, majd **feladja** (ez a
   bővebb támadás miatt már ~fél–egy perc, nem pár másodperc). Ugyanaz a támadás,
   de ez a jelszó nem kitalálható.

Tanulság a diákoknak: **a hossz + a kiszámíthatatlanság mindent ver.** Egy hosszú,
hétköznapi szavakból álló jelmondat egyszerre erős és könnyen megjegyezhető.

## A koncepció, amit tanítasz (egy bekezdés neked)

A feltörés nem valami varázslatos visszafejtés. Ennyi: `tipp → hash → összevetés`,
nagyon gyorsan ismételve, a legvalószínűbb jelszavakkal kezdve. A demó ugyanabban
a sorrendben próbálkozik, mint egy valódi támadó:

1. **Szivárgott lista** &mdash; egy valódi, ~99 000 elemű kiszivárgott
   jelszólista (a [SecLists](https://github.com/danielmiessler/SecLists)-ből).
   Szinte minden tényleg gyakori jelszó benne van, úgyhogy ezek azonnal elesnek.
2. **Szótár** &mdash; egy kisebb, magyaros extra lista (nevek, becenevek, szavak).
3. **Szó + szám** &mdash; ezek a szavak emberi csavarokkal (nagy kezdőbetű,
   "leet" írás, pl. `a→4`, a végére ragasztott szám vagy évszám). Ez elkapja a
   rengeteg "egy szó meg még valami" típusú jelszót, amit az emberek választanak.
4. **Próbálgatás (brute force)** &mdash; a betűk és számok minden kombinációja.
   Nagyon rövid jelszónál működik, de néhány kiszámíthatatlan karakterrel már
   reménytelen. Épp ez a robbanás az oka, hogy a hossz számít.
5. **Maszk (tő + évszám)** &mdash; egy rövid kisbetűs tő + egy évszám/szám
   (pl. `zazi2023`). A tő véletlenszerűnek *néz ki*, de a szerkezet
   kiszámítható, így a támadónak csak a pár betűs tövet kell végigpróbálnia.
   Fontos tanulság: a „véletlenszerű kinézet" önmagában nem erő &mdash; a
   kiszámítható *minta* a gyengeség.

## Párhuzamosság (több szál)

A demó a géped minden processzormagján egyszerre tippel: annyi háttérszálat
(Web Worker) indít, ahány magod van, és elosztja köztük a munkát (mindegyik szál
a tippek más részét hasheli). Ezért gyorsabb, és ez jó tanítási pont is: a valódi
támadók sok gépet és főleg **videokártyákat (GPU-kat)** használnak, amik
másodpercenként **milliárdnyi** tippet is lekódolnak. A lényeg a diákoknak: a
tippelést szinte tetszőlegesen fel lehet gyorsítani — egy *jó* jelszó attól még
túlél, mert a lehetőségek száma sokkal gyorsabban nő, mint a támadó sebessége.

> A demóban a gyorsulás nem pontosan N-szeres (a szálak a tippeket külön
> legyártják, csak a hashelést osztják el), de érezhetően gyorsabb, és a koncepció
> így is tisztán látszik.

## Őszinte megjegyzések (hogy egy éles eszű diák se lepjen meg)

- Ez a demó **SHA-256**-ot használ, ami egy *gyors* hash &mdash; pont ezért ilyen
  gyors itt a tippelés. A valódi oldalaknak **lassú** hasht, pl. **bcrypt**-et
  kellene használniuk, ami minden egyes tippet a másodperc törtrészéig lassít a
  mikromásodperc helyett &mdash; ez önmagában "1 másodperc alatt feltörve"-ből
  "évek alatt"-ot csinál. A lábléc utal erre.
- A fő szólista ~99 000 valódi jelszó (`public/common-passwords.txt`), de a
  valódi támadók **több száz milliós** listákkal dolgoznak, szóval a valóság a
  gyenge jelszavaknál *rosszabb*, mint amit a demó mutat, nem jobb. A listát
  kiszűrtem a trágár/NSFW szavaktól (mert a tippek élőben pörögnek a táblán);
  ha nagyobb/más listát akarsz, cseréld ki ezt a fájlt (egy jelszó soronként).
- A **maszk** fázis (4 betűs tő) a demóban ~40 másodpercig is eltarthat, mert
  CPU-n fut. Egy valódi GPU-s törő ezt a másodperc törtrésze alatt megcsinálná
  &mdash; tehát a `zazi2023`-féle jelszó a valóságban *sokkal* gyorsabban esne el.
- A "jó" jelszó itt csak annyit jelent, hogy a támadás kifogy a stratégiákból.
  Ez tanítási jelzés, nem biztonsági garancia.

## Felhasznált csomagok (semmi saját kriptó)

- [`js-sha256`](https://www.npmjs.com/package/js-sha256) &mdash; a hashelés.
- [`zxcvbn`](https://www.npmjs.com/package/zxcvbn) &mdash; a Dropbox
  erősségbecslője, ebből jön az "erősség / feltöréshez szükséges idő" sor.
- [`vite`](https://vitejs.dev/) &mdash; fejlesztői szerver / bundler.

## Fájlok

- `index.html` &mdash; az oldal és a tanítószöveg.
- `src/main.js` &mdash; összeköti az oldalt: hasheli a jelszót, indítja a támadót,
  mutatja az eredményt.
- `src/worker.js` &mdash; a "támadó"; háttérszálon fut. A `tipp → hash →
  összevetés` ciklus itt él.
- `src/wordlist.js` &mdash; a kisebb magyaros névlista (a nagy lista a
  `public/common-passwords.txt`).
- `crack.js` + `crack.worker.js` &mdash; a parancssori (natív, gyorsabb)
  változat Node.js-re.
- `scripts/get-wordlist.mjs` &mdash; letölti + szűri a nagyobb listát.

## Források, licencek, biztonság

Gyors összefoglaló, hogy tiszta legyen a kép (tanárként jó, ha tudod):

- **Csomagok:** `js-sha256`, `zxcvbn`, `vite` &mdash; mind **MIT** licenc, bevett,
  nyílt forrású csomagok. Semmi saját/kézzel írt kriptográfia. `npm audit`: egyetlen
  ismert figyelmeztetés a `vite`/`esbuild` **fejlesztői szerveréhez** tartozik
  (egy rosszindulatú weboldal elérhetné a futó dev-szervert). Ez csak a `npm run
  dev` alatt számít, a kész/kiosztott demóra és a diákokra nincs hatással; helyi,
  órai használatra rendben. Teljesen megszüntetni csak a Vite 6-ra lépés tudná
  (nagyobb verzióugrás) &mdash; ezt szándékosan nem erőltettem.
- **Jelszólista:** a [SecLists](https://github.com/danielmiessler/SecLists)-ből
  (**MIT** licenc). Ez **csak gyakori jelszavakat** tartalmaz &mdash; se
  felhasználónév, se e-mail, se más személyes adat &mdash; ez a biztonsági oktatás
  és védekezés bevett, legális alapanyaga. A benne lévő trágár/NSFW szavakat
  kiszűrtem (mert a tippek élőben kivetülhetnek a táblára).
- **Mit csinál a program:** csak azt a jelszót töri, amit **te magad** beírsz
  (vagy a megadott hasht). Nincs célzott támadás, nincs hálózati adatküldés,
  minden a saját gépeden, offline fut. Ez védekező/oktató célú használat.
- **Adatvédelem:** a böngészős demóból semmi nem hagyja el a gépet; a parancssori
  változat is teljesen helyi.

> Röviden: a demó oktatási célú, a forrásai legálisak és nyílt licencűek, és nem
> csinál semmi illegálisat. A valódi jelszófeltörő eszközök (hashcat stb.)
> ugyanígy legálisak &mdash; a felelősség a *felhasználáson* múlik: csak saját
> vagy engedéllyel vizsgált rendszeren szabad használni őket.
