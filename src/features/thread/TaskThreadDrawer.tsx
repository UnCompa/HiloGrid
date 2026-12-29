import { useEffect, useRef, useState } from "react";
import { Dialog } from "../../shared/Dialog";
import { IconClose, IconMore, IconTrash } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { Menu } from "../../shared/Menu";
import { animateList } from "../../shared/motion";
import { type Tag, TAGS, type Task, type TaskPatch } from "../../shared/types";
import { Composer } from "./Composer";
import { Dependencies } from "./Dependencies";
import { EntryItem } from "./EntryItem";
import { TaskFields } from "./TaskFields";
import { useThread } from "./useThread";

type Props = {
  task: Task;
  canEdit: boolean;
  tasks: Task[];
  assignees: string[];
  onClose: () => void;
  onUpdate: (id: number, patch: TaskPatch) => void;
  onRemove: (id: number) => void;
  onOpenTask: (id: number) => void;
  onChanged: () => void;
};

export function TaskThreadDrawer({ task, canEdit, tasks, assignees, onClose, onUpdate, onRemove, onOpenTask, onChanged }: Props) {
  const { entries, addNote, toggleResolved } = useThread(task, onChanged);
  const [filter, setFilter] = useState<"all" | Tag>("all");
  const [deleting, setDeleting] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: task.id es el disparador
  useEffect(() => setFilter("all"), [task.id]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: baja al final cuando cambia lo que se muestra
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [entries.length, filter, task.id]);

  const counts = { decision: 0, blocker: 0, next: 0 } as Record<Tag, number>;
  for (const e of entries) if (e.tag) counts[e.tag]++;
  const visible = filter === "all" ? entries : entries.filter((e) => e.tag === filter);

  return (
    <aside className="drawer" aria-label="Hilo de la tarea">
      <header className="drawer-head">
        <div className="drawer-top">
          <span className="drawer-id">Hilo · #{task.id}</span>
          {canEdit && (
            <Menu className="icon-btn" label="Acciones de la tarea" trigger={<IconMore />} items={[{ label: "Eliminar tarea", icon: <IconTrash />, danger: true, onSelect: () => setDeleting(true) }]} />
          )}
          <button type="button" className="icon-btn" onClick={onClose} title="Cerrar (Esc)" aria-label="Cerrar">
            <IconClose />
          </button>
        </div>
        <TaskFields canEdit={canEdit} task={task} assignees={assignees} onUpdate={onUpdate} />
        <Dependencies canEdit={canEdit} task={task} tasks={tasks} onUpdate={onUpdate} onOpenTask={onOpenTask} />
      </header>

      <div className="filters-bar" role="tablist" aria-label="Filtrar hilo">
        <button type="button" role="tab" aria-selected={filter === "all"} className={cx("pill", filter === "all" && "on")} onClick={() => setFilter("all")}>
          Todo <span>{entries.length}</span>
        </button>
        {TAGS.map((t) => (
          <button type="button" key={t.key} role="tab" aria-selected={filter === t.key} className={cx("pill", filter === t.key && "on")} onClick={() => setFilter(t.key)}>
            {t.plural} <span>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="thread" ref={listRef}>
        <ol ref={animateList}>
          {visible.map((e) => <EntryItem key={e.id} entry={e} onResolve={canEdit ? toggleResolved : undefined} />)}
        </ol>
        {!visible.length && (
          <p className="thread-empty">
            {filter === "all" ? "El hilo está vacío." : `Sin ${TAGS.find((t) => t.key === filter)!.plural.toLowerCase()} registrados.`}
          </p>
        )}
      </div>

      {/* key: cada tarea tiene su propio borrador */}
      {canEdit ? <Composer key={task.id} onSend={addNote} /> : <p className="read-only">Tienes acceso de solo lectura.</p>}

      {deleting && <Dialog title={`¿Enviar "${task.title}" a la papelera?`} confirmLabel="Enviar a la papelera" danger onClose={() => setDeleting(false)} onConfirm={() => onRemove(task.id)} />}
    </aside>
  );
}
