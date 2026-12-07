import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { prefersReducedMotion } from '../router';

const CloseContext = createContext<() => void>(() => undefined);

/** Lukker arket med animasjon. Brukes av innhold inne i <Modal>. */
export function useModalClose() {
  return useContext(CloseContext);
}

const EXIT_MS = 220;

/** Ark som glir opp nedenfra og ned igjen når det lukkes. */
export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setTimeout(() => onCloseRef.current(), prefersReducedMotion() ? 0 : EXIT_MS);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [close]);

  // Rendres direkte i <body> så arket alltid ligger øverst, uansett animasjoner på siden.
  return createPortal(
    <CloseContext.Provider value={close}>
      <div className={`modal-backdrop ${closing ? 'closing' : ''}`} onClick={close}>
        <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      </div>
    </CloseContext.Provider>,
    document.body,
  );
}

function CancelButton() {
  const close = useModalClose();
  return (
    <button className="btn block secondary" onClick={close}>
      Avbryt
    </button>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal onClose={onCancel}>
      <h2>{title}</h2>
      <div>{message}</div>
      <div className="stack" style={{ marginTop: 18 }}>
        <button className={`btn block big ${danger ? 'danger solid' : ''}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <CancelButton />
      </div>
    </Modal>
  );
}
