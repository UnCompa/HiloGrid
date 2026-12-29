import { useEffect, useState } from "react";
import { api } from "../../shared/api";
import { t } from "../../shared/i18n";
import { attempt } from "../../shared/toast";
import type { Assignable, Task } from "../../shared/types";

/** A quién se puede asignar o mencionar en la tarea abierta. */
export function useAssignees(task: Task) {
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
  return people;
}
