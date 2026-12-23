# Spec: Editor de video

## Objetivo
Herramienta única para editar los propios videos en el navegador:
recortar, comprimir, convertir a GIF, capturar fotogramas, extraer el
audio, cambiar el formato, cambiar la velocidad, girar y voltear, unir
clips, añadir subtítulos y grabar la pantalla o la cámara. El archivo
nunca sale del equipo.

## Ruta
/video (en el subdominio `video.` se sirve en `/`). Sin subrutas: todas
las operaciones viven en el mismo editor.

## Interfaz (misma distribución que /imagen/editar-svg)
- Pantalla completa (`data-app-diseno`, `lg:h-dvh`).
- Barra superior: volver a la portada (se oculta en el subdominio de
  video), menú «Archivo» (Abrir video…, Grabar pantalla…, Grabar
  cámara…, Descargar resultado, Cerrar video), nombre del archivo, detalle «ancho × alto · duración ·
  tamaño» y selector de tema compacto.
- Barra vertical de operaciones a la izquierda (horizontal en móvil),
  con la operación activa en índigo.
- Centro sobre `lienzo-fondo`:
  - Sin video: zona para arrastrar, elegir o pegar (Ctrl+V) un video
    (MP4, MOV, WEBM, AVI o MKV), y botones «Pantalla» y «Cámara» para
    grabar uno.
  - Grabando: vista en vivo (la cámara en espejo), punto rojo, tiempo
    transcurrido y botón «Detener». Al detener, la grabación se abre
    como video `grabacion_AAAA-MM-DD_HH-MM-SS.webm`.
  - Con video: vista previa sin controles nativos (clic = play/pausa)
    y barra de transporte: fotograma anterior/siguiente, play/pausa,
    «tiempo / duración».
  - Línea de tiempo: cabezal siempre visible; clic o arrastre para
    saltar. Si la operación usa tramo, aparecen dos asas (entrada y
    salida), el tramo que se conserva se resalta en amarillo, se atenúa
    lo que queda fuera y hay botones «Entrada (I)», «Salida (O)» y «Ver
    tramo». Las asas se mueven con ← y → (0,5 s).
- Panel derecho: nombre de la operación, avisos y errores, sección
  «Ajustes» y sección «Exportar» (progreso de descarga de FFmpeg,
  progreso de la operación, motivo de bloqueo, botón principal, vista
  previa del resultado, tamaños «original → resultado» y botón de
  descarga).

## Tramo en el panel (Recortar y A GIF)
- Campos «Inicio» y «Fin» editables (`m:ss.d` o segundos, con punto o
  coma; se aplican con Enter o al salir; Escape descarta) y botón
  «Cabezal» junto a cada uno (= I / O).
- Debajo: «Duración: X de Y» y qué se hace con la parte resaltada.
- «Volver al video entero» cuando el tramo no cubre todo el video.
- Recortar se bloquea mientras el tramo sea el video entero, con el
  motivo: cómo marcar entrada y salida.
- Cambiar el tramo, desde donde sea, descarta el resultado anterior.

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
| S | Velocidad | 0,25×/0,5×/0,75×/1,5×/2×/4× (muestra la duración final); audio mantener (atempo, sin cambiar el tono) o quitar | MP4 `_2x` |
| T | Girar y voltear | Giro 0/90/180/270° horario; volteo horizontal y vertical (después del giro). Sin cambios: bloqueado | MP4 `_girado` |
| U | Unir clips | Lista de clips que van tras el video abierto: añadir, subir, bajar, quitar. Cada clip se encaja al tamaño del principal con bandas negras, a 30 fps; audio mantener o quitar. Sin clips: bloqueado | MP4 `_unido` |
| L | Subtítulos | Archivo SRT/VTT/ASS como pista seleccionable (no quemada); contenedor MKV (copia sin recodificar) o MP4 (H.264 + `mov_text`); idioma español/inglés/portugués/francés | MKV/MP4 `_subtitulado` |

## Grabar
- MediaRecorder sobre `getDisplayMedia` (pantalla, con audio si el
  navegador lo da) o `getUserMedia` (cámara y micrófono).
- Formato preferido `video/webm;codecs=vp8,opus`: FFmpeg.wasm no lee
  AV1, que Chrome elige por defecto.
- Dejar de compartir desde el aviso del navegador también detiene.
- Cancelar el selector de pantalla no muestra error; negar la cámara
  o no tener cámara sí.

## Errores explicados
El registro de FFmpeg se analiza para dar un motivo concreto:
- Códec AV1: el motor no lo lee.
- Falta la pista de audio: elegir «Quitar» en Audio.
- Memoria agotada: usar un video más corto o de menor resolución.
En otro caso se muestra el mensaje genérico de la operación.

## Atajos (fuera de campos de texto)
- Espacio: reproducir/pausar.
- ← / →: fotograma anterior/siguiente.
- I / O: entrada/salida del tramo en el cabezal (operaciones con tramo).
- R, C, G, F, A, V, S, T, U, L: elegir operación.

## Casos límite
- WebM de MediaRecorder con duración `Infinity`: se fuerza un salto al
  final para conocer la duración real.
- Tramo vacío o invertido: el botón se bloquea con el motivo.
- GIF con tramo de más de 30 s: bloqueado con el motivo.
- Fotograma antes de cargar el video: error.
- Video sin pista de audio al extraer audio: error explicativo.

## Criterios de aceptación
- Las diez operaciones generan un archivo descargable y su vista previa.
- Una grabación de pantalla o cámara se abre como video y se puede
  procesar con cualquier operación.
- Ninguna petición sube el video a un servidor.
- La interfaz se usa en móvil (columnas apiladas) y en escritorio.
- `tsc`, `eslint` y las pruebas de `app/video/lib` pasan.
