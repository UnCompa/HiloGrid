import { expect, test } from "bun:test";
import type { Task } from "../../shared/types";
import { filterTasks, NO_FILTERS, relationMap, sortTasks } from "./logic";

const task = (id: number, extra: Partial<Task> = {}): Task => ({
  id, project_id: 1, title: `t${id}`, description: "", status: "todo", priority: "media",
  assignee_id: null, assignee: "", created_at: "", activity: 0, blockers: 0, decisions: 0, deps: [], ...extra,
});
const tasks = [task(1, { priority: "baja" }), task(2, { priority: "alta", deps: [1], assignee: "Ana", blockers: 1 }), task(3)];

test("filtra, ordena y relaciona", () => {
  expect(filterTasks(tasks, { ...NO_FILTERS, onlyBlocked: true }).map((t) => t.id)).toEqual([2]);
  expect(filterTasks(tasks, { ...NO_FILTERS, query: "ana" }).map((t) => t.id)).toEqual([2]);
  expect(sortTasks(tasks, { key: "priority", dir: "desc" }).map((t) => t.id)).toEqual([2, 3, 1]);
  // mismo nombre: el usuario y el texto heredado no se mezclan
  const same = [task(4, { assignee_id: 7, assignee: "Ana" }), task(5, { assignee: "Ana" }), task(6)];
  const by = (assignee: string) => filterTasks(same, { ...NO_FILTERS, assignee }).map((t) => t.id);
  expect([by("u:7"), by("t:Ana"), by("none")]).toEqual([[4], [5], [6]]);
  const rel = relationMap(tasks, 2);
  expect([rel(2), rel(1), rel(3)]).toEqual(["self", "up", "dim"]);
});
