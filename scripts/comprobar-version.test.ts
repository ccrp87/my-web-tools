import { describe, expect, it } from "vitest";
import { appsTocadas, esMayor, leerVersiones, problemasDeVersion } from "./comprobar-version";

const REGISTRO = (imagen: string): string =>
  `export const VERSIONES_APPS: Readonly<Record<AppConVersion, string>> = {\n  imagen: "${imagen}",\n  pizarra: "1.0.0",\n};\n`;

describe("comprobar versión", () => {
  it("lee el registro de versiones", () => {
    expect([...leerVersiones(REGISTRO("1.17.0"))]).toEqual([
      ["imagen", "1.17.0"],
      ["pizarra", "1.0.0"],
    ]);
  });

  it("compara semver por partes", () => {
    expect(esMayor("1.10.0", "1.9.9")).toBe(true);
    expect(esMayor("1.0.0", "1.0.0")).toBe(false);
    expect(esMayor("0.9.0", "1.0.0")).toBe(false);
  });

  it("solo cuenta código de apps registradas, no tests", () => {
    const apps = new Set<string>(["imagen", "pizarra"]);
    expect(
      appsTocadas(["app/imagen/lib/a.ts", "app/imagen/lib/a.test.ts", "app/pizarra/x.test.ts", "app/lib/b.ts", "specs/c.md"], apps),
    ).toEqual(["imagen"]);
  });

  it("pide subir la versión de la app cambiada", () => {
    const base = { nuevos: [], antes: leerVersiones(REGISTRO("1.17.0")) };
    expect(
      problemasDeVersion({ ...base, archivos: ["app/imagen/page.tsx"], despues: leerVersiones(REGISTRO("1.17.0")) }),
    ).toHaveLength(1);
    expect(
      problemasDeVersion({ ...base, archivos: ["app/imagen/page.tsx"], despues: leerVersiones(REGISTRO("1.18.0")) }),
    ).toEqual([]);
  });

  it("avisa de una app nueva sin registrar", () => {
    const versiones = leerVersiones(REGISTRO("1.0.0"));
    expect(
      problemasDeVersion({ archivos: ["app/nueva/page.tsx"], nuevos: ["app/nueva/page.tsx"], antes: versiones, despues: versiones })[0],
    ).toMatch(/^nueva: app nueva/);
  });
});
