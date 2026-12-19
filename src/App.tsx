import { useEffect, useMemo, useState } from "react";
import { GridView } from "./GridView";
import { IconGrid, IconPlus, IconSearch, IconTable } from "./icons";
import { cx, filterTasks, relationMap, sortTasks, type Sort, type SortKey } from "./lib";
import { Logo } from "./Logo";
import { useBoard } from "./store";
import { TableView } from "./TableView";
import { TaskThreadDrawer } from "./TaskThreadDrawer";
import { STATUSES } from "./types";

type View = "grid" | "table";

export function App() {
  const board = useBoard();
  const { ready, projects, activeId, tasks } = board;
  const active = projects.find((p) => p.id === activeId);

  const [view, setView] = useState<View>(() => (localStorage.getItem("hg.view") as View) || "grid");
  const [sort, setSort] = useState<Sort>({ key: "status", dir: "asc" });
  const [query, setQuery] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [hoverId, setHoverId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [newProject, setNewProject] = useState("");

  useEffect(() => localStorage.setItem("hg.view", view), [view]);
  useEffect(() => {
    setOpenId(null);
    setFocusId(null);
    setAssignee("all");
  }, [activeId]);

  const assignees = useMemo(() => [...new Set(tasks.map((t) => t.assignee).filter(Boolean))].sort(), [tasks]);
  const filtered = useMemo(() => filterTasks(tasks, query, assignee, onlyBlocked), [tasks, query, assignee, onlyBlocked]);
  const rows = useMemo(() => sortTasks(filtered, sort), [filtered, sort]);
  // Orden de navegación con j/k: el mismo que se ve en pantalla
  const navOrder = useMemo(
    () => (view === "grid" ? STATUSES.flatMap((s) => filtered.filter((t) => t.status === s.key)) : rows),
    [view, filtered, rows],
  );

  const openTask = tasks.find((t) => t.id === openId) ?? null;
  const relOf = useMemo(() => relationMap(tasks, hoverId ?? openId ?? focusId), [tasks, hoverId, openId, focusId]);

  const open = (id: number) => {
    setOpenId(id);
    setFocusId(id);
  };
  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "title" || key === "assignee" ? "asc" : "desc" }));

  // ---- Atajos de teclado (no actúan mientras se escribe) ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = !!el.closest?.("input, textarea, select, [contenteditable='true']");

      if (e.key === "Escape") {
        if (typing) {
          el.blur();
          setCreating(false);
        } else if (creating) setCreating(false);
        else setOpenId(null);
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      const step = (dir: 1 | -1) => {
        if (!navOrder.length) return;
        const i = navOrder.findIndex((t) => t.id === focusId);
        const next = navOrder[i === -1 ? (dir === 1 ? 0 : navOrder.length - 1) : Math.min(Math.max(i + dir, 0), navOrder.length - 1)];
        setFocusId(next.id);
        if (openId !== null) setOpenId(next.id); // con el hilo abierto, el foco lo sigue
      };

      if (e.key === "j" || e.key === "ArrowDown") (e.preventDefault(), step(1));
      else if (e.key === "k" || e.key === "ArrowUp") (e.preventDefault(), step(-1));
      else if (e.key === "Enter") {
        if (el.closest("button, a")) return; // deja actuar al botón enfocado
        if (focusId !== null) (e.preventDefault(), setOpenId(focusId));
      } else if (e.key === "n" && active) (e.preventDefault(), setCreating(true));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOrder, focusId, openId, creating, active]);

  useEffect(() => {
    if (focusId !== null) document.querySelector(`[data-task-id="${focusId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [focusId]);

  async function createTask(title: string) {
    const t = await board.createTask(title, "todo");
    setCreating(false);
    open(t.id);
  }

  return (
    <div className={cx("app", openTask && "has-drawer")}>
      <aside className="sidebar">
        <Logo />
        <nav>
          <div className="side-label">Proyectos</div>
          <ul>
            {projects.map((p) => (
              <li key={p.id} className={cx(p.id === activeId && "active")} onClick={() => board.setActiveId(p.id)}>
                <span className="name">{p.name}</span>
                <span className="count">{p.done}/{p.total}</span>
              </li>
            ))}
          </ul>
        </nav>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newProject.trim()) board.createProject(newProject.trim()).then(() => setNewProject(""));
          }}
        >
          <input value={newProject} onChange={(e) => setNewProject(e.target.value)} placeholder="Nuevo proyecto…" aria-label="Nuevo proyecto" />
        </form>
        <div className="shortcuts">
          <kbd>j</kbd><kbd>k</kbd> mover · <kbd>Enter</kbd> abrir · <kbd>n</kbd> nueva · <kbd>Esc</kbd> cerrar
        </div>
      </aside>

      <main className="main">
        {!ready ? null : !active ? (
          <div className="empty">
            <Logo />
            <p>Crea tu primer proyecto para empezar.</p>
            <form
              className="empty-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (newProject.trim()) board.createProject(newProject.trim()).then(() => setNewProject(""));
              }}
            >
              <input value={newProject} onChange={(e) => setNewProject(e.target.value)} placeholder="Nombre del proyecto" />
              <button className="primary">Crear</button>
            </form>
          </div>
        ) : (
          <>
            <header className="topbar">
              <div className="title-row">
                <div className="mobile-only"><Logo /></div>
                <select className="project-select mobile-only" value={activeId ?? ""} onChange={(e) => board.setActiveId(Number(e.target.value))} aria-label="Proyecto">
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <h2 className="desktop-only">{active.name}</h2>
                <span className="progress-text">{active.done}/{active.total} completadas</span>
                <span className="spacer" />
                <button className="ghost small" onClick={() => {
                  const name = prompt("Nuevo nombre del proyecto", active.name)?.trim();
                  if (name && name !== active.name) board.renameProject(active.id, name);
                }}>Renombrar</button>
                <button className="ghost small" onClick={() => confirm(`¿Eliminar "${active.name}" y todas sus tareas?`) && board.deleteProject(active.id)}>Eliminar</button>
              </div>

              <div className="toolbar">
                <label className="search">
                  <IconSearch />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar tareas…" aria-label="Buscar" />
                </label>
                <select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Responsable">
                  <option value="all">Todos</option>
                  <option value="none">Sin asignar</option>
                  {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
                <button className={cx("pill", onlyBlocked && "on")} aria-pressed={onlyBlocked} onClick={() => setOnlyBlocked((v) => !v)}>
                  Bloqueadas
                </button>
                <span className="spacer" />
                <div className="seg" role="group" aria-label="Vista">
                  <button className={cx(view === "grid" && "on")} onClick={() => setView("grid")} aria-pressed={view === "grid"}><IconGrid />Grid</button>
                  <button className={cx(view === "table" && "on")} onClick={() => setView("table")} aria-pressed={view === "table"}><IconTable />Tabla</button>
                </div>
                <button className="primary" onClick={() => setCreating(true)}><IconPlus />Nueva <kbd>n</kbd></button>
              </div>

              {creating && (
                <form
                  className="quick-create"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
                    if (title) createTask(title);
                  }}
                >
                  <input name="title" autoFocus placeholder="Título de la nueva tarea — Enter para crear, Esc para cancelar" aria-label="Título de la nueva tarea" />
                </form>
              )}
            </header>

            {view === "grid" ? (
              <GridView
                tasks={filtered}
                focusId={focusId}
                openId={openId}
                relOf={relOf}
                onOpen={open}
                onHover={setHoverId}
                onMove={(id, status) => board.updateTask(id, { status })}
              />
            ) : (
              <TableView rows={rows} sort={sort} onSort={onSort} focusId={focusId} openId={openId} relOf={relOf} onOpen={open} onHover={setHoverId} />
            )}
          </>
        )}
      </main>

      {openTask && (
        <TaskThreadDrawer
          task={openTask}
          tasks={tasks}
          assignees={assignees}
          onClose={() => setOpenId(null)}
          onUpdate={board.updateTask}
          onRemove={(id) => (setOpenId(null), board.removeTask(id))}
          onOpenTask={open}
          onChanged={board.refresh}
        />
      )}
    </div>
  );
}
