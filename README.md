# dropsenvel.no

Nettsiden til Dropsen Vel – den gamle balløkka Dropsen ved Grenseplassen i Haugesund.
Statisk nettsted publisert med GitHub Pages fra `main` til https://www.dropsenvel.no.

- **Regler og oppskrifter for endringer:** [CLAUDE.md](CLAUDE.md)
- **Aktuelt-saker på forsiden:** [data/aktuelt.json](data/aktuelt.json)

## Verktøy (publiseres ikke)

```bash
node _verktoy/bygg-aktuelt.js   # bygg Aktuelt inn i index.html etter endring i data/aktuelt.json
node _verktoy/sjekk.js          # kvalitetskontroll (kjøres også automatisk på hver pull request)
```
