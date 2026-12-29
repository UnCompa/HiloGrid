import { useEffect, useState } from "react";
import { Picker } from "../../shared/Menu";
import { api } from "../../shared/api";
import { Assignee, PriorityTag } from "../../shared/parts";
import { attempt } from "../../shared/toast";
import { type Assignable, LIMITS, PRIORITIES, STATUSES, type Task, type TaskPatch } from "../../shared/types";
import { assigneeKey } from "../board/logic";
import { t } from "../../shared/i18n";

type Props = { task: Task; canEdit: boolean; onUpdate: (id: number, patch: TaskPatch) => void };

export function TaskFields({ task, canEdit, onUpdate }: Props) {
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description);

  // biome-ignore lint/correctness/useExhaustiveDependencies: task.id reinicia el borrador al cambiar de tarea
  useEffect(() => {
    setTitle(task.title);
    setDesc(task.description);
  }, [task.id, task.title, task.description]);

  const [people, setPeople] = useState<Assignable[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: task.id vuelve a pedirlos por si cambiaron los miembros
  useEffect(() => {
    let current = true;
    attempt(t.members.loadFailed, async () => {
      const list = await api.assignees(task.project_id);
      if (current) setPeople(list);
    });
    return () => {
      current = false;
    };
  }, [task.project_id, task.id]);
  const assigneeOptions = [
    { value: "none", label: t.common.unassigned, icon: <Assignee name="" /> },
    ...people.map((p) => ({
      value: `u:${p.user_id}`,
      label: people.some((o) => o !== p && o.name === p.name) ? `${p.name} (@${p.username})` : p.name,
      icon: <Assignee name={p.name} />,
    })),
  ];
  // El actual puede no estar en la lista: texto heredado, o alguien que salió del proyecto.
  const current = assigneeKey(task);
  if (!assigneeOptions.some((o) => o.value === current))
    assigneeOptions.push({ value: current, label: task.assignee_id ? task.assignee : t.common.noAccount(task.assignee), icon: <Assignee name={task.assignee} legacy={!task.assignee_id} /> });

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
          <div className="field">
            {t.thread.assignee}
            <Picker
              label={t.thread.assignee}
              value={current}
              onChange={(key) => key !== current && onUpdate(task.id, { assignee_id: key === "none" ? null : Number(key.slice(2)) })}
              options={assigneeOptions}
            />
          </div>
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
