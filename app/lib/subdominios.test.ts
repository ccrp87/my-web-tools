import { describe, expect, it } from "vitest";
import { leerDominiosBase, obtenerSubdominio, resolverRutaPorSubdominio } from "./subdominios";

const DOMINIOS: string[] = ["ccrp87.dev"];

describe("obtenerSubdominio", () => {
  it("extrae el subdominio del dominio base, ignorando puerto y mayúsculas", () => {
    expect(obtenerSubdominio("Pizarra.ccrp87.dev:443", DOMINIOS)).toBe("pizarra");
  });

  it("acepta *.localhost aunque no esté configurado", () => {
    expect(obtenerSubdominio("dbml.localhost:3000", [])).toBe("dbml");
  });

  it("ignora el dominio raíz, www, dominios ajenos y subdominios anidados", () => {
    expect(obtenerSubdominio("ccrp87.dev", DOMINIOS)).toBeNull();
    expect(obtenerSubdominio("www.ccrp87.dev", DOMINIOS)).toBeNull();
    expect(obtenerSubdominio("my-web-tools-git-x.vercel.app", DOMINIOS)).toBeNull();
    expect(obtenerSubdominio("a.b.ccrp87.dev", DOMINIOS)).toBeNull();
  });
});

describe("resolverRutaPorSubdominio", () => {
  it("reescribe la raíz y las subrutas a la carpeta de la herramienta", () => {
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/", DOMINIOS)).toBe("/pizarra");
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/onedrive-auth", DOMINIOS)).toBe("/pizarra/onedrive-auth");
  });

  it("no duplica el prefijo cuando la ruta ya lo tiene", () => {
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/pizarra/onedrive-auth", DOMINIOS)).toBeNull();
  });

  it("no toca recursos compartidos", () => {
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/api/masbarato/x", DOMINIOS)).toBeNull();
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/iconos-nube/manifest.json", DOMINIOS)).toBeNull();
    expect(resolverRutaPorSubdominio("pizarra.ccrp87.dev", "/_next/static/a.js", DOMINIOS)).toBeNull();
  });

  it("no reescribe sin subdominio", () => {
    expect(resolverRutaPorSubdominio("ccrp87.dev", "/pizarra", DOMINIOS)).toBeNull();
  });
});

describe("leerDominiosBase", () => {
  it("separa por comas y descarta vacíos", () => {
    expect(leerDominiosBase(" ccrp87.dev, otro.com ,")).toEqual(["ccrp87.dev", "otro.com"]);
    expect(leerDominiosBase(undefined)).toEqual([]);
  });
});
