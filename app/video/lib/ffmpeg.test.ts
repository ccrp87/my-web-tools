import { describe, expect, it } from "vitest";
import { diagnosticarLinea, ErrorFfmpeg, explicarError } from "./ffmpeg";
import type { CausaFfmpeg } from "./ffmpeg";

describe("diagnosticarLinea", () => {
  it("reconoce AV1, falta de audio y memoria", () => {
    expect(diagnosticarLinea("[av1 @ 0x1234] Missing Sequence Header.")).toBe("av1");
    expect(diagnosticarLinea("Stream specifier ':a' in filtergraph description matches no streams.")).toBe("sin-audio");
    expect(diagnosticarLinea("Cannot enlarge memory arrays to size 123")).toBe("memoria");
  });

  it("ignora líneas normales", () => {
    expect(diagnosticarLinea("frame=  120 fps= 30 q=28.0 size=     256kB")).toBeNull();
  });
});

describe("explicarError", () => {
  it("explica la causa reconocida", () => {
    const causas: Set<CausaFfmpeg> = new Set<CausaFfmpeg>(["sin-audio"]);
    expect(explicarError(new ErrorFfmpeg(1, [], causas))).toContain("no tiene pista de audio");
  });

  it("devuelve null sin causa conocida o si no es un ErrorFfmpeg", () => {
    expect(explicarError(new ErrorFfmpeg(1, ["algo"], new Set<CausaFfmpeg>()))).toBeNull();
    expect(explicarError(new Error("otro"))).toBeNull();
  });

  it("incluye el código y el registro en el mensaje", () => {
    const error: ErrorFfmpeg = new ErrorFfmpeg(1, ["línea a", "línea b"], new Set<CausaFfmpeg>());
    expect(error.message).toBe("ffmpeg terminó con código 1:\nlínea a\nlínea b");
  });
});
