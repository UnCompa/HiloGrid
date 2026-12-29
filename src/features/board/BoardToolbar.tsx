import { IconGrid, IconPlus, IconSearch, IconTable } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { Picker } from "../../shared/Menu";
import { Assignee } from "../../shared/parts";
import type { Filters } from "./logic";

export type View = "grid" | "table";

type Props = {
  filters: Filters;
  onFilters: (filters: Filters) => void;
  assignees: string[];
  view: View;
  onView: (view: View) => void;
  /** Sin él no se muestra el botón (solo lectura). */
  onNew?: () => void;
};

export function BoardToolbar({ filters, onFilters, assignees, view, onView, onNew }: Props) {
  const set = (patch: Partial<Filters>) => onFilters({ ...filters, ...patch });
  return (
    <div className="toolbar" data-tour="filters">
      <label className="search">
        <IconSearch />
        <input value={filters.query} onChange={(e) => set({ query: e.target.value })} placeholder="Buscar tareas…" aria-label="Buscar" />
      </label>
      <Picker
        label="Responsable"
        value={filters.assignee}
        onChange={(assignee) => set({ assignee })}
        options={[
          { value: "all", label: "Todos" },
          { value: "none", label: "Sin asignar", icon: <Assignee name="" /> },
          ...assignees.map((a) => ({ value: a, label: a, icon: <Assignee name={a} /> })),
        ]}
      />
      <button type="button" className={cx("pill", filters.onlyBlocked && "on")} aria-pressed={filters.onlyBlocked} onClick={() => set({ onlyBlocked: !filters.onlyBlocked })}>
        Bloqueadas
      </button>
      <span className="spacer" />
      <fieldset className="seg" aria-label="Vista" data-tour="view">
        <button type="button" className={cx(view === "grid" && "on")} onClick={() => onView("grid")} aria-pressed={view === "grid"}><IconGrid />Grid</button>
        <button type="button" className={cx(view === "table" && "on")} onClick={() => onView("table")} aria-pressed={view === "table"}><IconTable />Tabla</button>
      </fieldset>
      {onNew && <button type="button" className="primary" data-tour="new" onClick={onNew}><IconPlus />Nueva <kbd>n</kbd></button>}
    </div>
  );
}
