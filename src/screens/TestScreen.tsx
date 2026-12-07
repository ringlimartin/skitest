import { useMemo, useState } from 'react';
import { BracketTree } from '../components/BracketTree';
import { CommentButton, CommentModal } from '../components/CommentModal';
import { conditionsText } from '../components/conditions';
import { HeatEditor } from '../components/HeatEditor';
import { Loading, TopBar } from '../components/Layout';
import { ConfirmModal, Modal, useModalClose } from '../components/Modal';
import { toast } from '../components/Toast';
import { chooseSkis, deleteTest, patchTest, reshuffle, saveHeat } from '../db';
import { sortSkis, useLastBackup, useSkiMap, useSkis, useTest } from '../hooks';
import { deriveBracket, nextHeat, roundName, staleHeats, swapSlots, type Heat } from '../lib/bracket';
import { formatDateTime } from '../lib/format';
import { computeRanking } from '../lib/ranking';
import { MAX_SKIS, MIN_SKIS, TECHNIQUE_LABEL, TECHNIQUE_SKI, type Ski, type Test } from '../lib/types';
import { navigate } from '../router';
import { ConditionsForm, ConditionsStep } from './TestConditions';
import { useChangedSinceMount } from '../useChanged';

const BACKUP_REMINDER_DAYS = 7;

export function TestScreen({ id }: { id: string }) {
  const test = useTest(id);
  const skis = useSkis();
  const skiMap = useSkiMap(skis);
  const animateStage = useChangedSinceMount(test?.stage);
  if (test === undefined || !skis) return <Loading />;
  if (test === null)
    return (
      <>
        <TopBar title="Test" back="/test" />
        <p className="empty">Testen finnes ikke (kanskje slettet).</p>
      </>
    );

  const title = `${TECHNIQUE_LABEL[test.technique]}${test.stage === 'ferdig' ? ' – resultat' : ''}`;
  const back = test.stage === 'ferdig' ? '/historikk' : '/test';
  return (
    <>
      <TopBar title={title} back={back} />
      <main>
        <div key={test.stage} className={animateStage ? 'stage-in' : undefined}>
          {test.stage === 'forhold' && <ConditionsStep test={test} />}
          {test.stage === 'utvalg' && <SelectStep test={test} skis={skis} />}
          {test.stage === 'oppsett' && <SetupStep test={test} skiMap={skiMap} />}
          {test.stage === 'pagar' && <RunStep test={test} skiMap={skiMap} />}
          {test.stage === 'ferdig' && <ResultStep test={test} skiMap={skiMap} />}
        </div>
        {test.stage !== 'forhold' && <DeleteTest test={test} />}
      </main>
    </>
  );
}

export function TestConditionsScreen({ id }: { id: string }) {
  const test = useTest(id);
  if (test === undefined) return <Loading />;
  if (test === null) return <p className="empty">Testen finnes ikke.</p>;
  return (
    <>
      <TopBar title="Forhold" back={`/test/${id}`} />
      <main>
        <ConditionsForm test={test} />
        <button className="btn block big" onClick={() => navigate(`/test/${id}`)}>
          Ferdig
        </button>
      </main>
    </>
  );
}

/* ---------- Felles ---------- */

function ConditionsCard({ test }: { test: Test }) {
  const text = conditionsText(test.conditions, { place: true });
  return (
    <a className="row" href={`#/test/${test.id}/forhold`} style={{ display: 'flex' }}>
      <span className="grow">
        <div>
          <b>{formatDateTime(test.date)}</b>
        </div>
        <div className="sub" style={{ whiteSpace: 'normal' }}>
          {text || 'Ingen forhold registrert – trykk for å fylle ut'}
          {test.conditions.snowComment ? ` · ${test.conditions.snowComment}` : ''}
        </div>
      </span>
      <span className="btn secondary" style={{ minHeight: 44, padding: '6px 12px' }}>
        Endre
      </span>
    </a>
  );
}

function DeleteTest({ test }: { test: Test }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <button className="btn block danger" style={{ marginTop: 36 }} onClick={() => setAsk(true)}>
        Slett test
      </button>
      {ask && (
        <ConfirmModal
          title="Slette testen?"
          message={
            <p>
              Testen fra {formatDateTime(test.date)} med alle heat og kommentarer slettes for godt. Dette kan ikke angres.
            </p>
          }
          confirmLabel="Slett test"
          danger
          onCancel={() => setAsk(false)}
          onConfirm={async () => {
            await deleteTest(test.id);
            toast('Test slettet');
            navigate(test.stage === 'ferdig' ? '/historikk' : '/test', { replace: true, dir: 'back' });
          }}
        />
      )}
    </>
  );
}

/** Liste over skiene i testen med knapp for kommentar om følelse. */
function SkiComments({ test, skiMap, ids }: { test: Test; skiMap: Map<string, Ski>; ids?: string[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const list = sortSkis((ids ?? test.skiIds).map((id) => skiMap.get(id)).filter((s): s is Ski => !!s));
  return (
    <>
      <ul className="list">
        {list.map((s) => (
          <li key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ski-name" style={{ minWidth: 64 }}>
              {s.name}
            </span>
            <CommentButton text={test.comments[s.id]} onClick={() => setEditing(s.id)} />
          </li>
        ))}
      </ul>
      {editing && (
        <CommentModal testId={test.id} ski={skiMap.get(editing)} initial={test.comments[editing] ?? ''} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

/* ---------- Steg 2: velg ski ---------- */

function SelectStep({ test, skis }: { test: Test; skis: Ski[] }) {
  const available = useMemo(() => sortSkis(skis.filter((s) => s.technique === test.technique && !s.archived)), [skis, test.technique]);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(test.skiIds.filter((id) => available.some((s) => s.id === id))),
  );
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else if (next.size < MAX_SKIS) next.add(id);
    setSelected(next);
  };
  const n = selected.size;
  const valid = n >= MIN_SKIS && n <= MAX_SKIS;
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Hvilke ski er med?</h2>
      <p className="muted">
        Valgt <b style={{ color: 'var(--text)' }}>{n}</b> (2–16, normalt 8). Bare aktive {TECHNIQUE_SKI[test.technique]} vises.
      </p>
      {available.length < MIN_SKIS ? (
        <div className="banner warn">
          Du trenger minst to aktive {TECHNIQUE_SKI[test.technique]}.{' '}
          <a href={`#/ski/ny?tek=${test.technique}`}>Legg til ski</a>
        </div>
      ) : (
        <>
          <div className="btn-row">
            <button className="btn secondary" onClick={() => setSelected(new Set(available.slice(0, MAX_SKIS).map((s) => s.id)))}>
              Velg alle
            </button>
            <button className="btn secondary" onClick={() => setSelected(new Set())}>
              Fjern alle
            </button>
          </div>
          <ul className="list">
            {available.map((s) => {
              const on = selected.has(s.id);
              return (
                <li key={s.id}>
                  <button className={`row ${on ? 'selected' : ''}`} onClick={() => toggle(s.id)} aria-pressed={on}>
                    <span className="check">{on ? '✓' : ''}</span>
                    <span className="ski-name">{s.name}</span>
                    <span className="grow">
                      <div>{s.grind || <span className="muted">Uten slip</span>}</div>
                      <div className="sub">{s.base}</div>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {n >= MAX_SKIS && <p className="field-warn">Maks 16 ski.</p>}
      <div className="stack" style={{ marginTop: 16, position: 'sticky', bottom: 'calc(var(--safe-bottom) + 72px)' }}>
        <button className="btn block big" disabled={!valid} onClick={() => chooseSkis(test.id, [...selected])}>
          {valid ? `Neste: oppsett (${n} ski)` : 'Velg minst 2 ski'}
        </button>
      </div>
      <button className="btn block secondary" style={{ marginTop: 10 }} onClick={() => patchTest(test.id, { stage: 'forhold' })}>
        Tilbake til forhold
      </button>
    </>
  );
}

/* ---------- Steg 3: oppsett ---------- */

function SetupStep({ test, skiMap }: { test: Test; skiMap: Map<string, Ski> }) {
  const [sel, setSel] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const bracket = deriveBracket(test.slots, {});
  const first = roundName(0, bracket.totalRounds);
  const byes = test.slots.filter((s) => s === null).length;

  const tap = async (i: number) => {
    setMsg(null);
    if (sel === null) return setSel(i);
    if (sel === i) return setSel(null);
    const next = swapSlots(test.slots, sel, i);
    setSel(null);
    if (!next) return setMsg('Et heat kan ikke ha to walkover.');
    await patchTest(test.id, { slots: next });
  };

  const slotView = (i: number) => {
    const id = test.slots[i];
    const ski = id ? skiMap.get(id) : undefined;
    return (
      <button key={i} type="button" className={`slot ${id ? '' : 'bye'} ${sel === i ? 'sel' : ''}`} onClick={() => tap(i)}>
        {id ? (
          <>
            <span className="ski-name">{ski?.name ?? '?'}</span>
            <span className="sub">{ski?.grind || '–'}</span>
          </>
        ) : (
          'Walkover'
        )}
      </button>
    );
  };

  return (
    <>
      <ConditionsCard test={test} />
      <h2>Oppsett – {first.toLowerCase()}</h2>
      <p className="muted small">
        Like sliper er satt mot hverandre der det går, resten tilfeldig.
        {byes > 0 && ` ${byes} ski får walkover.`} Trykk på to ski for å bytte plass.
      </p>
      {sel !== null && <div className="banner info">Trykk på skien du vil bytte med.</div>}
      {msg && <div className="banner warn">{msg}</div>}
      {bracket.rounds[0].map((_, h) => {
        return (
          <div className="setup-heat" key={h}>
            <span className="nr">{h + 1}</span>
            {slotView(2 * h)}
            <span className="muted">–</span>
            {slotView(2 * h + 1)}
          </div>
        );
      })}
      <button className="btn block big" style={{ marginTop: 16 }} onClick={() => patchTest(test.id, { stage: 'pagar' })}>
        Start test
      </button>
      <div className="btn-row">
        <button className="btn secondary" onClick={() => reshuffle(test.id)}>
          Nytt forslag
        </button>
        <button className="btn secondary" onClick={() => patchTest(test.id, { stage: 'utvalg' })}>
          Endre utvalg
        </button>
      </div>
      <h2>Følelse per ski</h2>
      <SkiComments test={test} skiMap={skiMap} />
    </>
  );
}

/* ---------- Steg 4: gjennomføring ---------- */

function HeatComments({ test, heat, skiMap }: { test: Test; heat: Heat; skiMap: Map<string, Ski> }) {
  const [editing, setEditing] = useState<string | null>(null);
  const ids = [heat.a, heat.b].filter((x): x is string => !!x);
  return (
    <div className="btn-row" style={{ marginTop: 12, marginBottom: 0 }}>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          className={`comment-btn ${test.comments[id] ? 'has' : ''}`}
          style={{ textAlign: 'center' }}
          onClick={() => setEditing(id)}
        >
          💬 {skiMap.get(id)?.name}
          {test.comments[id] ? ' ✓' : ''}
        </button>
      ))}
      {editing && (
        <CommentModal testId={test.id} ski={skiMap.get(editing)} initial={test.comments[editing] ?? ''} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function RunStep({ test, skiMap }: { test: Test; skiMap: Map<string, Ski> }) {
  const bracket = deriveBracket(test.slots, test.results);
  const next = nextHeat(bracket);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [showComments, setShowComments] = useState(false);
  const all = bracket.rounds.flat();
  const editing = editKey ? all.find((h) => h.key === editKey) ?? null : null;
  const current = editing ?? next;
  const realHeats = all.filter((h) => h.status !== 'walkover');
  const done = realHeats.filter((h) => h.status === 'ferdig').length;
  const stale = staleHeats(bracket);
  const animateHeat = useChangedSinceMount(current?.key ?? null);

  const save = async (heat: Heat, winner: string, cm: number) => {
    const finished = await saveHeat(test.id, heat, winner, cm);
    toast(finished ? '🏆 Testen er ferdig!' : `✓ ${skiMap.get(winner)?.name ?? ''} vant med ${cm} cm`);
    setEditKey(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <p className="muted" style={{ fontWeight: 700, margin: '0 0 6px' }}>
        {done} av {realHeats.length} heat registrert
      </p>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${realHeats.length ? (done / realHeats.length) * 100 : 0}%` }} />
      </div>
      {stale.length > 0 && (
        <div className="banner warn">
          Et heat er rettet. {stale.length === 1 ? 'Ett senere heat' : `${stale.length} senere heat`} må kjøres/registreres på nytt
          (markert i gult).
        </div>
      )}
      {current ? (
        <HeatEditor
          key={`${current.key}-${current.a}-${current.b}-${current.status}`}
          heat={current}
          title={`${roundName(current.round, bracket.totalRounds)} – heat ${current.index + 1}${editing && editing.status === 'ferdig' ? ' (retting)' : ''}`}
          skiMap={skiMap}
          onSave={(w, cm) => save(current, w, cm)}
          onCancel={editing ? () => setEditKey(null) : undefined}
          animate={animateHeat}
          extra={<HeatComments test={test} heat={current} skiMap={skiMap} />}
        />
      ) : (
        <div className="banner info">Venter … (ingen heat klare)</div>
      )}

      <ConditionsCard test={test} />
      <h2>Utslag</h2>
      <p className="muted small">Trykk på et registrert heat for å rette det.</p>
      <BracketTree bracket={bracket} skiMap={skiMap} onHeat={(h) => {
        setEditKey(h.key);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} />

      <button className="btn block secondary" style={{ marginTop: 16 }} onClick={() => setShowComments(!showComments)}>
        {showComments ? 'Skjul kommentarer' : 'Kommentarer om følelse – alle ski'}
      </button>
      {showComments && (
        <div className="stage-in" style={{ marginTop: 10 }}>
          <SkiComments test={test} skiMap={skiMap} />
        </div>
      )}
    </>
  );
}

/* ---------- Steg 5: resultat ---------- */

function EditHeatSheet({ test, heat, title, skiMap }: { test: Test; heat: Heat; title: string; skiMap: Map<string, Ski> }) {
  const close = useModalClose();
  return (
    <>
      <HeatEditor
        heat={heat}
        title={title}
        skiMap={skiMap}
        onSave={async (w, cm) => {
          const changedWinner = heat.winner !== w;
          await saveHeat(test.id, heat, w, cm);
          toast(changedWinner ? 'Heat rettet – senere heat må registreres på nytt' : 'Heat rettet', changedWinner ? 3200 : 2000);
          close();
        }}
        onCancel={close}
      />
      <p className="muted small">Endrer du vinneren, må senere heat registreres på nytt.</p>
    </>
  );
}

function BackupReminder({ test }: { test: Test }) {
  const last = useLastBackup();
  const storageKey = `skipark.backupReminder.${test.id}`;
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(storageKey) === '1');
  if (last === undefined || dismissed) return null;
  const old = last === null || Date.now() - last > BACKUP_REMINDER_DAYS * 86400000;
  const testNewer = (test.completedAt ?? test.updatedAt) > (last ?? 0);
  // Vis bare like etter at testen er fullført (innen et døgn).
  const recent = Date.now() - (test.completedAt ?? 0) < 86400000;
  if (!old || !testNewer || !recent) return null;
  return (
    <div className="banner info" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ flex: 1, fontWeight: 500 }}>
        {last === null ? 'Du har ikke tatt sikkerhetskopi ennå.' : `Over ${BACKUP_REMINDER_DAYS} dager siden siste sikkerhetskopi.`}{' '}
        <a href="#/innstillinger">Ta backup</a>
      </span>
      <button
        className="icon-btn"
        aria-label="Lukk påminnelse"
        onClick={() => {
          sessionStorage.setItem(storageKey, '1');
          setDismissed(true);
        }}
      >
        ✕
      </button>
    </div>
  );
}

function ResultStep({ test, skiMap }: { test: Test; skiMap: Map<string, Ski> }) {
  const bracket = deriveBracket(test.slots, test.results);
  const ranking = computeRanking(bracket, (id) => skiMap.get(id)?.name ?? id);
  const [editHeat, setEditHeat] = useState<string | null>(null);
  const [comment, setComment] = useState<string | null>(null);
  const heat = editHeat ? bracket.rounds.flat().find((h) => h.key === editHeat) : undefined;

  if (!ranking) return <p className="empty">Resultatet kan ikke beregnes.</p>;
  return (
    <>
      <BackupReminder test={test} />
      <ConditionsCard test={test} />
      <h2>Rangering</h2>
      {ranking.map((e, i) => {
        const s = skiMap.get(e.skiId);
        return (
          <div className={`result ${e.place === 1 ? 'first' : ''}`} key={e.skiId} style={{ '--i': i } as React.CSSProperties}>
            <span className="place">{e.place}</span>
            <a href={`#/ski/${e.skiId}`} className="ski-name" style={{ color: 'var(--text)', textDecoration: 'none' }}>
              {s?.name ?? '?'}
              {s?.archived && <span className="badge" style={{ marginLeft: 6 }}>arkivert</span>}
            </a>
            <span className="cm">{e.cmBehind === 0 ? '🏆 0 cm' : `${e.cmBehind} cm`}</span>
            <span className="details">
              Slip: {s?.grind || '–'} · Såle: {s?.base || '–'}
            </span>
            <span className="comment">
              <CommentButton text={test.comments[e.skiId]} onClick={() => setComment(e.skiId)} />
            </span>
          </div>
        );
      })}
      <p className="muted small">cm bak vinner. Ved likhet rangeres den som kom lengst, deretter minst egen tapsmargin.</p>

      <h2>Utslagstre</h2>
      <p className="muted small">Trykk på et heat for å rette det.</p>
      <BracketTree bracket={bracket} skiMap={skiMap} onHeat={(h) => setEditHeat(h.key)} />

      {heat && (
        <Modal onClose={() => setEditHeat(null)}>
          <EditHeatSheet test={test} heat={heat} title={`Rett ${roundName(heat.round, bracket.totalRounds).toLowerCase()} – heat ${heat.index + 1}`} skiMap={skiMap} />
        </Modal>
      )}
      {comment && (
        <CommentModal testId={test.id} ski={skiMap.get(comment)} initial={test.comments[comment] ?? ''} onClose={() => setComment(null)} />
      )}
    </>
  );
}
