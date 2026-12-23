/**
 * Objetos editables del editor: funciones que SVG no tiene (pinceles, texto en
 * trayecto, ajustes de imagen…) guardadas como
 * `<g mwt:tipo="…" mwt:datos="{json}">` cuyos hijos son el resultado ya
 * expandido. Cualquier visor ve los hijos; el editor lee los datos, muestra sus
 * controles y vuelve a generar los hijos al cambiarlos.
 *
 * Cada tipo es un módulo con la misma interfaz que se registra aquí: añadir un
 * tipo nuevo no toca el núcleo.
 */

export const ESPACIO_OBJETOS: string = "urn:my-web-tools:editar";
export const PREFIJO_OBJETOS: string = "mwt";
export const ATRIBUTO_TIPO: string = "tipo";
export const ATRIBUTO_DATOS: string = "datos";

const ESPACIO_XMLNS: string = "http://www.w3.org/2000/xmlns/";

/** Un tipo de objeto editable. `O` son sus opciones ya validadas. */
export interface TipoObjeto<O> {
  /** Valor de `mwt:tipo`. */
  tipo: string;
  /** Nombre para la interfaz. */
  nombre: string;
  /** Valida los datos guardados; `null` si no sirven. */
  leer: (datos: unknown) => O | null;
  /** Genera los hijos del grupo a partir de las opciones. */
  expandir: (opciones: O, documento: Document) => Element[];
}

/** Datos crudos de un objeto leído del SVG. */
export interface DatosObjeto {
  tipo: string;
  datos: unknown;
}

// ── Registro ─────────────────────────────────────────────────────

export class RegistroObjetos {
  private readonly tipos: Map<string, TipoObjeto<unknown>> = new Map<string, TipoObjeto<unknown>>();

  registrar<O>(tipo: TipoObjeto<O>): void {
    if (this.tipos.has(tipo.tipo)) {
      throw new Error(`Tipo de objeto repetido: ${tipo.tipo}`);
    }
    this.tipos.set(tipo.tipo, tipo as TipoObjeto<unknown>);
  }

  buscar(tipo: string): TipoObjeto<unknown> | null {
    return this.tipos.get(tipo) ?? null;
  }

  lista(): TipoObjeto<unknown>[] {
    return Array.from(this.tipos.values());
  }
}

/** Registro global de la app; cada tipo se registra en su propio módulo. */
export const REGISTRO_OBJETOS: RegistroObjetos = new RegistroObjetos();

// ── Datos (sin DOM) ──────────────────────────────────────────────

export function datosATexto(datos: unknown): string {
  return JSON.stringify(datos);
}

/** JSON de `mwt:datos`; `undefined` si no es JSON válido. */
export function textoADatos(texto: string): unknown {
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

/** Opciones del objeto según su tipo registrado, o `null` si el tipo no existe o los datos no valen. */
export function opcionesDeObjeto(registro: RegistroObjetos, objeto: DatosObjeto): unknown {
  const tipo: TipoObjeto<unknown> | null = registro.buscar(objeto.tipo);
  return tipo ? tipo.leer(objeto.datos) : null;
}

// ── Sobre el DOM ─────────────────────────────────────────────────

export function esObjeto(elemento: Element): boolean {
  return elemento.localName === "g" && elemento.hasAttributeNS(ESPACIO_OBJETOS, ATRIBUTO_TIPO);
}

export function leerObjeto(elemento: Element): DatosObjeto | null {
  if (!esObjeto(elemento)) {
    return null;
  }
  return {
    tipo: elemento.getAttributeNS(ESPACIO_OBJETOS, ATRIBUTO_TIPO) ?? "",
    datos: textoADatos(elemento.getAttributeNS(ESPACIO_OBJETOS, ATRIBUTO_DATOS) ?? ""),
  };
}

/** Declara `xmlns:mwt` en la raíz para que el texto serializado sea legible. */
function declararEspacio(elemento: Element): void {
  const raiz: Element | null = elemento.ownerDocument.documentElement;
  if (raiz && raiz.getAttributeNS(ESPACIO_XMLNS, PREFIJO_OBJETOS) !== ESPACIO_OBJETOS) {
    raiz.setAttributeNS(ESPACIO_XMLNS, `xmlns:${PREFIJO_OBJETOS}`, ESPACIO_OBJETOS);
  }
}

/** Guarda tipo y datos en el grupo y sustituye sus hijos por la expansión. */
export function escribirObjeto<O>(grupo: Element, tipo: TipoObjeto<O>, opciones: O): void {
  declararEspacio(grupo);
  grupo.setAttributeNS(ESPACIO_OBJETOS, `${PREFIJO_OBJETOS}:${ATRIBUTO_TIPO}`, tipo.tipo);
  grupo.setAttributeNS(ESPACIO_OBJETOS, `${PREFIJO_OBJETOS}:${ATRIBUTO_DATOS}`, datosATexto(opciones));
  grupo.replaceChildren(...tipo.expandir(opciones, grupo.ownerDocument));
}

/** Crea el grupo de un objeto nuevo (sin insertarlo). */
export function crearObjeto<O>(documento: Document, tipo: TipoObjeto<O>, opciones: O): Element {
  const grupo: Element = documento.createElementNS("http://www.w3.org/2000/svg", "g");
  escribirObjeto(grupo, tipo, opciones);
  return grupo;
}

/**
 * Vuelve a generar los hijos de un objeto a partir de sus datos. Devuelve
 * `false` si el tipo no está registrado o los datos no valen (el grupo se deja
 * como está y se trata como un grupo normal).
 */
export function regenerarObjeto(registro: RegistroObjetos, grupo: Element): boolean {
  const objeto: DatosObjeto | null = leerObjeto(grupo);
  const tipo: TipoObjeto<unknown> | null = objeto ? registro.buscar(objeto.tipo) : null;
  const opciones: unknown = objeto && tipo ? tipo.leer(objeto.datos) : null;
  if (!tipo || opciones === null) {
    return false;
  }
  escribirObjeto(grupo, tipo, opciones);
  return true;
}

/** Convierte el objeto en un grupo normal: conserva los hijos y quita sus datos. */
export function soltarObjeto(grupo: Element): void {
  grupo.removeAttributeNS(ESPACIO_OBJETOS, ATRIBUTO_TIPO);
  grupo.removeAttributeNS(ESPACIO_OBJETOS, ATRIBUTO_DATOS);
}
