import { cx, parseDate, timeAgo } from "../../shared/lib";
import { TAG_ICON } from "../../shared/parts";
import type { Assignable, Entry } from "../../shared/types";
import { splitMentions } from "../../../shared/mentions";
import { splitGithubUrl, translateChange } from "../../../shared/history";
import { authorName, lang, t } from "../../shared/i18n";

export function EntryItem({ entry: e, people, onResolve }: { entry: Entry; people: Assignable[]; onResolve?: (e: Entry) => void }) {
  const when = <time title={parseDate(e.created_at).toLocaleString(lang)}>{timeAgo(e.created_at)}</time>;

  const author = authorName(e.author);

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
        <p>
          {splitMentions(e.body, people.map((p) => p.username)).map((part, i) =>
            part.user ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: el texto de una entrada no cambia
              <span key={i} className="mention" title={people.find((p) => p.username.toLowerCase() === part.user)?.name}>{part.text}</span>
            ) : (
              part.text
            ),
          )}
        </p>
        {e.tag === "blocker" && onResolve && (
          <button type="button" className="link" onClick={() => onResolve(e)}>
            {e.resolved ? t.thread.reopen : t.thread.resolve}
          </button>
        )}
      </div>
    </li>
  );
}
