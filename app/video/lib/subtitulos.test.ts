import { describe, expect, it } from "vitest";
import { ajustarSubtitulos, escribirSrt, escribirVtt, leerSubtitulos, leerTiempoSubtitulo } from "./subtitulos";
import type { Cue } from "./subtitulos";

const SRT: string = "1\r\n00:00:01,000 --> 00:00:02,500\r\nHola mundo\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,000\r\nSegunda\r\nlínea\r\n";
const VTT: string = "WEBVTT\n\nNOTE comentario\n\nintro\n00:01.000 --> 00:02.000 align:start\nUno\n";

describe("leerTiempoSubtitulo", () => {
  it("lee SRT y VTT", () => {
    expect(leerTiempoSubtitulo("00:01:02,500")).toBe(62.5);
    expect(leerTiempoSubtitulo("01:02.5")).toBe(62.5);
    expect(leerTiempoSubtitulo("nada")).toBeNull();
  });
});

describe("leerSubtitulos", () => {
  it("lee SRT con varias líneas", () => {
    expect(leerSubtitulos(SRT)).toEqual([
      { inicio: 1, fin: 2.5, texto: "Hola mundo" },
      { inicio: 4, fin: 6, texto: "Segunda\nlínea" },
    ]);
  });

  it("lee VTT ignorando cabecera, notas y ajustes", () => {
    expect(leerSubtitulos(VTT)).toEqual([{ inicio: 1, fin: 2, texto: "Uno" }]);
  });
});

describe("ajustarSubtitulos", () => {
  const cues: Cue[] = leerSubtitulos(SRT);

  it("recorta al tramo, desplaza y divide por la velocidad", () => {
    expect(ajustarSubtitulos(cues, 2, 5, 2)).toEqual([
      { inicio: 0, fin: 0.25, texto: "Hola mundo" },
      { inicio: 1, fin: 1.5, texto: "Segunda\nlínea" },
    ]);
  });

  it("descarta lo que queda fuera", () => {
    expect(ajustarSubtitulos(cues, 2.5, 3.9, 1)).toEqual([]);
  });
});

describe("escribir", () => {
  const cues: Cue[] = [{ inicio: 3661.25, fin: 3662, texto: "A" }];

  it("SRT usa coma y numeración", () => {
    expect(escribirSrt(cues)).toBe("1\n01:01:01,250 --> 01:01:02,000\nA\n");
  });

  it("VTT usa punto y cabecera", () => {
    expect(escribirVtt(cues)).toBe("WEBVTT\n\n01:01:01.250 --> 01:01:02.000\nA\n");
  });

  it("ida y vuelta conserva los tiempos", () => {
    expect(leerSubtitulos(escribirSrt(cues))).toEqual(cues);
  });
});
