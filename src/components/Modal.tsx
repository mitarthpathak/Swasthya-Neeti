import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

type ModalProps = { title: string; onClose: () => void; children: ReactNode; side?: boolean; closeLabel?: string };

/** The browser's own <dialog> keeps focus inside, closes on Escape and blocks the page behind it. */
export function Modal({ title, onClose, children, side = false, closeLabel = 'Close' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.();
    };
  }, []);

  return (
    <dialog
      aria-labelledby={titleId}
      className={side ? 'modal modal-side' : 'modal'}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      ref={ref}
    >
      <div className="modal-body">
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button aria-label={closeLabel} className="icon-button" onClick={onClose} type="button">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
