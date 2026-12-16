import { describe, expect, it } from "vitest";
import { EMPTY_HISTORY, pushHistory, redo, undo } from "./history";
import { makeRectangle as makeRectangleBase } from "./testFixtures";
import type { RectangleElement } from "./types";

function makeRectangle(id: string): RectangleElement {
  return makeRectangleBase({ id });
}

describe("history", () => {
  it("undo devuelve null cuando no hay pasado", () => {
    expect(undo(EMPTY_HISTORY, [])).toBeNull();
  });

  it("redo devuelve null cuando no hay futuro", () => {
    expect(redo(EMPTY_HISTORY, [])).toBeNull();
  });

  it("deshace y rehace un cambio de elementos", () => {
    const initial = [makeRectangle("a")];
    const history = pushHistory(EMPTY_HISTORY, initial);
    const afterChange = [makeRectangle("a"), makeRectangle("b")];

    const undone = undo(history, afterChange);
    expect(undone).not.toBeNull();
    expect(undone?.elements).toEqual(initial);

    const redone = redo(undone!.history, undone!.elements);
    expect(redone).not.toBeNull();
    expect(redone?.elements).toEqual(afterChange);
  });

  it("limpia el futuro al registrar un nuevo cambio", () => {
    const history = pushHistory(EMPTY_HISTORY, [makeRectangle("a")]);
    const undone = undo(history, [makeRectangle("a"), makeRectangle("b")]);
    expect(undone?.history.future.length).toBe(1);

    const withNewChange = pushHistory(undone!.history, undone!.elements);
    expect(withNewChange.future).toEqual([]);
  });
});
