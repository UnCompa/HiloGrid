import type { ReactNode } from "react";
import { Logo } from "../../shared/Logo";
import { cx } from "../../shared/lib";
import { animateList } from "../../shared/motion";
import type { Project } from "../../shared/types";
import { NewProjectForm } from "./NewProjectForm";
import { t } from "../../shared/i18n";

type Props = {
  menu: ReactNode;
  /** Acceso al resumen, encima de la lista. */
  overviewLink: ReactNode;
  projects: Project[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onCreate: (name: string) => Promise<boolean>;
};

export function Sidebar({ menu, overviewLink, projects, activeId, onSelect, onCreate }: Props) {
  return (
    <aside className="sidebar">
      <Logo />
      {overviewLink}
      <nav data-tour="projects">
        <div className="side-label">{t.project.projects}</div>
        <ul ref={animateList}>
          {projects.map((p) => (
            <li key={p.id} data-project-id={p.id}>
              <button type="button" className={cx("project", p.id === activeId && "active")} aria-current={p.id === activeId} onClick={() => onSelect(p.id)}>
                <span className="name">{p.name}</span>
                <span className="count">{p.done}/{p.total}</span>
                <progress value={p.done} max={p.total || 1} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <NewProjectForm onCreate={onCreate} placeholder={t.project.newProjectPlaceholder} />
      {menu}
      <div className="shortcuts">
        <kbd>j</kbd><kbd>k</kbd> {t.shortcuts.move} · <kbd>Enter</kbd> {t.shortcuts.open} · <kbd>n</kbd> {t.shortcuts.new} · <kbd>Esc</kbd> {t.shortcuts.close}
      </div>
    </aside>
  );
}
