import { useState } from "react";
import { cx } from "../../shared/lib";
import { animateList } from "../../shared/motion";
import { STATUSES, type Status, type Task } from "../../shared/types";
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
};

export function GridView({ tasks, focusId, canEdit, openId, relOf, onOpen, onHover, onMove }: Props) {
  const [over, setOver] = useState<Status | null>(null);

  return (
    <div className="board" data-tour="board">
      {STATUSES.map((col) => {
        const items = tasks.filter((task) => task.status === col.key);
        return (
          // biome-ignore lint/a11y/noStaticElementInteractions: zona de soltar; desde teclado el estado se cambia en el panel
          <section
            key={col.key}
            className={cx("column", over === col.key && "over")}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(col.key);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
            }}
            onDrop={(e) => {
              setOver(null);
              const id = Number(e.dataTransfer.getData("text/plain"));
              const task = tasks.find((x) => x.id === id);
              if (task && task.status !== col.key) onMove(id, col.key);
            }}
          >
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
                />
              ))}
              {!items.length && <div className="column-empty">{t.board.noTasks}</div>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
