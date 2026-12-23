import { describe, expect, it } from "vitest";
import { migrarClave } from "./almacenMigrado";
import type { AlmacenClaves } from "./almacenMigrado";

function almacenFalso(inicial: Record<string, string>): AlmacenClaves & { datos: Record<string, string> } {
  const datos: Record<string, string> = { ...inicial };
  return {
    datos,
    getItem: (clave: string): string | null => datos[clave] ?? null,
    setItem: (clave: string, valor: string): void => {
      datos[clave] = valor;
    },
    removeItem: (clave: string): void => {
      delete datos[clave];
    },
  };
}

describe("migrarClave", () => {
  it("mueve el valor a la clave nueva y borra la antigua", () => {
    const almacen = almacenFalso({ vieja: "1" });
    migrarClave(almacen, "vieja", "nueva");
    expect(almacen.datos).toEqual({ nueva: "1" });
  });

  it("no pisa la clave nueva si ya existe", () => {
    const almacen = almacenFalso({ vieja: "1", nueva: "2" });
    migrarClave(almacen, "vieja", "nueva");
    expect(almacen.datos).toEqual({ nueva: "2" });
  });

  it("sin clave antigua no cambia nada", () => {
    const almacen = almacenFalso({ otra: "x" });
    migrarClave(almacen, "vieja", "nueva");
    expect(almacen.datos).toEqual({ otra: "x" });
  });

  it("si el almacenamiento falla no lanza", () => {
    const almacen: AlmacenClaves = {
      getItem: (): string | null => {
        throw new Error("bloqueado");
      },
      setItem: (): void => undefined,
      removeItem: (): void => undefined,
    };
    expect(() => migrarClave(almacen, "vieja", "nueva")).not.toThrow();
  });
});
