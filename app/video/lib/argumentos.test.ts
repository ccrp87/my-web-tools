import { describe, expect, it } from "vitest";
import {
  argumentosAudio,
  argumentosCompresion,
  argumentosConversion,
  argumentosGif,
  argumentosRecorte,
} from "./argumentos";
import { buscarFormato, FORMATOS_AUDIO, FORMATOS_VIDEO, tipoMimeVideoPorExtension } from "./formatos";

describe("argumentosRecorte", () => {
  it("recodifica en modo exacto con inicio y duración", () => {
    const args: string[] = argumentosRecorte("in.mov", "out.mp4", { inicio: 2, fin: 7.5, precision: "exacto" });
    expect(args.slice(0, 6)).toEqual(["-ss", "2.000", "-i", "in.mov", "-t", "5.500"]);
    expect(args).toContain("libx264");
    expect(args.at(-1)).toBe("out.mp4");
  });

  it("copia los flujos en modo rápido", () => {
    const args: string[] = argumentosRecorte("in.mp4", "out.mp4", { inicio: 0, fin: 3, precision: "rapido" });
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
  });
});

describe("argumentosCompresion", () => {
  it("no escala en resolución original y usa el CRF de la calidad", () => {
    const args: string[] = argumentosCompresion("in.mp4", "out.mp4", {
      calidad: "media",
      resolucion: "original",
      conAudio: true,
    });
    expect(args).not.toContain("-vf");
    expect(args[args.indexOf("-crf") + 1]).toBe("28");
    expect(args).toContain("aac");
  });

  it("limita el alto sin ampliar y puede quitar el audio", () => {
    const args: string[] = argumentosCompresion("in.mp4", "out.mp4", {
      calidad: "baja",
      resolucion: "720",
      conAudio: false,
    });
    expect(args[args.indexOf("-vf") + 1]).toBe("scale=-2:min(720\\,ih)");
    expect(args).toContain("-an");
    expect(args).not.toContain("aac");
  });
});

describe("argumentosGif", () => {
  it("genera paleta y limita el ancho", () => {
    const args: string[] = argumentosGif("in.mp4", "out.gif", { inicio: 1, fin: 4, fps: 15, ancho: 480 });
    expect(args.slice(0, 4)).toEqual(["-ss", "1.000", "-t", "3.000"]);
    expect(args[args.indexOf("-vf") + 1]).toBe(
      "fps=15,scale=min(480\\,iw):-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer",
    );
  });

  it("conserva el tamaño original sin filtro de escala", () => {
    const args: string[] = argumentosGif("in.mp4", "out.gif", { inicio: 0, fin: 2, fps: 10, ancho: null });
    expect(args[args.indexOf("-vf") + 1]).not.toContain("scale");
  });
});

describe("argumentosAudio y argumentosConversion", () => {
  it("añade bitrate solo a formatos con compresión", () => {
    expect(argumentosAudio("in", "out.mp3", buscarFormato(FORMATOS_AUDIO, "mp3"), 192)).toContain("192k");
    expect(argumentosAudio("in", "out.wav", buscarFormato(FORMATOS_AUDIO, "wav"), 192)).not.toContain("-b:a");
  });

  it("usa los códecs del formato de destino", () => {
    const args: string[] = argumentosConversion("in", "out.webm", buscarFormato(FORMATOS_VIDEO, "webm"));
    expect(args).toEqual(expect.arrayContaining(["libvpx", "libvorbis", "realtime"]));
  });
});

describe("formatos", () => {
  it("lanza con un id desconocido", () => {
    expect(() => buscarFormato(FORMATOS_VIDEO, "xyz")).toThrow();
  });

  it("deduce el tipo MIME por extensión", () => {
    expect(tipoMimeVideoPorExtension("mov")).toBe("video/quicktime");
    expect(tipoMimeVideoPorExtension("raro")).toBe("video/mp4");
  });
});
