import { useSyncExternalStore } from 'react';

interface ToastItem {
  id: number;
  text: string;
  leaving: boolean;
}

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Kort bekreftelse øverst på skjermen, f.eks. «Heat lagret». */
export function toast(text: string, ms = 2000) {
  const id = ++seq;
  items = [...items.slice(-2), { id, text, leaving: false }];
  emit();
  setTimeout(() => {
    items = items.map((t) => (t.id === id ? { ...t, leaving: true } : t));
    emit();
    setTimeout(() => {
      items = items.filter((t) => t.id !== id);
      emit();
    }, 260);
  }, ms);
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
  );
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.leaving ? 'leaving' : ''}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
