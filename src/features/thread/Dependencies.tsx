import { IconClose, IconPlus } from "../../shared/icons";
import { Menu } from "../../shared/Menu";
import { animateList } from "../../shared/motion";
import type { Task, TaskPatch } from "../../shared/types";
import { t } from "../../shared/i18n";

type Props = { canEdit: boolean; task: Task; tasks: Task[]; onUpdate: (id: number, patch: TaskPatch) => void; onOpenTask: (id: number) => void };

export function Dependencies({ canEdit, task, tasks, onUpdate, onOpenTask }: Props) {
  const upstream = task.deps.map((id) => tasks.find((x) => x.id === id)).filter((t): t is Task => !!t);
  const downstream = tasks.filter((x) => x.deps.includes(task.id));
  const candidates = tasks.filter((x) => x.id !== task.id && !task.deps.includes(x.id));

  return (
    <div className="deps">
      <div className="dep-row" ref={animateList}>
        <span className="dep-label">{t.thread.dependsOn}</span>
        {upstream.map((dep) => (
          <span key={dep.id} className="chip">
            <button type="button" className="chip-main" onClick={() => onOpenTask(dep.id)} title={`${dep.title} · ${t.status[dep.status]}`}>
              <span className={`dot dot-${dep.status}`} />
              {dep.title}
            </button>
            {canEdit && (
<button type="button" className="chip-x" aria-label={t.thread.removeDep} onClick={() => onUpdate(task.id, { deps: task.deps.filter((d) => d !== dep.id) })}>
              <IconClose width={10} height={10} />
            </button>
)}
          </span>
        ))}
        {canEdit && candidates.length > 0 && (
          // El <span> aísla el desplegable de animateList, que le pisaría la posición.
          <span>
            <Menu
              className="add-dep"
              align="start"
              label={t.thread.addDep}
              trigger={
                <>
                  <IconPlus width={11} height={11} />
                  {t.common.add}
                </>
              }
              items={candidates.map((c) => ({ label: c.title, icon: <span className={`dot dot-${c.status}`} />, onSelect: () => onUpdate(task.id, { deps: [...task.deps, c.id] }) }))}
            />
          </span>
        )}
        {!upstream.length && (!canEdit || !candidates.length) && <span className="muted">—</span>}
      </div>
      {downstream.length > 0 && (
        <div className="dep-row" ref={animateList}>
          <span className="dep-label">{t.thread.blocks}</span>
          {downstream.map((dep) => (
            <span key={dep.id} className="chip">
              <button type="button" className="chip-main" onClick={() => onOpenTask(dep.id)} title={dep.title}>
                <span className={`dot dot-${dep.status}`} />
                {dep.title}
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
