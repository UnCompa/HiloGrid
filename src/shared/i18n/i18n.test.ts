import { expect, test } from "bun:test";
import { CHANGE_ES, translateChange } from "../../../shared/history";
import { en } from "./en";
import { detectLang } from "./index";

test("idioma inicial: lo guardado manda; si no, es* → es y el resto → en", () => {
  expect(detectLang(null, ["es-AR", "en"])).toBe("es");
  expect(detectLang(null, ["fr-FR", "es"])).toBe("en");
  expect(detectLang(null, [])).toBe("en");
  expect(detectLang("es", ["en-US"])).toBe("es");
  expect(detectLang("xx", ["en-US"])).toBe("en");
});

test("las entradas guardadas del hilo se traducen; lo desconocido se deja igual", () => {
  const cases: [string, string][] = [
    [CHANGE_ES.created, "Task created"],
    [CHANGE_ES.title("a → b", "c"), "Title: “a → b” → “c”"],
    [CHANGE_ES.status("doing", "done"), "Status: In progress → Done"],
    [CHANGE_ES.priority("baja", "alta"), "Priority: Low → High"],
    [CHANGE_ES.assignee("", "Ana"), "Assignee: Unassigned → Ana"],
    [CHANGE_ES.depends("x"), "Now depends on “x”"],
    [CHANGE_ES.undepends("x"), "No longer depends on “x”"],
    [CHANGE_ES.commit("abc1234", "o/r", "fix «x»: y"), "Commit abc1234 in o/r: “fix «x»: y”"],
    [CHANGE_ES.pr("merged", 5, "o/r", "t"), "PR #5 merged in o/r: “t”"],
    ["Estado: Raro → Otro", "Estado: Raro → Otro"],
  ];
  for (const [stored, shown] of cases) expect(translateChange(stored, en.change)).toBe(shown);
});

test("plurales", () => {
  expect([en.account.days(1), en.account.days(30)]).toEqual(["1 day", "30 days"]);
});
