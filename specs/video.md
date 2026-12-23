# Spec: Editor de video

## Objetivo
Herramienta única para editar los propios videos en el navegador:
recortar, comprimir, convertir a GIF, capturar fotogramas, extraer el
audio y cambiar el formato. El archivo nunca sale del equipo.

## Ruta
/video (en el subdominio `video.` se sirve en `/`). Sin subrutas: todas
las operaciones viven en el mismo editor.

## Interfaz (misma distribución que /imagen/editar-svg)
- Pantalla completa (`data-app-diseno`, `lg:h-dvh`).
- Barra superior: volver a la portada (se oculta en el subdominio de
  video), menú «Archivo» (Abrir video…, Descargar resultado, Cerrar
  video), nombre del archivo, detalle «ancho × alto · duración ·
  tamaño» y selector de tema compacto.
- Barra vertical de operaciones a la izquierda (horizontal en móvil),
  con la operación activa en índigo.
- Centro sobre `lienzo-fondo`:
  - Sin video: zona para arrastrar, elegir o pegar (Ctrl+V) un video
    (MP4, MOV, WEBM, AVI o MKV).
  - Con video: vista previa sin controles nativos (clic = play/pausa)
    y barra de transporte: fotograma anterior/siguiente, play/pausa,
    «tiempo / duración».
  - Línea de tiempo: cabezal siempre visible; clic o arrastre para
    saltar. Si la operación usa tramo, aparecen dos asas (entrada y
    salida), se atenúa lo que queda fuera y hay botones «Entrada (I)»,
    «Salida (O)» y «Ver tramo». Las asas se mueven con ← y → (0,5 s).
- Panel derecho: nombre de la operación, avisos y errores, sección
  «Ajustes» y sección «Exportar» (progreso de descarga de FFmpeg,
  progreso de la operación, motivo de bloqueo, botón principal, vista
  previa del resultado, tamaños «original → resultado» y botón de
  descarga).

## Base común
- FFmpeg.wasm (@ffmpeg/ffmpeg, núcleo monohilo: no requiere COOP/COEP)
  se carga una sola vez y se precarga al abrir un video.
- Al cambiar de operación o de ajuste se descarta el resultado anterior.
- Mientras procesa se bloquean los ajustes, la barra de operaciones y
  el menú «Archivo».
- Videos de más de 200 MB muestran un aviso de memoria.
- Archivo no admitido: error «Formato no admitido…».
- Nombre de salida: `<nombre>_<sufijo>.<extensión>`.

## Operaciones
| Tecla | Operación | Ajustes | Salida |
|---|---|---|---|
| R | Recortar | Tramo; precisión Exacto (recodifica H.264/AAC) o Rápido (`-c copy`, corta en fotogramas clave) | MP4 (exacto) o la extensión original (rápido) |
| C | Comprimir | Calidad alta/media/baja (CRF 23/28/33), resolución original/1080/720/480 (nunca amplía), audio mantener/quitar | MP4 H.264 |
| G | A GIF | Tramo (máx. 30 s), 10/15/24 fps, ancho 320/480/640/original; paleta optimizada | GIF en bucle |
| F | Fotograma | PNG o JPG; captura el fotograma del cabezal a resolución original (sin FFmpeg) | PNG/JPG `_fotograma_12.3s` |
| A | Extraer audio | Formato mp3/wav/m4a/ogg; bitrate 128–320 kbps salvo WAV | Audio |
| V | Convertir | Formato MP4/WEBM/MOV/AVI | Video |

## Atajos (fuera de campos de texto)
- Espacio: reproducir/pausar.
- ← / →: fotograma anterior/siguiente.
- I / O: entrada/salida del tramo en el cabezal (operaciones con tramo).
- R, C, G, F, A, V: elegir operación.

## Casos límite
- WebM de MediaRecorder con duración `Infinity`: se fuerza un salto al
  final para conocer la duración real.
- Tramo vacío o invertido: el botón se bloquea con el motivo.
- GIF con tramo de más de 30 s: bloqueado con el motivo.
- Fotograma antes de cargar el video: error.
- Video sin pista de audio al extraer audio: error explicativo.

## Criterios de aceptación
- Las seis operaciones generan un archivo descargable y su vista previa.
- Ninguna petición sube el video a un servidor.
- La interfaz se usa en móvil (columnas apiladas) y en escritorio.
- `tsc`, `eslint` y las pruebas de `app/video/lib` pasan.
