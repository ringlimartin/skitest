import { useRef } from 'react';

/** true fra første gang verdien endrer seg etter at komponenten ble vist. Brukes for å unngå animasjon ved åpning. */
export function useChangedSinceMount<T>(value: T): boolean {
  const initial = useRef(value);
  const changed = useRef(false);
  if (value !== initial.current) changed.current = true;
  return changed.current;
}
