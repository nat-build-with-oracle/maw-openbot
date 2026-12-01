import { expect, test } from "bun:test";
import { colorName, COLORS } from "../lib/dom";
import { connectNeededExpr, modelButtonExpr } from "../lib/model";

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

test("colour names: aria-label spelling, case and dashes", () => {
  expect(colorName("violet")).toBe("Violet");
  expect(colorName("sky-blue")).toBe("Sky blue");
  expect(colorName("Sky blue")).toBe("Sky blue");
  expect(colorName("teal")).toBeUndefined();
  expect(COLORS.length).toBe(17);
});

test("model picker expressions compile", () => {
  for (const src of [connectNeededExpr, modelButtonExpr]) expect(() => new AsyncFunction(`return ${src};`)).not.toThrow();
});
