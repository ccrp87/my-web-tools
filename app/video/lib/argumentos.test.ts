import { describe, expect, it } from "vitest";
import {
  argumentosAudio,
  argumentosCompresion,
  argumentosConversion,
  argumentosGif,
  argumentosRecorte,
  argumentosSubtitulos,
  argumentosTransformacion,
  argumentosUnion,
  argumentosVelocidad,
  cadenaAtempo,
  filtroTransformacion,
  par,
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

describe("argumentosVelocidad", () => {
  it("ajusta video y audio", () => {
    const args: string[] = argumentosVelocidad("in.mp4", "out.mp4", { factor: 2, conAudio: true });
    expect(args).toEqual(expect.arrayContaining(["-filter:v", "setpts=PTS/2", "-filter:a", "atempo=2"]));
    expect(args.at(-1)).toBe("out.mp4");
  });

  it("quita el audio y limita el factor", () => {
    const args: string[] = argumentosVelocidad("in.mp4", "out.mp4", { factor: 10, conAudio: false });
    expect(args).toContain("setpts=PTS/4");
    expect(args).toContain("-an");
    expect(args).not.toContain("-filter:a");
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

  it("argumentosTransformacion añade -vf solo si hay filtro", () => {
    expect(argumentosTransformacion("a", "b", { rotacion: 90, voltearHorizontal: false, voltearVertical: false })).toContain("-vf");
    expect(argumentosTransformacion("a", "b", { rotacion: 0, voltearHorizontal: false, voltearVertical: false })).not.toContain("-vf");
  });
});

describe("argumentosUnion", () => {
  it("normaliza cada clip y concatena con audio", () => {
    const args: string[] = argumentosUnion(["a.mp4", "b.mov"], "out.mp4", { ancho: 1281, alto: 721, conAudio: true });
    expect(args.slice(0, 4)).toEqual(["-i", "a.mp4", "-i", "b.mov"]);
    const filtro: string = args[args.indexOf("-filter_complex") + 1];
    expect(filtro).toContain("[0:v]scale=1280:720:force_original_aspect_ratio=decrease");
    expect(filtro).toContain("[1:a]aresample=44100");
    expect(filtro).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]");
    expect(args).toEqual(expect.arrayContaining(["-map", "[v]", "-map", "[a]"]));
  });

  it("concatena solo video sin audio", () => {
    const args: string[] = argumentosUnion(["a.mp4", "b.mp4"], "out.mp4", { ancho: 640, alto: 480, conAudio: false });
    const filtro: string = args[args.indexOf("-filter_complex") + 1];
    expect(filtro).toContain("[v0][v1]concat=n=2:v=1:a=0[v]");
    expect(filtro).not.toContain(":a]");
    expect(args).not.toContain("[a]");
  });

  it("par redondea hacia abajo a par con mínimo 2", () => {
    expect(par(721)).toBe(720);
    expect(par(1)).toBe(2);
  });
});

describe("argumentosSubtitulos", () => {
  it("MKV copia flujos y usa srt", () => {
    const args: string[] = argumentosSubtitulos("in.mp4", "sub.srt", "out.mkv", { contenedor: "mkv", idioma: "spa" });
    expect(args.slice(0, 4)).toEqual(["-i", "in.mp4", "-i", "sub.srt"]);
    expect(args).toEqual(expect.arrayContaining(["-c:v", "copy", "-c:s", "srt", "language=spa"]));
  });

  it("MP4 recodifica y usa mov_text", () => {
    const args: string[] = argumentosSubtitulos("in.mov", "sub.vtt", "out.mp4", { contenedor: "mp4", idioma: "eng" });
    expect(args).toEqual(expect.arrayContaining(["libx264", "-c:s", "mov_text", "language=eng"]));
    expect(args.at(-1)).toBe("out.mp4");
  });
});
