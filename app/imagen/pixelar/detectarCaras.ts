import type { Detection, FaceDetector, FaceDetectorResult } from "@mediapipe/tasks-vision";
import { ampliarCaja, esZonaValida, FACTOR_AMPLIACION_CARA } from "../lib/pixelar";
import type { Rect } from "../lib/recorte";

/**
 * Detección de caras con MediaPipe. Solo se descargan el motor (WASM) y el modelo;
 * la imagen se analiza en el navegador y nunca se envía a ningún servidor.
 */

/** Debe coincidir con la versión instalada de @mediapipe/tasks-vision. */
const VERSION_MEDIAPIPE: string = "1.4.0";
const URL_WASM: string = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION_MEDIAPIPE}/wasm`;
const URL_MODELO: string =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

/** Confianza mínima: algo más baja que la por defecto (0.5) para no dejar caras sin tapar. */
const CONFIANZA_MINIMA: number = 0.4;

let detectorPromesa: Promise<FaceDetector> | null = null;

async function crearDetector(): Promise<FaceDetector> {
  const { FaceDetector: ClaseDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const archivos = await FilesetResolver.forVisionTasks(URL_WASM);
  const crear = (delegate: "GPU" | "CPU"): Promise<FaceDetector> =>
    ClaseDetector.createFromOptions(archivos, {
      baseOptions: { modelAssetPath: URL_MODELO, delegate },
      runningMode: "IMAGE",
      minDetectionConfidence: CONFIANZA_MINIMA,
    });
  try {
    return await crear("GPU");
  } catch (error: unknown) {
    console.warn("[imagen/pixelar] sin GPU, se usa CPU", error);
    return crear("CPU");
  }
}

/** Carga el detector una sola vez (la primera llamada descarga el modelo). */
function obtenerDetector(): Promise<FaceDetector> {
  detectorPromesa ??= crearDetector().catch((error: unknown) => {
    detectorPromesa = null;
    throw error;
  });
  return detectorPromesa;
}

/** Devuelve las caras como rectángulos en píxeles de la imagen, ampliados para cubrir la cabeza. */
export async function detectarCaras(bitmap: ImageBitmap): Promise<Rect[]> {
  const detector: FaceDetector = await obtenerDetector();
  const resultado: FaceDetectorResult = detector.detect(bitmap);
  const limites = { ancho: bitmap.width, alto: bitmap.height };
  return resultado.detections
    .flatMap((deteccion: Detection): Rect[] => {
      const caja = deteccion.boundingBox;
      if (!caja) {
        return [];
      }
      return [
        ampliarCaja(
          { x: caja.originX, y: caja.originY, ancho: caja.width, alto: caja.height },
          FACTOR_AMPLIACION_CARA,
          limites,
        ),
      ];
    })
    .filter(esZonaValida);
}
