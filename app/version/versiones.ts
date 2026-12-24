/**
 * Versión de cada app (semver manual). Al publicar un cambio en una app se
 * sube su versión aquí: arreglo → parche (1.0.1), función nueva → menor
 * (1.1.0), cambio que rompe datos o enlaces guardados → mayor (2.0.0).
 */

export type AppConVersion =
  | "dbml"
  | "imagen"
  | "masbarato"
  | "mermaid"
  | "pizarra"
  | "transcribir"
  | "vacaciones"
  | "video";

export const VERSIONES_APPS: Readonly<Record<AppConVersion, string>> = {
  dbml: "1.1.0",
  imagen: "1.21.1",
  masbarato: "1.0.0",
  mermaid: "1.0.0",
  pizarra: "1.1.0",
  transcribir: "1.0.0",
  vacaciones: "1.0.0",
  video: "1.12.0",
};

const PATRON_SEMVER: RegExp = /^\d+\.\d+\.\d+$/;

export function esSemver(version: string): boolean {
  return PATRON_SEMVER.test(version);
}

/** Texto de la etiqueta: "v1.2.3". */
export function textoVersion(app: AppConVersion): string {
  return `v${VERSIONES_APPS[app]}`;
}
