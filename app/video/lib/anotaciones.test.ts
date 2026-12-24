import { describe, expect, it } from "vitest";
import { anotacionDesdeArrastre, cajaAnotacion, simplificarPuntos, trazoDesdePuntos } from "./anotaciones";
import type { DatosAnotacion, EstiloDibujo } from "./anotaciones";
import type { CapaAnotacion } from "./capas";

const ESTILO: EstiloDibujo = { herramienta: "rectangulo", color: "#ff0000", grosor: 0.01, relleno: true };
const MARCO = { ancho: 1000, alto: 500 } as const;

function capa(datos: DatosAnotacion): CapaAnotacion {
  return { ...datos, id: 1, inicio: 0, fin: 1 } as CapaAnotacion;
}

describe("anotacionDesdeArrastre", () => {
  it("normaliza la caja del rectángulo arrastrado hacia arriba a la izquierda", () => {
    const datos: DatosAnotacion | null = anotacionDesdeArrastre(ESTILO, [0.5, 0.5, 0.4, 0.45, 0.2, 0.3]);
    expect(datos).toMatchObject({ tipo: "forma", forma: "rectangulo", relleno: true, x: 0.2, y: 0.3 });
    expect(datos && datos.tipo === "forma" ? [datos.ancho, datos.alto] : null).toEqual([expect.closeTo(0.3), expect.closeTo(0.2)]);
  });

  it("la flecha conserva la dirección (ancho y alto con signo) y no se rellena", () => {
    const datos: DatosAnotacion | null = anotacionDesdeArrastre({ ...ESTILO, herramienta: "flecha" }, [0.5, 0.5, 0.3, 0.7]);
    expect(datos).toMatchObject({ forma: "flecha", relleno: false, x: 0.5, y: 0.5 });
    expect(datos && datos.tipo === "forma" ? [datos.ancho, datos.alto] : null).toEqual([expect.closeTo(-0.2), expect.closeTo(0.2)]);
  });

  it("un clic sin arrastrar no crea forma", () => {
    expect(anotacionDesdeArrastre(ESTILO, [0.5, 0.5, 0.501, 0.5])).toBeNull();
  });

  it("el trazo guarda los puntos relativos al primero", () => {
    const datos: DatosAnotacion | null = anotacionDesdeArrastre({ ...ESTILO, herramienta: "trazo" }, [0.1, 0.2, 0.2, 0.2, 0.3, 0.4]);
    expect(datos).toMatchObject({ tipo: "trazo", x: 0.1, y: 0.2 });
    expect(datos && datos.tipo === "trazo" ? datos.puntos : null).toEqual([0, 0, expect.closeTo(0.1), 0, expect.closeTo(0.2), expect.closeTo(0.2)]);
  });
});

describe("cajaAnotacion", () => {
  it("encierra la forma con medio grosor y margen", () => {
    const caja = cajaAnotacion(capa({ tipo: "forma", forma: "rectangulo", color: "#fff", grosor: 0.02, relleno: false, x: 0.1, y: 0.2, ancho: 0.2, alto: 0.4 }), MARCO);
    // Grosor 10 px: margen 5 + 2.
    expect(caja).toEqual({ x: 93, y: 93, ancho: 214, alto: 214 });
  });

  it("la flecha deja sitio para la punta, también hacia la izquierda", () => {
    const caja = cajaAnotacion(capa({ tipo: "forma", forma: "flecha", color: "#fff", grosor: 0.02, relleno: false, x: 0.5, y: 0.5, ancho: -0.2, alto: 0 }), MARCO);
    // Punta: max(3.5 × 10, 0.025 × 500) = 35 px; margen 5 + 35 + 2.
    expect(caja.x).toBe(300 - 42);
    expect(caja.ancho).toBe(200 + 84);
  });
});

describe("simplificarPuntos", () => {
  it("descarta puntos demasiado cercanos pero conserva el último", () => {
    expect(simplificarPuntos([0, 0, 0.001, 0, 0.01, 0, 0.0105, 0], 0.005)).toEqual([0, 0, 0.01, 0, 0.0105, 0]);
  });

  it("trazoDesdePuntos toma el primer punto como origen", () => {
    expect(trazoDesdePuntos([0.5, 0.5, 0.6, 0.4])).toEqual({ x: 0.5, y: 0.5, puntos: [0, 0, expect.closeTo(0.1), expect.closeTo(-0.1)] });
  });
});
