import { describe, expect, it } from "vitest";
import { desplazarTramo, duracionFinal, EDICION_INICIAL, restablecerCambio, resumenCambios, soloTramo, transformacionCss } from "./edicion";
import type { Cambio, ClipUnido, Edicion } from "./edicion";

const clip = (duracion: number | null): ClipUnido => ({ id: 1, archivo: new File([], "c.mp4"), duracion, posicion: null });

describe("edicion", () => {
  it("sin cambios no hay resumen y se considera solo tramo", () => {
    expect(resumenCambios(null, EDICION_INICIAL)).toEqual([]);
    expect(soloTramo(EDICION_INICIAL)).toBe(true);
    expect(transformacionCss(EDICION_INICIAL)).toBeUndefined();
  });

  it("resume los cambios en orden de aplicación", () => {
    const edicion: Edicion = { ...EDICION_INICIAL, velocidad: 1.5, rotacion: 90, voltearVertical: true, volumen: 0.5, clips: [clip(2)] };
    expect(resumenCambios({ inicio: 1, fin: 2 }, edicion).map((cambio: Cambio): string => cambio.texto)).toEqual([
      "Tramo 0:01.0 – 0:02.0",
      "1 clip insertado",
      "Velocidad 1,5×",
      "Girado 90° · volteo vertical",
      "Volumen 50 %",
    ]);
    expect(soloTramo(edicion)).toBe(false);
  });

  it("calcula la duración final con clips y velocidad", () => {
    const edicion: Edicion = { ...EDICION_INICIAL, velocidad: 2, clips: [clip(4), clip(null)] };
    expect(duracionFinal({ inicio: 1, fin: 7 }, edicion)).toBe(5);
  });

  it("descuenta las partes eliminadas dentro del tramo", () => {
    const edicion: Edicion = { ...EDICION_INICIAL, eliminados: [{ inicio: 2, fin: 4 }, { inicio: 9, fin: 12 }] };
    expect(duracionFinal({ inicio: 1, fin: 10 }, edicion)).toBe(6);
    expect(resumenCambios(null, edicion).map((cambio: Cambio): string => cambio.texto)).toEqual(["2 partes eliminadas"]);
    expect(restablecerCambio(edicion, "eliminados").eliminados).toEqual([]);
  });

  it("restablece un cambio sin tocar los demás", () => {
    const edicion: Edicion = { ...EDICION_INICIAL, conAudio: false, rotacion: 270, voltearHorizontal: true };
    const sinGiro: Edicion = restablecerCambio(edicion, "giro");
    expect(sinGiro.rotacion).toBe(0);
    expect(sinGiro.voltearHorizontal).toBe(false);
    expect(sinGiro.conAudio).toBe(false);
  });

  it("la transformación CSS voltea en pantalla tras girar", () => {
    expect(transformacionCss({ ...EDICION_INICIAL, rotacion: 90, voltearHorizontal: true })).toBe("scale(-1, 1) rotate(90deg)");
  });

  it("desplazar el tramo conserva su duración y no se sale del video", () => {
    expect(desplazarTramo({ inicio: 10, fin: 40 }, 50, 120)).toEqual({ inicio: 50, fin: 80 });
    expect(desplazarTramo({ inicio: 10, fin: 40 }, -5, 120)).toEqual({ inicio: 0, fin: 30 });
    expect(desplazarTramo({ inicio: 10, fin: 40 }, 100, 120)).toEqual({ inicio: 90, fin: 120 });
  });
});
