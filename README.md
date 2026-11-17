# Jelszófeltörő demó (osztályterembe)

Egy pici weboldal, ami megmutatja a diákoknak, **hogyan törik fel egy gyenge
jelszót** &mdash; élőben, ahogy a tippek pörögnek a képernyőn. Minden a saját
gépeden, a böngészőben fut &mdash; egyetlen jelszó sem hagyja el a gépet, és
internet sem kell hozzá.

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
```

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
