import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { EDICION_INICIAL } from "./edicion";
import type { Edicion } from "./edicion";
import type { Capa } from "./capas";
import {
  abrirPaquete,
  emparejarArchivos,
  empaquetarProyecto,
  huellaArchivo,
  nombrePaquete,
  rearmarProyecto,
  TIPO_VPROY,
} from "./paquete";
import type { MedioProyecto, ProyectoVideo } from "./paquete";

function archivo(nombre: string, contenido: string, tipo: string = "video/mp4"): File {
  return new File([contenido], nombre, { type: tipo });
}

const VIDEO: File = archivo("paseo.mp4", "video principal");
const CLIP: File = archivo("clip.webm", "un clip", "video/webm");
const IMAGEN: File = archivo("logo.png", "png", "image/png");

const CAPAS: Capa[] = [
  { id: 1, tipo: "imagen", archivo: IMAGEN, ancho: 0.2, proporcion: 1, x: 0.1, y: 0.1, inicio: 0, fin: 2 },
  { id: 2, tipo: "trazo", puntos: [0, 0, 0.1, 0.1], color: "#fff", grosor: 0.01, x: 0.5, y: 0.5, inicio: 1, fin: 3 },
] as Capa[];

const EDICION: Edicion = {
  ...EDICION_INICIAL,
  velocidad: 1.5,
  clips: [{ id: 1, archivo: CLIP, duracion: 3, posicion: 2 }],
  // El mismo archivo dos veces se guarda una sola vez.
  pistasAudio: [
    { id: 1, archivo: CLIP, duracion: 3, posicion: 0, volumen: 1, atenuarOriginal: false, recorteInicio: 0, recorteFin: null },
  ],
  capas: CAPAS,
};

const PROYECTO: ProyectoVideo = { archivo: VIDEO, edicion: EDICION, inicio: 1, fin: 4, herramienta: "capas" };

describe("empaquetarProyecto", () => {
  it("pone mimetype primero, proyecto.json y los medios sin repetir", async () => {
    const paquete: Blob = await empaquetarProyecto(PROYECTO, true);
    expect(paquete.type).toBe(TIPO_VPROY);
    const entradas: string[] = Object.keys(unzipSync(new Uint8Array(await paquete.arrayBuffer())));
    expect(entradas).toEqual(["mimetype", "proyecto.json", "medios/m0-paseo.mp4", "medios/m1-clip.webm", "medios/m2-logo.png"]);
  });

  it("con medios se abre igual que se guardó", async () => {
    const { descripcion, incluidos } = await abrirPaquete(await empaquetarProyecto(PROYECTO, true));
    const proyecto: ProyectoVideo | null = rearmarProyecto(descripcion, incluidos);
    expect(proyecto).not.toBeNull();
    expect(proyecto?.archivo.name).toBe("paseo.mp4");
    expect(await proyecto?.archivo.text()).toBe("video principal");
    expect(proyecto?.edicion.velocidad).toBe(1.5);
    expect(proyecto?.edicion.clips[0].archivo).toBe(proyecto?.edicion.pistasAudio[0].archivo);
    expect(proyecto?.edicion.capas).toHaveLength(2);
    expect([proyecto?.inicio, proyecto?.fin, proyecto?.herramienta]).toEqual([1, 4, "capas"]);
  });

  it("solo ajustes no lleva archivos y sin el video no se puede abrir", async () => {
    const { descripcion, incluidos } = await abrirPaquete(await empaquetarProyecto(PROYECTO, false));
    expect(incluidos.size).toBe(0);
    expect(descripcion.medios.map((medio: MedioProyecto): boolean => medio.incluido)).toEqual([false, false, false]);
    expect(rearmarProyecto(descripcion, incluidos)).toBeNull();
  });

  it("quita lo que usa un archivo que falta", async () => {
    const { descripcion } = await abrirPaquete(await empaquetarProyecto(PROYECTO, false));
    const proyecto: ProyectoVideo | null = rearmarProyecto(descripcion, new Map([["m0", VIDEO]]));
    expect(proyecto?.edicion.clips).toEqual([]);
    expect(proyecto?.edicion.pistasAudio).toEqual([]);
    expect(proyecto?.edicion.capas.map((capa: Capa): string => capa.tipo)).toEqual(["trazo"]);
  });

  it("rechaza lo que no es un .vproy", async () => {
    await expect(abrirPaquete(new Blob(["hola"]))).rejects.toThrow("no es un proyecto");
  });
});

describe("emparejarArchivos", () => {
  it("empareja por huella aunque cambie el nombre y, si no, por nombre", async () => {
    const medios: MedioProyecto[] = [
      { ref: "m0", nombre: "paseo.mp4", tipo: "video/mp4", tamano: VIDEO.size, huella: await huellaArchivo(VIDEO), incluido: false },
      { ref: "m1", nombre: "clip.webm", tipo: "video/webm", tamano: CLIP.size, huella: await huellaArchivo(CLIP), incluido: false },
    ];
    const renombrado: File = archivo("otro-nombre.mp4", "video principal");
    const editado: File = archivo("clip.webm", "un clip distinto");
    const emparejados = await emparejarArchivos(medios, [editado, renombrado]);
    expect(emparejados.get("m0")).toEqual({ archivo: renombrado, exacto: true });
    expect(emparejados.get("m1")).toEqual({ archivo: editado, exacto: false });
  });
});

describe("huellaArchivo", () => {
  it("de un archivo grande solo usa el inicio, la mitad y el final", async () => {
    const grande: Uint8Array = new Uint8Array(5 * 1024 * 1024);
    const cambiadoFuera: Uint8Array = grande.slice();
    cambiadoFuera[1024 * 1024 + 10] = 7;
    const cambiadoDentro: Uint8Array = grande.slice();
    cambiadoDentro[10] = 7;
    const base: string = await huellaArchivo(new Blob([grande as BlobPart]));
    expect(base.startsWith(`${grande.length}-`)).toBe(true);
    expect(await huellaArchivo(new Blob([cambiadoFuera as BlobPart]))).toBe(base);
    expect(await huellaArchivo(new Blob([cambiadoDentro as BlobPart]))).not.toBe(base);
  });
});

describe("nombrePaquete", () => {
  it("cambia la extensión del video por .vproy", () => {
    expect(nombrePaquete("paseo.final.mp4")).toBe("paseo.final.vproy");
    expect(nombrePaquete(".mp4")).toBe("proyecto.vproy");
  });
});
