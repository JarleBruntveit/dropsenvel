# CLAUDE.md – dropsenvel.no

Nettsiden til **Dropsen Vel**, et frivillig vel i Haugesund (stiftet 4. juni 2024, styreleder Jarle Bruntveit).
Dropsen er en gammel balløkke ved Grenseplassen som velet tar tilbake: åpen petanque hver søndag kl. 13,
turneringer sammen med Idrettslaget Gøy Haugesund, og planer om en aktivitets- og mobilitetspark for unge og voksne.

## Publisering

- Statisk side, GitHub Pages fra `main`, domene i `CNAME` (`www.dropsenvel.no`).
- **All endring går via pull request.** Aldri push direkte til `main`.
- Før PR: kjør `node _verktoy/sjekk.js`. Samme kontroll kjører automatisk på PR-en og må være grønn.

### Godkjenning – samme arbeidsflyt som TLLfluenseren

1. Lag endringen på en egen gren og åpne en PR.
2. Ta **skjermbilder** av det som er endret (mobil 360 px og PC 1440 px, bare de berørte delene)
   og send dem til Jarle i chatten med en **kort forklaring på norsk**: hva er endret, og hvorfor.
3. **Vent på tydelig godkjenning fra Jarle i chatten** («godkjent», «ja, publiser» e.l.).
   Godkjenning gjelder bare den PR-en som ble vist. Ved ønske om endringer: rett, nye skjermbilder, spør igjen.
4. Når det er godkjent og kontrollen er grønn: Claude merger PR-en (squash) via GitHub-API-et og bekrefter
   at siden er publisert. Jarle trenger ikke gjøre noe i GitHub.
- Mapper som starter med `_` (f.eks. `_verktoy`) publiseres ikke av GitHub Pages.

## Filstruktur

```
index.html          forsiden (én side med seksjoner)
eventyrskogen.html  Eventyrskogen: eventyret «Draugen av Dropsen» for barnehager + konseptbilder (KI-merket)
personvern.html     personvernerklæring
resultatavle.html   resultatavle for petanqueturneringer (puljer + sluttspill), lagres bare lokalt på enheten
resultater.html     publiserte turneringsresultater (bygges fra data/resultater.json)
css/style.css       hele designsystemet – ett stilark
js/main.js          mobilmeny + kontaktskjema (siden skal virke uten JS)
js/resultatavle.js  resultatavla · js/resultatliste.js felles visning av resultatlister (avla + byggeskript)
img/                bilder, WebP, 800 og 1600 px bredde
data/aktuelt.json   saker under «Aktuelt» på forsiden
data/resultater.json turneringsresultater til resultater.html
_verktoy/           bygg- og kontrollskript (publiseres ikke)
```

## Vanlige oppgaver

**Ny sak under Aktuelt** (turnering, dugnad, nyhet):
1. Legg saken øverst i `data/aktuelt.json` (dato ÅÅÅÅ-MM-DD, tittel, tekst, valgfri lenke + lenketekst).
2. Kjør `node _verktoy/bygg-aktuelt.js`. Aldri rediger mellom `AKTUELT:START/SLUTT` i index.html for hånd.
3. Bare de `maks` nyeste vises. Fjern gamle saker når de er utløpt.

**Publisere resultater fra en turnering** (Jarle sender resultatfila `resultater-ÅÅÅÅ-MM-DD-navn.json` fra resultatavla, eller en e-post med resultatfila nederst):
1. Lagre fila (fra e-post: JSON-en under «Resultatfil til dropsenvel.no») og kjør `node _verktoy/bygg-resultater.js --legg-til <fil>`.
2. Legg gjerne en sak øverst i `data/aktuelt.json` med lenke til `resultater.html#<id>` (id skrives ut av kommandoen), og kjør `node _verktoy/bygg-aktuelt.js`.
3. Aldri rediger mellom `RESULTATER:START/SLUTT` for hånd. Bare lagnavn, ingen andre personopplysninger.

**Nye bilder** (kilde: Dropbox-mappen «Dropsen Vel/Bilder»):
- Roter etter EXIF, lagre som WebP kvalitet ~72 i 800 px (og 1600 px hvis bildet brukes stort). Maks 700 KB.
- Navngi beskrivende på norsk (`petanque-turnering-800.webp`), ikke dato.
- Alltid `width`, `height`, `loading="lazy"` (unntatt hero) og en konkret alt-tekst på norsk.
- Ikke bruk bilder der personer kan kjennes igjen uten at Jarle har bekreftet at det er greit.

**Ny seksjon eller side:** følg eksisterende mønster (`section.seksjon` + `.wrap`, `stikktittel` + `h2`).
Ny side → legg den i `sitemap.xml`, gi den unik `<title>` og meta description, og lenk fra menyen/bunnen.

## Design (hold det konsekvent)

- Farger: skogsgrønn `--gronn #1d4d34` (primær), smørblomstgul `--gul #f2c230` (aksent), nøytrale gråtoner.
  Bruk alltid CSS-variablene, aldri nye fargekoder.
- Fonter: kun systemfonter (ingen eksterne fonter eller CDN-er).
- Knapper: `.knapp` (gul hovedhandling), `.knapp--omriss`, `.knapp--lys` (på mørk bakgrunn).
- Mobil først. Test 360, 768 og 1440 px. Ingen horisontal scroll.
- WCAG 2.2 AA: kontrast ≥ 4.5:1, synlig fokus, tastaturbetjening, én `h1` per side.

## Innhold og tone

- Norsk bokmål, kort og konkret, aktivt språk. Lokal og varm tone – gjerne «perlå midt i byn».
- **Aldri oppdiktede fakta**: ingen tall, sitater, datoer, samarbeidspartnere eller lovnader som ikke er bekreftet av Jarle
  eller en kilde. Er noe ukjent: skriv det generelt, eller legg en HTML-kommentar `<!-- PLASSHOLDER: ... -->`.
- Ikke navngi privatpersoner (andre enn Jarle som styreleder) uten at Jarle har sagt ja.
- Planene for parken er **planer** – skriv aldri at noe er vedtatt, finansiert eller bygget før det er det.

## Faste fakta

- E-post: dropsenvel@gmail.com · Telefon: 916 37 356
- Sted: Dropsen, Grenseplassen, 5522 Haugesund · Postadresse: Rogalandgata 75 A, 5522 Haugesund
- Facebook: https://www.facebook.com/profile.php?id=61560950702113
- Omtale: Haugesunds Avis 6. juni 2024 og 20. mars 2026 (lenket i Historien-seksjonen)
