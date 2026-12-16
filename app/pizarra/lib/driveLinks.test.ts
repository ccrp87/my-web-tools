import { describe, expect, it } from "vitest";
import { claimUnownedLinks, fileIdsForAccount, isBoardVisible, parseDriveLinks } from "./driveLinks";
import type { DriveLinks } from "./driveLinks";

const LINKS: DriveLinks = {
  a: { fileId: "fa", account: "uno@x.com" },
  b: { fileId: "fb", account: "dos@x.com" },
  c: { fileId: "fc", account: null },
};

describe("vínculos de Drive por cuenta", () => {
  it("lee el formato antiguo sin cuenta y descarta valores inválidos", () => {
    expect(parseDriveLinks({ a: "fa", b: { fileId: "fb", account: "dos@x.com" }, c: 3 })).toEqual({
      a: { fileId: "fa", account: null },
      b: { fileId: "fb", account: "dos@x.com" },
    });
    expect(parseDriveLinks(null)).toEqual({});
  });

  it("muestra las locales y las de la cuenta conectada, no las de otras cuentas", () => {
    expect(isBoardVisible("local", LINKS, "uno@x.com")).toBe(true);
    expect(isBoardVisible("a", LINKS, "uno@x.com")).toBe(true);
    expect(isBoardVisible("b", LINKS, "uno@x.com")).toBe(false);
    expect(isBoardVisible("c", LINKS, "uno@x.com")).toBe(true);
    expect(fileIdsForAccount(LINKS, "dos@x.com")).toEqual({ b: "fb", c: "fc" });
  });

  it("asigna los vínculos sin cuenta a la cuenta conectada", () => {
    expect(claimUnownedLinks(LINKS, "uno@x.com")?.c).toEqual({ fileId: "fc", account: "uno@x.com" });
    expect(claimUnownedLinks({ a: LINKS.a }, "uno@x.com")).toBeNull();
  });
});
