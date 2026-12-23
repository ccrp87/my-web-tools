import { describe, expect, it } from "vitest";
import { datosATexto, opcionesDeObjeto, RegistroObjetos, textoADatos } from "./svgObjetos";
import type { TipoObjeto } from "./svgObjetos";

interface OpcionesPrueba {
  radio: number;
}

const TIPO_PRUEBA: TipoObjeto<OpcionesPrueba> = {
  tipo: "prueba",
  nombre: "Prueba",
  leer: (datos: unknown): OpcionesPrueba | null => {
    const radio: unknown = (datos as { radio?: unknown } | null)?.radio;
    return typeof radio === "number" && radio > 0 ? { radio } : null;
  },
  expandir: (): Element[] => [],
};

describe("RegistroObjetos", () => {
  it("registra y busca tipos", () => {
    const registro: RegistroObjetos = new RegistroObjetos();
    registro.registrar(TIPO_PRUEBA);
    expect(registro.buscar("prueba")?.nombre).toBe("Prueba");
    expect(registro.buscar("otro")).toBeNull();
    expect(registro.lista()).toHaveLength(1);
  });

  it("no admite tipos repetidos", () => {
    const registro: RegistroObjetos = new RegistroObjetos();
    registro.registrar(TIPO_PRUEBA);
    expect(() => registro.registrar(TIPO_PRUEBA)).toThrow();
  });
});

describe("datos de objeto", () => {
  it("ida y vuelta por JSON", () => {
    expect(textoADatos(datosATexto({ radio: 4, puntos: [1, 2] }))).toEqual({ radio: 4, puntos: [1, 2] });
    expect(textoADatos("{roto")).toBeUndefined();
  });

  it("valida con el tipo registrado", () => {
    const registro: RegistroObjetos = new RegistroObjetos();
    registro.registrar(TIPO_PRUEBA);
    expect(opcionesDeObjeto(registro, { tipo: "prueba", datos: { radio: 3 } })).toEqual({ radio: 3 });
    expect(opcionesDeObjeto(registro, { tipo: "prueba", datos: { radio: -1 } })).toBeNull();
    expect(opcionesDeObjeto(registro, { tipo: "nada", datos: {} })).toBeNull();
  });
});
