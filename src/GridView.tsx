import { useState } from "react";
import { cx, type Rel } from "./lib";
import { TaskCard } from "./TaskCard";
import { STATUSES, type Status, type Task } from "./types";

type Props = {
  tasks: Task[];
  focusId: number | null;
  openId: number | null;
  relOf: (id: number) => Rel;
  onOpen: (id: number) => void;
  onHover: (id: number | null) => void;
  onMove: (id: number, status: Status) => void;
};

export function GridView({ tasks, focusId, openId, relOf, onOpen, onHover, onMove }: Props) {
  const [over, setOver] = useState<Status | null>(null);

  return (
    <div className="board">
      {STATUSES.map((col) => {
        const items = tasks.filter((t) => t.status === col.key);
        return (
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
              const t = tasks.find((x) => x.id === id);
              if (t && t.status !== col.key) onMove(id, col.key);
            }}
          >
            <h3>
              <span className={cx("dot", col.key === "doing" && "live")} />
              {col.label}
              <span className="count">{items.length}</span>
            </h3>
            <div className="column-body">
              {items.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  rel={relOf(t.id)}
                  focused={focusId === t.id}
                  open={openId === t.id}
                  onOpen={onOpen}
                  onHover={onHover}
                />
              ))}
              {!items.length && <div className="column-empty">Sin tareas</div>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
