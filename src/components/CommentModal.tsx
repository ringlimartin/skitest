import { useState } from 'react';
import { setComment } from '../db';
import type { Ski } from '../lib/types';
import { Modal, useModalClose } from './Modal';
import { toast } from './Toast';

const SUGGESTIONS = [
  'Lett å gå på',
  'Tung i starten',
  'God på flata',
  'God i utforkjøring',
  'Ustabil i svingene',
  'Stabil',
  'Suger',
  'Rask topp',
];

export function CommentModal(props: { testId: string; ski: Ski | undefined; initial: string; onClose: () => void }) {
  return (
    <Modal onClose={props.onClose}>
      <CommentForm {...props} />
    </Modal>
  );
}

function CommentForm({ testId, ski, initial }: { testId: string; ski: Ski | undefined; initial: string }) {
  const close = useModalClose();
  const [text, setText] = useState(initial);
  const save = async (value: string) => {
    if (ski) await setComment(testId, ski.id, value);
    if (value.trim() !== initial.trim()) toast(value.trim() ? 'Kommentar lagret' : 'Kommentar fjernet');
    close();
  };
  const add = (s: string) => {
    const t = text.trim();
    setText(t ? `${t}${/[.!?]$/.test(t) ? '' : ','} ${s.toLocaleLowerCase('nb')}` : s);
  };
  return (
    <>
      <h2>
        Følelse – <span className="ski-name">{ski?.name ?? '?'}</span>
      </h2>
      <p className="muted small">Gjelder skien i denne testen.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="F.eks. «lett å gå på», «tung i starten»"
        maxLength={300}
        aria-label="Kommentar om følelse"
      />
      <div className="chips" style={{ margin: '10px 0' }}>
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" className="chip" onClick={() => add(s)}>
            + {s}
          </button>
        ))}
      </div>
      <div className="stack">
        <button className="btn block big" onClick={() => save(text)}>
          Lagre kommentar
        </button>
        <div className="btn-row" style={{ margin: 0 }}>
          {initial && (
            <button className="btn danger" onClick={() => save('')}>
              Fjern
            </button>
          )}
          <button className="btn secondary" onClick={close}>
            Avbryt
          </button>
        </div>
      </div>
    </>
  );
}

/** Knapp som viser kommentaren (eller «Legg til følelse») og åpner redigering. */
export function CommentButton({ text, onClick, compact }: { text?: string; onClick: () => void; compact?: boolean }) {
  if (compact)
    return (
      <button
        type="button"
        className={`icon-btn ${text ? 'has' : ''}`}
        onClick={onClick}
        aria-label={text ? `Kommentar: ${text}` : 'Legg til kommentar om følelse'}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 5h16v11H9l-5 4z" strokeLinejoin="round" />
          {text && <path d="M8 9.5h8M8 12.5h5" strokeLinecap="round" />}
        </svg>
      </button>
    );
  return (
    <button type="button" className={`comment-btn ${text ? 'has' : ''}`} onClick={onClick}>
      {text ? `«${text}»` : '+ Kommentar om følelse'}
    </button>
  );
}
