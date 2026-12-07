# Skipark – plan og datamodell

## Arkitektur
- Vite + React + TypeScript, én side (SPA) med hash-ruting (`#/ski`, `#/test/…`) slik at GitHub Pages aldri gir 404.
- All data i IndexedDB via Dexie. Ingen backend, ingen innlogging.
- `navigator.storage.persist()` kalles ved oppstart.
- vite-plugin-pwa: service worker (Workbox, precache av alle filer) + manifest + ikoner. Fungerer helt offline etter første besøk.
- Ren forretningslogikk i `src/lib/` (ingen React, ingen database) – enhetstestet med Vitest:
  - `bracket.ts` – oppsett av første runde, walkover, utledning av heat, retting av heat
  - `ranking.ts` – «cm bak vinner» og plassering
  - `summary.ts` – regelbasert norsk oppsummering per ski
  - `analysis.ts` – «Beste ski for forhold» og testhistorikk per ski
  - `backup.ts` – eksport/validering av JSON

## Datamodell (Dexie, database «skipark»)

### `skis`
| felt | type | merknad |
|---|---|---|
| id | string (uuid) | primærnøkkel |
| name | string | nøyaktig 3 siffer (siste tre i serienr.) |
| technique | `'klassisk' \| 'skoyting'` | indeks |
| grind | string | slip, fritekst |
| base | string | såle, fritekst |
| notes | string | |
| archived | boolean | arkiverte skjules i lister, historikk beholdes |
| createdAt, updatedAt | number (ms) | |

### `tests`
| felt | type | merknad |
|---|---|---|
| id | string (uuid) | |
| date | number (ms) | dato og klokkeslett, automatisk, kan endres |
| technique | Technique | én teknikk per test |
| conditions | Conditions | alle felt valgfrie |
| stage | `'forhold' \| 'utvalg' \| 'oppsett' \| 'pagar' \| 'ferdig'` | hvor i flyten testen er |
| skiIds | string[] | deltakende ski (2–16) |
| slots | (string \| null)[] | første runde, lengde 2/4/8/16; `null` = walkover |
| results | Record<heatKey, HeatResult> | heatKey = `"runde-indeks"` |
| comments | Record<skiId, string> | følelse per ski i denne testen |
| completedAt | number? | settes når finalen er registrert |

`Conditions`: `location, snowTemp, airTemp, snowTypes, snowComment` (alle valgfrie).
`snowTypes`: liste med én eller flere av `nysno | finkornet | grovkornet | kunstsno | hard | vat`.
(Databaseversjon 2 / backupversjon 2. Eldre data med ett `snowType`, `track` og `humidity` konverteres automatisk.)
`HeatResult`: `{ a, b, winner, distanceCm, recordedAt }` – `a`/`b` lagres slik de var da heatet ble registrert.

### `meta` (nøkkel/verdi)
- `lastBackupAt` – tidspunkt for siste eksport.

## Utslagslogikk
- Størrelse = nærmeste toerpotens ≥ antall ski (2, 4, 8, 16). `størrelse − antall` ski får walkover i første runde; et heat har aldri to walkover.
- Heatene utledes alltid fra `slots` + `results`: deltakerne i heat (r, i) er vinnerne av (r−1, 2i) og (r−1, 2i+1).
- **Retting:** Et lagret resultat er bare gyldig hvis deltakerne (a, b) fortsatt er de samme. Endres en vinner tidligere i treet, blir senere heat med andre deltakere markert «må registreres på nytt» (det gamle resultatet vises), og alt etter dem blir ventende. Rettes heatet tilbake, blir resultatet gyldig igjen. Endres bare avstanden, påvirkes kun rangeringen.

## Rangering
- Finalevinner = 0 cm. Taper av et heat = avstand i heatet + «cm bak vinner» for skien som slo den (rekursivt fra finalen).
- Sortering: cm stigende → lengst i utslaget → minst egen tapsmargin → navn. Helt like verdier deler plass.

## Trinn
1. Skipark  2. Test + rangering + kommentarer  3. Historikk og analyse  4. Backup  5. PWA/offline + GitHub Pages
