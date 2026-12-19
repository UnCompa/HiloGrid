import { useCallback, useEffect, useRef, useState } from "react";
import { api, type TaskPatch } from "./api";
import type { Project, Status, Task } from "./types";

/** Estado y acceso a datos: proyectos, proyecto activo y sus tareas. */
export function useBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeId, setActiveId] = useState<number | null>(() => Number(localStorage.getItem("hg.project")) || null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const loadProjects = useCallback(async () => {
    const list = await api.projects();
    setProjects(list);
    setReady(true);
    setActiveId((cur) => (cur !== null && list.some((p) => p.id === cur) ? cur : (list[0]?.id ?? null)));
  }, []);

  const loadTasks = useCallback(async () => {
    const id = activeRef.current;
    if (id === null) return setTasks([]);
    const list = await api.tasks(id);
    if (activeRef.current === id) setTasks(list); // descarta respuestas de un proyecto anterior
  }, []);

  const refresh = useCallback(() => Promise.all([loadProjects(), loadTasks()]).then(() => {}), [loadProjects, loadTasks]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setTasks([]);
    if (activeId !== null) localStorage.setItem("hg.project", String(activeId));
    loadTasks();
  }, [activeId, loadTasks]);

  return {
    ready,
    projects,
    activeId,
    setActiveId,
    tasks,
    refresh,

    async createProject(name: string) {
      const p = await api.createProject(name);
      await loadProjects();
      setActiveId(p.id);
    },
    async renameProject(id: number, name: string) {
      await api.renameProject(id, name);
      await loadProjects();
    },
    async deleteProject(id: number) {
      await api.deleteProject(id);
      if (activeRef.current === id) setActiveId(null);
      await loadProjects();
    },

    async createTask(title: string, status: Status = "todo") {
      const t = await api.createTask(activeRef.current!, title, status);
      setTasks((ts) => [...ts, t]);
      loadProjects();
      return t;
    },
    async updateTask(id: number, patch: TaskPatch) {
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t))); // optimista
      try {
        await api.updateTask(id, patch);
      } catch {
        /* se revierte al recargar */
      }
      await refresh();
    },
    async removeTask(id: number) {
      setTasks((ts) => ts.filter((t) => t.id !== id).map((t) => ({ ...t, deps: t.deps.filter((d) => d !== id) })));
      await api.deleteTask(id);
      await refresh();
    },
  };
}
