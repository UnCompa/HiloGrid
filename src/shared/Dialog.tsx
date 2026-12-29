import { type FormEvent, useEffect, useRef } from "react";

type Props = {
  title: string;
  confirmLabel: string;
  onClose: () => void;
  /** Recibe el texto si hay campo; si no, una cadena vacía. */
  onConfirm: (value: string) => void;
  input?: { label: string; initial: string; maxLength: number; type?: "text" | "password" };
  danger?: boolean;
};

/** <dialog> modal nativo: atrapa el foco y se cierra con Esc sin código propio. */
export function Dialog({ title, confirmLabel, onClose, onConfirm, input, danger }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("value") ?? "").trim();
    if (input && !value) return;
    onConfirm(value);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      onClose={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <form onSubmit={submit}>
        <h3>{title}</h3>
        {input && <input name="value" type={input.type} aria-label={input.label} defaultValue={input.initial} maxLength={input.maxLength} />}
        <div className="dialog-actions">
          <button type="button" className="ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className={danger ? "primary danger" : "primary"}>{confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}
