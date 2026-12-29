// Menciones `@usuario` en las notas. El servidor decide a quién avisar y la interfaz qué resaltar con la misma regla.

/** Antes de la arroba no puede haber texto: así un correo no menciona a nadie. */
const BEFORE = String.raw`(?<![\p{L}\p{N}_.@-])@`;
const MENTION = new RegExp(String.raw`${BEFORE}([\w.-]+)(?![\p{L}\p{N}_])`, "gu");
const TYPING = new RegExp(String.raw`${BEFORE}([\w.-]*)$`, "u");

export type Segment = { text: string; user?: string };

/** Parte el texto; los trozos que mencionan a alguien de `usernames` llevan `user` (en minúsculas). */
export function splitMentions(text: string, usernames: Iterable<string>): Segment[] {
  const known = new Set([...usernames].map((u) => u.toLowerCase()));
  const parts: Segment[] = [];
  let from = 0;
  for (const match of text.matchAll(MENTION)) {
    let name = match[1];
    // «@eva.» al final de una frase es eva, salvo que exista el usuario «eva.».
    if (!known.has(name.toLowerCase())) name = name.replace(/[.-]+$/, "");
    const user = name.toLowerCase();
    if (!known.has(user)) continue;
    parts.push({ text: text.slice(from, match.index) }, { text: `@${name}`, user });
    from = match.index + name.length + 1;
  }
  parts.push({ text: text.slice(from) });
  return parts.filter((p) => p.text);
}

/** La mención que se está escribiendo justo antes del cursor, sin la arroba. */
export const typingMention = (textBeforeCaret: string) => textBeforeCaret.match(TYPING)?.[1] ?? null;
