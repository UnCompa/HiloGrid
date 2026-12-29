import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { api } from "../../shared/api";
import { t, useLangChoice } from "../../shared/i18n";
import { IconAccount, IconClose, IconGrid, IconHelp, IconInbox, IconLogout, IconMembers, IconMine, IconOverview, IconPlus, IconSearch, IconTable, IconTrash } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { leave } from "../../shared/motion";
import { useThemeChoice } from "../../shared/themeOptions";
import { attempt } from "../../shared/toast";
import type { Project, User } from "../../shared/types";
import { AccountModal } from "../auth/AccountModal";
import { logout } from "../auth/UserMenu";
import { UsersModal } from "../auth/UsersModal";
import type { View } from "../board/BoardToolbar";
import { TrashModal } from "../trash/TrashModal";
import { type Item, search } from "./search";

const SHORTCUT = typeof navigator !== "undefined" && /Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

type Command = Item & { icon?: ReactNode; hint?: string; run: () => void };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User;
  projects: Project[];
  view: View;
  onView: (view: View) => void;
  /** Sin él no se ofrece (solo lectura o sin proyecto). */
  onNew?: () => void;
  onOverview: () => void;
  onMine: () => void;
  onInbox: () => void;
  unread: number;
  onGo: (projectId: number, taskId?: number) => void;
  onTour: () => void;
};

export function PaletteButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="ghost palette-trigger" aria-label={t.palette.open} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={onClick}>
      <IconSearch />
      <span>{t.board.search}</span>
      <kbd>{SHORTCUT}</kbd>
    </button>
  );
}

/** Paleta de comandos (Ctrl+K / Cmd+K) y los diálogos de usuario que abre. */
export function CommandPalette(props: Props) {
  const { open, onOpenChange, user } = props;
  const [modal, setModal] = useState<"account" | "users" | "trash" | null>(null);
  const closeModal = () => setModal(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      // No se apila sobre otro diálogo, un menú abierto ni el recorrido.
      const el = e.target as HTMLElement;
      if (!open && (document.querySelector("dialog[open]") || el.closest?.("[role=menu]") || document.body.classList.contains("driver-active"))) return;
      e.preventDefault();
      onOpenChange(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <>
      {open && <Palette {...props} onModal={setModal} />}
      {modal === "account" && <AccountModal onClose={closeModal} />}
      {modal === "users" && user.is_admin && <UsersModal me={user} onClose={closeModal} />}
      {modal === "trash" && <TrashModal onClose={closeModal} />}
    </>
  );
}

type Found = Awaited<ReturnType<typeof api.searchTasks>>;

function Palette({ onOpenChange, onModal, user, projects, view, onView, onNew, onOverview, onMine, onInbox, unread, onGo, onTour }: Props & { onModal: (modal: "account" | "users" | "trash") => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const chosen = useRef<() => void>(undefined);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [tasks, setTasks] = useState<Found | null>(null);
  const theme = useThemeChoice();
  const language = useLangChoice();
  const id = useId();

  useEffect(() => ref.current?.showModal(), []);
  useEffect(() => {
    attempt(t.board.loadFailed, async () => setTasks(await api.searchTasks()));
  }, []);

  // La acción corre ya cerrada la paleta: el foco vuelve antes a su sitio y no hay dos diálogos apilados.
  const dismiss = () => leave(ref.current, () => ref.current?.close());
  const choose = (command: Command) => {
    chosen.current = command.run;
    dismiss();
  };

  const actions: Command[] = [
    ...(onNew ? [{ id: "new", label: t.palette.newTask, icon: <IconPlus />, run: onNew }] : []),
    { id: "overview", label: t.overview.title, icon: <IconOverview />, run: onOverview },
    { id: "mine", label: t.mine.title, icon: <IconMine />, run: onMine },
    { id: "inbox", label: t.inbox.title, icon: <IconInbox />, hint: unread ? t.inbox.unread(unread) : undefined, run: onInbox },
    ...(["grid", "table"] as const)
      .filter((v) => v !== view)
      .map((v) => ({ id: `view-${v}`, label: `${t.board.view}: ${t.board[v]}`, icon: v === "grid" ? <IconGrid /> : <IconTable />, run: () => onView(v) })),
    ...theme.options
      .filter((o) => o.value !== theme.value)
      .map((o) => ({ id: `theme-${o.value}`, label: `${theme.label}: ${o.label}`, icon: o.icon, run: () => theme.onChange(o.value) })),
    ...language.options
      .filter((o) => o.value !== language.value)
      .map((o) => ({ id: `lang-${o.value}`, label: `${language.label}: ${o.label}`, run: () => language.onChange(o.value) })),
    { id: "account", label: t.userMenu.account, icon: <IconAccount />, run: () => onModal("account") },
    ...(user.is_admin ? [{ id: "users", label: t.userMenu.users, icon: <IconMembers />, run: () => onModal("users") }] : []),
    { id: "trash", label: t.userMenu.trash, icon: <IconTrash />, run: () => onModal("trash") },
    { id: "tour", label: t.userMenu.tour, icon: <IconHelp />, run: onTour },
    { id: "logout", label: t.userMenu.logout, icon: <IconLogout />, run: logout },
  ];
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const groups = search<Command>(
    [
      { title: t.palette.actions, items: actions },
      { title: t.project.projects, items: projects.map((p) => ({ id: `project-${p.id}`, label: p.name, hint: t.role[p.role], run: () => onGo(p.id) })) },
      {
        title: t.overview.tasks,
        // Sin texto no se listan: serían todas.
        items: query.trim()
          ? (tasks ?? []).map((task) => {
              const project = names.get(task.project_id) ?? "";
              return {
                id: `task-${task.id}`,
                label: task.title,
                extra: `#${task.id} ${project}`,
                hint: `${project} · ${t.status[task.status]}`,
                icon: <span className={`dot dot-${task.status}`} />,
                run: () => onGo(task.project_id, task.id),
              };
            })
          : [],
      },
    ],
    query,
  );
  const flat = groups.flatMap((g) => g.items);
  const current = flat[Math.min(active, flat.length - 1)];
  const optionId = (command: Command) => `${id}-${command.id}`;

  useEffect(() => {
    if (current) document.getElementById(`${id}-${current.id}`)?.scrollIntoView({ block: "nearest" });
  }, [current, id]);

  return (
    <dialog
      ref={ref}
      className="dialog palette"
      aria-label={t.palette.open}
      onClose={() => {
        onOpenChange(false);
        chosen.current?.();
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="palette-head">
        <IconSearch />
        <input
          role="combobox"
          aria-label={t.palette.open}
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={current ? optionId(current) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder={t.palette.placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && flat.length) {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((flat.indexOf(current) + step + flat.length) % flat.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (current) choose(current);
            }
          }}
        />
        <button type="button" className="icon-btn" onClick={dismiss} aria-label={t.common.close}>
          <IconClose />
        </button>
      </div>
      <div className="palette-list" id={`${id}-list`} role="listbox" aria-label={t.palette.results}>
        {groups.map((group, g) => (
          // biome-ignore lint/a11y/useSemanticElements: dentro de un listbox el grupo es role="group", no <fieldset>
          <div key={group.title} role="group" aria-labelledby={`${id}-group-${g}`}>
            <div className="palette-group" id={`${id}-group-${g}`} role="presentation">{group.title}</div>
            {group.items.map((command) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: el teclado lo gestiona el combobox (aria-activedescendant)
              <div
                key={command.id}
                id={optionId(command)}
                role="option"
                tabIndex={-1}
                aria-selected={command === current}
                className={cx("palette-item", command === current && "active")}
                onPointerMove={() => setActive(flat.indexOf(command))}
                onPointerDown={(e) => e.preventDefault()} // el foco se queda en el campo
                onClick={() => choose(command)}
              >
                <span className="palette-icon">{command.icon}</span>
                <span className="palette-label">{command.label}</span>
                {command.hint && <span className="palette-hint">{command.hint}</span>}
              </div>
            ))}
          </div>
        ))}
      </div>
      {!flat.length && <p className="palette-empty muted">{tasks || !query.trim() ? t.board.noResults : t.common.loading}</p>}
      <output className="sr-only">{query.trim() && tasks ? t.palette.count(flat.length) : ""}</output>
    </dialog>
  );
}
