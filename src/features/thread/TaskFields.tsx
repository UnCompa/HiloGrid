import { useEffect, useState } from "react";
import { Picker } from "../../shared/Menu";
import { PriorityTag } from "../../shared/parts";
import { LIMITS, PRIORITIES, STATUSES, type Task, type TaskPatch } from "../../shared/types";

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
    const t = title.trim();
    if (!t) setTitle(task.title);
    else if (t !== task.title) onUpdate(task.id, { title: t });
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
          aria-label="Título"
        />

        <div className="fields">
          <div className="field">
            Estado
            <Picker
              label="Estado"
              value={task.status}
              onChange={(status) => onUpdate(task.id, { status })}
              options={STATUSES.map((s) => ({ value: s.key, label: s.label, icon: <span className={`dot dot-${s.key}`} /> }))}
            />
          </div>
          <div className="field">
            Prioridad
            <Picker
              label="Prioridad"
              value={task.priority}
              onChange={(priority) => onUpdate(task.id, { priority })}
              options={PRIORITIES.map((p) => ({ value: p.key, label: p.label, icon: <PriorityTag priority={p.key} iconOnly /> }))}
            />
          </div>
          <label>
            Responsable
            <input
              key={task.id + task.assignee}
              list="assignees"
              maxLength={LIMITS.person}
              defaultValue={task.assignee}
              placeholder="Sin asignar"
              onBlur={(e) => e.target.value.trim() !== task.assignee && onUpdate(task.id, { assignee: e.target.value.trim() })}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            <datalist id="assignees">{assignees.map((a) => <option key={a} value={a} />)}</datalist>
          </label>
        </div>

        <textarea
          className="desc"
          maxLength={LIMITS.description}
          aria-label="Descripción"
          rows={2}
          value={desc}
          placeholder="Descripción breve…"
          onChange={(e) => setDesc(e.target.value)}
          onBlur={() => desc !== task.description && onUpdate(task.id, { description: desc })}
        />
    </fieldset>
  );
}
