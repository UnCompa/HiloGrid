import { type ReactNode, useEffect, useRef } from "react";
import { IconClose } from "./icons";

/** <dialog> modal nativo para paneles con contenido propio. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="dialog wide" onClose={onClose}>
      <header className="modal-head">
        <h3>{title}</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
          <IconClose />
        </button>
      </header>
      {children}
    </dialog>
  );
}
