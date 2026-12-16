import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./relativeTime";

const NOW: number = Date.UTC(2026, 11, 16, 15, 0, 0);
const MINUTE: number = 60_000;

describe("formatRelativeTime", () => {
  it("describe tiempos recientes en lenguaje natural", () => {
    expect(formatRelativeTime(NOW - 10_000, NOW)).toBe("hace un momento");
    expect(formatRelativeTime(NOW - 5 * MINUTE, NOW)).toBe("hace 5 minutos");
    expect(formatRelativeTime(NOW - 3 * 60 * MINUTE, NOW)).toBe("hace 3 horas");
    expect(formatRelativeTime(NOW - 24 * 60 * MINUTE, NOW)).toBe("ayer");
  });

  it("usa la fecha pasada una semana", () => {
    expect(formatRelativeTime(NOW - 30 * 24 * 60 * MINUTE, NOW)).toMatch(/2026/);
  });

  it("no muestra tiempos futuros", () => {
    expect(formatRelativeTime(NOW + 5 * MINUTE, NOW)).toBe("hace un momento");
  });
});
