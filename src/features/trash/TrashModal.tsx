import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Dialog } from "../../shared/Dialog";
import { timeAgo } from "../../shared/lib";
import { Modal } from "../../shared/Modal";
import { animateList, collapse } from "../../shared/motion";
import { attempt } from "../../shared/toast";
import type { Trash } from "../../shared/types";
import { t } from "../../shared/i18n";

type Item = { kind: "projects" | "tasks"; id: number; name: string; project_name?: string; deleted_at: string };

export function TrashModal({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [purging, setPurging] = useState<Item | null>(null);

  const load = useCallback(
    () =>
      attempt(t.trash.loadFailed, async () => {
        const { projects, tasks }: Trash = await api.trash();
        setItems([
          ...projects.map((p) => ({ ...p, kind: "projects" as const })),
          ...tasks.map((task) => ({ ...task, kind: "tasks" as const, name: task.title })),
        ]);
      }),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  // El tablero se entera por SSE; aquí solo se recarga la lista.
  const run = (item: Item, what: string, action: () => Promise<unknown>) =>
    collapse(`[data-row="${item.kind}-${item.id}"]`, async () => {
      const ok = await attempt(what, action);
      await load();
      return ok;
    });

  return (
    <Modal title={t.trash.title} onClose={onClose}>
      <p className="muted">{t.trash.note}</p>
      <ul className="rows" ref={animateList}>
        {items?.map((item) => (
          <li key={`${item.kind}-${item.id}`} data-row={`${item.kind}-${item.id}`}>
            <span>
              {item.name} <span className="muted">· {item.kind === "projects" ? t.trash.project : t.trash.taskOf(item.project_name!)} · {timeAgo(item.deleted_at)}</span>
            </span>
            <span className="inline">
              <button type="button" className="ghost small" aria-label={t.trash.restoreLabel(item.name)} onClick={() => run(item, t.trash.restoreFailed, () => api.restore(item.kind, item.id))}>{t.trash.restore}</button>
              <button type="button" className="ghost small" aria-label={t.trash.purgeLabel(item.name)} onClick={() => setPurging(item)}>{t.trash.purge}</button>
            </span>
          </li>
        ))}
      </ul>
      {items?.length === 0 && <p className="muted">{t.trash.empty}</p>}

      {purging && (
        <Dialog
          title={(purging.kind === "projects" ? t.trash.purgeProject : t.trash.purgeTask)(purging.name)}
          confirmLabel={t.trash.purge}
          danger
          onClose={() => setPurging(null)}
          onConfirm={() => run(purging, t.trash.purgeFailed, () => api.purge(purging.kind, purging.id))}
        />
      )}
    </Modal>
  );
}
