import { describe, expect, it } from "vitest";
import { nombreFotograma } from "./fotograma";

describe("nombreFotograma", () => {
  it("incluye el segundo con una décima y la extensión del tipo", () => {
    expect(nombreFotograma("viaje.mp4", 12.34, "image/png")).toBe("viaje_fotograma_12.3s.png");
    expect(nombreFotograma("viaje.mov", 0, "image/jpeg")).toBe("viaje_fotograma_0.0s.jpg");
  });
});
