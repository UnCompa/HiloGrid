// Tablas del motor activo. Las consultas se tipan contra las de SQLite; las de Postgres tienen las mismas columnas.
import { PG_URL } from "../config";
import * as pg from "./schema.pg";
import * as sqlite from "./schema.sqlite";

export const { projects, tasks, taskDeps, entries, users, sessions, apiTokens, projectMembers } = (
  PG_URL ? pg : sqlite
) as typeof sqlite;

export const { notifications, webhooks, webhookRefs } = (PG_URL ? pg : sqlite) as typeof sqlite;
