import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { UserMenu } from "../features/auth/UserMenu";
import { BoardToolbar, type View } from "../features/board/BoardToolbar";
import { GridView } from "../features/board/GridView";
import { assigneeKey, filterTasks, NO_FILTERS, relationMap, type Sort, type SortKey, sortTasks } from "../features/board/logic";
import { TableView } from "../features/board/TableView";
import { CommandPalette, PaletteButton } from "../features/palette/CommandPalette";
import { Inbox, UnreadBadge } from "../features/inbox/Inbox";
import { useNotifications } from "../features/inbox/useNotifications";
import { NewProjectForm } from "../features/projects/NewProjectForm";
import { ProjectHeader } from "../features/projects/ProjectHeader";
import { Sidebar } from "../features/projects/Sidebar";
import { TaskThreadDrawer } from "../features/thread/TaskThreadDrawer";
import { startTour, tourSeen } from "../features/tour/tour";
import { IconInbox, IconMine, IconOverview } from "../shared/icons";
import { Logo } from "../shared/Logo";
import { cx } from "../shared/lib";
import { leave } from "../shared/motion";
import { can, LIMITS, STATUSES, type User } from "../shared/types";
import { useBoard } from "./useBoard";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import { t } from "../shared/i18n";

const Overview = lazy(() => import("../features/overview/Overview").then((m) => ({ default: m.Overview })));
const MyTasks = lazy(() => import("../features/mine/MyTasks").then((m) => ({ default: m.MyTasks })));

export function App({ user }: { user: User }) {
  const board = useBoard();
  const { ready, loadError, projects, activeId, tasks } = board;
  const active = projects.find((p) => p.id === activeId);
  const canEdit = !!active && can(active.role, "editor");
  const inbox = useNotifications(projects);
  const tour = () => {
    setPage(null); // el recorrido señala el tablero
    setTimeout(startTour, 100, user.id);
  };
  const [palette, setPalette] = useState(false);
  const searchButton = <PaletteButton onClick={() => setPalette(true)} />;
  const userMenu = <UserMenu user={user} onTour={tour} />;
  // Donde no hay barra lateral: el botón de la paleta junto al menú.
  const menu = (
    <>
      {searchButton}
      {userMenu}
    </>
  );
  const [page, setPage] = useState<"overview" | "mine" | "inbox" | null>(null); // null = tablero
  const pendingTask = useRef<number | null>(null); // tarea a abrir cuando cambie el proyecto

  const [view, setView] = useState<View>(() => (localStorage.getItem("hg.view") as View) || "grid");
  const [sort, setSort] = useState<Sort>({ key: "status", dir: "asc" });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [hoverId, setHoverId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => localStorage.setItem("hg.view", view), [view]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: activeId es el disparador del reinicio
  useEffect(() => {
    setOpenId(pendingTask.current);
    setFocusId(pendingTask.current);
    pendingTask.current = null;
    setFilters((f) => ({ ...f, assignee: "all" }));
  }, [activeId]);

  const assignees = useMemo(
    () =>
      [...new Map(tasks.filter((t) => t.assignee).map((t) => [assigneeKey(t), { value: assigneeKey(t), name: t.assignee, legacy: !t.assignee_id }])).values()].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    [tasks],
  );
  const filtered = useMemo(() => filterTasks(tasks, filters), [tasks, filters]);
  const rows = useMemo(() => sortTasks(filtered, sort), [filtered, sort]);
  // Orden de navegación con j/k: el mismo que se ve en pantalla
  const navOrder = useMemo(
    () => (view === "grid" ? STATUSES.flatMap((s) => filtered.filter((t) => t.status === s.key)) : rows),
    [view, filtered, rows],
  );

  const openTask = tasks.find((t) => t.id === openId) ?? null;
  const relOf = useMemo(() => relationMap(tasks, hoverId ?? openId ?? focusId), [tasks, hoverId, openId, focusId]);

  const drawer = () => document.querySelector<HTMLElement>(".drawer");
  const closeDrawer = (then?: () => void) =>
    leave(drawer(), () => {
      setOpenId(null);
      then?.();
    });

  const open = (id: number) => {
    delete drawer()?.dataset.closing; // abrir otra tarea cancela un cierre en curso
    setOpenId(id);
    setFocusId(id);
  };
  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "title" || key === "assignee" ? "asc" : "desc" }));

  const showPage = (next: "overview" | "mine" | "inbox") =>
    closeDrawer(() => {
      setCreating(false);
      setPage(next);
    });
  /** Del resumen (o la barra lateral) al tablero de un proyecto y, si se pide, a una tarea. */
  const goTo = (projectId = activeId, taskId: number | null = null) => {
    setPage(null);
    if (projectId === null || projectId === activeId) {
      setOpenId(taskId);
      setFocusId(taskId);
    } else {
      pendingTask.current = taskId;
      board.setActiveId(projectId);
    }
  };
  const pages = {
    overview: { icon: <IconOverview />, title: t.overview.title },
    mine: { icon: <IconMine />, title: t.mine.title },
    inbox: { icon: <IconInbox />, title: t.inbox.title },
  };
  const pageButton = (key: keyof typeof pages, className: string) => (
    <button type="button" className={cx(className, page === key && "active")} aria-current={page === key ? "page" : undefined} onClick={() => showPage(key)}>
      {pages[key].icon}
      {pages[key].title}
      {key === "inbox" && <UnreadBadge count={inbox.unread} />}
    </button>
  );

  useKeyboardShortcuts({
    onEscape: () => (creating ? setCreating(false) : closeDrawer()),
    onStep: (dir) => {
      if (page || !navOrder.length) return;
      const i = navOrder.findIndex((t) => t.id === focusId);
      const next = navOrder[i === -1 ? (dir === 1 ? 0 : navOrder.length - 1) : Math.min(Math.max(i + dir, 0), navOrder.length - 1)];
      setFocusId(next.id);
      if (openId !== null) setOpenId(next.id); // con el hilo abierto, el foco lo sigue
    },
    onEnter: () => {
      if (page || focusId === null) return false;
      setOpenId(focusId);
      return true;
    },
    onNew: () => !page && canEdit && setCreating(true),
  });

  useEffect(() => {
    if (focusId !== null) document.querySelector(`[data-task-id="${focusId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [focusId]);

  // La primera vez, cuando ya hay algo que señalar.
  const hasTasks = tasks.length > 0;
  useEffect(() => {
    if (!hasTasks || tourSeen(user.id)) return;
    const timer = setTimeout(startTour, 400, user.id);
    return () => clearTimeout(timer);
  }, [hasTasks, user.id]);

  async function createTask(title: string) {
    const task = await board.createTask(title, "todo");
    if (!task) return; // se conserva lo escrito
    setCreating(false);
    open(task.id);
  }

  return (
    <div className={cx("app", openTask && "has-drawer")}>
      <Sidebar
        menu={userMenu}
        overviewLink={
          <div>
            {searchButton}
            {pageButton("overview", "overview-link")}
            {pageButton("mine", "overview-link")}
            {pageButton("inbox", "overview-link")}
          </div>
        }
        projects={projects}
        activeId={page ? null : activeId}
        onSelect={goTo}
        onCreate={board.createProject}
      />

      <main className="main">
        {!ready ? (
          <div className="empty">
            {loadError ? (
              <>
                <p>{t.common.offline}</p>
                <button type="button" className="primary" onClick={board.refresh}>{t.common.retry}</button>
              </>
            ) : (
              <p>{t.common.loading}</p>
            )}
          </div>
        ) : !active ? (
          <div className="empty">
            <Logo />
            <p>{t.project.first}</p>
            <NewProjectForm onCreate={board.createProject} placeholder={t.project.name} withButton />
            <div className="mobile-only">{menu}</div>
          </div>
        ) : page === "inbox" ? (
          <Inbox inbox={inbox} menu={menu} onOpen={(id, taskId) => goTo(id || undefined, taskId)} />
        ) : page === "mine" ? (
          <Suspense>
            <MyTasks projects={projects} menu={menu} onOpen={(id, taskId) => goTo(id || undefined, taskId)} />
          </Suspense>
        ) : page === "overview" ? (
          <Suspense>
            <Overview projects={projects} menu={menu} onOpen={(id, taskId) => goTo(id || undefined, taskId)} />
          </Suspense>
        ) : (
          <>
            <header className="topbar">
              <div className="mobile-only page-entries">
                {pageButton("overview", "ghost")}
                {pageButton("mine", "ghost")}
                {pageButton("inbox", "ghost")}
              </div>
              <ProjectHeader menu={menu} project={active} projects={projects} onSelect={board.setActiveId} onRename={board.renameProject} onDelete={board.deleteProject} />
              <BoardToolbar filters={filters} onFilters={setFilters} assignees={assignees} view={view} onView={setView} onNew={canEdit ? () => setCreating(true) : undefined} />
              {creating && canEdit && (
                <form
                  className="quick-create"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
                    if (title) createTask(title);
                  }}
                >
                  {/* biome-ignore lint/a11y/noAutofocus: el campo aparece porque el usuario pidió crear */}
                  <input name="title" autoFocus maxLength={LIMITS.title} placeholder={t.board.quickPlaceholder} aria-label={t.board.quickLabel} />
                </form>
              )}
            </header>

            {view === "grid" ? (
              <GridView
                tasks={filtered}
                focusId={focusId}
                canEdit={canEdit}
                openId={openId}
                relOf={relOf}
                onOpen={open}
                onHover={setHoverId}
                onMove={(id, status) => board.updateTask(id, { status })}
                onRemove={board.removeTask}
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
          canEdit={canEdit}
          tasks={tasks}
          onClose={() => closeDrawer()}
          onUpdate={board.updateTask}
          onRemove={(id) => closeDrawer(() => board.removeTask(id))}
          onOpenTask={open}
          onChanged={board.refresh}
        />
      )}

      <CommandPalette
        open={palette}
        onOpenChange={setPalette}
        user={user}
        projects={projects}
        view={view}
        onView={(next) => {
          setPage(null);
          setView(next);
        }}
        onNew={
          canEdit
            ? () => {
                setPage(null);
                setCreating(true);
              }
            : undefined
        }
        onOverview={() => showPage("overview")}
        onMine={() => showPage("mine")}
        onInbox={() => showPage("inbox")}
        unread={inbox.unread}
        onGo={(projectId, taskId) => {
          delete drawer()?.dataset.closing;
          goTo(projectId, taskId);
        }}
        onTour={tour}
      />
    </div>
  );
}
