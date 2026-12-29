import { expect, test } from "bun:test";
import { intent, SLOP, swipeAction } from "./gesture";

test("intención: un clic tembloroso no es nada; en táctil, vertical desplaza y horizontal desliza", () => {
  expect(intent(SLOP, 0, false)).toBe("wait");
  expect(intent(SLOP + 1, 0, false)).toBe("drag");
  expect(intent(0, 30, false)).toBe("drag");
  expect(intent(30, 5, true)).toBe("swipe");
  expect(intent(-30, 5, true)).toBe("swipe");
  expect(intent(5, 30, true)).toBe("scroll");
  expect(intent(20, 20, true)).toBe("scroll"); // en diagonal gana el scroll
});

test("deslizamiento: 35 % del ancho con tope de 120 px", () => {
  expect(swipeAction(69, 200)).toBe(null);
  expect(swipeAction(70, 200)).toBe("done");
  expect(swipeAction(-70, 200)).toBe("trash");
  expect(swipeAction(119, 800)).toBe(null);
  expect(swipeAction(-120, 800)).toBe("trash");
});
