import { useState } from "react";
import { cx } from "../../shared/lib";
import { TAG_ICON } from "../../shared/parts";
import { LIMITS, type Tag, TAG_KEYS } from "../../shared/types";
import { t } from "../../shared/i18n";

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
        aria-label={t.thread.newNote}
        placeholder={t.thread.notePlaceholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="composer-row">
        {TAG_KEYS.map((key) => {
          const Icon = TAG_ICON[key];
          return (
            <button key={key} type="button" className={cx("pill tagpick", tag === key && "on")} aria-pressed={tag === key} onClick={() => setTag(tag === key ? null : key)}>
              <Icon />{t.tag[key]}
            </button>
          );
        })}
        <span className="spacer" />
        <button type="button" className="primary" onClick={send} disabled={!draft.trim() || sending}>{t.thread.send}</button>
      </div>
    </footer>
  );
}
