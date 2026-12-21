import { numeroCorto } from "./svgLimpieza";
import type { Punto } from "./svgMatriz";

/**
 * Trazados SVG (`d`) como lista de comandos absolutos y operaciones sobre sus nodos (sin DOM).
 * Al leer se normaliza: H/V pasan a L, S a C y T a Q, todo en coordenadas absolutas.
 */

export type Comando =
  | { tipo: "M"; punto: Punto }
  | { tipo: "L"; punto: Punto }
  | { tipo: "C"; c1: Punto; c2: Punto; punto: Punto }
  | { tipo: "Q"; c1: Punto; punto: Punto }
  | { tipo: "A"; rx: number; ry: number; giro: number; grande: boolean; horario: boolean; punto: Punto }
  | { tipo: "Z" };

export type ParteNodo = "punto" | "c1" | "c2";

export interface RefNodo {
  indice: number;
  parte: ParteNodo;
}

/** Nodo para dibujar: los de control llevan los puntos a los que se unen con una línea. */
export interface NodoVisible {
  ref: RefNodo;
  punto: Punto;
  anclas: Punto[];
}

export interface NodoPluma {
  punto: Punto;
  /** Manija de salida de la curva; la de entrada es su simétrica. */
  salida: Punto | null;
}

const DECIMALES_TRAZADO: number = 3;
/** Distancia de los controles para aproximar un cuarto de elipse con una Bézier cúbica. */
const KAPPA: number = 0.5522847498;
const PATRON_NUMERO: RegExp = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const PATRON_COMANDO: RegExp = /[MmLlHhVvCcSsQqTtAaZz]/;

function suma(a: Punto, b: Punto): Punto {
  return { x: a.x + b.x, y: a.y + b.y };
}

function resta(a: Punto, b: Punto): Punto {
  return { x: a.x - b.x, y: a.y - b.y };
}

function interpolar(a: Punto, b: Punto, t: number): Punto {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function reflejar(control: Punto, centro: Punto): Punto {
  return { x: 2 * centro.x - control.x, y: 2 * centro.y - control.y };
}

function iguales(a: Punto, b: Punto): boolean {
  return Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
}

/** Lector secuencial del texto de un `d`. */
class LectorTrazado {
  private posicion: number = 0;

  constructor(private readonly texto: string) {}

  private saltarSeparadores(): void {
    while (this.posicion < this.texto.length && /[\s,]/.test(this.texto.charAt(this.posicion))) {
      this.posicion += 1;
    }
  }

  terminado(): boolean {
    this.saltarSeparadores();
    return this.posicion >= this.texto.length;
  }

  comando(): string | null {
    this.saltarSeparadores();
    const caracter: string = this.texto.charAt(this.posicion);
    if (PATRON_COMANDO.test(caracter)) {
      this.posicion += 1;
      return caracter;
    }
    return null;
  }

  numero(): number {
    this.saltarSeparadores();
    PATRON_NUMERO.lastIndex = this.posicion;
    const encontrado: RegExpExecArray | null = PATRON_NUMERO.exec(this.texto);
    if (!encontrado) {
      throw new Error("Número esperado en el trazado.");
    }
    this.posicion += encontrado[0].length;
    return Number(encontrado[0]);
  }

  punto(): Punto {
    const x: number = this.numero();
    return { x, y: this.numero() };
  }

  /** Las banderas de los arcos pueden ir pegadas ("a1 1 0 00 5 5"). */
  bandera(): boolean {
    this.saltarSeparadores();
    const caracter: string = this.texto.charAt(this.posicion);
    if (caracter !== "0" && caracter !== "1") {
      throw new Error("Bandera de arco esperada.");
    }
    this.posicion += 1;
    return caracter === "1";
  }
}

/** Lee un `d`. Si hay un error devuelve lo leído hasta ahí, igual que hace el navegador al dibujarlo. */
export function parsearTrazado(d: string | null): Comando[] {
  const comandos: Comando[] = [];
  if (!d) {
    return comandos;
  }
  const lector: LectorTrazado = new LectorTrazado(d);
  let actual: Punto = { x: 0, y: 0 };
  let inicio: Punto = { x: 0, y: 0 };
  let controlCubico: Punto | null = null;
  let controlCuadratico: Punto | null = null;
  let previo: string | null = null;
  try {
    while (!lector.terminado()) {
      let letra: string | null = lector.comando();
      if (letra === null) {
        if (previo === null || previo.toUpperCase() === "Z") {
          break;
        }
        // Pares repetidos sin letra: tras M cuentan como L.
        letra = previo === "M" ? "L" : previo === "m" ? "l" : previo;
      }
      const base: Punto = letra === letra.toLowerCase() ? actual : { x: 0, y: 0 };
      const tipo: string = letra.toUpperCase();
      let siguienteCubico: Punto | null = null;
      let siguienteCuadratico: Punto | null = null;
      switch (tipo) {
        case "M": {
          actual = suma(base, lector.punto());
          inicio = actual;
          comandos.push({ tipo: "M", punto: actual });
          break;
        }
        case "L": {
          actual = suma(base, lector.punto());
          comandos.push({ tipo: "L", punto: actual });
          break;
        }
        case "H": {
          actual = { x: lector.numero() + base.x, y: actual.y };
          comandos.push({ tipo: "L", punto: actual });
          break;
        }
        case "V": {
          actual = { x: actual.x, y: lector.numero() + base.y };
          comandos.push({ tipo: "L", punto: actual });
          break;
        }
        case "C":
        case "S": {
          const c1: Punto = tipo === "C" ? suma(base, lector.punto()) : controlCubico ? reflejar(controlCubico, actual) : actual;
          const c2: Punto = suma(base, lector.punto());
          actual = suma(base, lector.punto());
          comandos.push({ tipo: "C", c1, c2, punto: actual });
          siguienteCubico = c2;
          break;
        }
        case "Q":
        case "T": {
          const c1: Punto =
            tipo === "Q" ? suma(base, lector.punto()) : controlCuadratico ? reflejar(controlCuadratico, actual) : actual;
          actual = suma(base, lector.punto());
          comandos.push({ tipo: "Q", c1, punto: actual });
          siguienteCuadratico = c1;
          break;
        }
        case "A": {
          const rx: number = lector.numero();
          const ry: number = lector.numero();
          const giro: number = lector.numero();
          const grande: boolean = lector.bandera();
          const horario: boolean = lector.bandera();
          actual = suma(base, lector.punto());
          comandos.push({ tipo: "A", rx, ry, giro, grande, horario, punto: actual });
          break;
        }
        default: {
          actual = inicio;
          comandos.push({ tipo: "Z" });
        }
      }
      controlCubico = siguienteCubico;
      controlCuadratico = siguienteCuadratico;
      previo = letra;
    }
  } catch {
    // Trazado mal formado: se conserva la parte válida.
  }
  return comandos;
}

function formatearPunto(punto: Punto): string {
  return `${numeroCorto(punto.x, DECIMALES_TRAZADO)} ${numeroCorto(punto.y, DECIMALES_TRAZADO)}`;
}

export function formatearTrazado(comandos: readonly Comando[]): string {
  return comandos
    .map((comando: Comando): string => {
      switch (comando.tipo) {
        case "M":
        case "L":
          return `${comando.tipo}${formatearPunto(comando.punto)}`;
        case "C":
          return `C${formatearPunto(comando.c1)} ${formatearPunto(comando.c2)} ${formatearPunto(comando.punto)}`;
        case "Q":
          return `Q${formatearPunto(comando.c1)} ${formatearPunto(comando.punto)}`;
        case "A":
          return `A${numeroCorto(comando.rx, DECIMALES_TRAZADO)} ${numeroCorto(comando.ry, DECIMALES_TRAZADO)} ${numeroCorto(comando.giro, DECIMALES_TRAZADO)} ${comando.grande ? 1 : 0} ${comando.horario ? 1 : 0} ${formatearPunto(comando.punto)}`;
        default:
          return "Z";
      }
    })
    .join("");
}

/** Punto actual justo antes de cada comando. */
export function puntosPrevios(comandos: readonly Comando[]): Punto[] {
  const previos: Punto[] = [];
  let actual: Punto = { x: 0, y: 0 };
  let inicio: Punto = actual;
  for (const comando of comandos) {
    previos.push(actual);
    if (comando.tipo === "Z") {
      actual = inicio;
    } else {
      actual = comando.punto;
      if (comando.tipo === "M") {
        inicio = actual;
      }
    }
  }
  return previos;
}

/**
 * Si el subtrazado que empieza en el M `indice` se cierra con Z y su último nodo
 * coincide con el M, devuelve el índice de ese último nodo (se mueven juntos).
 */
export function duplicadoDeCierre(comandos: readonly Comando[], indice: number): number | null {
  const inicio: Comando | undefined = comandos[indice];
  if (inicio?.tipo !== "M") {
    return null;
  }
  let fin: number = indice + 1;
  while (fin < comandos.length && comandos[fin].tipo !== "M" && comandos[fin].tipo !== "Z") {
    fin += 1;
  }
  const ultimo: Comando | undefined = comandos[fin - 1];
  const cerrado: boolean = comandos[fin]?.tipo === "Z";
  if (!cerrado || fin - 1 <= indice || ultimo === undefined || ultimo.tipo === "Z" || ultimo.tipo === "M") {
    return null;
  }
  return iguales(ultimo.punto, inicio.punto) ? fin - 1 : null;
}

function esDuplicadoDeCierre(comandos: readonly Comando[], indice: number): boolean {
  if (comandos[indice + 1]?.tipo !== "Z") {
    return false;
  }
  for (let anterior: number = indice - 1; anterior >= 0; anterior -= 1) {
    if (comandos[anterior].tipo === "M") {
      return duplicadoDeCierre(comandos, anterior) === indice;
    }
  }
  return false;
}

/** Nodos visibles: todos los puntos de anclaje y los controles junto al nodo seleccionado. */
export function nodosDeTrazado(comandos: readonly Comando[], seleccionado: number | null): NodoVisible[] {
  const previos: Punto[] = puntosPrevios(comandos);
  const nodos: NodoVisible[] = [];
  comandos.forEach((comando: Comando, indice: number): void => {
    if (comando.tipo !== "Z" && !esDuplicadoDeCierre(comandos, indice)) {
      nodos.push({ ref: { indice, parte: "punto" }, punto: comando.punto, anclas: [] });
    }
  });
  if (seleccionado === null) {
    return nodos;
  }
  const propios: number[] = [seleccionado];
  const duplicado: number | null = duplicadoDeCierre(comandos, seleccionado);
  if (duplicado !== null) {
    propios.push(duplicado);
  }
  const controles: NodoVisible[] = [];
  for (const indice of propios) {
    const comando: Comando | undefined = comandos[indice];
    if (comando?.tipo === "C") {
      controles.push({ ref: { indice, parte: "c2" }, punto: comando.c2, anclas: [comando.punto] });
    } else if (comando?.tipo === "Q") {
      controles.push({ ref: { indice, parte: "c1" }, punto: comando.c1, anclas: [previos[indice], comando.punto] });
    }
    const siguiente: Comando | undefined = comandos[indice + 1];
    if (siguiente?.tipo === "C") {
      controles.push({ ref: { indice: indice + 1, parte: "c1" }, punto: siguiente.c1, anclas: [previos[indice + 1]] });
    } else if (siguiente?.tipo === "Q") {
      controles.push({
        ref: { indice: indice + 1, parte: "c1" },
        punto: siguiente.c1,
        anclas: [previos[indice + 1], siguiente.punto],
      });
    }
  }
  return [...controles, ...nodos];
}

function copiar(comando: Comando): Comando {
  return { ...comando };
}

function desplazarAncla(comandos: Comando[], indice: number, delta: Punto): void {
  const comando: Comando = comandos[indice];
  if (comando.tipo === "Z") {
    return;
  }
  comandos[indice] =
    comando.tipo === "C"
      ? { ...comando, punto: suma(comando.punto, delta), c2: suma(comando.c2, delta) }
      : { ...comando, punto: suma(comando.punto, delta) };
  const siguiente: Comando | undefined = comandos[indice + 1];
  if (siguiente?.tipo === "C") {
    comandos[indice + 1] = { ...siguiente, c1: suma(siguiente.c1, delta) };
  }
}

/** Mueve un nodo. Al mover un punto de anclaje sus controles lo acompañan. */
export function moverNodo(comandos: readonly Comando[], ref: RefNodo, destino: Punto): Comando[] {
  const copia: Comando[] = comandos.map(copiar);
  const comando: Comando | undefined = copia[ref.indice];
  if (comando === undefined || comando.tipo === "Z") {
    return copia;
  }
  if (ref.parte === "punto") {
    const delta: Punto = resta(destino, comando.punto);
    const duplicado: number | null = duplicadoDeCierre(comandos, ref.indice);
    desplazarAncla(copia, ref.indice, delta);
    if (duplicado !== null) {
      desplazarAncla(copia, duplicado, delta);
    }
  } else if (ref.parte === "c1" && (comando.tipo === "C" || comando.tipo === "Q")) {
    copia[ref.indice] = { ...comando, c1: destino };
  } else if (ref.parte === "c2" && comando.tipo === "C") {
    copia[ref.indice] = { ...comando, c2: destino };
  }
  return copia;
}

/** Quita subtrazados que se han quedado sin segmentos (un M solo o M seguido de Z). */
function quitarSubtrazadosVacios(comandos: Comando[]): Comando[] {
  const resultado: Comando[] = [];
  comandos.forEach((comando: Comando, indice: number): void => {
    const siguiente: Comando | undefined = comandos[indice + 1];
    const mSolo: boolean = comando.tipo === "M" && (siguiente === undefined || siguiente.tipo === "M" || siguiente.tipo === "Z");
    const zHuerfana: boolean = comando.tipo === "Z" && (resultado.length === 0 || resultado.at(-1)?.tipo === "Z");
    if (!mSolo && !zHuerfana) {
      resultado.push(comando);
    }
  });
  return resultado;
}

/** Elimina el nodo `indice`. Si era el inicio de un subtrazado, el siguiente pasa a serlo. */
export function eliminarNodo(comandos: readonly Comando[], indice: number): Comando[] {
  const comando: Comando | undefined = comandos[indice];
  const copia: Comando[] = comandos.map(copiar);
  if (comando === undefined || comando.tipo === "Z") {
    return copia;
  }
  const siguiente: Comando | undefined = copia[indice + 1];
  if (comando.tipo === "M") {
    if (siguiente !== undefined && siguiente.tipo !== "M" && siguiente.tipo !== "Z") {
      copia.splice(indice, 2, { tipo: "M", punto: siguiente.punto });
    } else {
      copia.splice(indice, 1);
    }
  } else {
    if (comando.tipo === "C" && siguiente?.tipo === "C") {
      copia[indice + 1] = { ...siguiente, c1: comando.c1 };
    }
    copia.splice(indice, 1);
  }
  return quitarSubtrazadosVacios(copia);
}

/** `true` si se puede añadir un nodo en mitad del segmento que acaba en `indice`. */
export function puedeDividir(comandos: readonly Comando[], indice: number): boolean {
  const tipo: string | undefined = comandos[indice]?.tipo;
  return tipo === "L" || tipo === "C" || tipo === "Q";
}

/** Añade un nodo en mitad del segmento que acaba en `indice`; el nuevo nodo queda en `indice`. */
export function dividirSegmento(comandos: readonly Comando[], indice: number): Comando[] {
  const copia: Comando[] = comandos.map(copiar);
  const comando: Comando | undefined = copia[indice];
  if (comando === undefined || !puedeDividir(comandos, indice)) {
    return copia;
  }
  const previo: Punto = puntosPrevios(comandos)[indice];
  if (comando.tipo === "L") {
    copia.splice(indice, 0, { tipo: "L", punto: interpolar(previo, comando.punto, 0.5) });
  } else if (comando.tipo === "C") {
    const a: Punto = interpolar(previo, comando.c1, 0.5);
    const b: Punto = interpolar(comando.c1, comando.c2, 0.5);
    const c: Punto = interpolar(comando.c2, comando.punto, 0.5);
    const d: Punto = interpolar(a, b, 0.5);
    const e: Punto = interpolar(b, c, 0.5);
    const medio: Punto = interpolar(d, e, 0.5);
    copia.splice(indice, 1, { tipo: "C", c1: a, c2: d, punto: medio }, { tipo: "C", c1: e, c2: c, punto: comando.punto });
  } else if (comando.tipo === "Q") {
    const a: Punto = interpolar(previo, comando.c1, 0.5);
    const b: Punto = interpolar(comando.c1, comando.punto, 0.5);
    copia.splice(indice, 1, { tipo: "Q", c1: a, punto: interpolar(a, b, 0.5) }, { tipo: "Q", c1: b, punto: comando.punto });
  }
  return copia;
}

/** Convierte el segmento que acaba en `indice` en curva cúbica o en recta. */
export function convertirSegmento(comandos: readonly Comando[], indice: number, destino: "curva" | "recta"): Comando[] {
  const copia: Comando[] = comandos.map(copiar);
  const comando: Comando | undefined = copia[indice];
  if (comando === undefined || comando.tipo === "M" || comando.tipo === "Z") {
    return copia;
  }
  const previo: Punto = puntosPrevios(comandos)[indice];
  if (destino === "recta") {
    copia[indice] = { tipo: "L", punto: comando.punto };
  } else if (comando.tipo === "L") {
    copia[indice] = {
      tipo: "C",
      c1: interpolar(previo, comando.punto, 1 / 3),
      c2: interpolar(previo, comando.punto, 2 / 3),
      punto: comando.punto,
    };
  } else if (comando.tipo === "Q") {
    copia[indice] = {
      tipo: "C",
      c1: interpolar(previo, comando.c1, 2 / 3),
      c2: interpolar(comando.punto, comando.c1, 2 / 3),
      punto: comando.punto,
    };
  }
  return copia;
}

export interface Rectangulo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  rx: number;
  ry: number;
}

export function trazadoDeRectangulo({ x, y, ancho, alto, rx: radioX, ry: radioY }: Rectangulo): Comando[] {
  const rx: number = Math.min(Math.max(radioX, 0), ancho / 2);
  const ry: number = Math.min(Math.max(radioY, 0), alto / 2);
  if (rx === 0 || ry === 0) {
    return [
      { tipo: "M", punto: { x, y } },
      { tipo: "L", punto: { x: x + ancho, y } },
      { tipo: "L", punto: { x: x + ancho, y: y + alto } },
      { tipo: "L", punto: { x, y: y + alto } },
      { tipo: "Z" },
    ];
  }
  const kx: number = KAPPA * rx;
  const ky: number = KAPPA * ry;
  const derecha: number = x + ancho;
  const abajo: number = y + alto;
  return [
    { tipo: "M", punto: { x: x + rx, y } },
    { tipo: "L", punto: { x: derecha - rx, y } },
    { tipo: "C", c1: { x: derecha - rx + kx, y }, c2: { x: derecha, y: y + ry - ky }, punto: { x: derecha, y: y + ry } },
    { tipo: "L", punto: { x: derecha, y: abajo - ry } },
    { tipo: "C", c1: { x: derecha, y: abajo - ry + ky }, c2: { x: derecha - rx + kx, y: abajo }, punto: { x: derecha - rx, y: abajo } },
    { tipo: "L", punto: { x: x + rx, y: abajo } },
    { tipo: "C", c1: { x: x + rx - kx, y: abajo }, c2: { x, y: abajo - ry + ky }, punto: { x, y: abajo - ry } },
    { tipo: "L", punto: { x, y: y + ry } },
    { tipo: "C", c1: { x, y: y + ry - ky }, c2: { x: x + rx - kx, y }, punto: { x: x + rx, y } },
    { tipo: "Z" },
  ];
}

/** Elipse como cuatro curvas cúbicas (así sus nodos se pueden editar). */
export function trazadoDeElipse(cx: number, cy: number, rx: number, ry: number): Comando[] {
  const kx: number = KAPPA * rx;
  const ky: number = KAPPA * ry;
  return [
    { tipo: "M", punto: { x: cx + rx, y: cy } },
    { tipo: "C", c1: { x: cx + rx, y: cy + ky }, c2: { x: cx + kx, y: cy + ry }, punto: { x: cx, y: cy + ry } },
    { tipo: "C", c1: { x: cx - kx, y: cy + ry }, c2: { x: cx - rx, y: cy + ky }, punto: { x: cx - rx, y: cy } },
    { tipo: "C", c1: { x: cx - rx, y: cy - ky }, c2: { x: cx - kx, y: cy - ry }, punto: { x: cx, y: cy - ry } },
    { tipo: "C", c1: { x: cx + kx, y: cy - ry }, c2: { x: cx + rx, y: cy - ky }, punto: { x: cx + rx, y: cy } },
    { tipo: "Z" },
  ];
}

/** Lee el atributo `points` de `polyline`/`polygon`. Un número suelto al final se ignora. */
export function parsearPuntos(texto: string | null): Punto[] {
  const numeros: number[] = (texto ?? "").match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g)?.map(Number) ?? [];
  const puntos: Punto[] = [];
  for (let indice: number = 0; indice + 1 < numeros.length; indice += 2) {
    puntos.push({ x: numeros[indice], y: numeros[indice + 1] });
  }
  return puntos;
}

export function formatearPuntos(puntos: readonly Punto[]): string {
  return puntos
    .map((punto: Punto) => `${numeroCorto(punto.x, DECIMALES_TRAZADO)},${numeroCorto(punto.y, DECIMALES_TRAZADO)}`)
    .join(" ");
}

export function trazadoDePuntos(puntos: readonly Punto[], cerrado: boolean): Comando[] {
  const comandos: Comando[] = puntos.map(
    (punto: Punto, indice: number): Comando => ({ tipo: indice === 0 ? "M" : "L", punto }),
  );
  return cerrado && comandos.length > 0 ? [...comandos, { tipo: "Z" }] : comandos;
}

/** Puntos de anclaje en orden (para volver a escribir `points` o una línea). */
export function anclasDeTrazado(comandos: readonly Comando[]): Punto[] {
  return comandos.flatMap((comando: Comando): Punto[] => (comando.tipo === "Z" ? [] : [comando.punto]));
}

function segmentoPluma(desde: NodoPluma, hasta: NodoPluma): Comando {
  if (desde.salida === null && hasta.salida === null) {
    return { tipo: "L", punto: hasta.punto };
  }
  return {
    tipo: "C",
    c1: desde.salida ?? desde.punto,
    c2: hasta.salida ? reflejar(hasta.salida, hasta.punto) : hasta.punto,
    punto: hasta.punto,
  };
}

/** Trazado de la herramienta pluma: rectas entre clics y curvas donde se arrastró una manija. */
export function trazadoDePluma(nodos: readonly NodoPluma[], cerrado: boolean): Comando[] {
  const primero: NodoPluma | undefined = nodos[0];
  if (primero === undefined) {
    return [];
  }
  const comandos: Comando[] = [{ tipo: "M", punto: primero.punto }];
  for (let indice: number = 1; indice < nodos.length; indice += 1) {
    comandos.push(segmentoPluma(nodos[indice - 1], nodos[indice]));
  }
  const ultimo: NodoPluma | undefined = nodos.at(-1);
  if (cerrado && ultimo !== undefined && nodos.length > 2) {
    comandos.push(segmentoPluma(ultimo, primero), { tipo: "Z" });
  }
  return comandos;
}
