import { IconArrow, IconLink, IconThread } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { animateList } from "../../shared/motion";
import { Assignee, PriorityTag, Signals } from "../../shared/parts";
import { STATUS_LABEL, type Task } from "../../shared/types";
import type { Rel, Sort, SortKey } from "./logic";

type Props = {
  rows: Task[]; // ya ordenadas
  sort: Sort;
  onSort: (key: SortKey) => void;
  focusId: number | null;
  openId: number | null;
  relOf: (id: number) => Rel;
  onOpen: (id: number) => void;
  onHover: (id: number | null) => void;
};

const COLS: { key: SortKey; label: string; className?: string }[] = [
  { key: "title", label: "Tarea" },
  { key: "status", label: "Estado" },
  { key: "priority", label: "Prioridad" },
  { key: "assignee", label: "Responsable" },
  { key: "signals", label: "Señales" },
  { key: "deps", label: "Deps", className: "num" },
  { key: "activity", label: "Hilo", className: "num" },
];

export function TableView({ rows, sort, onSort, focusId, openId, relOf, onOpen, onHover }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {COLS.map((c) => (
              <th key={c.key} className={c.className} aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" onClick={() => onSort(c.key)}>
                  {c.label}
                  {sort.key === c.key && <IconArrow className={cx("sort", sort.dir)} />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={animateList}>
          {rows.map((t) => {
            const rel = relOf(t.id);
            return (
              <tr
                key={t.id}
                data-task-id={t.id}
                tabIndex={0}
                className={cx(rel && `rel-${rel}`, focusId === t.id && "focused", openId === t.id && "open")}
                onClick={() => onOpen(t.id)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.stopPropagation();
                  onOpen(t.id);
                }}
                onMouseEnter={() => onHover(t.id)}
                onMouseLeave={() => onHover(null)}
              >
                <td className="t-title">{t.title}</td>
                <td>
                  <span className="status"><span className={`dot dot-${t.status}`} />{STATUS_LABEL[t.status]}</span>
                </td>
                <td><PriorityTag priority={t.priority} /></td>
                <td><Assignee name={t.assignee} showName /></td>
                <td><span className="signals"><Signals task={t} /></span></td>
                <td className="num">{t.deps.length > 0 && <span className="stat"><IconLink />{t.deps.length}</span>}</td>
                <td className="num"><span className="stat"><IconThread />{t.activity}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <div className="column-empty">Sin resultados</div>}
    </div>
  );
}
