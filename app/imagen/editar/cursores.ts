import type { Herramienta } from "./tipos";

/**
 * Cursor propio de cada herramienta, como en las apps de diseño: flecha negra
 * para seleccionar, flecha blanca para nodos, la punta de la pluma o del lápiz,
 * y una cruz con la figura que se va a dibujar. Cada dibujo lleva un borde
 * blanco bajo el negro para verse sobre cualquier fondo.
 */

interface Cursor {
  /** Contenido del SVG de 24 × 24 (sin la etiqueta `<svg>`). */
  dibujo: string;
  /** Punto activo (la punta) en píxeles. */
  x: number;
  y: number;
  /** Cursor del sistema si el navegador no admite el propio. */
  respaldo: string;
}

/**
 * Trazo doble como los cursores del sistema: negro de 1 px con 1 px de borde
 * blanco a cada lado. Las líneas rectas van en medios píxeles (x.5) para que
 * caigan justo en la rejilla y no salgan borrosas a 1x.
 */
function contorno(forma: string, relleno: string = "none"): string {
  return (
    `<g fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${forma}</g>` +
    `<g fill="${relleno}" stroke="#000" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">${forma}</g>`
  );
}

/** Flecha con la forma y el tamaño de la del sistema (punta en 2, 1). */
const FLECHA: string = '<path d="M2.5 1.5 V17.5 L6.5 13.5 L9.5 19.5 L11.5 18.5 L8.5 12.5 H13.5 Z"/>';

/** Cruz fina con hueco en el centro (punto activo en 9, 9) para las figuras. */
const CRUZ: string = '<path d="M9.5 1.5 V7.5 M9.5 11.5 V17.5 M1.5 9.5 H7.5 M11.5 9.5 H17.5"/>';

function cruzCon(figura: string): Cursor {
  return { dibujo: contorno(CRUZ) + contorno(figura, "#fff"), x: 9, y: 9, respaldo: "crosshair" };
}

const CURSORES: Readonly<Record<Herramienta, Cursor>> = {
  seleccionar: { dibujo: contorno(FLECHA, "#000"), x: 2, y: 1, respaldo: "default" },
  nodos: { dibujo: contorno(FLECHA, "#fff"), x: 2, y: 1, respaldo: "default" },
  pluma: {
    dibujo: contorno(
      '<path d="M2 2 L5 10.5 L9 14.5 L14.5 9 L10.5 5 Z M2 2 L7 7"/><circle cx="7.75" cy="7.75" r="1"/><path d="M11 15.5 L16.5 10 L18.5 12 L13 17.5 Z"/>',
      "#fff",
    ),
    x: 2,
    y: 2,
    respaldo: "crosshair",
  },
  lapiz: {
    dibujo: contorno('<path d="M2 22 L3 18 L13.5 7.5 L16.5 10.5 L6 21 Z M3 18 L6 21 M11.5 9.5 L14.5 12.5"/>', "#fff"),
    x: 2,
    y: 22,
    respaldo: "crosshair",
  },
  rectangulo: cruzCon('<rect x="14.5" y="14.5" width="7" height="6"/>'),
  elipse: cruzCon('<ellipse cx="18" cy="17.5" rx="4" ry="3"/>'),
  poligono: cruzCon('<path d="M18 13.5 L22 16.5 L20.5 21.5 L15.5 21.5 L14 16.5 Z"/>'),
  estrella: cruzCon(
    '<path d="M18 13 L19.3 16.2 L22.5 16.4 L20 18.5 L20.9 21.8 L18 20 L15.1 21.8 L16 18.5 L13.5 16.4 L16.7 16.2 Z"/>',
  ),
  linea: cruzCon('<path d="M14.5 21.5 L21.5 14.5"/>'),
  texto: {
    dibujo: contorno('<path d="M8.5 3.5 H14.5 M11.5 3.5 V20.5 M8.5 20.5 H14.5 M9.5 11.5 H13.5"/>'),
    x: 11,
    y: 12,
    respaldo: "text",
  },
  cuentagotas: {
    dibujo: contorno(
      '<path d="M2 22 L2.75 19 L10 11.75 L12.25 14 L5 21.25 Z"/><path d="M8.75 10.75 L13.25 15.25 M11 10 L12.9 8.1 Q14.4 6.6 15.9 8.1 Q17.4 9.6 15.9 11.1 L14 13 Z"/>',
      "#fff",
    ),
    x: 2,
    y: 22,
    respaldo: "copy",
  },
};

/** Lado del cursor en píxeles CSS. */
const LADO: number = 24;

/** Densidades que se generan para que el cursor no se vea pixelado en pantallas con escala. */
const DENSIDADES: readonly number[] = [1, 2, 3];

/** `url()` del dibujo rasterizado a `densidad` × 24 px (el navegador no reescala el SVG del cursor). */
function urlDeCursor(dibujo: string, densidad: number): string {
  const lado: number = LADO * densidad;
  const svg: string = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${LADO} ${LADO}">${dibujo}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Valor CSS `cursor` de la herramienta: el dibujo propio con su punta, en
 * `image-set()` con versiones 1x/2x/3x para pantallas de alta densidad; si el
 * navegador no admite `image-set()` en cursores, el de 1x y luego el del sistema.
 */
export function cursorDeHerramienta(herramienta: Herramienta): string {
  const cursor: Cursor = CURSORES[herramienta];
  const punta: string = `${cursor.x} ${cursor.y}`;
  const conjunto: string = DENSIDADES.map((densidad: number) => `${urlDeCursor(cursor.dibujo, densidad)} ${densidad}x`).join(", ");
  return `image-set(${conjunto}) ${punta}, ${urlDeCursor(cursor.dibujo, 1)} ${punta}, ${cursor.respaldo}`;
}
