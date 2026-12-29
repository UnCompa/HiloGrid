import type { ReactNode } from "react";
import { Logo } from "../../shared/Logo";
import { cx } from "../../shared/lib";
import { animateList } from "../../shared/motion";
import type { Project } from "../../shared/types";
import { NewProjectForm } from "./NewProjectForm";

type Props = {
  menu: ReactNode;
  projects: Project[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onCreate: (name: string) => Promise<boolean>;
};

export function Sidebar({ menu, projects, activeId, onSelect, onCreate }: Props) {
  return (
    <aside className="sidebar">
      <Logo />
      <nav data-tour="projects">
        <div className="side-label">Proyectos</div>
        <ul ref={animateList}>
          {projects.map((p) => (
            <li key={p.id}>
              <button type="button" className={cx("project", p.id === activeId && "active")} aria-current={p.id === activeId} onClick={() => onSelect(p.id)}>
                <span className="name">{p.name}</span>
                <span className="count">{p.done}/{p.total}</span>
                <progress value={p.done} max={p.total || 1} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <NewProjectForm onCreate={onCreate} placeholder="Nuevo proyecto…" />
      {menu}
      <div className="shortcuts">
        <kbd>j</kbd><kbd>k</kbd> mover · <kbd>Enter</kbd> abrir · <kbd>n</kbd> nueva · <kbd>Esc</kbd> cerrar
      </div>
    </aside>
  );
}
