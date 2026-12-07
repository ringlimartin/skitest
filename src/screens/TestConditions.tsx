import { useEffect, useRef, useState } from 'react';
import { NumberField } from '../components/NumberField';
import { patchTest, updateConditions } from '../db';
import { fromLocalInput, toLocalInput } from '../lib/format';
import { SNOW_TYPE_LABEL, SNOW_TYPES, type Conditions, type Test } from '../lib/types';

/** Skjema for forhold. Lagrer fortløpende. */
export function ConditionsForm({ test }: { test: Test }) {
  const [c, setC] = useState<Conditions>(test.conditions ?? {});
  const [date, setDate] = useState<number>(test.date);
  const first = useRef(true);
  const pending = useRef<{ c: Conditions; date: number } | null>(null);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pending.current = { c, date };
    const t = setTimeout(() => {
      pending.current = null;
      void updateConditions(test.id, c, date);
    }, 250);
    return () => clearTimeout(t);
  }, [c, date, test.id]);

  // Lagre det som ikke er lagret når skjemaet lukkes.
  useEffect(
    () => () => {
      if (pending.current) void updateConditions(test.id, pending.current.c, pending.current.date);
    },
    [test.id],
  );

  const set = <K extends keyof Conditions>(k: K, v: Conditions[K]) => setC((prev) => ({ ...prev, [k]: v }));

  return (
    <div>
      <label className="field">
        <span>Dato og klokkeslett</span>
        <input
          type="datetime-local"
          value={toLocalInput(date)}
          onChange={(e) => {
            const t = fromLocalInput(e.target.value);
            if (t !== null) setDate(t);
          }}
        />
      </label>
      <div className="grid2">
        <label className="field" style={{ margin: 0 }}>
          <span>Sted</span>
          <input type="text" value={c.location ?? ''} onChange={(e) => set('location', e.target.value)} autoComplete="off" />
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Løype</span>
          <input type="text" value={c.track ?? ''} onChange={(e) => set('track', e.target.value)} autoComplete="off" />
        </label>
      </div>
      <div className="field">
        <span className="field-label">Snøtemperatur</span>
        <NumberField value={c.snowTemp} onChange={(v) => set('snowTemp', v)} unit="°C" allowNegative defaultNegative />
      </div>
      <div className="field">
        <span className="field-label">Lufttemperatur</span>
        <NumberField value={c.airTemp} onChange={(v) => set('airTemp', v)} unit="°C" allowNegative defaultNegative />
      </div>
      <div className="field">
        <span className="field-label">Luftfuktighet</span>
        <NumberField
          value={c.humidity}
          onChange={(v) => set('humidity', v === null ? null : Math.min(100, Math.max(0, v)))}
          unit="%"
        />
      </div>
      <div className="field">
        <span className="field-label">Snøtype</span>
        <div className="chips">
          {SNOW_TYPES.map((s) => (
            <button
              key={s}
              type="button"
              className={`chip ${c.snowType === s ? 'on' : ''}`}
              aria-pressed={c.snowType === s}
              onClick={() => set('snowType', c.snowType === s ? null : s)}
            >
              {SNOW_TYPE_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>Kommentar om snøen (valgfri)</span>
        <input type="text" value={c.snowComment ?? ''} onChange={(e) => set('snowComment', e.target.value)} autoComplete="off" />
      </label>
    </div>
  );
}

export function ConditionsStep({ test }: { test: Test }) {
  return (
    <>
      <p className="muted">Alle forhold er valgfrie og kan fylles ut senere.</p>
      <ConditionsForm test={test} />
      <div className="stack" style={{ marginTop: 16 }}>
        <button className="btn block big" onClick={() => patchTest(test.id, { stage: 'utvalg' })}>
          Neste: velg ski
        </button>
        <button className="btn block secondary" onClick={() => patchTest(test.id, { stage: 'utvalg' })}>
          Hopp over – fyll ut senere
        </button>
      </div>
    </>
  );
}
