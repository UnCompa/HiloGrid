import { useEffect, useState } from "react";
import { api } from "../../shared/api";
import { attempt } from "../../shared/toast";
import type { Entry, Tag, Task } from "../../shared/types";
import { t } from "../../shared/i18n";

export function useThread(task: Task, onChanged: () => void) {
  const [loaded, setLoaded] = useState<{ taskId: number; entries: Entry[] }>({ taskId: task.id, entries: [] });
  const [version, setVersion] = useState(0);

  // Se recarga al cambiar de tarea, cuando cambia su actividad (p. ej. un cambio de estado) o tras enviar.
  // biome-ignore lint/correctness/useExhaustiveDependencies: activity, blockers y version solo disparan la recarga
  useEffect(() => {
    let stale = false;
    attempt(t.thread.loadFailed, async () => {
      const entries = await api.thread(task.id);
      if (!stale) setLoaded({ taskId: task.id, entries });
    });
    return () => {
      stale = true;
    };
  }, [task.id, task.activity, task.blockers, version]);

  const setResolved = (id: number, resolved: 0 | 1) =>
    setLoaded((l) => ({ ...l, entries: l.entries.map((e) => (e.id === id ? { ...e, resolved } : e)) }));

  return {
    entries: loaded.taskId === task.id ? loaded.entries : [],
    async addNote(text: string, tag: Tag | null) {
      const ok = await attempt(t.thread.sendFailed, () => api.addEntry(task.id, text, tag));
      if (ok) {
        setVersion((v) => v + 1);
        onChanged();
      }
      return ok;
    },
    async toggleResolved(entry: Entry) {
      const resolved = entry.resolved ? 0 : 1;
      setResolved(entry.id, resolved);
      const ok = await attempt(t.thread.resolveFailed, () => api.resolveEntry(entry.id, !!resolved));
      if (!ok) setResolved(entry.id, entry.resolved);
      onChanged();
    },
  };
}
