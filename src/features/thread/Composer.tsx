import { useId, useRef, useState } from "react";
import { typingMention } from "../../../shared/mentions";
import { cx } from "../../shared/lib";
import { Assignee, TAG_ICON } from "../../shared/parts";
import { type Assignable, LIMITS, type Tag, TAG_KEYS } from "../../shared/types";
import { t } from "../../shared/i18n";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function suggest(people: Assignable[], query: string) {
  const q = plain(query);
  const found = people.filter((p) => plain(p.username).startsWith(q) || plain(p.name).split(/\s+/).some((w) => w.startsWith(q)));
  // Escrito entero y sin alternativas: la lista sobra y Enter envía.
  return found.length === 1 && plain(found[0].username) === q ? [] : found.slice(0, 6);
}

/** Caja de nota nueva. El texto solo se borra si el envío tuvo éxito. */
export function Composer({ people, onSend }: { people: Assignable[]; onSend: (text: string, tag: Tag | null) => Promise<boolean> }) {
  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState<Tag | null>(null);
  const [sending, setSending] = useState(false);

  // Autocompletado de menciones: se busca justo antes del cursor.
  const field = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [caret, setCaret] = useState<number | null>(null); // null = cerrado
  const [active, setActive] = useState(0);
  const query = caret === null ? null : typingMention(draft.slice(0, caret));
  const matches = query === null ? [] : suggest(people, query);
  const current = matches[Math.min(active, matches.length - 1)];

  function pick(person: Assignable) {
    const start = caret! - query!.length - 1;
    const head = `${draft.slice(0, start)}@${person.username} `;
    setDraft(head + draft.slice(caret!));
    setCaret(null);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(head.length, head.length);
    });
  }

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
      {current && (
        <div className="mention-list" id={listId} role="listbox" aria-label={t.thread.mentions}>
          {matches.map((person) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: el teclado lo gestiona el campo (aria-activedescendant)
            <div
              key={person.user_id}
              id={`${listId}-${person.user_id}`}
              role="option"
              tabIndex={-1}
              aria-selected={person === current}
              className={cx("palette-item", person === current && "active")}
              onPointerDown={(e) => e.preventDefault()} // el foco se queda en el campo
              onClick={() => pick(person)}
            >
              <Assignee name={person.name} />
              <span className="palette-label">{person.name}</span>
              <span className="palette-hint">@{person.username}</span>
            </div>
          ))}
        </div>
      )}
      <output className="sr-only">{current ? t.thread.mentionCount(matches.length) : ""}</output>
      <textarea
        ref={field}
        value={draft}
        rows={2}
        maxLength={LIMITS.body}
        aria-label={t.thread.newNote}
        placeholder={t.thread.notePlaceholder}
        aria-autocomplete="list"
        aria-controls={current ? listId : undefined}
        aria-activedescendant={current ? `${listId}-${current.user_id}` : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setCaret(e.target.selectionStart);
          setActive(0);
        }}
        onSelect={(e) => caret !== null && setCaret(e.currentTarget.selectionStart)}
        onBlur={() => setCaret(null)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (current) {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step) {
              e.preventDefault();
              setActive((matches.indexOf(current) + step + matches.length) % matches.length);
              return;
            }
            if ((e.key === "Enter" && !e.shiftKey) || (e.key === "Tab" && !e.shiftKey)) {
              e.preventDefault();
              pick(current);
              return;
            }
            if (e.key === "Escape") {
              e.stopPropagation(); // solo cierra la lista, no el panel
              setCaret(null);
              return;
            }
          }
          if (e.key === "Enter" && !e.shiftKey) {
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
