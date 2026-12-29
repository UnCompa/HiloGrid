// El responsable pasa de texto libre a usuario. Se ejecuta una sola vez: al añadir la columna, en la misma transacción.
import { eq, ne, sql } from "drizzle-orm";
import { listAssignees } from "../modules/projects/repository";
import type { Db } from "./index";
import { tasks } from "./schema";

const COLUMN = "assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL";
const same = (value: string) => value.normalize("NFC").trim().toLowerCase(); // lower() de SQLite no entiende tildes

export async function linkAssignees(db: Db, isSqlite: boolean) {
  const pg = db as unknown as { execute(query: unknown): Promise<unknown[]> };
  const exists = isSqlite
    ? db.get(sql.raw("SELECT 1 FROM pragma_table_info('tasks') WHERE name = 'assignee_id'"))
    : (await pg.execute(sql.raw("SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'tasks' AND column_name = 'assignee_id'")))[0];
  if (exists) return;
  const alter = sql.raw(`ALTER TABLE tasks ADD COLUMN ${COLUMN}`);
  if (isSqlite) db.run(alter);
  else await pg.execute(alter);

  // Solo se enlaza si exactamente un usuario asignable en ese proyecto coincide por nombre o usuario; el resto queda como texto.
  const rows = await db.select({ id: tasks.id, project_id: tasks.project_id, assignee: tasks.assignee }).from(tasks).where(ne(tasks.assignee, ""));
  for (const task of rows) {
    const wanted = same(task.assignee);
    const [user, other] = (await listAssignees(db, task.project_id)).filter((u) => same(u.name) === wanted || same(u.username) === wanted);
    if (user && !other) await db.update(tasks).set({ assignee_id: user.user_id, assignee: user.name }).where(eq(tasks.id, task.id));
  }
}
