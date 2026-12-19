import { useEffect, useRef, useState } from "react";
import { api, type TaskPatch } from "./api";
import { IconClose, IconPlus } from "./icons";
import { cx, timeAgo, parseDate } from "./lib";
import { TAG_ICON } from "./parts";
import { PRIORITIES, STATUSES, STATUS_LABEL, TAGS, type Entry, type Tag, type Task } from "./types";

type Props = {
  task: Task;
  tasks: Task[];
  assignees: string[];
  onClose: () => void;
  onUpdate: (id: number, patch: TaskPatch) => void;
  onRemove: (id: number) => void;
  onOpenTask: (id: number) => void;
  onChanged: () => void;
};

type Filter = "all" | Tag;

export function TaskThreadDrawer({ task, tasks, assignees, onClose, onUpdate, onRemove, onOpenTask, onChanged }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description);
  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState<Tag | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // El hilo se recarga al cambiar de tarea o cuando cambia su actividad (p. ej. un cambio de estado).
  useEffect(() => {
    let stale = false;
    api.thread(task.id).then((e) => !stale && setEntries(e));
    return () => {
      stale = true;
    };
  }, [task.id, task.activity]);

  useEffect(() => {
    setFilter("all");
    setDraft("");
    setTag(null);
  }, [task.id]);

  useEffect(() => {
    setTitle(task.title);
    setDesc(task.description);
  }, [task.id, task.title, task.description]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [entries.length, filter, task.id]);

  const counts = { decision: 0, blocker: 0, next: 0 } as Record<Tag, number>;
  for (const e of entries) if (e.tag) counts[e.tag]++;
  const visible = filter === "all" ? entries : entries.filter((e) => e.tag === filter);

  const upstream = task.deps.map((id) => tasks.find((t) => t.id === id)).filter((t): t is Task => !!t);
  const downstream = tasks.filter((t) => t.deps.includes(task.id));
  const candidates = tasks.filter((t) => t.id !== task.id && !task.deps.includes(t.id));

  async function send() {
    const text = draft.trim();
    if (!text) return;
    const t = tag;
    setDraft("");
    setTag(null);
    const e = await api.addEntry(task.id, text, t);
    setEntries((es) => [...es, e]);
    onChanged();
  }

  async function toggleResolved(e: Entry) {
    const resolved = !e.resolved;
    setEntries((es) => es.map((x) => (x.id === e.id ? { ...x, resolved: resolved ? 1 : 0 } : x)));
    await api.resolveEntry(e.id, resolved);
    onChanged();
  }

  const commitTitle = () => {
    const t = title.trim();
    if (!t) setTitle(task.title);
    else if (t !== task.title) onUpdate(task.id, { title: t });
  };

  return (
    <aside className="drawer" aria-label="Hilo de la tarea">
      <header className="drawer-head">
        <div className="drawer-top">
          <span className="drawer-id">Hilo · #{task.id}</span>
          <button
            className="icon-btn"
            title="Eliminar tarea"
            onClick={() => confirm(`¿Eliminar "${task.title}"?`) && onRemove(task.id)}
          >
            Eliminar
          </button>
          <button className="icon-btn" onClick={onClose} title="Cerrar (Esc)" aria-label="Cerrar">
            <IconClose />
          </button>
        </div>

        <input
          className="title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          aria-label="Título"
        />

        <div className="fields">
          <label>
            Estado
            <select value={task.status} onChange={(e) => onUpdate(task.id, { status: e.target.value as Task["status"] })}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
          <label>
            Prioridad
            <select value={task.priority} onChange={(e) => onUpdate(task.id, { priority: e.target.value as Task["priority"] })}>
              {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </label>
          <label>
            Responsable
            <input
              key={task.id + task.assignee}
              list="assignees"
              defaultValue={task.assignee}
              placeholder="Sin asignar"
              onBlur={(e) => e.target.value.trim() !== task.assignee && onUpdate(task.id, { assignee: e.target.value.trim() })}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            <datalist id="assignees">{assignees.map((a) => <option key={a} value={a} />)}</datalist>
          </label>
        </div>

        <textarea
          className="desc"
          rows={2}
          value={desc}
          placeholder="Descripción breve…"
          onChange={(e) => setDesc(e.target.value)}
          onBlur={() => desc !== task.description && onUpdate(task.id, { description: desc })}
        />

        <div className="deps">
          <div className="dep-row">
            <span className="dep-label">Depende de</span>
            {upstream.map((t) => (
              <span key={t.id} className="chip">
                <button className="chip-main" onClick={() => onOpenTask(t.id)} title={`${t.title} · ${STATUS_LABEL[t.status]}`}>
                  <span className={cx("dot", t.status === "done" && "done")} />
                  {t.title}
                </button>
                <button className="chip-x" aria-label="Quitar dependencia" onClick={() => onUpdate(task.id, { deps: task.deps.filter((d) => d !== t.id) })}>
                  <IconClose width={10} height={10} />
                </button>
              </span>
            ))}
            {candidates.length > 0 && (
              <label className="add-dep">
                <IconPlus width={11} height={11} />
                <select value="" onChange={(e) => e.target.value && onUpdate(task.id, { deps: [...task.deps, Number(e.target.value)] })} aria-label="Añadir dependencia">
                  <option value="">Añadir</option>
                  {candidates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </label>
            )}
            {!upstream.length && !candidates.length && <span className="muted">—</span>}
          </div>
          {downstream.length > 0 && (
            <div className="dep-row">
              <span className="dep-label">Bloquea a</span>
              {downstream.map((t) => (
                <span key={t.id} className="chip">
                  <button className="chip-main" onClick={() => onOpenTask(t.id)} title={t.title}>
                    <span className="dot" />
                    {t.title}
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="filters-bar" role="tablist" aria-label="Filtrar hilo">
        <button role="tab" aria-selected={filter === "all"} className={cx("pill", filter === "all" && "on")} onClick={() => setFilter("all")}>
          Todo <span>{entries.length}</span>
        </button>
        {TAGS.map((t) => (
          <button key={t.key} role="tab" aria-selected={filter === t.key} className={cx("pill", filter === t.key && "on")} onClick={() => setFilter(t.key)}>
            {t.plural} <span>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="thread" ref={listRef}>
        <ol>
          {visible.map((e) => <EntryItem key={e.id} entry={e} onResolve={toggleResolved} />)}
        </ol>
        {!visible.length && (
          <p className="thread-empty">
            {filter === "all" ? "El hilo está vacío." : `Sin ${TAGS.find((t) => t.key === filter)!.plural.toLowerCase()} registrados.`}
          </p>
        )}
      </div>

      <footer className="composer">
        <textarea
          value={draft}
          rows={2}
          placeholder="Añade una nota o actualización…  (Enter envía · Shift+Enter nueva línea)"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="composer-row">
          {TAGS.map((t) => {
            const Icon = TAG_ICON[t.key];
            return (
              <button key={t.key} type="button" className={cx("pill tagpick", tag === t.key && "on")} aria-pressed={tag === t.key} onClick={() => setTag(tag === t.key ? null : t.key)}>
                <Icon />{t.label}
              </button>
            );
          })}
          <span className="spacer" />
          <button className="primary" onClick={send} disabled={!draft.trim()}>Enviar</button>
        </div>
      </footer>
    </aside>
  );
}

function EntryItem({ entry: e, onResolve }: { entry: Entry; onResolve: (e: Entry) => void }) {
  const when = <time title={parseDate(e.created_at).toLocaleString("es")}>{timeAgo(e.created_at)}</time>;

  if (e.kind === "change") {
    return (
      <li className="entry change">
        <span className="node" />
        <div>
          <span className="change-text">{e.body}</span>
          <span className="meta"> · {e.author} · {when}</span>
        </div>
      </li>
    );
  }

  const tag = TAGS.find((t) => t.key === e.tag);
  const Icon = e.tag ? TAG_ICON[e.tag] : null;
  return (
    <li className={cx("entry note", e.tag && `tag-${e.tag}`, !!e.resolved && "resolved")}>
      <span className="node" />
      <div className="bubble">
        <div className="meta">
          <b>{e.author}</b> · {when}
          {tag && Icon && (
            <span className="tagchip">
              <Icon />
              {tag.label}
              {e.tag === "blocker" && e.resolved ? " · resuelto" : ""}
            </span>
          )}
        </div>
        <p>{e.body}</p>
        {e.tag === "blocker" && (
          <button className="link" onClick={() => onResolve(e)}>
            {e.resolved ? "Reabrir bloqueo" : "Marcar como resuelto"}
          </button>
        )}
      </div>
    </li>
  );
}
