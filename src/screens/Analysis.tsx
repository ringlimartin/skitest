import { useMemo, useState } from 'react';
import { Loading, Segmented, TopBar } from '../components/Layout';
import { NumberField } from '../components/NumberField';
import { useSkiMap, useSkis, useTests } from '../hooks';
import { bestSkis, LOW_DATA_LIMIT, type ConditionFilter } from '../lib/analysis';
import { formatNumber } from '../lib/format';
import { SNOW_TYPE_LABEL, SNOW_TYPES, TECHNIQUE_LABEL, type SnowType, type Technique } from '../lib/types';
import { getSavedTechnique } from './SkiList';

const FILTER_KEY = 'skipark.analysisFilter';

function loadFilter(): ConditionFilter {
  try {
    const f = JSON.parse(sessionStorage.getItem(FILTER_KEY) ?? 'null');
    if (f && (f.technique === 'klassisk' || f.technique === 'skoyting')) return f;
  } catch {
    /* ignorer */
  }
  return { technique: getSavedTechnique() };
}

export function Analysis() {
  const tests = useTests();
  const skis = useSkis();
  const skiMap = useSkiMap(skis);
  const [f, setF] = useState<ConditionFilter>(loadFilter);
  const [useHumidity, setUseHumidity] = useState(f.humidityMin != null || f.humidityMax != null);

  const update = (patch: Partial<ConditionFilter>) => {
    const next = { ...f, ...patch };
    setF(next);
    sessionStorage.setItem(FILTER_KEY, JSON.stringify(next));
  };

  const effective: ConditionFilter = useHumidity ? f : { ...f, humidityMin: null, humidityMax: null };
  const result = useMemo(() => (tests ? bestSkis(tests, effective) : null), [tests, JSON.stringify(effective)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <TopBar title="Beste ski for forhold" />
      <main>
        <Segmented
          value={f.technique}
          options={[
            { value: 'skoyting' as Technique, label: TECHNIQUE_LABEL.skoyting },
            { value: 'klassisk' as Technique, label: TECHNIQUE_LABEL.klassisk },
          ]}
          onChange={(t) => update({ technique: t })}
        />
        <span className="field-label">Snøtemperatur (fra – til)</span>
        <div className="grid2">
          <NumberField value={f.snowTempMin} onChange={(v) => update({ snowTempMin: v })} allowNegative defaultNegative placeholder="fra" unit="°" />
          <NumberField value={f.snowTempMax} onChange={(v) => update({ snowTempMax: v })} allowNegative defaultNegative placeholder="til" unit="°" />
        </div>
        <div className="chips" style={{ margin: '8px 0 4px' }}>
          {[
            ['Under −10', null, -10.1],
            ['−10 til −5', -10, -5.1],
            ['−5 til −1', -5, -1.1],
            ['−1 og varmere', -1, null],
          ].map(([label, min, max]) => (
            <button
              key={label as string}
              className="chip"
              style={{ minHeight: 44 }}
              onClick={() => update({ snowTempMin: min as number | null, snowTempMax: max as number | null })}
            >
              {label}
            </button>
          ))}
          {(f.snowTempMin != null || f.snowTempMax != null) && (
            <button className="chip" style={{ minHeight: 44 }} onClick={() => update({ snowTempMin: null, snowTempMax: null })}>
              Alle temp.
            </button>
          )}
        </div>
        <div className="field">
          <span className="field-label">Snøtype</span>
          <div className="chips">
            <button className={`chip ${!f.snowType ? 'on' : ''}`} onClick={() => update({ snowType: null })}>
              Alle
            </button>
            {SNOW_TYPES.map((s: SnowType) => (
              <button key={s} className={`chip ${f.snowType === s ? 'on' : ''}`} onClick={() => update({ snowType: s })}>
                {SNOW_TYPE_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        <button className={`chip ${useHumidity ? 'on' : ''}`} onClick={() => setUseHumidity(!useHumidity)}>
          {useHumidity ? '✓ ' : ''}Filtrer på luftfuktighet
        </button>
        {useHumidity && (
          <div className="grid2" style={{ marginTop: 10 }}>
            <NumberField value={f.humidityMin} onChange={(v) => update({ humidityMin: v })} placeholder="fra" unit="%" />
            <NumberField value={f.humidityMax} onChange={(v) => update({ humidityMax: v })} placeholder="til" unit="%" />
          </div>
        )}

        <h2>Resultat</h2>
        {!result || !skis ? (
          <Loading />
        ) : (
          <>
            <p className={result.matchingTests < LOW_DATA_LIMIT ? 'banner warn' : 'muted'}>
              {result.matchingTests === 0
                ? 'Ingen fullførte tester passer disse forholdene.'
                : `${result.matchingTests} ${result.matchingTests === 1 ? 'test passer' : 'tester passer'}.`}
              {result.matchingTests > 0 && result.matchingTests < LOW_DATA_LIMIT && ' Lite datagrunnlag – tolk med forsiktighet.'}
            </p>
            {result.rows.map((r, i) => {
              const s = skiMap.get(r.skiId);
              const low = r.tests < LOW_DATA_LIMIT;
              return (
                <a key={r.skiId} className="result" href={`#/ski/${r.skiId}`} style={{ textDecoration: 'none', color: 'var(--text)' }}>
                  <span className="place">{i + 1}</span>
                  <span className="ski-name">
                    {s?.name ?? '?'}
                    {s?.archived && <span className="badge" style={{ marginLeft: 6 }}>arkivert</span>}
                  </span>
                  <span className="cm">{formatNumber(r.avgCmBehind, 0)} cm</span>
                  <span className="details">
                    Snittplass {formatNumber(r.avgPlace, 1)} · relativ {formatNumber(r.avgRelative * 100, 0)} % · {r.tests}{' '}
                    {r.tests === 1 ? 'test' : 'tester'} · {r.wins} {r.wins === 1 ? 'seier' : 'seire'}
                    {s?.grind ? ` · ${s.grind}` : ''}
                  </span>
                  {low && (
                    <span className="details" style={{ gridColumn: '2 / 4' }}>
                      <span className="badge warn">Lite data (under {LOW_DATA_LIMIT} tester)</span>
                    </span>
                  )}
                </a>
              );
            })}
            {result.rows.length > 0 && (
              <p className="muted small">
                Sortert etter gjennomsnittlig relativ plassering ((plass − 1) / (antall − 1), 0 % = alltid best), deretter snitt cm
                bak vinner.
              </p>
            )}
          </>
        )}
      </main>
    </>
  );
}
