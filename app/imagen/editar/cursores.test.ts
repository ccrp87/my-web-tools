import { describe, expect, it } from "vitest";
import { HERRAMIENTAS } from "./BarraHerramientas";
import { cursorDeHerramienta } from "./cursores";

describe("cursorDeHerramienta", () => {
  it("da un cursor distinto a cada herramienta", () => {
    const cursores: string[] = HERRAMIENTAS.map(({ id }) => cursorDeHerramienta(id));
    expect(new Set(cursores).size).toBe(HERRAMIENTAS.length);
  });

  it("es un SVG con punto activo y cursor de respaldo", () => {
    expect(cursorDeHerramienta("seleccionar")).toMatch(/^image-set\(url\("data:image\/svg\+xml,%3Csvg.*"\) 1x, .* 3x\) 2 1, url\("data:image\/svg\+xml,%3Csvg.*"\) 2 1, default$/);
    expect(cursorDeHerramienta("rectangulo")).toMatch(/\) 9 9, crosshair$/);
  });

  it("genera la versión 2x a 48 px", () => {
    expect(cursorDeHerramienta("lapiz")).toContain(encodeURIComponent('width="48" height="48" viewBox="0 0 24 24"'));
  });
});
