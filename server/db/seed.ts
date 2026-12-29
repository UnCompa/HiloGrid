import type { Priority, Status, Tag } from "../../shared/domain";
import { CHANGE_ES } from "../../shared/history";
import type { Db } from "./index";
import { entries, projects, taskDeps, tasks } from "./schema";

// [hace cuántos minutos, autor, tag | "change" | null, texto, resuelto?]
type E = [number, string, Tag | "change" | null, string, boolean?];
type T = { title: string; status: Status; priority: Priority; assignee: string; deps?: number[]; age: number; thread?: E[] };

const h = (x: number) => x * 60;
const d = (x: number) => x * 1440;
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

const PROJECTS: { name: string; tasks: T[] }[] = [
  {
    name: "Lanzamiento app móvil",
    tasks: [
      { title: "Definir alcance del MVP", status: "done", priority: "alta", assignee: "Marta", age: d(14), thread: [
        [d(13), "Marta", null, "Reunión con producto: lista inicial de funcionalidades para el MVP. Falta decidir qué entra de pagos."],
        [d(12), "Marta", "decision", "Pagos pasa a la v1.1. El MVP cubre solo registro, catálogo y favoritos."],
        [d(11), "Marta", "change", "Estado: En progreso → Completado"],
      ] },
      { title: "Diseño del flujo de registro", status: "done", priority: "media", assignee: "Diego", deps: [1], age: d(12), thread: [
        [d(10), "Diego", "decision", "Registro con correo y Google. Sin Apple ID en el MVP."],
        [d(9), "Diego", null, "Prototipo aprobado en Figma, listo para desarrollo."],
        [d(9), "Diego", "change", "Estado: En revisión → Completado"],
      ] },
      { title: "API de autenticación", status: "doing", priority: "alta", assignee: "Lucía", deps: [2], age: d(9), thread: [
        [d(6), "Lucía", "decision", "Tokens JWT con expiración de 15 min y refresh token de 30 días."],
        [d(2), "Lucía", "blocker", "Esperando las credenciales OAuth de Google: TI aún no crea el proyecto en la consola."],
        [h(20), "Lucía", "next", "Mockear el proveedor OAuth en local para no frenar el frontend."],
        [h(3), "Marta", null, "Escalé el tema con TI, prometieron respuesta antes del jueves."],
      ] },
      { title: "Pantalla de catálogo", status: "doing", priority: "media", assignee: "Diego", deps: [1], age: d(8), thread: [
        [d(4), "Diego", "blocker", "Faltan las imágenes finales de los productos.", true],
        [d(3), "Diego", null, "Listado con scroll infinito funcionando contra datos de prueba."],
        [h(5), "Diego", "next", "Validar el diseño de tarjetas con Marta antes de pulir animaciones."],
      ] },
      { title: "Notificaciones push", status: "todo", priority: "media", assignee: "Sergio", deps: [3], age: d(7), thread: [
        [d(1), "Sergio", "next", "Comparar Firebase y OneSignal (costos y soporte iOS) antes de empezar."],
      ] },
      { title: "Revisión de accesibilidad", status: "review", priority: "media", assignee: "Marta", deps: [4], age: d(6), thread: [
        [d(1), "Marta", null, "Contraste insuficiente en los botones secundarios; ya se lo pasé a Diego."],
        [h(8), "Marta", "change", "Estado: En progreso → En revisión"],
      ] },
      { title: "Configurar CI/CD", status: "review", priority: "baja", assignee: "Sergio", age: d(10), thread: [
        [d(5), "Sergio", "decision", "GitHub Actions con build y tests en cada PR; despliegue manual a las tiendas."],
        [h(30), "Sergio", null, "Pipeline listo, falta que alguien más lo revise."],
      ] },
      { title: "Textos y traducciones (ES/EN)", status: "todo", priority: "baja", assignee: "", age: d(4) },
      { title: "Publicación en tiendas", status: "todo", priority: "alta", assignee: "Marta", deps: [3, 4, 6, 7], age: d(5), thread: [
        [d(2), "Marta", "blocker", "La cuenta de desarrollador de Apple sigue pendiente de verificación (número D-U-N-S)."],
        [h(26), "Marta", "next", "Llamar a Apple el lunes con el número de caso abierto."],
      ] },
      { title: "Informe de rendimiento inicial", status: "done", priority: "baja", assignee: "Sergio", deps: [7], age: d(8), thread: [
        [d(4), "Sergio", null, "Arranque en frío de 1,8 s en Android de gama media; dentro del objetivo."],
      ] },
    ],
  },
  {
    name: "Rediseño del sitio web",
    tasks: [
      { title: "Auditoría de contenido", status: "done", priority: "media", assignee: "Ana", age: d(10), thread: [
        [d(7), "Ana", null, "Se revisaron 84 páginas; casi la mitad tiene contenido duplicado u obsoleto."],
      ] },
      { title: "Nueva arquitectura de información", status: "doing", priority: "alta", assignee: "Ana", deps: [1], age: d(6), thread: [
        [d(3), "Ana", "decision", "El menú principal pasa de 9 secciones a 5."],
        [h(6), "Pablo", "next", "Probar el árbol de navegación con 5 usuarios antes de cerrarlo."],
      ] },
      { title: "Maqueta de la página de inicio", status: "todo", priority: "media", assignee: "Pablo", deps: [2], age: d(4), thread: [
        [d(1), "Pablo", "blocker", "Falta el nuevo logotipo para cerrar la cabecera."],
      ] },
      { title: "Migración del blog", status: "todo", priority: "baja", assignee: "", deps: [2], age: d(3) },
    ],
  },
];

export async function seed(db: Db) {
  for (const p of PROJECTS) {
    const [{ id: project_id }] = await db.insert(projects).values({ name: p.name }).returning();
    const ids: number[] = [];
    for (const t of p.tasks) {
      const created_at = ago(t.age);
      const [{ id }] = await db
        .insert(tasks)
        .values({ project_id, title: t.title, status: t.status, priority: t.priority, assignee: t.assignee, created_at })
        .returning();
      await db.insert(entries).values({ task_id: id, kind: "change", body: CHANGE_ES.created, author: t.assignee || "Marta", created_at });
      ids.push(id);
    }
    for (const [i, t] of p.tasks.entries()) {
      for (const dep of t.deps ?? []) await db.insert(taskDeps).values({ task_id: ids[i], depends_on_id: ids[dep - 1] });
      for (const [min, author, tag, body, resolved] of t.thread ?? []) {
        const isChange = tag === "change";
        await db
          .insert(entries)
          .values({ task_id: ids[i], kind: isChange ? "change" : "note", tag: isChange ? null : tag, body, author, resolved: resolved ? 1 : 0, created_at: ago(min) });
      }
    }
  }
}
