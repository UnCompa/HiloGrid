import { IconBlock, IconDecision, IconNext } from "./icons";
import { cx, initials } from "./lib";
import { PRIORITY_LABEL, type Priority, type Tag, type Task } from "./types";

export function PriorityTag({ priority, iconOnly }: { priority: Priority; iconOnly?: boolean }) {
  return (
    <span className={cx("prio", `prio-${priority}`)} title={`Prioridad ${PRIORITY_LABEL[priority].toLowerCase()}`}>
      <i /><i /><i />
      {!iconOnly && PRIORITY_LABEL[priority]}
    </span>
  );
}

export function Assignee({ name, showName = false }: { name: string; showName?: boolean }) {
  return (
    <span className="assignee" title={name || "Sin asignar"}>
      <span className={cx("avatar", !name && "none")}>{name ? initials(name) : ""}</span>
      {showName && <span className="assignee-name">{name || "Sin asignar"}</span>}
    </span>
  );
}

/** Indicadores del hilo: bloqueo activo y decisiones registradas. */
export function Signals({ task }: { task: Task }) {
  return (
    <>
      {task.blockers > 0 && (
        <span className="badge badge-block" title={`${task.blockers} bloqueo(s) activo(s)`}>
          <IconBlock />Bloqueo{task.blockers > 1 ? ` ×${task.blockers}` : ""}
        </span>
      )}
      {task.decisions > 0 && (
        <span className="badge" title={`${task.decisions} decisión(es) registrada(s)`}>
          <IconDecision />{task.decisions > 1 ? task.decisions : "Decisión"}
        </span>
      )}
    </>
  );
}

export const TAG_ICON: Record<Tag, typeof IconBlock> = { decision: IconDecision, blocker: IconBlock, next: IconNext };
