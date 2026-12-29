import { type ReactNode, useEffect, useRef } from "react";
import { IconClose } from "./icons";
import { leave } from "./motion";
import { t } from "./i18n";

/** <dialog> modal nativo para paneles con contenido propio. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  // close() devuelve el foco y dispara onClose.
  const dismiss = () => leave(ref.current, () => ref.current?.close());
  return (
    <dialog
      ref={ref}
      className="dialog wide"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <header className="modal-head">
        <h3>{title}</h3>
        <button type="button" className="icon-btn" onClick={dismiss} aria-label={t.common.close}>
          <IconClose />
        </button>
      </header>
      {children}
    </dialog>
  );
}
