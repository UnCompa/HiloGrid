import { IconGrid, IconPlus, IconSearch, IconTable } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { Picker } from "../../shared/Menu";
import { Assignee } from "../../shared/parts";
import type { Filters } from "./logic";
import { t } from "../../shared/i18n";

export type View = "grid" | "table";

type Props = {
  filters: Filters;
  onFilters: (filters: Filters) => void;
  /** Responsables presentes en las tareas, con la clave de `assigneeKey`. */
  assignees: { value: string; name: string; legacy: boolean }[];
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
        <input value={filters.query} onChange={(e) => set({ query: e.target.value })} placeholder={t.board.searchPlaceholder} aria-label={t.board.search} />
      </label>
      <Picker
        label={t.board.assignee}
        value={filters.assignee}
        onChange={(assignee) => set({ assignee })}
        options={[
          { value: "all", label: t.board.everyone },
          { value: "none", label: t.common.unassigned, icon: <Assignee name="" /> },
          ...assignees.map((a) => ({ value: a.value, label: a.legacy ? t.common.noAccount(a.name) : a.name, icon: <Assignee name={a.name} legacy={a.legacy} /> })),
        ]}
      />
      <button type="button" className={cx("pill", filters.onlyBlocked && "on")} aria-pressed={filters.onlyBlocked} onClick={() => set({ onlyBlocked: !filters.onlyBlocked })}>
        {t.board.blocked}
      </button>
      <span className="spacer" />
      <fieldset className="seg" aria-label={t.board.view} data-tour="view">
        <button type="button" className={cx(view === "grid" && "on")} onClick={() => onView("grid")} aria-pressed={view === "grid"}><IconGrid />{t.board.grid}</button>
        <button type="button" className={cx(view === "table" && "on")} onClick={() => onView("table")} aria-pressed={view === "table"}><IconTable />{t.board.table}</button>
      </fieldset>
      {onNew && <button type="button" className="primary" data-tour="new" onClick={onNew}><IconPlus />{t.board.newButton} <kbd>n</kbd></button>}
    </div>
  );
}
