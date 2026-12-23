import { describe, expect, it } from "vitest";
import { rutaRenombrada } from "./rutasRenombradas";

describe("rutaRenombrada", () => {
  it("cambia la ruta exacta y lo que le sigue", () => {
    expect(rutaRenombrada("/imagen/editar-svg")).toBe("/imagen/editar");
    expect(rutaRenombrada("/imagen/editar-svg/algo")).toBe("/imagen/editar/algo");
  });

  it("no toca rutas que solo empiezan igual ni otras rutas", () => {
    expect(rutaRenombrada("/imagen/editar-svgx")).toBeNull();
    expect(rutaRenombrada("/imagen/editar")).toBeNull();
    expect(rutaRenombrada("/imagen")).toBeNull();
  });
});
