import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../shared/api";
import { collapse } from "../shared/motion";
import { markDone } from "../shared/parts";
import { attempt } from "../shared/toast";
import type { Project, Status, Task, TaskPatch } from "../shared/types";
import { t } from "../shared/i18n";

/** Estado y acceso a datos: proyectos, proyecto activo y sus tareas. */
export function useBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeId, setActiveId] = useState<number | null>(() => Number(localStorage.getItem("hg.project")) || null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const loadProjects = useCallback(async () => {
    const ok = await attempt(t.project.loadFailed, async () => {
      const list = await api.projects();
      setProjects(list);
      setReady(true);
      setActiveId((cur) => (cur !== null && list.some((p) => p.id === cur) ? cur : (list[0]?.id ?? null)));
    });
    setLoadError(!ok);
  }, []);

  const loadTasks = useCallback(async () => {
    const id = activeRef.current;
    if (id === null) return setTasks([]);
    await attempt(t.board.loadFailed, async () => {
      const list = await api.tasks(id);
      if (activeRef.current === id) setTasks(list); // descarta respuestas de un proyecto anterior
    });
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([loadProjects(), loadTasks()]);
  }, [loadProjects, loadTasks]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setTasks([]);
    if (activeId !== null) localStorage.setItem("hg.project", String(activeId));
    loadTasks();
  }, [activeId, loadTasks]);

  // En vivo: otra pestaña, otra persona o un agente cambiaron algo. EventSource reconecta solo.
  useEffect(() => {
    const events = new EventSource("/api/events");
    events.addEventListener("change", () => void refresh());
    // Al reconectar pudimos perder avisos.
    let connected = false;
    events.addEventListener("ready", () => {
      if (connected) void refresh();
      connected = true;
    });
    return () => events.close();
  }, [refresh]);

  return {
    ready,
    loadError,
    projects,
    activeId,
    setActiveId,
    tasks,
    refresh,

    createProject: (name: string) =>
      attempt(t.project.createFailed, async () => {
        const p = await api.createProject(name);
        await loadProjects();
        setActiveId(p.id);
      }),
    async renameProject(id: number, name: string) {
      await attempt(t.project.renameFailed, () => api.renameProject(id, name));
      await loadProjects();
    },
    async deleteProject(id: number) {
      await collapse(`[data-project-id="${id}"]`, async () => {
        const ok = await attempt(t.project.deleteFailed, () => api.deleteProject(id));
        if (ok && activeRef.current === id) setActiveId(null);
        await loadProjects();
        return ok;
      });
    },

    async createTask(title: string, status: Status = "todo") {
      let created: Task | null = null;
      await attempt(t.board.createFailed, async () => {
        const task = await api.createTask(activeRef.current!, title, status);
        created = task;
        setTasks((ts) => [...ts, task]);
      });
      loadProjects();
      return created as Task | null;
    },
    async updateTask(id: number, patch: TaskPatch) {
      if (patch.status === "done") markDone(id);
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t))); // optimista
      await attempt(t.board.saveFailed, () => api.updateTask(id, patch));
      await refresh(); // si falló, esto deshace el cambio optimista
    },
    async removeTask(id: number) {
      await collapse(`[data-task-id="${id}"]`, async () => {
        const ok = await attempt(t.board.deleteFailed, () => api.deleteTask(id));
        await refresh();
        return ok;
      });
    },
  };
}
