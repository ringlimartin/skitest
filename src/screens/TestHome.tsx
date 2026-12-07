import { conditionsText } from '../components/conditions';
import { Loading, TopBar } from '../components/Layout';
import { createTest } from '../db';
import { useTests } from '../hooks';
import { formatDateTime } from '../lib/format';
import { TECHNIQUE_LABEL, type Technique } from '../lib/types';
import { navigate } from '../router';

export const STAGE_LABEL = {
  forhold: 'Forhold',
  utvalg: 'Velger ski',
  oppsett: 'Oppsett',
  pagar: 'Pågår',
  ferdig: 'Ferdig',
} as const;

export function TestHome() {
  const tests = useTests();
  const start = async (t: Technique) => {
    const id = await createTest(t);
    navigate(`/test/${id}`);
  };
  const ongoing = tests?.filter((t) => t.stage !== 'ferdig') ?? [];
  return (
    <>
      <TopBar title="Test" />
      <main>
        {!tests ? (
          <Loading />
        ) : (
          <>
            {ongoing.length > 0 && (
              <>
                <h2 style={{ marginTop: 4 }}>Fortsett</h2>
                <ul className="list">
                  {ongoing.map((t) => (
                    <li key={t.id}>
                      <a className="row selected" href={`#/test/${t.id}`}>
                        <span className="grow">
                          <div>
                            <b>{TECHNIQUE_LABEL[t.technique]}</b> · {formatDateTime(t.date)}
                          </div>
                          <div className="sub">
                            <span className="badge warn">{STAGE_LABEL[t.stage]}</span> {t.skiIds.length > 0 && `${t.skiIds.length} ski`}
                            {conditionsText(t.conditions) && ` · ${conditionsText(t.conditions)}`}
                          </div>
                        </span>
                        <span className="chev">›</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2>Ny glidtest</h2>
            <p className="muted">Velg teknikk. For klassisk testes bare glid.</p>
            <div className="stack">
              <button className="btn block big" onClick={() => start('skoyting')}>
                Ny test – Skøyting
              </button>
              <button className="btn block big" onClick={() => start('klassisk')}>
                Ny test – Klassisk
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
