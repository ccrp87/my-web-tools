// Comprueba, antes de cada commit, que cada app con cambios sube su versión
// en app/version/versiones.ts. Lo ejecuta el hook .githooks/pre-commit.
//
// Uso: node scripts/comprobar-version.ts
// Para saltarlo en un commit que no lo merece (solo tests, docs...):
//   git commit --no-verify

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const RUTA_VERSIONES: string = "app/version/versiones.ts";

/** Lee `app: "x.y.z"` del bloque VERSIONES_APPS. */
export function leerVersiones(texto: string): Map<string, string> {
  const versiones: Map<string, string> = new Map<string, string>();
  const inicio: number = texto.indexOf("VERSIONES_APPS");
  if (inicio === -1) {
    return versiones;
  }
  const bloque: string = texto.slice(inicio, texto.indexOf("};", inicio));
  for (const [, app, version] of bloque.matchAll(/^\s*"?([a-z0-9-]+)"?\s*:\s*"(\d+\.\d+\.\d+)"/gm)) {
    versiones.set(app, version);
  }
  return versiones;
}

/** Si `nueva` es mayor que `vieja` (semver x.y.z). */
export function esMayor(nueva: string, vieja: string): boolean {
  const a: number[] = nueva.split(".").map(Number);
  const b: number[] = vieja.split(".").map(Number);
  for (let indice: number = 0; indice < 3; indice++) {
    if (a[indice] !== b[indice]) {
      return a[indice] > b[indice];
    }
  }
  return false;
}

/** Apps cuyo código cambia (los tests no cuentan). */
export function appsTocadas(archivos: readonly string[], apps: ReadonlySet<string>): string[] {
  const tocadas: Set<string> = new Set<string>();
  for (const archivo of archivos) {
    const coincidencia: RegExpMatchArray | null = archivo.match(/^app\/([^/]+)\//);
    if (coincidencia && apps.has(coincidencia[1]) && !/\.test\.tsx?$/.test(archivo)) {
      tocadas.add(coincidencia[1]);
    }
  }
  return [...tocadas].sort();
}

/** Carpetas de app nuevas (con `page.tsx`) que no están en el registro. */
export function appsSinRegistrar(nuevos: readonly string[], apps: ReadonlySet<string>): string[] {
  const sinRegistrar: Set<string> = new Set<string>();
  for (const archivo of nuevos) {
    const coincidencia: RegExpMatchArray | null = archivo.match(/^app\/([^/]+)\/page\.tsx$/);
    if (coincidencia && !apps.has(coincidencia[1])) {
      sinRegistrar.add(coincidencia[1]);
    }
  }
  return [...sinRegistrar].sort();
}

export interface Cambios {
  /** Archivos del commit (añadidos, cambiados, renombrados o borrados). */
  archivos: readonly string[];
  /** Archivos añadidos en el commit. */
  nuevos: readonly string[];
  antes: ReadonlyMap<string, string>;
  despues: ReadonlyMap<string, string>;
}

/** Lo que falta por hacer antes del commit (vacío si todo está bien). */
export function problemasDeVersion(cambios: Cambios): string[] {
  const problemas: string[] = [];
  const registradas: Set<string> = new Set<string>([...cambios.antes.keys(), ...cambios.despues.keys()]);
  for (const app of appsTocadas(cambios.archivos, registradas)) {
    const vieja: string | undefined = cambios.antes.get(app);
    const nueva: string | undefined = cambios.despues.get(app);
    if (nueva === undefined) {
      problemas.push(`${app}: no tiene versión en ${RUTA_VERSIONES}.`);
    } else if (vieja !== undefined && !esMayor(nueva, vieja)) {
      problemas.push(`${app}: tiene cambios pero sigue en ${nueva}; súbela (parche, menor o mayor).`);
    }
  }
  for (const app of appsSinRegistrar(cambios.nuevos, registradas)) {
    problemas.push(`${app}: app nueva; añádela a VERSIONES_APPS en ${RUTA_VERSIONES} y crea su layout con EtiquetaVersion.`);
  }
  return problemas;
}

// ── Ejecución desde el hook ──────────────────────────────────────

function git(...argumentos: string[]): string {
  return execFileSync("git", argumentos, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

function lineas(texto: string): string[] {
  return texto.split(/\r?\n/).filter((linea: string) => linea !== "");
}

function versionesEn(referencia: string): Map<string, string> {
  try {
    return leerVersiones(git("show", `${referencia}${RUTA_VERSIONES}`));
  } catch {
    return new Map<string, string>();
  }
}

function principal(): void {
  try {
    git("rev-parse", "--verify", "HEAD");
  } catch {
    return; // Primer commit: no hay con qué comparar.
  }
  const problemas: string[] = problemasDeVersion({
    archivos: lineas(git("diff", "--cached", "--name-only", "--diff-filter=ACMRD")),
    nuevos: lineas(git("diff", "--cached", "--name-only", "--diff-filter=A")),
    antes: versionesEn("HEAD:"),
    despues: versionesEn(":"),
  });
  if (problemas.length > 0) {
    console.error("\nFalta subir la versión de las apps modificadas:\n");
    for (const problema of problemas) {
      console.error(`  - ${problema}`);
    }
    console.error(`\nEdita ${RUTA_VERSIONES}, añádelo al commit y vuelve a intentarlo.`);
    console.error("Si el cambio no lo merece (solo docs, estilos internos...): git commit --no-verify\n");
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal();
}
