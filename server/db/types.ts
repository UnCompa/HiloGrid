export type Row = Record<string, any>;
export type Param = string | number | null;

/** Interfaz mínima de SQLite. Cada runtime la implementa con su propio driver. */
export interface Db {
  all<T = Row>(sql: string, ...params: Param[]): T[];
  /** Primera fila, o null si no hay ninguna. */
  get<T = Row>(sql: string, ...params: Param[]): T | null;
  run(sql: string, ...params: Param[]): void;
  /** Ejecuta una o varias sentencias sin parámetros (DDL, PRAGMA…). */
  exec(sql: string): void;
  /** Ejecuta `fn` en una transacción (admite anidamiento). */
  transaction<T>(fn: () => T): T;
}
