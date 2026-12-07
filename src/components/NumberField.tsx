import { useEffect, useState } from 'react';
import { formatNumber, parseDecimal } from '../lib/format';

/**
 * Tallfelt tilpasset iPhone: numerisk tastatur (som mangler minus),
 * derfor egen stor ±-knapp. Godtar komma og punktum.
 */
export function NumberField({
  value,
  onChange,
  unit,
  allowNegative = false,
  allowDecimal = true,
  defaultNegative = false,
  placeholder,
  id,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  unit?: string;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  /** Fortegnet som brukes når feltet er tomt (snøtemperatur er nesten alltid minus). */
  defaultNegative?: boolean;
  placeholder?: string;
  id?: string;
}) {
  const fromValue = (v: number | null | undefined) =>
    v === null || v === undefined ? '' : formatNumber(Math.abs(v), Number.isInteger(v) ? 0 : 1);
  const [text, setText] = useState(fromValue(value));
  const [negative, setNegative] = useState(value !== null && value !== undefined ? value < 0 : defaultNegative);

  // Synk ved endring utenfra.
  useEffect(() => {
    const current = parseDecimal(text);
    const signed = current === null ? null : negative ? -current : current;
    if ((value ?? null) !== signed) {
      setText(fromValue(value));
      if (value !== null && value !== undefined && value !== 0) setNegative(value < 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (t: string, neg: boolean) => {
    const n = parseDecimal(t);
    onChange(n === null ? null : neg && n !== 0 ? -n : n);
  };

  return (
    <div className="numfield">
      {allowNegative && (
        <button
          type="button"
          className="sign"
          aria-label={negative ? 'Minus – trykk for pluss' : 'Pluss – trykk for minus'}
          onClick={() => {
            setNegative(!negative);
            emit(text, !negative);
          }}
        >
          {negative ? '−' : '+'}
        </button>
      )}
      <input
        id={id}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        pattern={allowDecimal ? undefined : '[0-9]*'}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          let t = e.target.value;
          // Minus skrevet direkte (f.eks. fra fullt tastatur) styrer fortegnet.
          if (allowNegative && /^\s*[-−]/.test(t)) {
            t = t.replace(/^\s*[-−]/, '');
            setNegative(true);
            setText(t);
            emit(t, true);
            return;
          }
          t = allowDecimal ? t.replace(/[^0-9.,]/g, '') : t.replace(/[^0-9]/g, '');
          setText(t);
          emit(t, negative);
        }}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  );
}
