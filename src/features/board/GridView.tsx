import { useState } from "react";
import { Dialog } from "../../shared/Dialog";
import { animateList } from "../../shared/motion";
import { STATUSES, type Status, type Task } from "../../shared/types";
import { blockScroll } from "./gesture";
import type { Rel } from "./logic";
import { TaskCard } from "./TaskCard";
import { t } from "../../shared/i18n";

type Props = {
  tasks: Task[];
  focusId: number | null;
  canEdit: boolean;
  openId: number | null;
  relOf: (id: number) => Rel;
  onOpen: (id: number) => void;
  onHover: (id: number | null) => void;
  onMove: (id: number, status: Status) => void;
  onRemove: (id: number) => void;
};

export function GridView({ tasks, focusId, canEdit, openId, relOf, onOpen, onHover, onMove, onRemove }: Props) {
  const [trashing, setTrashing] = useState<Task | null>(null);
  const gestures = { onMove, onTrash: setTrashing };

  return (
    <div className="board" data-tour="board" ref={blockScroll}>
      {STATUSES.map((col) => {
        const items = tasks.filter((task) => task.status === col.key);
        return (
          <section key={col.key} className="column" data-status={col.key}>
            <h3>
              <span className={`dot dot-${col.key}`} />
              {t.status[col.key]}
              <span className="count">{items.length}</span>
            </h3>
            <div className="column-body" ref={animateList}>
              {items.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  rel={relOf(task.id)}
                  canEdit={canEdit}
                  focused={focusId === task.id}
                  open={openId === task.id}
                  onOpen={onOpen}
                  onHover={onHover}
                  gestures={gestures}
                />
              ))}
              {!items.length && <div className="column-empty">{t.board.noTasks}</div>}
            </div>
          </section>
        );
      })}
      {trashing && (
        <Dialog title={t.thread.trashTitle(trashing.title)} confirmLabel={t.project.toTrash} danger onClose={() => setTrashing(null)} onConfirm={() => onRemove(trashing.id)} />
      )}
    </div>
  );
}
