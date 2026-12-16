import { describe, expect, it } from "vitest";
import {
  rutaVisibleEnHost,
  construirEnlaceApp,
  leerDominiosBase,
  obtenerSubdominio,
  resolverRedireccionDesdePortada,
  resolverRutaPorSubdominio,
} from "./subdominios";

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
    expect(obtenerSubdominio("apps.ccrp87.dev", DOMINIOS)).toBeNull();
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

describe("resolverRedireccionDesdePortada", () => {
  it("redirige /<app>/resto de la portada al subdominio de la app", () => {
    expect(resolverRedireccionDesdePortada("apps.ccrp87.dev", "/pizarra/x", DOMINIOS)).toEqual({
      host: "pizarra.ccrp87.dev",
      pathname: "/x",
    });
    expect(resolverRedireccionDesdePortada("apps.localhost:3000", "/dbml", [])).toEqual({
      host: "dbml.localhost:3000",
      pathname: "/",
    });
  });

  it("no redirige la raíz, recursos compartidos ni otros hosts", () => {
    expect(resolverRedireccionDesdePortada("apps.ccrp87.dev", "/", DOMINIOS)).toBeNull();
    expect(resolverRedireccionDesdePortada("apps.ccrp87.dev", "/api/masbarato/x", DOMINIOS)).toBeNull();
    expect(resolverRedireccionDesdePortada("apps.ccrp87.dev", "/_next/static/a.js", DOMINIOS)).toBeNull();
    expect(resolverRedireccionDesdePortada("ccrp87.dev", "/pizarra", DOMINIOS)).toBeNull();
  });
});

describe("construirEnlaceApp", () => {
  it("en la portada enlaza al subdominio, conservando el puerto", () => {
    expect(construirEnlaceApp("apps.ccrp87.dev", "/pizarra", DOMINIOS, "https:")).toBe("https://pizarra.ccrp87.dev/");
    expect(construirEnlaceApp("apps.localhost:3000", "/dbml", [], "http:")).toBe("http://dbml.localhost:3000/");
  });

  it("fuera de la portada deja la ruta relativa", () => {
    expect(construirEnlaceApp("localhost:3000", "/pizarra", [], "http:")).toBe("/pizarra");
  });
});

describe("leerDominiosBase", () => {
  it("separa por comas y descarta vacíos", () => {
    expect(leerDominiosBase(" ccrp87.dev, otro.com ,")).toEqual(["ccrp87.dev", "otro.com"]);
    expect(leerDominiosBase(undefined)).toEqual([]);
  });
});

describe("rutaVisibleEnHost", () => {
  const dominios: string[] = ["ccrp87.dev"];

  it("quita el prefijo en el subdominio de la herramienta", () => {
    expect(rutaVisibleEnHost("imagen.ccrp87.dev", "/imagen/comprimir", dominios)).toBe("/comprimir");
    expect(rutaVisibleEnHost("imagen.ccrp87.dev", "/imagen", dominios)).toBe("/");
    expect(rutaVisibleEnHost("imagen.localhost:3000", "/imagen/recortar", dominios)).toBe("/recortar");
  });

  it("conserva la ruta en otros hosts o rutas de otra herramienta", () => {
    expect(rutaVisibleEnHost("ccrp87.dev", "/imagen/comprimir", dominios)).toBe("/imagen/comprimir");
    expect(rutaVisibleEnHost("apps.ccrp87.dev", "/imagen/comprimir", dominios)).toBe("/imagen/comprimir");
    expect(rutaVisibleEnHost("imagen.ccrp87.dev", "/pizarra", dominios)).toBe("/pizarra");
    expect(rutaVisibleEnHost("imagen.ccrp87.dev", "/imagenes/x", dominios)).toBe("/imagenes/x");
  });
});
