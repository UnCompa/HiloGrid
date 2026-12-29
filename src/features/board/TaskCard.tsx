import { IconLink, IconThread } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { Assignee, PriorityTag, Signals } from "../../shared/parts";
import type { Task } from "../../shared/types";
import type { Rel } from "./logic";
import { t } from "../../shared/i18n";

type Props = {
  task: Task;
  rel: Rel;
  focused: boolean;
  canEdit: boolean;
  open: boolean;
  onOpen: (id: number) => void;
  onHover: (id: number | null) => void;
};

export function TaskCard({ task, rel, focused, canEdit, open, onOpen, onHover }: Props) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: arrastrar un <button> no funciona en todos los navegadores
    <div
      data-task-id={task.id}
      data-tour="card"
      role="button"
      tabIndex={0}
      draggable={canEdit}
      className={cx("card", task.status === "done" && "is-done", rel && `rel-${rel}`, focused && "focused", open && "open")}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        onOpen(task.id);
      }}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", String(task.id))}
      onMouseEnter={() => onHover(task.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div className="card-meta">
        <PriorityTag priority={task.priority} />
        <Signals task={task} />
        {rel === "up" && <span className="rel-badge">{t.board.prerequisite}</span>}
        {rel === "down" && <span className="rel-badge">{t.board.dependsOnThis}</span>}
      </div>
      <div className="card-title">{task.title}</div>
      <div className="card-foot">
        <Assignee name={task.assignee} showName />
        <span className="spacer" />
        {task.deps.length > 0 && (
          <span className="stat" title={t.board.dependsOnCount(task.deps.length)}>
            <IconLink />{task.deps.length}
          </span>
        )}
        <span className="stat" title={t.board.activity}>
          <IconThread />{task.activity}
        </span>
      </div>
    </div>
  );
}
