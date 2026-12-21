import type { NextConfig } from "next";

const browserNodeStub: string = "./browser-node-stub.js";

/** Rutas antiguas → rutas cortas actuales (se conservan los enlaces ya compartidos). */
const RUTAS_RENOMBRADAS: ReadonlyArray<readonly [string, string]> = [
  ["/farmacia", "/masbarato"],
  ["/quitar-fondo-imagen", "/imagen/quitar-fondo"],
  ["/procesar-video", "/video"],
  ["/transcribir-audio", "/transcribir"],
  ["/diagramas-mermaid", "/mermaid"],
  ["/politica", "/privacidad"],
  ["/servicios", "/terminos"],
];

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      fs: { browser: browserNodeStub },
      path: { browser: browserNodeStub },
      // paper.js (buscatrazos del editor SVG) solo se usa en el navegador; en el SSR su parte de Node no se resuelve.
      "jsdom/lib/jsdom/living/generated/utils": browserNodeStub,
    },
  },
  async redirects() {
    return RUTAS_RENOMBRADAS.flatMap(([antigua, nueva]) => [
      { source: antigua, destination: nueva, permanent: true },
      { source: `${antigua}/:path*`, destination: `${nueva}/:path*`, permanent: true },
    ]);
  },
};

export default nextConfig;
