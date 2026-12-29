import { useEffect, useRef, useState } from "react";
import { Dialog } from "../../shared/Dialog";
import { IconClose, IconMore, IconTrash } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { Menu } from "../../shared/Menu";
import { DoneCheck } from "../../shared/parts";
import { animateList } from "../../shared/motion";
import { type Tag, TAG_KEYS, type Task, type TaskPatch } from "../../shared/types";
import { Composer } from "./Composer";
import { Dependencies } from "./Dependencies";
import { EntryItem } from "./EntryItem";
import { TaskFields } from "./TaskFields";
import { useAssignees } from "./useAssignees";
import { useThread } from "./useThread";
import { t } from "../../shared/i18n";

type Props = {
  task: Task;
  canEdit: boolean;
  tasks: Task[];
  onClose: () => void;
  onUpdate: (id: number, patch: TaskPatch) => void;
  onRemove: (id: number) => void;
  onOpenTask: (id: number) => void;
  onChanged: () => void;
};

export function TaskThreadDrawer({ task, canEdit, tasks, onClose, onUpdate, onRemove, onOpenTask, onChanged }: Props) {
  const { entries, addNote, toggleResolved } = useThread(task, onChanged);
  const people = useAssignees(task);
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
    <aside className="drawer" aria-label={t.thread.label}>
      <header className="drawer-head">
        <div className="drawer-top">
          <span className="drawer-id">{t.thread.id(task.id)}</span>
          {task.status === "done" && <DoneCheck key={task.id} id={task.id} />}
          {canEdit && (
            <Menu className="icon-btn" label={t.thread.actions} trigger={<IconMore />} items={[{ label: t.thread.delete, icon: <IconTrash />, danger: true, onSelect: () => setDeleting(true) }]} />
          )}
          <button type="button" className="icon-btn" onClick={onClose} title={t.thread.closeHint} aria-label={t.common.close}>
            <IconClose />
          </button>
        </div>
        <TaskFields people={people} canEdit={canEdit} task={task} onUpdate={onUpdate} />
        <Dependencies canEdit={canEdit} task={task} tasks={tasks} onUpdate={onUpdate} onOpenTask={onOpenTask} />
      </header>

      <div className="filters-bar" role="tablist" aria-label={t.thread.filter}>
        <button type="button" role="tab" aria-selected={filter === "all"} className={cx("pill", filter === "all" && "on")} onClick={() => setFilter("all")}>
          {t.thread.all} <span>{entries.length}</span>
        </button>
        {TAG_KEYS.map((key) => (
          <button type="button" key={key} role="tab" aria-selected={filter === key} className={cx("pill", filter === key && "on")} onClick={() => setFilter(key)}>
            {t.tagPlural[key]} <span>{counts[key]}</span>
          </button>
        ))}
      </div>

      <div className="thread" ref={listRef}>
        <ol ref={animateList}>
          {visible.map((e) => <EntryItem key={e.id} entry={e} people={people} onResolve={canEdit ? toggleResolved : undefined} />)}
        </ol>
        {!visible.length && (
          <p className="thread-empty">
            {filter === "all" ? t.thread.empty : t.thread.emptyTag[filter]}
          </p>
        )}
      </div>

      {/* key: cada tarea tiene su propio borrador */}
      {canEdit ? <Composer key={task.id} people={people} onSend={addNote} /> : <p className="read-only">{t.thread.readOnly}</p>}

      {deleting && <Dialog title={t.thread.trashTitle(task.title)} confirmLabel={t.project.toTrash} danger onClose={() => setDeleting(false)} onConfirm={() => onRemove(task.id)} />}
    </aside>
  );
}
