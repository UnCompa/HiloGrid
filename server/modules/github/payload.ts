// Del cuerpo de GitHub a líneas de hilo. Todo lo que llega es texto de terceros: se valida, se limpia y se recorta.
import { z } from "zod";
import { CHANGE_ES } from "../../../shared/history";
import { MAX_ID } from "../../http";

/** `HG-12` en vez de `#12`, que en GitHub es un issue o un PR. */
const MENTION = /(?<![\w-])HG-(\d{1,10})(?![\w-])/gi;
/** Tope de tareas distintas que una sola mención (commit o PR) puede tocar. */
const MAX_MENTIONS = 20;

const repository = z.object({ full_name: z.string().regex(/^[\w.-]{1,100}\/[\w.-]{1,100}$/) });
const push = z.object({
  repository,
  pusher: z.object({ name: z.string() }).optional(),
  commits: z.array(
    z.object({
      id: z.string().regex(/^[0-9a-f]{40,64}$/),
      message: z.string(),
      url: z.string(),
      author: z.object({ username: z.string().optional() }).optional(),
    }),
  ),
});
const pullRequest = z.object({
  repository,
  pull_request: z.object({
    number: z.number().int().positive(),
    title: z.string(),
    body: z.string().nullish(),
    html_url: z.string(),
    state: z.enum(["open", "closed"]),
    merged: z.boolean().optional(),
    user: z.object({ login: z.string() }).optional(),
  }),
});

export type Mention = { taskIds: number[]; ref: string; body: string; author: string };

const taskIds = (text: string) =>
  [...new Set([...text.matchAll(MENTION)].map((m) => Number(m[1])))].filter((id) => id > 0 && id <= MAX_ID).slice(0, MAX_MENTIONS);

/** Una línea, sin controles, marcas bidireccionales ni sustitutos sueltos. */
const clean = (text: string) =>
  Array.from(text.split("\n")[0].replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+/gu, " ").replace(/ {2,}/g, " ").trim()).slice(0, 200).join("");

/** Solo enlaces https a github.com; cualquier otra cosa se descarta. */
function githubUrl(value: string) {
  const url = URL.parse(value);
  return url && url.protocol === "https:" && url.host === "github.com" && !url.username && !url.password && url.href.length <= 500 ? url.href : undefined;
}

/** Un login de GitHub no lleva espacios: así nadie firma como otra persona de HiloGrid. */
const author = (login = "") => {
  const safe = login.replace(/[^\w[\]-]/g, "").slice(0, 40);
  return safe ? `${safe} (GitHub)` : "GitHub";
};

const line = (text: string, url: string) => {
  const href = githubUrl(url);
  return href ? `${text} ${href}` : text;
};

/** Lo que menciona tareas. Otros eventos (ping, etc.) no dicen nada; `null` si el cuerpo no tiene la forma esperada. */
export function mentions(event: string, payload: unknown): Mention[] | null {
  if (event === "push") {
    const { data } = push.safeParse(payload);
    if (!data) return null;
    const repo = data.repository.full_name;
    return data.commits.map((c) => ({
      taskIds: taskIds(c.message),
      ref: `commit:${repo.toLowerCase()}:${c.id}`,
      body: line(CHANGE_ES.commit(c.id.slice(0, 7), repo, clean(c.message)), c.url),
      author: author(c.author?.username ?? data.pusher?.name),
    }));
  }
  if (event === "pull_request") {
    const { data } = pullRequest.safeParse(payload);
    if (!data) return null;
    const repo = data.repository.full_name;
    const pr = data.pull_request;
    const state = pr.merged ? "merged" : pr.state;
    return [
      {
        taskIds: taskIds(`${pr.title}\n${pr.body ?? ""}`),
        ref: `pr:${repo.toLowerCase()}:${pr.number}:${state}`,
        body: line(CHANGE_ES.pr(state, pr.number, repo, clean(pr.title)), pr.html_url),
        author: author(pr.user?.login),
      },
    ];
  }
  return [];
}
