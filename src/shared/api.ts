import type { ErrorCode } from "../../shared/errors";
import { t } from "./i18n";
import type { ApiToken, Assignable, Entry, Member, MyTask, Notification, Overview, Project, Role, Status, Tag, Task, TaskPatch, Trash, User } from "./types";

/** Se emite cuando la sesión deja de valer. */
export const UNAUTHORIZED = "hg:unauthorized";

/** El código estable manda; `error` queda para códigos que esta versión no conoce. */
function errorText({ code, params, error }: { code?: string; params?: unknown; error?: string }) {
  if (!code || !Object.hasOwn(t.errors, code)) return error;
  return (t.errors[code as ErrorCode] as (p: unknown) => string)(params);
}

async function req<T>(url: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: method === "GET" ? undefined : { "Content-Type": "application/json" },
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith("/api/auth/")) window.dispatchEvent(new Event(UNAUTHORIZED));
    throw new Error(errorText(await res.json().catch(() => ({}))) ?? res.statusText);
  }
  return res.json();
}

type NewAccount = { username: string; name: string; password: string };

export const api = {
  status: () => req<{ setup: boolean; user: User | null }>("/api/auth/status"),
  setup: (account: NewAccount & { code: string }) => req("/api/auth/setup", "POST", account),
  login: (username: string, password: string) => req("/api/auth/login", "POST", { username, password }),
  logout: () => req("/api/auth/logout", "POST", {}),
  changePassword: (current: string, password: string) => req("/api/auth/password", "POST", { current, password }),
  tokens: () => req<ApiToken[]>("/api/auth/tokens"),
  createToken: (name: string, days: number) => req<ApiToken & { token: string }>("/api/auth/tokens", "POST", { name, days }),
  deleteToken: (id: number) => req(`/api/auth/tokens/${id}`, "DELETE"),

  users: () => req<User[]>("/api/users"),
  createUser: (account: NewAccount & { is_admin: boolean }) => req<User>("/api/users", "POST", account),
  resetPassword: (id: number, password: string) => req(`/api/users/${id}`, "PATCH", { password }),
  deleteUser: (id: number) => req(`/api/users/${id}`, "DELETE"),

  projects: () => req<Project[]>("/api/projects"),
  notifications: () => req<Notification[]>("/api/notifications"),
  readNotification: (id: number) => req(`/api/notifications/${id}/read`, "POST", {}),
  readAllNotifications: () => req("/api/notifications/read", "POST", {}),
  overview: () => req<Overview>("/api/overview"),
  searchTasks: () => req<Pick<Task, "id" | "project_id" | "title" | "status">[]>("/api/overview/tasks"),
  createProject: (name: string) => req<Project>("/api/projects", "POST", { name }),
  renameProject: (id: number, name: string) => req(`/api/projects/${id}`, "PATCH", { name }),
  deleteProject: (id: number) => req(`/api/projects/${id}`, "DELETE"),
  webhook: (projectId: number) => req<{ created_at: string | null }>(`/api/projects/${projectId}/webhook`),
  createWebhook: (projectId: number) => req<{ secret: string }>(`/api/projects/${projectId}/webhook`, "POST", {}),
  deleteWebhook: (projectId: number) => req(`/api/projects/${projectId}/webhook`, "DELETE"),

  members: (projectId: number) => req<Member[]>(`/api/projects/${projectId}/members`),
  setMember: (projectId: number, username: string, role: Role) => req<Member[]>(`/api/projects/${projectId}/members`, "PUT", { username, role }),
  removeMember: (projectId: number, userId: number) => req<Member[]>(`/api/projects/${projectId}/members/${userId}`, "DELETE"),

  assignees: (projectId: number) => req<Assignable[]>(`/api/projects/${projectId}/assignees`),
  myTasks: () => req<MyTask[]>("/api/tasks/mine"),
  tasks: (projectId: number) => req<Task[]>(`/api/projects/${projectId}/tasks`),
  createTask: (projectId: number, title: string, status: Status = "todo") => req<Task>(`/api/projects/${projectId}/tasks`, "POST", { title, status }),
  updateTask: (id: number, patch: TaskPatch) => req<Task>(`/api/tasks/${id}`, "PATCH", patch),
  deleteTask: (id: number) => req(`/api/tasks/${id}`, "DELETE"),

  trash: () => req<Trash>("/api/trash"),
  restore: (kind: "projects" | "tasks", id: number) => req(`/api/trash/${kind}/${id}/restore`, "POST", {}),
  purge: (kind: "projects" | "tasks", id: number) => req(`/api/trash/${kind}/${id}`, "DELETE"),

  thread: (taskId: number) => req<Entry[]>(`/api/tasks/${taskId}/thread`),
  addEntry: (taskId: number, body: string, tag: Tag | null) => req<Entry>(`/api/tasks/${taskId}/thread`, "POST", { body, tag }),
  resolveEntry: (id: number, resolved: boolean) => req(`/api/entries/${id}`, "PATCH", { resolved }),
};
