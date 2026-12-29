import { cx, parseDate, timeAgo } from "../../shared/lib";
import { TAG_ICON } from "../../shared/parts";
import type { Entry } from "../../shared/types";
import { AGENT_SUFFIX, splitGithubUrl, translateChange } from "../../../shared/history";
import { lang, t } from "../../shared/i18n";

export function EntryItem({ entry: e, onResolve }: { entry: Entry; onResolve?: (e: Entry) => void }) {
  const when = <time title={parseDate(e.created_at).toLocaleString(lang)}>{timeAgo(e.created_at)}</time>;

  const author = e.author.endsWith(AGENT_SUFFIX) ? e.author.slice(0, -AGENT_SUFFIX.length) + t.agentSuffix : e.author;

  if (e.kind === "change") {
    const [text, url] = splitGithubUrl(e.body);
    return (
      <li className="entry change">
        <span className="node" />
        <div>
          <span className="change-text">{translateChange(text, t.change)}</span>
          {url && (
            <>
              {" "}
              <a className="link" href={url} target="_blank" rel="noopener noreferrer">{t.github.view}</a>
            </>
          )}
          <span className="meta"> · {author} · {when}</span>
        </div>
      </li>
    );
  }

  const Icon = e.tag ? TAG_ICON[e.tag] : null;
  return (
    <li className={cx("entry note", e.tag && `tag-${e.tag}`, !!e.resolved && "resolved")}>
      <span className="node" />
      <div className="bubble">
        <div className="meta">
          <b>{author}</b> · {when}
          {e.tag && Icon && (
            <span className="tagchip">
              <Icon />
              {t.tag[e.tag]}
              {e.tag === "blocker" && e.resolved ? ` · ${t.thread.resolved}` : ""}
            </span>
          )}
        </div>
        <p>{e.body}</p>
        {e.tag === "blocker" && onResolve && (
          <button type="button" className="link" onClick={() => onResolve(e)}>
            {e.resolved ? t.thread.reopen : t.thread.resolve}
          </button>
        )}
      </div>
    </li>
  );
}
