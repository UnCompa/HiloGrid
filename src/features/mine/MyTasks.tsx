import { type ReactNode, useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { t } from "../../shared/i18n";
import { Logo } from "../../shared/Logo";
import { PriorityTag, Signals } from "../../shared/parts";
import { attempt } from "../../shared/toast";
import { type MyTask, type Project, STATUS_KEYS } from "../../shared/types";
import { sortTasks } from "../board/logic";

type Props = {
  /** Cambia con cada aviso en vivo: es la señal para volver a pedir la lista. */
  projects: Project[];
  /** Menú de usuario para pantallas estrechas. */
  menu: ReactNode;
  onOpen: (projectId: number, taskId?: number) => void;
};

/** Todo lo asignado a mí, agrupado por estado y con lo más prioritario primero. */
export function MyTasks({ projects, menu, onOpen }: Props) {
  const [tasks, setTasks] = useState<MyTask[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (current: () => boolean = () => true) => {
    const ok = await attempt(t.mine.loadFailed, async () => {
      const next = await api.myTasks();
      if (current()) setTasks(next);
    });
    if (current()) setFailed(!ok);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `projects` es el disparador de la recarga
  useEffect(() => {
    let current = true;
    void load(() => current);
    return () => {
      current = false;
    };
  }, [projects, load]);

  const sorted = sortTasks(tasks ?? [], { key: "priority", dir: "desc" }) as MyTask[];

  return (
    <div className="overview">
      <div className="title-row ov-header">
        <div className="mobile-only"><Logo /></div>
        <h2>{t.mine.title}</h2>
        <span className="spacer" />
        <button type="button" className="ghost mobile-only" onClick={() => onOpen(0)}>{t.overview.back}</button>
        <div className="mobile-only">{menu}</div>
      </div>
      {!tasks ? (
        <div className="empty">
          {failed ? <button type="button" className="primary" onClick={() => load()}>{t.common.retry}</button> : <p>{t.common.loading}</p>}
        </div>
      ) : !tasks.length ? (
        <p className="muted">{t.mine.empty}</p>
      ) : (
        <div className="ov-feeds">
          {STATUS_KEYS.map((status) => {
            const list = sorted.filter((task) => task.status === status);
            if (!list.length) return null;
            return (
              <section key={status} className="ov-feed" aria-label={t.status[status]}>
                <h3><span className={`dot dot-${status}`} /> {t.status[status]} <span className="muted">{list.length}</span></h3>
                <ul>
                  {list.map((task) => (
                    <li key={task.id}>
                      <button type="button" className="ov-item" onClick={() => onOpen(task.project_id, task.id)}>
                        <span className="ov-item-title">{task.title}</span>
                        <span className="card-meta">
                          <PriorityTag priority={task.priority} />
                          <Signals task={task} />
                        </span>
                        <span className="ov-item-meta">{task.project_name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
