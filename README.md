# Skipark – glidtest for langrenn

Privat web-app (PWA) for iPhone: skipark (klassisk og skøyting), glidtester med utslag, rangering i «cm bak vinner», historikk, «beste ski for forhold» og backup. Alt lagres lokalt på telefonen, og appen virker uten nett.

Appen: https://ringlimartin.github.io/skitest/

Plan og datamodell: [docs/PLAN.md](docs/PLAN.md)

## Utvikling

```bash
npm install
npm run dev        # utviklingsserver
npm test           # enhetstester (rangering, oppsett, oppsummering, analyse, backup)
npm run build      # produksjonsbygg i dist/
```

## Publisering

Hver push til `main` bygger, tester og publiserer til GitHub Pages via `.github/workflows/deploy.yml`.
Se steg-for-steg-veiledning i [docs/PUBLISERING.md](docs/PUBLISERING.md).

## Regler i korte trekk

- **Rangering:** finalevinner 0 cm; taper = avstand i heatet + «cm bak vinner» for skien som slo den. Likhet: lengst i utslaget, så minst egen tapsmargin.
- **Første runde:** like sliper (trim, små bokstaver, sammenslåtte mellomrom) mot hverandre der det går; resten tilfeldig. Walkover gis helst til ski uten slip-partner.
- **Retting:** endres vinneren av et heat, markeres senere heat med andre deltakere som «må registreres på nytt».
- **Temperaturgrupper:** under −10 (t < −10), −10 til −5 (−10 ≤ t < −5), −5 til −1 (−5 ≤ t < −1), −1 og varmere (t ≥ −1).
- **Oppsummering:** sterk ved snitt relativ plassering ≤ 1/3, svakere ved ≥ 2/3, bare grupper med minst 2 tester.
- **Snøtype:** en test kan ha flere snøtyper og teller da med i hver av dem (både i oppsummering og «Beste ski»).
