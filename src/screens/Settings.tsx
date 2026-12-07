import { useEffect, useRef, useState } from 'react';
import { Loading, TopBar } from '../components/Layout';
import { ConfirmModal } from '../components/Modal';
import { LAST_BACKUP_KEY, replaceAllData, setMeta } from '../db';
import { useLastBackup, useSkis, useTests } from '../hooks';
import { backupFileName, createBackup, parseBackup, type BackupFile, type BackupSummary } from '../lib/backup';
import { formatDateTime } from '../lib/format';

function daysAgo(ms: number): string {
  const d = Math.floor((Date.now() - ms) / 86400000);
  if (d <= 0) return 'i dag';
  if (d === 1) return 'i går';
  return `${d} dager siden`;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function Settings() {
  const skis = useSkis();
  const tests = useTests();
  const lastBackup = useLastBackup();
  const [status, setStatus] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [pending, setPending] = useState<{ backup: BackupFile; summary: BackupSummary; fileName: string } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  /** Bygges synkront fra data som allerede er lastet, slik at delingsarket får åpne seg (krever direkte trykk). */
  const exportBackup = async () => {
    if (!skis || !tests) return;
    const now = new Date();
    const json = JSON.stringify(createBackup(skis, tests, now), null, 1);
    const file = new File([json], backupFileName(now), { type: 'application/json' });
    setStatus(null);
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Skipark backup' });
      } else {
        download(file);
      }
      await setMeta(LAST_BACKUP_KEY, now.getTime());
      setStatus({ kind: 'ok', text: 'Backup laget. Husk å velge «Arkiver i Filer» → iCloud Drive.' });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setStatus({ kind: 'warn', text: 'Deling avbrutt – backupen ble ikke lagret.' });
      } else {
        // Reserveløsning: vanlig nedlasting.
        try {
          download(file);
          await setMeta(LAST_BACKUP_KEY, now.getTime());
          setStatus({ kind: 'ok', text: 'Backup lastet ned.' });
        } catch {
          setStatus({ kind: 'warn', text: 'Klarte ikke å lage backup.' });
        }
      }
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatus(null);
    const res = parseBackup(await file.text());
    if (!res.ok) {
      setStatus({ kind: 'warn', text: `Kan ikke importere: ${res.error}` });
      return;
    }
    setPending({ backup: res.backup, summary: res.summary, fileName: file.name });
  };

  const doImport = async () => {
    if (!pending) return;
    await replaceAllData(pending.backup);
    setPending(null);
    setStatus({ kind: 'ok', text: 'Backup importert.' });
  };

  const comments = tests?.reduce((n, t) => n + Object.keys(t.comments).length, 0) ?? 0;

  return (
    <>
      <TopBar title="Innstillinger" />
      <main>
        <h2 style={{ marginTop: 0 }}>Sikkerhetskopi</h2>
        <div className="card">
          <p style={{ marginTop: 0 }}>
            <b>Sist sikkerhetskopiert:</b>{' '}
            {lastBackup === undefined ? '…' : lastBackup === null ? 'Aldri' : `${formatDateTime(lastBackup)} (${daysAgo(lastBackup)})`}
          </p>
          {!skis || !tests ? (
            <Loading />
          ) : (
            <p className="muted small">
              {skis.length} ski, {tests.length} tester og {comments} kommentarer lagret på denne telefonen.
            </p>
          )}
        </div>
        {status && <div className={`banner ${status.kind}`}>{status.text}</div>}
        <div className="stack">
          <button className="btn block big" onClick={exportBackup} disabled={!skis || !tests}>
            Eksporter backup
          </button>
          <button className="btn block secondary" onClick={() => fileRef.current?.click()}>
            Importer backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </div>
        <p className="muted small">
          Eksport lager én JSON-fil med alle ski, tester, heat og kommentarer. Velg «Arkiver i Filer» og iCloud Drive i
          delingsarket. Import erstatter alle data på telefonen etter at du har bekreftet.
        </p>

        <h2>Lagring</h2>
        <div className="card">
          <p style={{ margin: 0 }}>
            {persisted === true
              ? '✓ Vedvarende lagring er slått på.'
              : persisted === false
                ? 'Nettleseren har ikke bekreftet vedvarende lagring. Legg appen til på Hjem-skjermen og ta jevnlig backup.'
                : 'Status for vedvarende lagring er ukjent.'}
          </p>
          <p className="muted small">All data lagres bare lokalt på denne telefonen. Appen virker uten nett.</p>
        </div>

        <h2>Om</h2>
        <p className="muted small">
          Skipark {__APP_VERSION__}. Ingen innlogging, ingen server. Data forsvinner hvis du sletter appen eller
          nettstedsdata i Safari – ta backup.
        </p>
      </main>
      {pending && (
        <ConfirmModal
          title="Erstatte alle data?"
          message={
            <>
              <p>
                Filen <b>{pending.fileName}</b> inneholder:
              </p>
              <ul>
                <li>
                  {pending.summary.skis} ski ({pending.summary.archivedSkis} arkivert)
                </li>
                <li>
                  {pending.summary.tests} tester ({pending.summary.completedTests} fullført)
                </li>
                <li>{pending.summary.comments} kommentarer om følelse</li>
                <li>Eksportert {pending.summary.exportedAt ? formatDateTime(Date.parse(pending.summary.exportedAt)) : 'ukjent'}</li>
              </ul>
              <p className="field-warn">
                Alle nåværende data ({skis?.length ?? 0} ski, {tests?.length ?? 0} tester) blir slettet og erstattet.
              </p>
            </>
          }
          confirmLabel="Erstatt alle data"
          danger
          onCancel={() => setPending(null)}
          onConfirm={doImport}
        />
      )}
    </>
  );
}
