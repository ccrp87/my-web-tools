/**
 * Utilidades para iconos SVG recoloreables: el SVG original usa `currentColor`
 * y se convierte en data URL con un color concreto (una imagen no hereda el
 * color del documento).
 */

/** Sustituye `currentColor` por un color concreto. */
export function applySvgColor(svg: string, color: string): string {
  return svg.replace(/currentColor/g, color);
}

/** Convierte el SVG en data URL base64 (admite caracteres no ASCII). */
export function svgToDataUrl(svg: string): string {
  const bytes: Uint8Array = new TextEncoder().encode(svg);
  let binary: string = "";
  bytes.forEach((byte: number) => {
    binary += String.fromCharCode(byte);
  });
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** Data URL del icono pintado con `color`. */
export function buildRecoloredIconSrc(svg: string, color: string): string {
  return svgToDataUrl(applySvgColor(svg, color));
}
