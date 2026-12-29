import { IconBlock, IconDecision, IconNext } from "./icons";
import { cx, initials } from "./lib";
import type { Priority, Tag, Task } from "./types";
import { t } from "./i18n";

export function PriorityTag({ priority, iconOnly }: { priority: Priority; iconOnly?: boolean }) {
  return (
    <span className={cx("prio", `prio-${priority}`)} title={t.board.priorityTitle(t.priority[priority])}>
      <i /><i /><i />
      {!iconOnly && t.priority[priority]}
    </span>
  );
}

export function Assignee({ name, showName = false }: { name: string; showName?: boolean }) {
  return (
    <span className="assignee" title={name || t.common.unassigned}>
      <span className={cx("avatar", !name && "none")}>{name ? initials(name) : ""}</span>
      {showName && <span className="assignee-name">{name || t.common.unassigned}</span>}
    </span>
  );
}

/** Indicadores del hilo: bloqueo activo y decisiones registradas. */
export function Signals({ task }: { task: Task }) {
  return (
    <>
      {task.blockers > 0 && (
        <span className="badge badge-block" title={t.board.activeBlockers(task.blockers)}>
          <IconBlock />{t.board.block}{task.blockers > 1 ? ` ×${task.blockers}` : ""}
        </span>
      )}
      {task.decisions > 0 && (
        <span className="badge" title={t.board.decisionsLogged(task.decisions)}>
          <IconDecision />{task.decisions > 1 ? task.decisions : t.board.decision}
        </span>
      )}
    </>
  );
}

export const TAG_ICON: Record<Tag, typeof IconBlock> = { decision: IconDecision, blocker: IconBlock, next: IconNext };
