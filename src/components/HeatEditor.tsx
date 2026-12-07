import { useRef, useState, type FormEvent } from 'react';
import type { Heat } from '../lib/bracket';
import type { Ski } from '../lib/types';

function SkiPick({ ski, on, onPick }: { ski: Ski | undefined; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className={`pick ${on ? 'on' : ''}`} onClick={onPick} aria-pressed={on}>
      <span className="mark">{on ? '✓' : ''}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="ski-name" style={{ fontSize: '2rem' }}>
          {ski?.name ?? '?'}
        </span>
        <span className="sub" style={{ display: 'block', color: 'var(--muted)', fontSize: '0.9rem' }}>
          {[ski?.grind, ski?.base].filter(Boolean).join(' · ') || '–'}
        </span>
      </span>
      {on && <b style={{ color: 'var(--ok)' }}>VINNER</b>}
    </button>
  );
}

/**
 * Registrering av ett heat: trykk vinner → skriv cm → Lagre.
 * Brukes både for nye heat og for retting.
 */
export function HeatEditor({
  heat,
  title,
  skiMap,
  onSave,
  onCancel,
  extra,
  animate,
}: {
  heat: Heat;
  title: string;
  skiMap: Map<string, Ski>;
  onSave: (winner: string, cm: number) => Promise<void> | void;
  onCancel?: () => void;
  extra?: React.ReactNode;
  /** Glir inn (brukes når neste heat dukker opp etter lagring). */
  animate?: boolean;
}) {
  const valid = heat.status === 'ferdig';
  const [winner, setWinner] = useState<string | null>(valid ? heat.winner : null);
  const [cm, setCm] = useState<string>(valid && heat.distanceCm !== null ? String(heat.distanceCm) : '');
  const [busy, setBusy] = useState(false);
  const cmRef = useRef<HTMLInputElement>(null);

  const cmValue = cm === '' ? null : Number(cm);
  const canSave = winner !== null && cmValue !== null && Number.isInteger(cmValue) && cmValue >= 0 && !busy;

  const pick = (id: string) => {
    setWinner(id);
    // Fokus i samme trykk slik at iPhone åpner talltastaturet.
    cmRef.current?.focus();
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSave || winner === null || cmValue === null) return;
    setBusy(true);
    try {
      await onSave(winner, cmValue);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`heat-card ${animate ? 'animate' : ''}`} onSubmit={submit}>
      <div className="heat-title">
        <span>{title}</span>
        {heat.status === 'utdatert' && <span className="badge warn">Må registreres på nytt</span>}
      </div>
      {heat.status === 'utdatert' && heat.staleResult && (
        <p className="small" style={{ color: 'var(--warn)', fontWeight: 600, marginTop: 0 }}>
          Et tidligere heat er rettet, så deltakerne er endret. Tidligere registrert:{' '}
          {skiMap.get(heat.staleResult.winner)?.name ?? '?'} vant med {heat.staleResult.distanceCm} cm.
        </p>
      )}
      <p className="muted small" style={{ margin: '0 0 4px' }}>
        Trykk på vinneren:
      </p>
      <SkiPick ski={skiMap.get(heat.a!)} on={winner === heat.a} onPick={() => pick(heat.a!)} />
      <div className="vs">mot</div>
      <SkiPick ski={skiMap.get(heat.b!)} on={winner === heat.b} onPick={() => pick(heat.b!)} />
      <label className="field">
        <span>Avstand (cm)</span>
        <input
          ref={cmRef}
          className="cm-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="done"
          autoComplete="off"
          placeholder="0"
          value={cm}
          onChange={(e) => setCm(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
        />
      </label>
      <button className="btn block big" type="submit" disabled={!canSave}>
        {winner === null ? 'Velg vinner' : cm === '' ? 'Skriv avstand' : valid ? 'Lagre endring' : 'Lagre heat'}
      </button>
      {onCancel && (
        <button type="button" className="btn block secondary" style={{ marginTop: 10 }} onClick={onCancel}>
          Avbryt
        </button>
      )}
      {extra}
    </form>
  );
}
