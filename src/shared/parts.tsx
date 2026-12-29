import { useState } from "react";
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

/** `legacy`: nombre heredado del texto libre, sin cuenta detrás. */
export function Assignee({ name, showName = false, legacy = false }: { name: string; showName?: boolean; legacy?: boolean }) {
  return (
    <span className="assignee" title={legacy && name ? t.common.noAccount(name) : name || t.common.unassigned}>
      <span className={cx("avatar", (!name || legacy) && "none")}>{name ? initials(name) : ""}</span>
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

// Tareas completadas hace un instante en esta pestaña: solo esas dibujan la marca.
const justDone = new Map<number, number>();
export const markDone = (id: number) => void justDone.set(id, Date.now());

export function DoneCheck({ id }: { id: number }) {
  const [draw] = useState(() => Date.now() - (justDone.get(id) ?? 0) < 2000);
  return (
    <svg className={cx("done-check", draw && "draw")} viewBox="0 0 16 16" aria-hidden="true">
      <path pathLength={1} d="M3 8.5l3.2 3L13 4.5" />
    </svg>
  );
}
