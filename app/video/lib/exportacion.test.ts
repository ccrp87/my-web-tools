import { describe, expect, it } from "vitest";
import { argumentosExportacion } from "./exportacion";
import type { PlanExportacion } from "./exportacion";
import { buscarFormato, FORMATOS_AUDIO } from "./formatos";
import { aplicarVelocidades, ordenPiezas } from "./piezas";

const BASE: PlanExportacion = {
  tramo: null,
  velocidad: 1,
  rotacion: 0,
  voltearHorizontal: false,
  voltearVertical: false,
  conAudio: true,
  volumen: 1,
  clips: 0,
  piezas: ordenPiezas(10, []),
  pistas: [],
  volumenesTramo: [],
  capas: [],
  duracion: 10,
  tamano: { ancho: 640, alto: 360 },
  idiomaSubtitulos: null,
  salida: { tipo: "video", contenedor: "mp4", calidad: "media", resolucion: "original" },
};

function filtro(args: string[]): string {
  return args[args.indexOf("-filter_complex") + 1];
}

describe("argumentosExportacion: video", () => {
  it("sin cambios solo recodifica y copia el audio si existe", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp4", BASE);
    expect(args.slice(0, 2)).toEqual(["-i", "in.mp4"]);
    expect(filtro(args)).toBe("[0:v]format=yuv420p[v]");
    expect(args).toEqual(expect.arrayContaining(["-map", "[v]", "-map", "0:a?", "libx264", "28", "aac", "+faststart"]));
    expect(args.at(-1)).toBe("out.mp4");
  });

  it("aplica tramo, velocidad, giro, volumen y resolución en un solo paso", () => {
    const args: string[] = argumentosExportacion("in.mov", [], "out.mp4", {
      ...BASE,
      tramo: { inicio: 2, fin: 7.5 },
      velocidad: 2,
      rotacion: 90,
      voltearHorizontal: true,
      volumen: 1.5,
      salida: { tipo: "video", contenedor: "mp4", calidad: "alta", resolucion: "720" },
    });
    expect(args.slice(0, 6)).toEqual(["-ss", "2.000", "-t", "5.500", "-i", "in.mov"]);
    expect(filtro(args)).toBe(
      "[0:v]setpts=PTS/2,transpose=1,hflip,scale=-2:min(720\\,ih),format=yuv420p[v];[0:a]atempo=2,volume=1.5[a]",
    );
    expect(args).toEqual(expect.arrayContaining(["-map", "[a]", "23"]));
  });

  it("sin audio no mapea ni codifica audio", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.webm", {
      ...BASE,
      conAudio: false,
      salida: { tipo: "video", contenedor: "webm", calidad: "baja", resolucion: "original" },
    });
    expect(args.join(" ")).not.toContain(":a");
    expect(args).not.toContain("libvorbis");
    expect(args).toEqual(expect.arrayContaining(["libvpx", "30", "1M"]));
    expect(args).not.toContain("+faststart");
  });

  it("une clips encajados al tamaño del principal y luego aplica la velocidad", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["c1.mp4", "c2.mov"], "out.mp4", {
      ...BASE,
      clips: 2,
      piezas: ordenPiezas(10, [null, null]),
      velocidad: 1.5,
      tamano: { ancho: 1281, alto: 721 },
    });
    expect(args.slice(0, 6)).toEqual(["-i", "in.mp4", "-i", "c1.mp4", "-i", "c2.mov"]);
    const grafo: string = filtro(args);
    expect(grafo).toContain("[0:v]trim=start=0.000:end=10.000,setpts=PTS-STARTPTS,scale=1280:720:force_original_aspect_ratio=decrease");
    expect(grafo).toContain("[2:v]scale=1280:720:force_original_aspect_ratio=decrease");
    expect(grafo).toContain("[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[vu][au]");
    expect(grafo).toContain("[vu]setpts=PTS/1.5,format=yuv420p[v]");
    expect(grafo).toContain("[au]atempo=1.5[a]");
  });

  it("añade la pista de subtítulos tras los clips con el códec del contenedor", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["c1.mp4", "subs.srt"], "out.mkv", {
      ...BASE,
      clips: 1,
      piezas: ordenPiezas(10, [null]),
      idiomaSubtitulos: "eng",
      salida: { tipo: "video", contenedor: "mkv", calidad: "media", resolucion: "original" },
    });
    expect(args).toEqual(expect.arrayContaining(["-map", "2:0", "-c:s", "srt", "-metadata:s:s:0", "language=eng"]));
  });

  it("inserta un clip en mitad del principal partiéndolo en dos", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["c1.mp4"], "out.mp4", {
      ...BASE,
      clips: 1,
      piezas: ordenPiezas(10, [4]),
    });
    const grafo: string = filtro(args);
    expect(grafo).toContain("[0:v]split=2[m0][m1]");
    expect(grafo).toContain("[0:a]asplit=2[n0][n1]");
    expect(grafo).toContain("[m0]trim=start=0.000:end=4.000,setpts=PTS-STARTPTS,scale=");
    expect(grafo).toContain("[1:v]scale=");
    expect(grafo).toContain("[m1]trim=start=4.000:end=10.000,setpts=PTS-STARTPTS,scale=");
    expect(grafo).toContain("[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[vu][au]");
  });

  it("quita partes del medio sin reescalar cuando no hay clips", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp4", {
      ...BASE,
      piezas: ordenPiezas(10, [], [{ desde: 2, hasta: 5 }]),
    });
    const grafo: string = filtro(args);
    expect(grafo).toContain("[m0]trim=start=0.000:end=2.000,setpts=PTS-STARTPTS[v0]");
    expect(grafo).toContain("[n1]atrim=start=5.000:end=10.000,asetpts=PTS-STARTPTS[a1]");
    expect(grafo).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1[vu][au]");
    expect(grafo).not.toContain("scale=");
    expect(args).toEqual(expect.arrayContaining(["-map", "[a]"]));
  });

  it("omite los subtítulos en AVI", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["subs.srt"], "out.avi", {
      ...BASE,
      idiomaSubtitulos: "spa",
      salida: { tipo: "video", contenedor: "avi", calidad: "media", resolucion: "original" },
    });
    expect(args).not.toContain("-c:s");
    expect(args).toEqual(expect.arrayContaining(["mpeg4", "libmp3lame"]));
  });
});

describe("argumentosExportacion: otros formatos", () => {
  it("GIF con paleta, sin audio y con la edición aplicada", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.gif", {
      ...BASE,
      tramo: { inicio: 1, fin: 4 },
      rotacion: 180,
      salida: { tipo: "gif", fps: 15, ancho: 480 },
    });
    expect(filtro(args)).toBe(
      "[0:v]hflip,vflip,fps=15,scale=min(480\\,iw):-1:flags=lanczos,split[g1][g2];[g1]palettegen[p];[g2][p]paletteuse=dither=bayer[v]",
    );
    expect(args.join(" ")).not.toContain(":a");
    expect(args.slice(-3)).toEqual(["-loop", "0", "out.gif"]);
  });

  it("audio sin filtros toma la pista directamente", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp3", {
      ...BASE,
      salida: { tipo: "audio", formato: buscarFormato(FORMATOS_AUDIO, "mp3"), bitrateKbps: 192 },
    });
    expect(args).toEqual(["-i", "in.mp4", "-map", "0:a", "-c:a", "libmp3lame", "-b:a", "192k", "out.mp3"]);
  });

  it("audio con clips y velocidad concatena solo audio", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["c1.mp4"], "out.wav", {
      ...BASE,
      clips: 1,
      piezas: ordenPiezas(10, [null]),
      velocidad: 0.5,
      salida: { tipo: "audio", formato: buscarFormato(FORMATOS_AUDIO, "wav"), bitrateKbps: 192 },
    });
    expect(filtro(args)).toContain("[a0][a1]concat=n=2:v=0:a=1[au];[au]atempo=0.5[a]");
    expect(filtro(args)).not.toContain(":v]");
    expect(args).not.toContain("-b:a");
  });

  it("copia rápida corta sin recodificar", () => {
    const args: string[] = argumentosExportacion("in.webm", [], "out.webm", {
      ...BASE,
      tramo: { inicio: 0, fin: 3 },
      salida: { tipo: "copia" },
    });
    expect(args).toEqual(["-ss", "0.000", "-i", "in.webm", "-t", "3.000", "-c", "copy", "-avoid_negative_ts", "make_zero", "out.webm"]);
  });
});

describe("argumentosExportacion: pistas de audio", () => {
  it("mezcla la pista sobre el original, retrasada y con su volumen, atenuando el original mientras suena", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["musica.mp3"], "out.mp4", {
      ...BASE,
      pistas: [{ desde: 0, hasta: null, inicio: 2, duracion: 3, volumen: 0.5, atenuarOriginal: true }],
    });
    expect(args.slice(0, 4)).toEqual(["-i", "in.mp4", "-i", "musica.mp3"]);
    expect(filtro(args)).toBe(
      [
        "[0:v]format=yuv420p[v]",
        "[0:a]anull[ao]",
        "[ao]volume=0.3:enable=between(t\\,2.000\\,5.000)[fondo]",
        "[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.5,adelay=2000:all=1[p0]",
        "[fondo][p0]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]",
      ].join(";"),
    );
    expect(args).toEqual(expect.arrayContaining(["-map", "[a]", "aac"]));
  });

  it("sin audio original parte de un silencio con la duración del resultado", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["voz.wav"], "out.mp4", {
      ...BASE,
      conAudio: false,
      pistas: [{ desde: 0, hasta: null, inicio: 0, duracion: null, volumen: 1, atenuarOriginal: true }],
    });
    expect(filtro(args)).toContain("anullsrc=r=44100:cl=stereo,atrim=duration=10.000[fondo]");
    expect(filtro(args)).toContain("[fondo][p0]amix=inputs=2");
    expect(args).toEqual(expect.arrayContaining(["-map", "[a]", "aac"]));
  });

  it("los subtítulos van después de los clips y las pistas", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["musica.mp3", "subs.srt"], "out.mp4", {
      ...BASE,
      pistas: [{ desde: 0, hasta: null, inicio: 0, duracion: 4, volumen: 1, atenuarOriginal: false }],
      idiomaSubtitulos: "spa",
    });
    expect(args).toEqual(expect.arrayContaining(["-map", "2:0"]));
    expect(filtro(args)).toContain("[ao][p0]amix");
  });

  it("recorta la parte elegida del archivo antes de retrasarla", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["musica.mp3"], "out.mp4", {
      ...BASE,
      pistas: [{ desde: 12, hasta: 20, inicio: 1, duracion: 8, volumen: 1, atenuarOriginal: false }],
    });
    expect(filtro(args)).toContain(
      "[1:a]atrim=start=12.000:end=20.000,asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=stereo,volume=1,adelay=1000:all=1[p0]",
    );
  });

  it("el GIF ignora las pistas", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["musica.mp3"], "out.gif", {
      ...BASE,
      pistas: [{ desde: 0, hasta: null, inicio: 0, duracion: 4, volumen: 1, atenuarOriginal: false }],
      salida: { tipo: "gif", fps: 10, ancho: null },
    });
    expect(filtro(args)).not.toContain("amix");
  });
});

describe("argumentosExportacion: efectos por tramo", () => {
  it("un tramo más rápido parte el principal y cambia su velocidad en video y audio", () => {
    const piezas = aplicarVelocidades(ordenPiezas(10, []), [{ desde: 2, hasta: 4, velocidad: 2 }]);
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp4", { ...BASE, piezas, duracion: 9 });
    const grafo: string = filtro(args);
    expect(grafo).toContain("trim=start=2.000:end=4.000,setpts=(PTS-STARTPTS)/2");
    expect(grafo).toContain("atrim=start=2.000:end=4.000,asetpts=PTS-STARTPTS,atempo=2");
    expect(grafo).toContain("concat=n=3:v=1:a=1");
  });

  it("el volumen por tramo se aplica al audio original antes de cortarlo", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp4", {
      ...BASE,
      volumenesTramo: [{ desde: 1, hasta: 3, volumen: 0 }],
    });
    expect(filtro(args)).toContain("[0:a]volume=0:enable=between(t\\,1.000\\,3.000)[av]");
    expect(args).toContain("[a]");
    expect(args).not.toContain("0:a?");
  });

  it("con cortes, el audio con volumen por tramo es el que se reparte entre los trozos", () => {
    const args: string[] = argumentosExportacion("in.mp4", [], "out.mp4", {
      ...BASE,
      piezas: ordenPiezas(10, [], [{ desde: 4, hasta: 5 }]),
      volumenesTramo: [{ desde: 1, hasta: 3, volumen: 0.5 }],
    });
    expect(filtro(args)).toContain("[av]asplit=2");
  });
});

describe("argumentosExportacion: capas", () => {
  const IMAGEN = { tipo: "imagen", inicio: 1, fin: 3, x: 10, y: 20, ancho: 100, alto: 50 } as const;
  const VIDEO = { tipo: "video", inicio: 2, fin: 5, x: 300, y: 200, ancho: 160, alto: 90 } as const;

  it("superpone una imagen tras el giro y antes del formato final", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["capa0.png"], "out.mp4", { ...BASE, rotacion: 90, capas: [IMAGEN] });
    const grafo: string = filtro(args);
    expect(grafo).toContain("[0:v]transpose=1[vb]");
    expect(grafo).toContain("[vb][1:v]overlay=x=10:y=20:enable=between(t\\,1.000\\,3.000)[o0]");
    expect(grafo).toContain("[o0]format=yuv420p[v]");
  });

  it("un video se retrasa a su inicio, se escala y se oculta al acabar", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["capa0.png", "pip.mp4"], "out.mp4", { ...BASE, capas: [IMAGEN, VIDEO] });
    const grafo: string = filtro(args);
    expect(grafo).toContain("[0:v]null[vb]");
    expect(grafo).toContain("[2:v]setpts=PTS-STARTPTS+2.000/TB,scale=160:90[c1]");
    expect(grafo).toContain("[o0][c1]overlay=x=300:y=200:enable=between(t\\,2.000\\,5.000):eof_action=pass[o1]");
  });

  it("las capas van después de clips y pistas, y los subtítulos al final", () => {
    const args: string[] = argumentosExportacion("in.mp4", ["clip.mp4", "musica.mp3", "capa0.png", "subs.srt"], "out.mp4", {
      ...BASE,
      clips: 1,
      piezas: ordenPiezas(10, [null]),
      pistas: [{ desde: 0, hasta: null, inicio: 0, duracion: 4, volumen: 1, atenuarOriginal: false }],
      capas: [IMAGEN],
      idiomaSubtitulos: "spa",
    });
    expect(filtro(args)).toContain("[3:v]overlay=");
    expect(args).toContain("4:0");
  });
});
