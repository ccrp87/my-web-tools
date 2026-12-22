import { describe, expect, it } from "vitest";
import { esSemver, textoVersion, VERSIONES_APPS } from "./versiones";

describe("versiones de las apps", () => {
  it("todas las versiones son semver", () => {
    for (const version of Object.values(VERSIONES_APPS)) {
      expect(esSemver(version)).toBe(true);
    }
  });

  it("la etiqueta lleva la v delante", () => {
    expect(textoVersion("imagen")).toBe(`v${VERSIONES_APPS.imagen}`);
  });

  it("rechaza lo que no es semver", () => {
    expect(esSemver("1.0")).toBe(false);
    expect(esSemver("v1.0.0")).toBe(false);
  });
});
