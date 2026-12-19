import { ME, type Entry, type Priority, type Project, type Status, type Tag, type Task } from "./types";

async function req<T>(url: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: data !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
  return res.json();
}

export type TaskPatch = Partial<{
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assignee: string;
  deps: number[];
}>;

export const api = {
  projects: () => req<Project[]>("/api/projects"),
  createProject: (name: string) => req<Project>("/api/projects", "POST", { name }),
  renameProject: (id: number, name: string) => req(`/api/projects/${id}`, "PATCH", { name }),
  deleteProject: (id: number) => req(`/api/projects/${id}`, "DELETE"),

  tasks: (projectId: number) => req<Task[]>(`/api/projects/${projectId}/tasks`),
  createTask: (projectId: number, title: string, status: Status = "todo") =>
    req<Task>(`/api/projects/${projectId}/tasks`, "POST", { title, status, author: ME }),
  updateTask: (id: number, patch: TaskPatch) => req<Task>(`/api/tasks/${id}`, "PATCH", { ...patch, author: ME }),
  deleteTask: (id: number) => req(`/api/tasks/${id}`, "DELETE"),

  thread: (taskId: number) => req<Entry[]>(`/api/tasks/${taskId}/thread`),
  addEntry: (taskId: number, body: string, tag: Tag | null) =>
    req<Entry>(`/api/tasks/${taskId}/thread`, "POST", { body, tag, author: ME }),
  resolveEntry: (id: number, resolved: boolean) => req(`/api/entries/${id}`, "PATCH", { resolved }),
};
