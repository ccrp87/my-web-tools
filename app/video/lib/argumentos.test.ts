import { describe, expect, it } from "vitest";
import { cadenaAtempo, filtroTransformacion, par } from "./argumentos";
import { buscarFormato, FORMATOS_VIDEO, tipoMimeVideoPorExtension } from "./formatos";

describe("formatos", () => {
  it("lanza con un id desconocido", () => {
    expect(() => buscarFormato(FORMATOS_VIDEO, "xyz")).toThrow();
  });

  it("deduce el tipo MIME por extensión", () => {
    expect(tipoMimeVideoPorExtension("mov")).toBe("video/quicktime");
    expect(tipoMimeVideoPorExtension("raro")).toBe("video/mp4");
  });
});

describe("cadenaAtempo", () => {
  it("usa un solo filtro dentro de 0,5–2", () => {
    expect(cadenaAtempo(1.5)).toBe("atempo=1.5");
    expect(cadenaAtempo(0.75)).toBe("atempo=0.75");
  });

  it("encadena filtros en los extremos", () => {
    expect(cadenaAtempo(4)).toBe("atempo=2,atempo=2");
    expect(cadenaAtempo(0.25)).toBe("atempo=0.5,atempo=0.5");
  });
});

describe("filtroTransformacion", () => {
  it("combina giro y volteos", () => {
    expect(filtroTransformacion({ rotacion: 90, voltearHorizontal: false, voltearVertical: false })).toBe("transpose=1");
    expect(filtroTransformacion({ rotacion: 180, voltearHorizontal: false, voltearVertical: false })).toBe("hflip,vflip");
    expect(filtroTransformacion({ rotacion: 270, voltearHorizontal: true, voltearVertical: true })).toBe("transpose=2,hflip,vflip");
  });

  it("devuelve null si no cambia nada", () => {
    expect(filtroTransformacion({ rotacion: 0, voltearHorizontal: false, voltearVertical: false })).toBeNull();
  });
});

describe("par", () => {
  it("redondea hacia abajo a par con mínimo 2", () => {
    expect(par(721)).toBe(720);
    expect(par(1)).toBe(2);
  });
});
