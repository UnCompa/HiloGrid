import { expect, test } from "bun:test";
import { splitMentions, typingMention } from "../../shared/mentions";

const found = (text: string) => splitMentions(text, ["eva", "Ana.B", "bo-"]).flatMap((p) => p.user ?? []);

test("solo menciona a usuarios conocidos, sin contar correos ni trozos de otra palabra", () => {
  expect(found("@Eva, mira: (@ana.b) y @bo-")).toEqual(["eva", "ana.b", "bo-"]);
  expect(found("gracias @eva. y @eva-")).toEqual(["eva", "eva"]);
  expect(found("eva@eva.com @@eva ñ@eva @evañ @evan @nadie")).toEqual([]);
  expect(splitMentions("hola @eva.", ["eva"])).toEqual([{ text: "hola " }, { text: "@eva", user: "eva" }, { text: "." }]);
});

test("la mención a medio escribir", () => {
  expect([typingMention("hola @"), typingMention("@an"), typingMention("a@b"), typingMention("@eva ")]).toEqual(["", "an", null, null]);
});
