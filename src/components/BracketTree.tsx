import { roundName, type Bracket, type Heat } from '../lib/bracket';
import type { Ski } from '../lib/types';

function Row({ id, win, lose, cm, skiMap }: { id: string | null; win: boolean; lose: boolean; cm?: number | null; skiMap: Map<string, Ski> }) {
  return (
    <div className={`t-row ${win ? 'win' : ''} ${lose ? 'lose' : ''}`}>
      <span>{id ? (skiMap.get(id)?.name ?? '?') : '—'}</span>
      {win && cm !== undefined && cm !== null && <span>+{cm}</span>}
    </div>
  );
}

/** Hele utslagstreet, rundevis i kolonner (scroll sidelengs). */
export function BracketTree({
  bracket,
  skiMap,
  onHeat,
}: {
  bracket: Bracket;
  skiMap: Map<string, Ski>;
  onHeat?: (heat: Heat) => void;
}) {
  return (
    <div className="tree-wrap">
      <div className="tree">
        {bracket.rounds.map((round, r) => (
          <div className="tree-col" key={r}>
            <h4>{roundName(r, bracket.totalRounds)}</h4>
            <div className="tree-heats">
              {round.map((heat) => {
                const clickable = !!onHeat && (heat.status === 'ferdig' || heat.status === 'utdatert' || heat.status === 'klar');
                const done = heat.status === 'ferdig';
                return (
                  <button
                    key={heat.key}
                    type="button"
                    className={`tree-heat ${heat.status === 'utdatert' || (heat.staleResult && heat.status === 'venter') ? 'stale' : ''}`}
                    disabled={!clickable}
                    onClick={() => clickable && onHeat?.(heat)}
                  >
                    {heat.status === 'walkover' ? (
                      <>
                        <Row id={heat.winner} win lose={false} skiMap={skiMap} />
                        <div className="t-row lose">
                          <span>walkover</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <Row id={heat.a} win={done && heat.winner === heat.a} lose={done && heat.winner !== heat.a} cm={heat.distanceCm} skiMap={skiMap} />
                        <Row id={heat.b} win={done && heat.winner === heat.b} lose={done && heat.winner !== heat.b} cm={heat.distanceCm} skiMap={skiMap} />
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {bracket.champion && (
          <div className="tree-col" style={{ minWidth: 90 }}>
            <h4>Vinner</h4>
            <div className="tree-heats">
              <div className="tree-heat" style={{ borderColor: 'var(--ok)', fontWeight: 900, fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                🏆 {skiMap.get(bracket.champion)?.name}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
