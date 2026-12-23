import { describe, expect, it } from "vitest";
import { elegirTipoGrabacion, nombreGrabacion } from "./grabacion";

describe("elegirTipoGrabacion", () => {
  it("prefiere VP8 con Opus", () => {
    expect(elegirTipoGrabacion((): boolean => true)).toBe("video/webm;codecs=vp8,opus");
  });

  it("cae al siguiente formato admitido", () => {
    expect(elegirTipoGrabacion((tipo: string): boolean => tipo === "video/mp4")).toBe("video/mp4");
  });

  it("devuelve cadena vacía si no admite ninguno", () => {
    expect(elegirTipoGrabacion((): boolean => false)).toBe("");
  });
});

describe("nombreGrabacion", () => {
  it("usa fecha y hora locales con ceros a la izquierda", () => {
    expect(nombreGrabacion(new Date(2026, 0, 5, 9, 4, 3), "webm")).toBe("grabacion_2026-01-05_09-04-03.webm");
  });
});
