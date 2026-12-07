import type { CSSProperties, ReactNode } from 'react';
import { navigate, setNextDirection } from '../router';

export function TopBar({ title, back, right }: { title: string; back?: string; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back !== undefined && (
        <button className="back" onClick={() => navigate(back, { dir: 'back' })} aria-label="Tilbake">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Tilbake
        </button>
      )}
      <h1>{title}</h1>
      {right}
    </header>
  );
}

const icons: Record<string, ReactNode> = {
  ski: <path d="M7 21L17 3M11 21L21 3M4 18l4 2M14 18l4 2" />,
  test: <path d="M5 4v16M5 5h11l-2 3.5L16 12H5" />,
  historikk: <path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4" />,
  analyse: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  innstillinger: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
};

const tabs = [
  { id: 'ski', label: 'Skipark' },
  { id: 'test', label: 'Test' },
  { id: 'historikk', label: 'Historikk' },
  { id: 'analyse', label: 'Beste ski' },
  { id: 'innstillinger', label: 'Innstillinger' },
];

export function TabBar({ active }: { active: string }) {
  return (
    <nav className="tabbar">
      {tabs.map((t) => (
        <a key={t.id} href={`#/${t.id}`} className={active === t.id ? 'active' : ''} onClick={() => setNextDirection('tab')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icons[t.id]}
          </svg>
          {t.label}
        </a>
      ))}
    </nav>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="segmented"
      role="tablist"
      style={{ '--n': options.length, '--i': Math.max(0, options.findIndex((o) => o.value === value)) } as CSSProperties}
    >
      <span className="seg-indicator" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Loading() {
  return <p className="empty">Laster …</p>;
}
