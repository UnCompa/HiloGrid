import { IconClose, IconPlus } from "../../shared/icons";
import { Menu } from "../../shared/Menu";
import { animateList } from "../../shared/motion";
import { STATUS_LABEL, type Task, type TaskPatch } from "../../shared/types";

type Props = { canEdit: boolean; task: Task; tasks: Task[]; onUpdate: (id: number, patch: TaskPatch) => void; onOpenTask: (id: number) => void };

export function Dependencies({ canEdit, task, tasks, onUpdate, onOpenTask }: Props) {
  const upstream = task.deps.map((id) => tasks.find((t) => t.id === id)).filter((t): t is Task => !!t);
  const downstream = tasks.filter((t) => t.deps.includes(task.id));
  const candidates = tasks.filter((t) => t.id !== task.id && !task.deps.includes(t.id));

  return (
    <div className="deps">
      <div className="dep-row" ref={animateList}>
        <span className="dep-label">Depende de</span>
        {upstream.map((t) => (
          <span key={t.id} className="chip">
            <button type="button" className="chip-main" onClick={() => onOpenTask(t.id)} title={`${t.title} · ${STATUS_LABEL[t.status]}`}>
              <span className={`dot dot-${t.status}`} />
              {t.title}
            </button>
            {canEdit && (
<button type="button" className="chip-x" aria-label="Quitar dependencia" onClick={() => onUpdate(task.id, { deps: task.deps.filter((d) => d !== t.id) })}>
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
              label="Añadir dependencia"
              trigger={
                <>
                  <IconPlus width={11} height={11} />
                  Añadir
                </>
              }
              items={candidates.map((t) => ({ label: t.title, icon: <span className={`dot dot-${t.status}`} />, onSelect: () => onUpdate(task.id, { deps: [...task.deps, t.id] }) }))}
            />
          </span>
        )}
        {!upstream.length && (!canEdit || !candidates.length) && <span className="muted">—</span>}
      </div>
      {downstream.length > 0 && (
        <div className="dep-row" ref={animateList}>
          <span className="dep-label">Bloquea a</span>
          {downstream.map((t) => (
            <span key={t.id} className="chip">
              <button type="button" className="chip-main" onClick={() => onOpenTask(t.id)} title={t.title}>
                <span className={`dot dot-${t.status}`} />
                {t.title}
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
