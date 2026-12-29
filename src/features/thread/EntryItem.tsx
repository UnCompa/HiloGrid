import { cx, parseDate, timeAgo } from "../../shared/lib";
import { TAG_ICON } from "../../shared/parts";
import { type Entry, TAGS } from "../../shared/types";

export function EntryItem({ entry: e, onResolve }: { entry: Entry; onResolve?: (e: Entry) => void }) {
  const when = <time title={parseDate(e.created_at).toLocaleString("es")}>{timeAgo(e.created_at)}</time>;

  if (e.kind === "change") {
    return (
      <li className="entry change">
        <span className="node" />
        <div>
          <span className="change-text">{e.body}</span>
          <span className="meta"> · {e.author} · {when}</span>
        </div>
      </li>
    );
  }

  const tag = TAGS.find((t) => t.key === e.tag);
  const Icon = e.tag ? TAG_ICON[e.tag] : null;
  return (
    <li className={cx("entry note", e.tag && `tag-${e.tag}`, !!e.resolved && "resolved")}>
      <span className="node" />
      <div className="bubble">
        <div className="meta">
          <b>{e.author}</b> · {when}
          {tag && Icon && (
            <span className="tagchip">
              <Icon />
              {tag.label}
              {e.tag === "blocker" && e.resolved ? " · resuelto" : ""}
            </span>
          )}
        </div>
        <p>{e.body}</p>
        {e.tag === "blocker" && onResolve && (
          <button type="button" className="link" onClick={() => onResolve(e)}>
            {e.resolved ? "Reabrir bloqueo" : "Marcar como resuelto"}
          </button>
        )}
      </div>
    </li>
  );
}
