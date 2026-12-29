import { useState } from "react";
import { cx } from "../../shared/lib";
import { TAG_ICON } from "../../shared/parts";
import { LIMITS, type Tag, TAGS } from "../../shared/types";

/** Caja de nota nueva. El texto solo se borra si el envío tuvo éxito. */
export function Composer({ onSend }: { onSend: (text: string, tag: Tag | null) => Promise<boolean> }) {
  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState<Tag | null>(null);
  const [sending, setSending] = useState(false);

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    if (await onSend(text, tag)) {
      setDraft((d) => (d.trim() === text ? "" : d));
      setTag(null);
    }
    setSending(false);
  }

  return (
    <footer className="composer">
      <textarea
        value={draft}
        rows={2}
        maxLength={LIMITS.body}
        aria-label="Nueva nota"
        placeholder="Añade una nota o actualización…  (Enter envía · Shift+Enter nueva línea)"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="composer-row">
        {TAGS.map((t) => {
          const Icon = TAG_ICON[t.key];
          return (
            <button key={t.key} type="button" className={cx("pill tagpick", tag === t.key && "on")} aria-pressed={tag === t.key} onClick={() => setTag(tag === t.key ? null : t.key)}>
              <Icon />{t.label}
            </button>
          );
        })}
        <span className="spacer" />
        <button type="button" className="primary" onClick={send} disabled={!draft.trim() || sending}>Enviar</button>
      </div>
    </footer>
  );
}
