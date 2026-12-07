import { useMemo, useState } from 'react';
import { Loading, PlusIcon, Segmented, TopBar } from '../components/Layout';
import { sortSkis, useSkis } from '../hooks';
import { TECHNIQUE_LABEL, type Technique } from '../lib/types';
import { navigate } from '../router';

const TECH_KEY = 'skipark.technique';

export function getSavedTechnique(): Technique {
  return localStorage.getItem(TECH_KEY) === 'klassisk' ? 'klassisk' : 'skoyting';
}

export function saveTechnique(t: Technique) {
  localStorage.setItem(TECH_KEY, t);
}

export function SkiList() {
  const skis = useSkis();
  const [tech, setTech] = useState<Technique>(getSavedTechnique);
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const list = useMemo(() => {
    if (!skis) return [];
    const query = q.trim().toLocaleLowerCase('nb');
    return sortSkis(
      skis.filter(
        (s) =>
          s.technique === tech &&
          s.archived === showArchived &&
          (!query || [s.name, s.grind, s.base, s.notes].some((f) => f.toLocaleLowerCase('nb').includes(query))),
      ),
    );
  }, [skis, tech, q, showArchived]);

  const archivedCount = skis?.filter((s) => s.technique === tech && s.archived).length ?? 0;

  return (
    <>
      <TopBar
        title="Skipark"
        right={
          <button className="glass-btn circle" aria-label="Ny ski" onClick={() => navigate(`/ski/ny?tek=${tech}`)}>
            <PlusIcon />
          </button>
        }
      />
      <main>
        <Segmented
          value={tech}
          options={[
            { value: 'skoyting', label: TECHNIQUE_LABEL.skoyting },
            { value: 'klassisk', label: TECHNIQUE_LABEL.klassisk },
          ]}
          onChange={(t) => {
            setTech(t);
            saveTechnique(t);
          }}
        />
        <input
          type="search"
          placeholder="Søk i navn, slip, såle, notater"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Søk"
          enterKeyHint="search"
        />
        {showArchived && <div className="banner info">Viser arkiverte ski</div>}
        {!skis ? (
          <Loading />
        ) : list.length === 0 ? (
          <div className="empty">
            {q ? 'Ingen treff.' : showArchived ? 'Ingen arkiverte ski.' : `Ingen ski for ${TECHNIQUE_LABEL[tech].toLowerCase()} ennå.`}
            {!q && !showArchived && (
              <p>
                <button className="btn" onClick={() => navigate(`/ski/ny?tek=${tech}`)}>
                  + Legg til første ski
                </button>
              </p>
            )}
          </div>
        ) : (
          <ul className="list" style={{ marginTop: 12 }}>
            {list.map((s) => (
              <li key={s.id}>
                <a className="row" href={`#/ski/${s.id}`}>
                  <span className="ski-name">{s.name}</span>
                  <span className="grow">
                    <div>{s.grind || <span className="muted">Uten slip</span>}</div>
                    <div className="sub">{[s.base && `Såle: ${s.base}`, s.notes].filter(Boolean).join(' · ')}</div>
                  </span>
                  <span className="chev">›</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {(archivedCount > 0 || showArchived) && (
          <button className="btn block secondary" style={{ marginTop: 20 }} onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Tilbake til aktive ski' : `Vis arkiverte (${archivedCount})`}
          </button>
        )}
      </main>
    </>
  );
}
