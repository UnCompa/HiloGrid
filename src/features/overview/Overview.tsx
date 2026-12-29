import { type ReactNode, useCallback, useEffect, useState } from "react";
import { AGENT_SUFFIX, splitGithubUrl, translateChange } from "../../../shared/history";
import { AvatarFan } from "../../shared/AvatarFan";
import { api } from "../../shared/api";
import { t } from "../../shared/i18n";
import { Logo } from "../../shared/Logo";
import { cx, timeAgo } from "../../shared/lib";
import { Odometer } from "../../shared/Odometer";
import { TAG_ICON } from "../../shared/parts";
import { attempt } from "../../shared/toast";
import { type Overview as Data, type OverviewItem, type OverviewProject, type Project, STATUS_KEYS, type Status } from "../../shared/types";

type Props = {
  /** Cambia con cada aviso en vivo: es la señal para volver a pedir el resumen. */
  projects: Project[];
  /** Menú de usuario para pantallas estrechas. */
  menu: ReactNode;
  onOpen: (projectId: number, taskId?: number) => void;
};

const sum = (counts: Record<Status, number>) => STATUS_KEYS.reduce((n, s) => n + counts[s], 0);
const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

/** Barra apilada con su leyenda: la leyenda es la alternativa en texto, la barra es decorativa. */
function StatusBar({ counts }: { counts: Record<Status, number> }) {
  return (
    <div className="status-chart">
      <div className="status-bar" aria-hidden>
        {STATUS_KEYS.map((s) => (
          <span key={s} className={cx("seg-fill", `fill-${s}`, !counts[s] && "zero")} style={{ flexGrow: counts[s] }} title={`${t.status[s]}: ${counts[s]}`} />
        ))}
      </div>
      <ul className="status-legend">
        {STATUS_KEYS.map((s) => (
          <li key={s}>
            <span className={`dot dot-${s}`} />
            {t.status[s]} <b><Odometer value={counts[s]} /></b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value, suffix, danger }: { label: string; value: number; suffix?: string; danger?: boolean }) {
  return (
    <div className="ov-stat">
      <dt>{label}</dt>
      <dd className={cx(danger && value > 0 && "danger")}>
        <Odometer value={value} />
        {suffix}
      </dd>
    </div>
  );
}

function ProjectCard({ project: p, onOpen }: { project: OverviewProject; onOpen: () => void }) {
  const total = sum(p.status);
  return (
    <li className="ov-card">
      <div className="ov-card-head">
        <h3>
          <button type="button" onClick={onOpen}>{p.name}</button>
        </h3>
        <span className="muted">{t.role[p.role]}</span>
      </div>
      <div className="ov-card-progress">
        <span className="ov-percent">
          <Odometer value={percent(p.status.done, total)} />%
        </span>
        <span className="muted">{t.project.completed(p.status.done, total)}</span>
        <span className="spacer" />
        <AvatarFan names={p.members.map((m) => m.name)} label={t.project.members} />
      </div>
      <StatusBar counts={p.status} />
    </li>
  );
}

function Feed({ title, empty, items, total, projectName, onOpen }: {
  title: string;
  empty: string;
  items: OverviewItem[];
  total?: number;
  projectName: (id: number) => string;
  onOpen: Props["onOpen"];
}) {
  return (
    <section className="ov-feed" aria-label={title}>
      <h3>
        {title} {total !== undefined && <span className="muted"><Odometer value={total} /></span>}
      </h3>
      {!items.length && <p className="muted">{empty}</p>}
      <ul>
        {items.map((e) => {
          const Icon = e.tag ? TAG_ICON[e.tag] : null;
          const author = e.author.endsWith(AGENT_SUFFIX) ? e.author.slice(0, -AGENT_SUFFIX.length) + t.agentSuffix : e.author;
          return (
            <li key={e.id}>
              <button type="button" className={cx("ov-item", e.tag && `tag-${e.tag}`)} onClick={() => onOpen(e.project_id, e.task_id)}>
                <span className="ov-item-title">
                  {Icon && <Icon aria-hidden={false} aria-label={t.tag[e.tag!]} role="img" />}
                  {e.task_title}
                </span>
                <span className="ov-item-body">{e.kind === "change" ? translateChange(splitGithubUrl(e.body)[0], t.change) : e.body}</span>
                <span className="ov-item-meta">
                  {projectName(e.project_id)} · {author} · {timeAgo(e.created_at)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {total !== undefined && total > items.length && <p className="muted">{t.overview.shown(items.length, total)}</p>}
    </section>
  );
}

/** Vista general de todos los proyectos visibles. */
export function Overview({ projects, menu, onOpen }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (current: () => boolean = () => true) => {
    const ok = await attempt(t.overview.loadFailed, async () => {
      const next = await api.overview();
      if (current()) setData(next);
    });
    if (current()) setFailed(!ok);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `projects` es el disparador de la recarga
  useEffect(() => {
    let current = true;
    void load(() => current);
    return () => {
      current = false;
    };
  }, [projects, load]);

  const header = (
    <div className="title-row ov-header">
      <div className="mobile-only"><Logo /></div>
      <h2>{t.overview.title}</h2>
      <span className="spacer" />
      <button type="button" className="ghost mobile-only" onClick={() => onOpen(0)}>{t.overview.back}</button>
      <div className="mobile-only">{menu}</div>
    </div>
  );

  if (!data)
    return (
      <>
        {header}
        <div className="empty">
          {failed ? (
            <button type="button" className="primary" onClick={() => load()}>{t.common.retry}</button>
          ) : (
            <p>{t.common.loading}</p>
          )}
        </div>
      </>
    );

  const all = Object.fromEntries(STATUS_KEYS.map((s) => [s, data.projects.reduce((n, p) => n + p.status[s], 0)])) as Record<Status, number>;
  const total = sum(all);
  const names = new Map(data.projects.map((p) => [p.id, p.name]));
  const feed = { projectName: (id: number) => names.get(id) ?? "", onOpen };

  return (
    <div className="overview">
      {header}
      <dl className="ov-stats">
        <Stat label={t.project.projects} value={data.projects.length} />
        <Stat label={t.overview.tasks} value={total} />
        <Stat label={t.overview.completion} value={percent(all.done, total)} suffix="%" />
        <Stat label={t.overview.openBlockers} value={data.blockersTotal} danger />
      </dl>
      <section className="ov-panel" aria-label={t.overview.byStatus}>
        <h3>{t.overview.byStatus}</h3>
        <StatusBar counts={all} />
      </section>
      <ul className="ov-cards" aria-label={t.project.projects}>
        {data.projects.map((p) => (
          <ProjectCard key={p.id} project={p} onOpen={() => onOpen(p.id)} />
        ))}
      </ul>
      <div className="ov-feeds">
        <Feed {...feed} title={t.overview.openBlockers} empty={t.overview.noBlockers} items={data.blockers} total={data.blockersTotal} />
        <Feed {...feed} title={t.tagPlural.next} empty={t.overview.noNext} items={data.next} total={data.nextTotal} />
        <Feed {...feed} title={t.overview.activity} empty={t.overview.noActivity} items={data.activity} />
      </div>
    </div>
  );
}
