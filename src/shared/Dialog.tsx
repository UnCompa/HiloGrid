import { type FormEvent, useEffect, useRef } from "react";
import { leave } from "./motion";
import { t } from "./i18n";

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
  // close() devuelve el foco y dispara onClose.
  const dismiss = () => leave(ref.current, () => ref.current?.close());

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ref.current?.dataset.closing !== undefined) return; // ya enviado
    const value = String(new FormData(e.currentTarget).get("value") ?? "").trim();
    if (input && !value) return;
    onConfirm(value);
    dismiss();
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }}
      onClose={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <form onSubmit={submit}>
        <h3>{title}</h3>
        {input && <input name="value" type={input.type} aria-label={input.label} defaultValue={input.initial} maxLength={input.maxLength} />}
        <div className="dialog-actions">
          <button type="button" className="ghost" onClick={dismiss}>{t.common.cancel}</button>
          <button type="submit" className={danger ? "primary danger" : "primary"}>{confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}
