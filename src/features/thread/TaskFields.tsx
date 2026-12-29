import { useEffect, useState } from "react";
import { Picker } from "../../shared/Menu";
import { PriorityTag } from "../../shared/parts";
import { LIMITS, PRIORITIES, STATUSES, type Task, type TaskPatch } from "../../shared/types";
import { t } from "../../shared/i18n";

type Props = { task: Task; canEdit: boolean; assignees: string[]; onUpdate: (id: number, patch: TaskPatch) => void };

export function TaskFields({ task, canEdit, assignees, onUpdate }: Props) {
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description);

  // biome-ignore lint/correctness/useExhaustiveDependencies: task.id reinicia el borrador al cambiar de tarea
  useEffect(() => {
    setTitle(task.title);
    setDesc(task.description);
  }, [task.id, task.title, task.description]);

  const commitTitle = () => {
    const next = title.trim();
    if (!next) setTitle(task.title);
    else if (next !== task.title) onUpdate(task.id, { title: next });
  };

  return (
    <fieldset className="task-fields" disabled={!canEdit}>
        <input
          className="title-input"
          maxLength={LIMITS.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          aria-label={t.thread.title}
        />

        <div className="fields">
          <div className="field">
            {t.thread.status}
            <Picker
              label={t.thread.status}
              value={task.status}
              onChange={(status) => onUpdate(task.id, { status })}
              options={STATUSES.map((s) => ({ value: s.key, label: t.status[s.key], icon: <span className={`dot dot-${s.key}`} /> }))}
            />
          </div>
          <div className="field">
            {t.thread.priority}
            <Picker
              label={t.thread.priority}
              value={task.priority}
              onChange={(priority) => onUpdate(task.id, { priority })}
              options={PRIORITIES.map((p) => ({ value: p.key, label: t.priority[p.key], icon: <PriorityTag priority={p.key} iconOnly /> }))}
            />
          </div>
          <label>
            {t.thread.assignee}
            <input
              key={task.id + task.assignee}
              list="assignees"
              maxLength={LIMITS.person}
              defaultValue={task.assignee}
              placeholder={t.common.unassigned}
              onBlur={(e) => e.target.value.trim() !== task.assignee && onUpdate(task.id, { assignee: e.target.value.trim() })}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            <datalist id="assignees">{assignees.map((a) => <option key={a} value={a} />)}</datalist>
          </label>
        </div>

        <textarea
          className="desc"
          maxLength={LIMITS.description}
          aria-label={t.thread.description}
          rows={2}
          value={desc}
          placeholder={t.thread.descriptionPlaceholder}
          onChange={(e) => setDesc(e.target.value)}
          onBlur={() => desc !== task.description && onUpdate(task.id, { description: desc })}
        />
    </fieldset>
  );
}
