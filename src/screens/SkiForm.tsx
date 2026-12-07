import { useMemo, useState, type FormEvent } from 'react';
import { Loading, Segmented, TopBar } from '../components/Layout';
import { saveSki } from '../db';
import { useSkis } from '../hooks';
import { TECHNIQUE_LABEL, TECHNIQUE_SKI, type Technique } from '../lib/types';
import { navigate } from '../router';
import { getSavedTechnique } from './SkiList';
import { toast } from '../components/Toast';

export function SkiForm({ id, initialTech }: { id?: string; initialTech?: string | null }) {
  const skis = useSkis();
  if (!skis) return <Loading />;
  const existing = id ? skis.find((s) => s.id === id) : undefined;
  if (id && !existing) return <p className="empty">Fant ikke skien.</p>;
  return <SkiFormInner key={id ?? 'ny'} id={id} initialTech={initialTech} />;
}

function SkiFormInner({ id, initialTech }: { id?: string; initialTech?: string | null }) {
  const skis = useSkis() ?? [];
  const existing = id ? skis.find((s) => s.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [technique, setTechnique] = useState<Technique>(
    existing?.technique ?? (initialTech === 'klassisk' || initialTech === 'skoyting' ? initialTech : getSavedTechnique()),
  );
  const [grind, setGrind] = useState(existing?.grind ?? '');
  const [base, setBase] = useState(existing?.base ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [touched, setTouched] = useState(false);

  const nameError = !/^\d{3}$/.test(name) ? 'Navnet må være nøyaktig tre siffer (de tre siste i serienummeret).' : null;
  const duplicate = skis.find((s) => s.id !== id && s.technique === technique && s.name === name);

  const grindOptions = useMemo(
    () => [...new Set(skis.map((s) => s.grind.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nb')),
    [skis],
  );
  const baseOptions = useMemo(
    () => [...new Set(skis.map((s) => s.base.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nb')),
    [skis],
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (nameError) return;
    const savedId = await saveSki({ id, name, technique, grind: grind.trim(), base: base.trim(), notes: notes.trim() });
    toast(id ? 'Endringer lagret' : `Ski ${name} lagt til`);
    navigate(`/ski/${savedId}`, { replace: true, dir: id ? 'back' : 'forward' });
  };

  return (
    <>
      <TopBar title={id ? `Rediger ${existing?.name}` : 'Ny ski'} back={id ? `/ski/${id}` : '/ski'} />
      <main>
        <form onSubmit={submit} noValidate>
          <span className="field-label">Teknikk</span>
          <Segmented
            value={technique}
            options={[
              { value: 'skoyting', label: TECHNIQUE_LABEL.skoyting },
              { value: 'klassisk', label: TECHNIQUE_LABEL.klassisk },
            ]}
            onChange={setTechnique}
          />
          <label className="field">
            <span>Navn (tre siste siffer i serienummeret)</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              autoComplete="off"
              placeholder="123"
              value={name}
              onChange={(e) => setName(e.target.value.replace(/\D/g, '').slice(0, 3))}
              onBlur={() => setTouched(true)}
              style={{ fontSize: '1.8rem', fontWeight: 800, letterSpacing: '0.1em' }}
            />
            {touched && nameError && <div className="field-error">{nameError}</div>}
            {!nameError && duplicate && (
              <div className="field-warn">
                ⚠ Det finnes allerede en {TECHNIQUE_SKI[technique]} med navnet {name}
                {duplicate.archived ? ' (arkivert)' : ''}. Du kan lagre likevel.
              </div>
            )}
          </label>
          <label className="field">
            <span>Slip</span>
            <input type="text" list="grind-options" value={grind} onChange={(e) => setGrind(e.target.value)} autoComplete="off" />
            <datalist id="grind-options">
              {grindOptions.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Såle</span>
            <input type="text" list="base-options" value={base} onChange={(e) => setBase(e.target.value)} autoComplete="off" />
            <datalist id="base-options">
              {baseOptions.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Notater</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <button className="btn block big" type="submit">
            Lagre ski
          </button>
        </form>
      </main>
    </>
  );
}
