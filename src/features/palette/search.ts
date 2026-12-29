export type Item = { id: string; label: string; /** Texto extra por el que también se encuentra. */ extra?: string };
export type Group<T extends Item> = { title: string; items: T[] };

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** 0 el texto empieza así, 1 alguna palabra empieza así, 2 lo contiene, 3 palabras sueltas; null si no coincide. */
function score(item: Item, query: string, words: string[]) {
  const label = fold(item.label);
  const all = `${label} ${fold(item.extra ?? "")}`;
  if (!words.every((w) => all.includes(w))) return null;
  if (label.startsWith(query)) return 0;
  if (label.includes(` ${query}`)) return 1;
  return label.includes(query) ? 2 : 3;
}

/**
 * Filtra y ordena sin distinguir mayúsculas ni acentos. Los grupos con la mejor coincidencia van primero;
 * a igualdad se respeta el orden recibido.
 */
export function search<T extends Item>(groups: Group<T>[], query: string, limit = 50): Group<T>[] {
  const q = fold(query).trim().replace(/\s+/g, " ");
  const words = q ? q.split(" ") : [];
  return groups
    .map(({ title, items }) => {
      const found = items.flatMap((item) => {
        const s = score(item, q, words);
        return s === null ? [] : [{ item, s }];
      });
      found.sort((a, b) => a.s - b.s);
      return { title, best: found[0]?.s ?? 9, items: found.slice(0, limit).map((f) => f.item) };
    })
    .filter((g) => g.items.length)
    .sort((a, b) => a.best - b.best)
    .map(({ title, items }) => ({ title, items }));
}
