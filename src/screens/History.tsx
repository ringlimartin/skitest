import { useMemo, useState } from 'react';
import { conditionsText } from '../components/conditions';
import { Loading, Segmented, TopBar } from '../components/Layout';
import { useSkiMap, useSkis, useTests } from '../hooks';
import { testOutcome } from '../lib/analysis';
import { formatDateTime } from '../lib/format';
import { TECHNIQUE_LABEL, type Technique } from '../lib/types';
import { STAGE_LABEL } from './TestHome';

export function History() {
  const tests = useTests();
  const skis = useSkis();
  const skiMap = useSkiMap(skis);
  const [tech, setTech] = useState<'alle' | Technique>('alle');

  const rows = useMemo(
    () =>
      (tests ?? [])
        .filter((t) => tech === 'alle' || t.technique === tech)
        .map((t) => ({ test: t, winner: t.stage === 'ferdig' ? testOutcome(t).bracket?.champion ?? null : null })),
    [tests, tech],
  );

  return (
    <>
      <TopBar title="Historikk" />
      <main>
        <Segmented
          value={tech}
          options={[
            { value: 'alle', label: 'Alle' },
            { value: 'skoyting', label: TECHNIQUE_LABEL.skoyting },
            { value: 'klassisk', label: TECHNIQUE_LABEL.klassisk },
          ]}
          onChange={setTech}
        />
        {!tests ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="empty">Ingen tester ennå.</p>
        ) : (
          <ul className="list">
            {rows.map(({ test: t, winner }) => (
              <li key={t.id}>
                <a className="row" href={`#/test/${t.id}`}>
                  <span className="grow">
                    <div>
                      <b>{formatDateTime(t.date)}</b> · {TECHNIQUE_LABEL[t.technique]}
                    </div>
                    <div className="sub" style={{ whiteSpace: 'normal' }}>
                      {conditionsText(t.conditions, { place: true }) || 'Ingen forhold registrert'}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      {t.stage === 'ferdig' ? (
                        <>
                          🏆 <span className="ski-name" style={{ fontSize: '1.15rem' }}>{winner ? skiMap.get(winner)?.name : '?'}</span>{' '}
                          <span className="muted small">av {t.skiIds.length} ski</span>
                        </>
                      ) : (
                        <span className="badge warn">{STAGE_LABEL[t.stage]}</span>
                      )}
                    </div>
                  </span>
                  <span className="chev">›</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
