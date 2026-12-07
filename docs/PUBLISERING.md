# Publisering på GitHub Pages og installasjon på iPhone

Du trenger ingen Mac. Alt under kan gjøres fra en Windows-PC i nettleseren (og trinn 3 fra iPhone).

## 1. Legg koden på GitHub

1. Opprett en gratis konto på https://github.com hvis du ikke har en.
2. Trykk **+** øverst til høyre → **New repository**.
   - Navn: `skipark` (appen får adressen `https://<brukernavn>.github.io/skipark/`).
   - Velg **Public** (GitHub Pages er gratis for offentlige repo. Koden blir synlig, men *dataene dine* ligger bare på telefonen).
   - Ikke kryss av for README. Trykk **Create repository**.
3. Last opp filene – velg én måte:
   - **GitHub Desktop (enklest på Windows):** Installer fra https://desktop.github.com, logg inn, velg *File → Clone repository* → `skipark`. Pakk ut `skipark.zip` og kopier innholdet (inkludert den skjulte mappen `.github`) inn i mappen som ble klonet. Skriv en melding nederst til venstre, trykk **Commit to main** og så **Push origin**.
   - **Git på kommandolinjen:** åpne en terminal i den utpakkede mappen og kjør:
     ```bash
     git init -b main
     git add .
     git commit -m "Første versjon"
     git remote add origin https://github.com/<brukernavn>/skipark.git
     git push -u origin main
     ```
   - Unngå «Add file → Upload files» i nettleseren: den tar ofte ikke med den skjulte mappen `.github`, og da blir ingenting publisert.

## 2. Slå på GitHub Pages

1. I repoet: **Settings → Pages**.
2. Under **Build and deployment → Source** velger du **GitHub Actions**.
3. Gå til fanen **Actions**. Jobben «Publiser til GitHub Pages» kjører automatisk ved hver push (start den ellers med **Run workflow**). Den kjører enhetstestene, bygger og publiserer. Det tar 1–2 minutter.
4. Når den er grønn, ligger appen på `https://<brukernavn>.github.io/skipark/`.

Hvis første kjøring feilet fordi Pages ikke var slått på ennå: åpne jobben og trykk **Re-run all jobs**.

## 3. Legg appen til på Hjem-skjermen (iPhone)

1. Åpne adressen i **Safari** (må være Safari, ikke Chrome).
2. Vent til siden er lastet helt (da lagres alt for bruk uten nett).
3. Trykk **Del-knappen** (firkant med pil opp) → **Legg til på Hjem-skjerm** → **Legg til**.
4. Åpne appen fra ikonet **Skipark** på Hjem-skjermen. Den starter i fullskjerm og virker uten nett.

Tips:
- Bruk alltid ikonet på Hjem-skjermen. Data i appen er adskilt fra data i Safari-fanen.
- Test offline: slå på flymodus og åpne appen.
- **Ta backup jevnlig** (Innstillinger → Eksporter backup → «Arkiver i Filer» → iCloud Drive). Sletter du appen fra Hjem-skjermen, eller nettstedsdata i Safari, forsvinner dataene.

## 4. Oppdateringer

Push endringer til `main` → GitHub publiserer automatisk. Neste gang du åpner appen med nett, lastes den nye versjonen ned i bakgrunnen, og du får beskjeden «Ny versjon av appen er klar – Oppdater». Dataene dine beholdes.
