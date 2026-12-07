import { useRegisterSW } from 'virtual:pwa-register/react';

/** Viser «Ny versjon» når en oppdatering er lastet ned. Oppdaterer aldri midt i en test uten at du trykker. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span style={{ flex: 1 }}>Ny versjon av appen er klar.</span>
      <button className="btn" onClick={() => updateServiceWorker(true)}>
        Oppdater
      </button>
      <button className="btn secondary" style={{ color: 'inherit', borderColor: 'currentColor' }} onClick={() => setNeedRefresh(false)}>
        Senere
      </button>
    </div>
  );
}
