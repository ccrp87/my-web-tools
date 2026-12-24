import { describe, expect, it } from "vitest";
import type { GruposMenu } from "../../imagen/components/MenuContextual";
import type { EfectoTramo } from "./efectos";
import { efectoEn, eliminadoEn, gruposMenuVideo, leerObjetivo, segundoEnFranja } from "./menuVideo";
import type { IdAccionVideo, SituacionMenu } from "./menuVideo";

const BASE: SituacionMenu = { objetivo: null, segundos: null, haySeleccion: false, efecto: null, reproduciendo: false, ocupado: false };

function ids(grupos: GruposMenu<IdAccionVideo>): IdAccionVideo[][] {
  return grupos.map((grupo) => grupo.map((opcion) => opcion.id));
}

describe("leerObjetivo", () => {
  it("lee el tipo y el número", () => {
    expect(leerObjetivo("capa:3")).toEqual({ tipo: "capa", id: 3 });
    expect(leerObjetivo("eliminado:0")).toEqual({ tipo: "eliminado", indice: 0 });
  });

  it("descarta lo desconocido", () => {
    expect(leerObjetivo("otra:1")).toBeNull();
    expect(leerObjetivo("capa:")).toBeNull();
    expect(leerObjetivo(undefined)).toBeNull();
  });
});

describe("segundoEnFranja", () => {
  it("convierte la posición en segundos y la acota", () => {
    expect(segundoEnFranja(150, 100, 200, 10)).toBe(2.5);
    expect(segundoEnFranja(50, 100, 200, 10)).toBe(0);
    expect(segundoEnFranja(400, 100, 200, 10)).toBe(10);
    expect(segundoEnFranja(150, 100, 0, 10)).toBe(0);
  });
});

describe("efectoEn y eliminadoEn", () => {
  const efectos: EfectoTramo[] = [
    { id: 1, inicio: 0, fin: 4, velocidad: 2, volumen: 1 },
    { id: 2, inicio: 3, fin: 6, velocidad: 1, volumen: 0 },
  ];

  it("toma el último efecto que contiene el segundo", () => {
    expect(efectoEn(efectos, 3.5)?.id).toBe(2);
    expect(efectoEn(efectos, 1)?.id).toBe(1);
    expect(efectoEn(efectos, 7)).toBeNull();
    expect(efectoEn(efectos, null)).toBeNull();
  });

  it("encuentra la parte borrada bajo el segundo", () => {
    expect(eliminadoEn([{ inicio: 1, fin: 2 }, { inicio: 5, fin: 8 }], 6)).toBe(1);
    expect(eliminadoEn([{ inicio: 1, fin: 2 }], 3)).toBeNull();
  });
});

describe("gruposMenuVideo", () => {
  it("sin selección ni objetivo ofrece marcar, insertar y reproducir", () => {
    expect(ids(gruposMenuVideo(BASE))).toEqual([[], ["entrada", "salida"], ["insertarClip", "insertarPista"], ["reproducir"]]);
  });

  it("dice «aquí» en la línea de tiempo y «en el cabezal» fuera", () => {
    expect(gruposMenuVideo({ ...BASE, segundos: 2 })[1][0].etiqueta).toBe("Marcar la entrada aquí");
    expect(gruposMenuVideo(BASE)[1][0].etiqueta).toBe("Marcar la entrada en el cabezal");
  });

  it("con selección añade sus acciones y con objetivo las suyas", () => {
    const grupos: GruposMenu<IdAccionVideo> = gruposMenuVideo({
      ...BASE,
      haySeleccion: true,
      objetivo: { tipo: "capa", id: 1 },
      efecto: { id: 1, inicio: 0, fin: 1, velocidad: 2, volumen: 1 },
    });
    expect(ids(grupos)[0]).toEqual(["editarCapa", "quitarCapa", "quitarEfecto"]);
    expect(ids(grupos)[1]).toEqual(["entrada", "salida", "efectoSeleccion", "quitarSeleccion", "borrarSeleccion"]);
  });

  it("exportando solo deja reproducir", () => {
    const grupos: GruposMenu<IdAccionVideo> = gruposMenuVideo({ ...BASE, ocupado: true, reproduciendo: true, objetivo: { tipo: "eliminado", indice: 0 } });
    const activas: IdAccionVideo[] = grupos.flat().filter((opcion) => !opcion.deshabilitada).map((opcion) => opcion.id);
    expect(activas).toEqual(["reproducir"]);
    expect(grupos[3][0].etiqueta).toBe("Pausar");
  });
});
