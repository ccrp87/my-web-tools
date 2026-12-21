/** Tipos mínimos de imagetracerjs (la librería no trae los suyos). */
declare module "imagetracerjs" {
  interface ImageTracer {
    /** Vectoriza los píxeles y devuelve un documento SVG con un `<path>` por mancha de color. */
    imagedataToSVG: (imagen: ImageData, opciones?: Readonly<Record<string, number | boolean>> | string) => string;
  }
  const imageTracer: ImageTracer;
  export default imageTracer;
}
