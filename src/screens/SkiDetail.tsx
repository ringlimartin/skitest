import { useMemo } from 'react';
import { conditionsText } from '../components/conditions';
import { Loading, TopBar } from '../components/Layout';
import { setSkiArchived } from '../db';
import { useSkis, useTests } from '../hooks';
import { skiHistory } from '../lib/analysis';
import { formatDate, formatNumber } from '../lib/format';
import { summarize } from '../lib/summary';
import { snowTypesOf, TECHNIQUE_LABEL } from '../lib/types';
import { navigate } from '../router';
import { toast } from '../components/Toast';

export function SkiDetail({ id }: { id: string }) {
  const skis = useSkis();
  const tests = useTests();
  const ski = skis?.find((s) => s.id === id);

  const history = useMemo(() => (tests ? skiHistory(id, tests) : []), [id, tests]);
  const summary = useMemo(
    () =>
      summarize(
        history.map((h) => ({ place: h.place, count: h.count, snowTemp: h.conditions.snowTemp, snowTypes: snowTypesOf(h.conditions) })),
      ),
    [history],
  );

  if (!skis || !tests) return <Loading />;
  if (!ski) return <p className="empty">Fant ikke skien.</p>;

  const n = history.length;
  const wins = history.filter((h) => h.won).length;
  const avgPlace = n ? history.reduce((s, h) => s + h.place, 0) / n : 0;
  const avgCm = n ? history.reduce((s, h) => s + h.cmBehind, 0) / n : 0;
  const recentComments = history.filter((h) => h.comment).slice(0, 5);

  return (
    <>
      <TopBar
        title={`Ski ${ski.name}`}
        back="/ski"
        right={
          <button className="btn secondary" style={{ minHeight: 50 }} onClick={() => navigate(`/ski/${id}/rediger`)}>
            Rediger
          </button>
        }
      />
      <main>
        {ski.archived && <div className="banner warn">Arkivert – vises ikke i lister eller nye tester.</div>}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span className="ski-name" style={{ fontSize: '2.4rem' }}>
              {ski.name}
            </span>
            <span className="badge accent">{TECHNIQUE_LABEL[ski.technique]}</span>
          </div>
          <dl className="info" style={{ marginTop: 10 }}>
            <dt>Slip</dt>
            <dd>{ski.grind || '–'}</dd>
            <dt>Såle</dt>
            <dd>{ski.base || '–'}</dd>
            {ski.notes && (
              <>
                <dt>Notater</dt>
                <dd>{ski.notes}</dd>
              </>
            )}
          </dl>
        </div>

        <h2>Oppsummering</h2>
        <div className="stats">
          <div className="stat">
            <b>{n}</b>
            <span>tester</span>
          </div>
          <div className="stat">
            <b>{wins}</b>
            <span>seire</span>
          </div>
          <div className="stat">
            <b>{n ? formatNumber(avgPlace, 1) : '–'}</b>
            <span>snittplass</span>
          </div>
          <div className="stat">
            <b>{n ? formatNumber(avgCm, 0) : '–'}</b>
            <span>snitt cm bak</span>
          </div>
        </div>
        <div className="card">
          {summary.sentences.map((s) => (
            <p key={s} className={summary.enoughData ? 'summary-text' : 'muted'}>
              {s}
            </p>
          ))}
          <p className="muted small">Grupper med færre enn 2 tester er ikke med.</p>
        </div>
        <h3>Siste kommentarer om følelse</h3>
        {recentComments.length === 0 ? (
          <p className="muted">Ingen kommentarer ennå.</p>
        ) : (
          <ul className="list">
            {recentComments.map((h) => (
              <li key={h.testId}>
                <a className="row" href={`#/test/${h.testId}`} style={{ display: 'block' }}>
                  <div style={{ fontStyle: 'italic', fontWeight: 600 }}>«{h.comment}»</div>
                  <div className="sub">
                    {formatDate(h.date)} · plass {h.place}/{h.count}
                    {conditionsText(h.conditions) && ` · ${conditionsText(h.conditions)}`}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}

        <h2>Testhistorikk</h2>
        {history.length === 0 ? (
          <p className="muted">Skien har ikke vært med i noen fullførte tester.</p>
        ) : (
          <ul className="list">
            {history.map((h) => (
              <li key={h.testId}>
                <a className="row" href={`#/test/${h.testId}`}>
                  <span style={{ textAlign: 'center', minWidth: 56 }}>
                    <b style={{ fontSize: '1.5rem' }}>{h.place}</b>
                    <span className="muted">/{h.count}</span>
                  </span>
                  <span className="grow">
                    <div>
                      {formatDate(h.date)} · <b>{h.cmBehind === 0 ? 'Vinner' : `${h.cmBehind} cm bak`}</b>
                    </div>
                    <div className="sub">{conditionsText(h.conditions, { place: true }) || 'Ingen forhold registrert'}</div>
                    {h.comment && <div className="sub" style={{ fontStyle: 'italic' }}>«{h.comment}»</div>}
                  </span>
                  <span className="chev">›</span>
                </a>
              </li>
            ))}
          </ul>
        )}

        <div style={{ marginTop: 30 }}>
          {ski.archived ? (
            <button className="btn block secondary" onClick={() => setSkiArchived(id, false).then(() => toast(`Ski ${ski.name} er aktiv igjen`))}>
              Gjenopprett (gjør aktiv)
            </button>
          ) : (
            <button className="btn block danger" onClick={() => setSkiArchived(id, true).then(() => toast(`Ski ${ski.name} arkivert`))}>
              Arkiver ski
            </button>
          )}
          <p className="muted small">Arkiverte ski skjules i lister, men historikken beholdes.</p>
        </div>
      </main>
    </>
  );
}
