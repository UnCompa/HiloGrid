import { IconArrow, IconLink, IconThread } from "../../shared/icons";
import { cx } from "../../shared/lib";
import { animateList } from "../../shared/motion";
import { Assignee, DoneCheck, PriorityTag, Signals } from "../../shared/parts";
import type { Task } from "../../shared/types";
import type { Rel, Sort, SortKey } from "./logic";
import { t } from "../../shared/i18n";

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

const COLS: { key: SortKey; className?: string }[] = [
  { key: "title" },
  { key: "status" },
  { key: "priority" },
  { key: "assignee" },
  { key: "signals" },
  { key: "deps", className: "num" },
  { key: "activity", className: "num" },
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
                  {t.board.columns[c.key]}
                  {sort.key === c.key && <IconArrow className={cx("sort", sort.dir)} />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={animateList}>
          {rows.map((task) => {
            const rel = relOf(task.id);
            return (
              <tr
                key={task.id}
                data-task-id={task.id}
                tabIndex={0}
                className={cx(rel && `rel-${rel}`, focusId === task.id && "focused", openId === task.id && "open")}
                onClick={() => onOpen(task.id)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.stopPropagation();
                  onOpen(task.id);
                }}
                onMouseEnter={() => onHover(task.id)}
                onMouseLeave={() => onHover(null)}
              >
                <td className="t-title">{task.title}</td>
                <td>
                  <span className="status">{task.status === "done" ? <DoneCheck id={task.id} /> : <span className={`dot dot-${task.status}`} />}{t.status[task.status]}</span>
                </td>
                <td><PriorityTag priority={task.priority} /></td>
                <td><Assignee name={task.assignee} legacy={!task.assignee_id} showName /></td>
                <td><span className="signals"><Signals task={task} /></span></td>
                <td className="num">{task.deps.length > 0 && <span className="stat"><IconLink />{task.deps.length}</span>}</td>
                <td className="num"><span className="stat"><IconThread />{task.activity}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <div className="column-empty">{t.board.noResults}</div>}
    </div>
  );
}
