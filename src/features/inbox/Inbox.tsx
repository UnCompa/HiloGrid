import type { ReactNode } from "react";
import { authorName, t } from "../../shared/i18n";
import { cx, parseDate, timeAgo } from "../../shared/lib";
import { Logo } from "../../shared/Logo";
import { animateList } from "../../shared/motion";
import type { useNotifications } from "./useNotifications";

type Props = {
  inbox: ReturnType<typeof useNotifications>;
  /** Menú de usuario para pantallas estrechas. */
  menu: ReactNode;
  onOpen: (projectId: number, taskId?: number) => void;
};

/** Menciones y asignaciones, de la más reciente a la más antigua. */
export function Inbox({ inbox, menu, onOpen }: Props) {
  const { items, failed, unread } = inbox;
  return (
    <div className="overview">
      <div className="title-row ov-header">
        <div className="mobile-only"><Logo /></div>
        <h2>{t.inbox.title}</h2>
        <span className="muted">{t.inbox.unread(unread)}</span>
        <span className="spacer" />
        {unread > 0 && <button type="button" className="ghost" onClick={inbox.readAll}>{t.inbox.readAll}</button>}
        <button type="button" className="ghost mobile-only" onClick={() => onOpen(0)}>{t.overview.back}</button>
        <div className="mobile-only">{menu}</div>
      </div>
      {!items ? (
        <div className="empty">
          {failed ? <button type="button" className="primary" onClick={inbox.reload}>{t.common.retry}</button> : <p>{t.common.loading}</p>}
        </div>
      ) : !items.length ? (
        <p className="muted">{t.inbox.empty}</p>
      ) : (
        <ul className="inbox" ref={animateList}>
          {items.map((n) => (
            <li key={n.id} className={cx(!n.read_at && "unread")}>
              <button
                type="button"
                className="ov-item"
                onClick={() => {
                  if (!n.read_at) inbox.read(n.id);
                  onOpen(n.project_id, n.task_id);
                }}
              >
                {!n.read_at && <span className="sr-only">{t.inbox.unreadItem}</span>}
                <span className="ov-item-title">{t.inbox[n.kind](authorName(n.actor), n.task_title)}</span>
                {n.excerpt && <span className="ov-item-body">{n.excerpt}</span>}
                <span className="ov-item-meta">
                  {n.project_name} · HG-{n.task_id} · <time title={parseDate(n.created_at).toLocaleString()}>{timeAgo(n.created_at)}</time>
                </span>
              </button>
              {!n.read_at && (
                <button type="button" className="ghost small" aria-label={t.inbox.readLabel(n.task_title)} onClick={() => inbox.read(n.id)}>
                  {t.inbox.read}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Contador sobre el acceso a la bandeja; el número también se lee. */
export function UnreadBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <>
      <span className="count-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t.inbox.unread(count)}</span>
    </>
  );
}
