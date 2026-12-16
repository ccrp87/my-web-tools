/**
 * Geometría del recorte. Todas las coordenadas están en píxeles de la imagen
 * ya orientada (después de girar y voltear), nunca en píxeles de pantalla.
 */

export interface Rect {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface Tamano {
  ancho: number;
  alto: number;
}

export type Rotacion = 0 | 90 | 180 | 270;

export interface Transformacion {
  rotacion: Rotacion;
  voltearH: boolean;
  voltearV: boolean;
}

export type Esquina = "no" | "ne" | "so" | "se";

export type IdProporcion = "libre" | "1:1" | "4:3" | "3:2" | "16:9" | "9:16";

export interface Proporcion {
  id: IdProporcion;
  etiqueta: string;
  /** Ancho / alto, o `null` si es libre. */
  valor: number | null;
}

export const PROPORCIONES: readonly Proporcion[] = [
  { id: "libre", etiqueta: "Libre", valor: null },
  { id: "1:1", etiqueta: "1:1", valor: 1 },
  { id: "4:3", etiqueta: "4:3", valor: 4 / 3 },
  { id: "3:2", etiqueta: "3:2", valor: 3 / 2 },
  { id: "16:9", etiqueta: "16:9", valor: 16 / 9 },
  { id: "9:16", etiqueta: "9:16", valor: 9 / 16 },
];

export const TRANSFORMACION_INICIAL: Transformacion = { rotacion: 0, voltearH: false, voltearV: false };

/** Lado mínimo del recorte en píxeles de imagen. */
export const LADO_MINIMO: number = 16;

export function valorProporcion(id: IdProporcion): number | null {
  return PROPORCIONES.find((proporcion: Proporcion) => proporcion.id === id)?.valor ?? null;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));
}

function redondear(rect: Rect): Rect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    ancho: Math.round(rect.ancho),
    alto: Math.round(rect.alto),
  };
}

export function tamanoOrientado(original: Tamano, rotacion: Rotacion): Tamano {
  return rotacion === 90 || rotacion === 270 ? { ancho: original.alto, alto: original.ancho } : original;
}

export function girar(rotacion: Rotacion, sentido: 1 | -1): Rotacion {
  return (((rotacion + sentido * 90) % 360) + 360) % 360 as Rotacion;
}

/**
 * Gira lo que se ve en pantalla en `sentido` (1 = horario). Con un solo volteo
 * activo, el giro interno va al revés porque el volteo se aplica después.
 */
export function girarTransformacion(transformacion: Transformacion, sentido: 1 | -1): Transformacion {
  const volteoImpar: boolean = transformacion.voltearH !== transformacion.voltearV;
  const sentidoInterno: 1 | -1 = volteoImpar ? (sentido === 1 ? -1 : 1) : sentido;
  return { ...transformacion, rotacion: girar(transformacion.rotacion, sentidoInterno) };
}

/** Mayor rectángulo con la proporción dada, centrado dentro de `marco`. */
function encajarProporcion(marco: Rect, proporcion: number | null): Rect {
  if (proporcion === null) {
    return marco;
  }
  let ancho: number = marco.ancho;
  let alto: number = ancho / proporcion;
  if (alto > marco.alto) {
    alto = marco.alto;
    ancho = alto * proporcion;
  }
  return {
    x: marco.x + (marco.ancho - ancho) / 2,
    y: marco.y + (marco.alto - alto) / 2,
    ancho,
    alto,
  };
}

/** Recorte inicial: toda la imagen, o el mayor rectángulo centrado con la proporción. */
export function recorteInicial(imagen: Tamano, proporcion: number | null): Rect {
  return redondear(encajarProporcion({ x: 0, y: 0, ancho: imagen.ancho, alto: imagen.alto }, proporcion));
}

/** Desplaza el recorte sin salirse de la imagen. */
export function moverRecorte(rect: Rect, dx: number, dy: number, imagen: Tamano): Rect {
  return redondear({
    ...rect,
    x: limitar(rect.x + dx, 0, imagen.ancho - rect.ancho),
    y: limitar(rect.y + dy, 0, imagen.alto - rect.alto),
  });
}

/**
 * Redimensiona arrastrando una esquina hasta `punto`; la esquina opuesta queda fija.
 * Con proporción, el alto se deriva del ancho y ambos se recortan al espacio disponible.
 */
export function redimensionarDesdeEsquina(
  rect: Rect,
  esquina: Esquina,
  punto: { x: number; y: number },
  imagen: Tamano,
  proporcion: number | null,
): Rect {
  const haciaIzquierda: boolean = esquina.endsWith("o");
  const haciaArriba: boolean = esquina.startsWith("n");
  const anclaX: number = haciaIzquierda ? rect.x + rect.ancho : rect.x;
  const anclaY: number = haciaArriba ? rect.y + rect.alto : rect.y;
  const anchoMaximo: number = haciaIzquierda ? anclaX : imagen.ancho - anclaX;
  const altoMaximo: number = haciaArriba ? anclaY : imagen.alto - anclaY;

  let ancho: number = limitar(haciaIzquierda ? anclaX - punto.x : punto.x - anclaX, LADO_MINIMO, anchoMaximo);
  let alto: number = limitar(haciaArriba ? anclaY - punto.y : punto.y - anclaY, LADO_MINIMO, altoMaximo);

  if (proporcion !== null) {
    alto = ancho / proporcion;
    if (alto > altoMaximo) {
      alto = altoMaximo;
      ancho = alto * proporcion;
    }
  }

  return redondear({
    x: haciaIzquierda ? anclaX - ancho : anclaX,
    y: haciaArriba ? anclaY - alto : anclaY,
    ancho,
    alto,
  });
}

/**
 * Fija el tamaño desde los campos numéricos. Con proporción manda el lado editado.
 * Se conserva la esquina superior izquierda salvo que el recorte no quepa.
 */
export function fijarTamano(
  rect: Rect,
  lado: "ancho" | "alto",
  valor: number,
  imagen: Tamano,
  proporcion: number | null,
): Rect {
  let ancho: number = lado === "ancho" ? limitar(valor, LADO_MINIMO, imagen.ancho) : rect.ancho;
  let alto: number = lado === "alto" ? limitar(valor, LADO_MINIMO, imagen.alto) : rect.alto;

  if (proporcion !== null) {
    if (lado === "ancho") {
      alto = ancho / proporcion;
    } else {
      ancho = alto * proporcion;
    }
    const escala: number = Math.min(1, imagen.ancho / ancho, imagen.alto / alto);
    ancho *= escala;
    alto *= escala;
  }

  return redondear({
    x: limitar(rect.x, 0, imagen.ancho - ancho),
    y: limitar(rect.y, 0, imagen.alto - alto),
    ancho,
    alto,
  });
}

/**
 * Traslada un recorte a otra imagen de distinto tamaño conservando su posición
 * relativa y, si la hay, la proporción exacta.
 */
export function trasladarRecorte(rect: Rect, origen: Tamano, destino: Tamano, proporcion: number | null): Rect {
  const escalado: Rect = {
    x: (rect.x / origen.ancho) * destino.ancho,
    y: (rect.y / origen.alto) * destino.alto,
    ancho: (rect.ancho / origen.ancho) * destino.ancho,
    alto: (rect.alto / origen.alto) * destino.alto,
  };
  return redondear(encajarProporcion(escalado, proporcion));
}
