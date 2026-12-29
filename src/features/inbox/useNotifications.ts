import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { t } from "../../shared/i18n";
import { attempt } from "../../shared/toast";
import type { Notification, Project } from "../../shared/types";

/** `projects` cambia con cada aviso en vivo: es la señal para volver a pedirlas. */
export function useNotifications(projects: Project[]) {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `projects` y `version` solo disparan la recarga
  useEffect(() => {
    let current = true;
    void attempt(t.inbox.loadFailed, async () => {
      const next = await api.notifications();
      if (current) setItems(next);
    }).then((ok) => current && setFailed(!ok));
    return () => {
      current = false;
    };
  }, [projects, version]);

  const mark = async (action: () => Promise<unknown>) => {
    await attempt(t.inbox.markFailed, action);
    reload();
  };

  return {
    items,
    failed,
    reload,
    unread: items?.filter((n) => !n.read_at).length ?? 0,
    read: (id: number) => mark(() => api.readNotification(id)),
    readAll: () => mark(api.readAllNotifications),
  };
}
