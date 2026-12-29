import { expect, test } from "bun:test";
import { search } from "./search";

const groups = [
  { title: "a", items: [{ id: "new", label: "Nueva tarea" }, { id: "trash", label: "Papelera" }] },
  {
    title: "t",
    items: [
      { id: "1", label: "Rediseñar la autenticación", extra: "#1 Web" },
      { id: "2", label: "API de autenticación", extra: "#2 Móvil" },
      { id: "3", label: "Autenticación OAuth", extra: "#3 Web" },
    ],
  },
];
const ids = (query: string, limit?: number) => search(groups, query, limit).flatMap((g) => g.items.map((i) => i.id));

test("sin texto, todo en su orden", () => expect(ids("  ")).toEqual(["new", "trash", "1", "2", "3"]));

test("ignora acentos y mayúsculas; primero lo que empieza así, luego por palabra, luego dentro", () => {
  expect(ids("AUTENTICACION")).toEqual(["3", "1", "2"]);
  expect(ids("tentic")).toEqual(["1", "2", "3"]);
});

test("varias palabras, también en el texto extra (proyecto o #id)", () => {
  expect(ids("autenticacion web")).toEqual(["1", "3"]);
  expect(ids("#2")).toEqual(["2"]);
  expect(ids("zzz")).toEqual([]);
});

test("el grupo con mejor coincidencia va primero y cada grupo se limita", () => {
  expect(search(groups, "a").map((g) => g.title)).toEqual(["t", "a"]);
  expect(ids("autentic", 1)).toEqual(["3"]);
});
