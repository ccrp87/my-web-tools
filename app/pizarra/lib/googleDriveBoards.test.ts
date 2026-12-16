import { describe, expect, it } from "vitest";
import {
  boardNameFromFileName,
  buildBoardFileName,
  parseBoardContent,
  sanitizeDriveFileName,
} from "./googleDriveBoards";

describe("nombres de archivo de Drive", () => {
  it("añade la extensión y limpia caracteres problemáticos", () => {
    expect(buildBoardFileName("Arq: v1/2")).toBe("Arq- v1-2.pizarra.json");
    expect(sanitizeDriveFileName("   ")).toBe("pizarra");
  });

  it("recupera el nombre de la pizarra al importar", () => {
    expect(boardNameFromFileName("Arquitectura.pizarra.json")).toBe("Arquitectura");
    expect(boardNameFromFileName("otra.JSON")).toBe("otra");
    expect(boardNameFromFileName(".pizarra.json")).toBe("pizarra");
  });
});

describe("parseBoardContent", () => {
  it("acepta una lista de elementos", () => {
    expect(parseBoardContent("[]")).toEqual([]);
  });

  it("rechaza JSON inválido o que no sea una lista", () => {
    expect(() => parseBoardContent("{")).toThrow("El archivo no contiene una pizarra válida.");
    expect(() => parseBoardContent('{"a":1}')).toThrow("El archivo no contiene una pizarra válida.");
  });
});
