# Spec: Editor de video

## Objetivo
Herramienta única para editar los propios videos en el navegador. Las
herramientas (recortar, velocidad, girar y voltear, audio, subtítulos y
unir clips) suman cambios a una sola edición. La vista previa muestra
esos cambios en vivo, y un único botón «Exportar» genera el archivo final
en un solo paso de FFmpeg. El formato y la calidad se eligen al final:
video, GIF, audio o imagen. También se puede grabar la pantalla o la
cámara. El archivo nunca sale del equipo.

## Ruta
/video (en el subdominio `video.` se sirve en `/`). Sin subrutas.

## Interfaz (misma distribución que /imagen/editar-svg)
- Pantalla completa (`data-app-diseno`, `lg:h-dvh`).
- Barra superior: volver a la portada (se oculta en el subdominio de
  video), menú «Archivo» (Abrir video…, Grabar pantalla…, Grabar
  cámara…, Descargar resultado, Abrir proyecto…, Abrir proyecto de
  Google Drive…, Guardar proyecto en Google Drive…, Descargar proyecto
  (.vproy)…, Cerrar video), nombre del archivo,
  detalle «ancho × alto · duración · tamaño» y selector de tema compacto.
- Barra vertical de herramientas a la izquierda (horizontal en móvil).
  La herramienta activa va en índigo. Un punto marca las herramientas
  cuyo cambio está activo.
- Centro sobre `lienzo-fondo`:
  - Sin video: zona para arrastrar, elegir o pegar (Ctrl+V) un video
    (MP4, MOV, WEBM, AVI o MKV), y botones «Pantalla» y «Cámara» para
    grabar uno.
  - Grabando: vista en vivo (la cámara en espejo), punto rojo, tiempo
    transcurrido y botón «Detener». Al detener, la grabación se abre
    como video `grabacion_AAAA-MM-DD_HH-MM-SS.webm`.
  - Con video: vista previa sin controles nativos (clic = play/pausa)
    con la edición en vivo:
    - giro y volteo (CSS; a 90°/270° se encoge para caber);
    - velocidad (`playbackRate`);
    - audio quitado (silencio) y volumen (como máximo 100 % en la vista previa);
    - subtítulos superpuestos.
  - Barra de transporte: fotograma anterior/siguiente, play/pausa,
    «tiempo / duración», «Entrada (I)», «Salida (O)» y el tramo marcado.
  - Línea de tiempo: el cabezal (línea y rombo rojos) se arrastra o
    salta con clic. Dos asas marcan entrada y salida. El tramo que se
    conserva se resalta en amarillo y lo de fuera se atenúa. Las asas
    se mueven con ← y → (0,5 s). La zona amarilla se arrastra para
    mover el tramo entero sin cambiar su duración (sin salirse del
    video; el cabezal va a la nueva entrada). Con foco, ← y → la mueven
    0,5 s. Un clic sin arrastrar mueve el cabezal.
  - Con un tramo marcado, reproducir empieza en la entrada si el
    cabezal está fuera y se detiene exactamente en la salida.
- Panel derecho:
  - nombre y tecla de la herramienta, seguidos de avisos y errores;
  - «Ajustes» de la herramienta activa;
  - «Cambios»: botones «Deshacer» y «Rehacer», lista de los cambios
    acumulados, cada uno con ✕ para quitarlo, y la duración final. Sin cambios muestra «se exportará
    el video tal cual»;
  - «Exportar»: tipo y opciones de salida, nota, progreso de descarga
    de FFmpeg y de la exportación, motivo de bloqueo, botón «Exportar
    <FORMATO>», vista previa del resultado, tamaños «original →
    resultado» y botón de descarga.

## Herramientas (cada una suma un cambio)
| Tecla | Herramienta | Ajustes | Cambio |
|---|---|---|---|
| R | Recortar | Campos «Inicio» y «Fin» (`m:ss.d` o segundos; Enter o salir aplica, Escape descarta), botón «Cabezal» en cada uno, «Volver al video entero». «Quitar partes del medio»: «Eliminar selección» (o Supr) quita el tramo marcado y vuelve al video entero; lista de partes eliminadas (clic en el tiempo lleva el cabezal; ✕ la recupera) | Tramo (si no cubre todo el video) / Partes eliminadas |
| S | Velocidad | 0,25× a 4× incluido 1×; muestra la duración final. El audio usa atempo, sin cambiar el tono | Velocidad |
| T | Girar y voltear | Giro 0/90/180/270° horario; volteo horizontal y vertical (después del giro) | Giro |
| A | Audio | Mantener o quitar; volumen 25/50/100/150/200 % | Sin audio / Volumen |
| L | Subtítulos | Archivo SRT o VTT (se rechaza otro tipo o uno sin tiempos válidos); idioma español/inglés/portugués/francés | Subtítulos |
| U | Unir clips | Lista de clips insertados: añadir, subir, bajar, quitar, con su duración. Cada clip entra en un segundo del principal («Entra: en m:ss.d», botones «Cabezal» y «Al final») o al final. Al añadirlos entran en el cabezal si no está en 0. Cada clip se encaja al tamaño del principal con bandas negras, a 30 fps, y recibe la misma velocidad, giro y audio | Clips |
| M | Pistas de audio | Lista de pistas (MP3, WAV, M4A, AAC, OGG, OPUS, FLAC…): añadir, subir, bajar, quitar, con su duración. Cada pista empieza en un segundo del video abierto («Empieza: en m:ss.d», botón «Cabezal»; al añadirlas, en el cabezal). Forma de onda del archivo entero con la parte que suena resaltada: se arrastran sus bordes (o ← y → con foco) o se marca otra parte arrastrando sobre la onda (mínimo 0,2 s); arrastrar dentro de la parte resaltada la mueve sin cambiar su largo; un clic sobre la onda escucha desde ese punto; «▶ Escuchar» reproduce solo esa parte y «Todo» vuelve al archivo entero. Volumen 25/50/100/150/200 %. «Bajar el original mientras suena» (activo por defecto) deja el audio original al 30 % mientras suena | Pistas de audio |
| E | Velocidad y volumen por tramo | «Nuevo tramo»: velocidad 0,25×–4× y volumen Silencio/50/100/150/200 %; «Aplicar a la selección» lo crea sobre el tramo marcado con I y O (desactivado sin selección o si ambos valores son 1) y vuelve al video entero. Lista de tramos: clic en el tiempo lleva el cabezal, cada uno con sus controles editables y ✕ para quitarlo. Se multiplica por la velocidad y el volumen generales; si dos tramos se pisan manda el último de la lista | Efectos por tramo |
| C | Capas | Botones «Texto», «Imagen…» y «Video…»: la capa nueva cubre la selección (I/O, y vuelve al video entero) o 3 s desde el cabezal. Lista de capas: clic la elige y lleva el cabezal a su inicio; ↑/↓ cambian el orden (las de abajo quedan encima); ✕ (o Supr con la capa elegida) la quita. Capa elegida: texto (varias líneas), tamaño S/M/L/XL, color (6 muestras o selector) y «Fondo» (recuadro oscuro; sin él, sombra); imagen o video: ancho 20/35/50/75/100 % del fotograma con su proporción. «Desde» y «Hasta» con botón «Cabezal». El video de una capa va sin sonido. «Anotaciones»: 20 emoticonos (se añaden como texto sin fondo) y herramientas de dibujo flecha, línea, rectángulo, elipse y trazo a mano, con color, grosor Fino/Medio/Grueso y «Relleno» (rectángulo y elipse); con una activa, arrastrar sobre la vista previa crea una capa por forma o trazo; pulsarla otra vez o Escape deja de dibujar. Una anotación elegida cambia color, grosor y relleno | Capas superpuestas y anotaciones |

Al cambiar de herramienta no se pierde nada. Cualquier cambio de la
edición, del tramo o de las opciones de exportación descarta el
resultado anterior.

## Línea de tiempo
- Partes eliminadas: franjas rojas rayadas. Se arrastran enteras (o ← y
  → con foco), se estiran por sus bordes y ✕ (o Supr con foco) las
  recupera. La vista previa las salta al reproducir.
- «Borrar zona» (botón de la barra de reproducción) o Mayús+arrastrar:
  arrastrar sobre la pista marca una zona nueva para borrar (mínimo
  0,1 s). Un clic sin arrastrar mueve el cabezal.
- Clips insertados: marca fucsia con su número en el punto de entrada;
  se arrastra (o ← y → con foco). Los de «al final» tienen marca
  discontinua al final del video: arrastrarla les da punto de entrada.
- Pistas de audio: un carril por pista bajo la línea de tiempo, con una
  barra verde desde donde empieza hasta donde acaba de sonar (en tiempo
  del video abierto: salta las partes eliminadas y se detiene durante
  los clips) y la forma de onda de la parte elegida. La barra se
  arrastra (o ← y → con foco) para mover el inicio; sus bordes recortan
  el principio (la pista empieza más tarde) y el final del audio. Los
  bordes se convierten a tiempo del resultado: lo que cae en partes
  eliminadas no suena y los clips sí cuentan. Un clic mueve el cabezal.
  Borde discontinuo mientras no se conoce la duración.
- Efectos por tramo: franja azul fina arriba de la pista con su efecto
  («2× · silencio»); no se arrastra.
- Capas superpuestas: un carril violeta por capa desde donde aparece
  hasta donde desaparece (en tiempo del video abierto). La barra se
  arrastra (o ← y → con foco) para moverla entera y sus bordes cambian
  cada extremo (mínimo 0,1 s). Un clic la elige y mueve el cabezal.
- Las capas visibles se dibujan sobre la vista previa en la misma
  posición y tamaño relativos que al exportar (fracciones del fotograma
  ya girado). Arrastrar una capa la mueve; la esquina inferior derecha
  de la elegida cambia su tamaño. Elegirla aquí o en su carril abre la
  herramienta C. El video de una capa sigue al principal (resincroniza
  si se desfasa más de 0,3 s) y se oculta al terminar.
- Las formas y trazos se dibujan en un lienzo con la misma función que
  genera el PNG exportado. El asa de una flecha o línea está en su punta
  (cambia el extremo); la de un rectángulo o elipse, en la esquina. Un
  trazo a mano solo se mueve. Con una herramienta de dibujo activa, la
  vista previa entera es la zona de dibujo (cursor en cruz) y muestra el
  borrador mientras se arrastra; un clic sin arrastrar no crea nada.
- La vista previa no reproduce los clips: solo el video abierto. Las
  pistas suenan sincronizadas (resincroniza si se desfasan más de 0,3 s)
  y bajan el video mientras suenan si atenúan el original. En un efecto
  por tramo la vista previa usa su velocidad (`playbackRate`) y su volumen.

## Menú contextual (clic derecho)
- En la vista previa, la línea de tiempo y los carriles de pistas y capas, el
  clic derecho abre un menú (el mismo componente que Editar imagen,
  `app/imagen/components/MenuContextual.tsx`). En la línea de tiempo y los
  carriles actúa sobre el segundo bajo el cursor («aquí») y lleva el cabezal
  ahí; en la vista previa, sobre el cabezal. En campos de texto queda el menú
  del navegador. Exportando solo se deja reproducir o pausar.
- Según lo que hay debajo (atributo `data-menu-video`):
  - Parte borrada: «Recuperar esta parte».
  - Tramo con velocidad o volumen (franja azul): «Quitar la velocidad y el
    volumen de este tramo».
  - Clip: «Ajustar los clips…» (abre Unir clips) y «Quitar este clip».
  - Pista de audio: «Ajustar la pista…» y «Quitar esta pista».
  - Capa (en la vista previa o su carril): «Editar la capa…» y «Quitar esta capa».
- Siempre: «Marcar la entrada/salida aquí» (I/O), «Insertar un clip aquí…» e
  «Insertar una pista de audio aquí…» (selector de archivos; lo insertado
  entra en ese segundo y se abre su panel) y «Reproducir/Pausar».
- Con selección: «Velocidad y volumen de la selección…» (abre la herramienta
  E), «Quitar la selección» y «Borrar la selección» (Supr).
- Todo pasa por el historial (Ctrl+Z).

## Exportar (un solo comando de FFmpeg)
El orden es: tramo (`-ss`/`-t` de entrada), luego el principal se parte
en piezas (sin las partes eliminadas, cortado en los puntos de
inserción) intercaladas con los clips y unidas con `concat`, velocidad,
giro y volteo, y por último la codificación. Sin clips, el principal no
se reescala. Los subtítulos se mueven con las piezas: los de partes
eliminadas desaparecen y un clip parte en dos el que cruza su entrada.

Efectos por tramo: las piezas del principal se parten en sus bordes y
cada pieza con velocidad propia lleva `setpts=(PTS-STARTPTS)/v` y una
cadena `atempo`. El volumen se aplica sobre `[0:a]` antes de cortar, con
`volume=x:enable=between(t,a,b)` en tiempo relativo al tramo. Con efectos
no se usa el corte rápido ni la copia directa del audio.

Pistas de audio: su inicio se pasa al tiempo del resultado (tras quitar
partes, insertar clips y aplicar la velocidad); si cae en una parte
eliminada, empiezan donde sigue el video. Cada una se recorta a la parte
elegida (`atrim`), se remuestrea a 44,1 kHz estéreo, con su volumen y un `adelay`, y se mezcla con `amix`
(`duration=first`, `normalize=0`) sobre el audio original ya procesado,
que baja al 30 % (`volume=…:enable=between(t,…)`) mientras suena una
pista que lo atenúa. Sin audio original (o quitado), la base es un
silencio (`anullsrc`) con la duración del resultado. Las pistas no
cambian de velocidad y se cortan al terminar el video. Orden de
entradas: principal, clips, pistas, capas, SRT. El GIF ignora las pistas.

Capas superpuestas: el texto y las imágenes se dibujan antes en un
lienzo del navegador como PNG del tamaño final (así FFmpeg no necesita
fuentes ni decodificar SVG o WebP); los videos se usan tal cual, sin
audio. Su intervalo se pasa al tiempo del resultado y se superponen con
`overlay=x:y:enable=between(t,a,b)` después de la velocidad y el giro y
antes de escalar y del formato final (o de la paleta del GIF). Los videos
llevan `setpts=PTS-STARTPTS+a/TB` y su escala, con `eof_action=pass`
para desaparecer al acabar. La exportación «Audio» las ignora y la
«Imagen» del fotograma no las incluye.

Anotaciones: cada forma o trazo se dibuja como PNG transparente del
tamaño de su caja (con el grosor y la punta de la flecha) en píxeles del
fotograma final, y se superpone igual que una imagen en esa posición.

| Tipo | Opciones | Salida |
|---|---|---|
| Video | Formato MP4/WEBM/MOV/MKV/AVI; calidad Alta/Media/Ligera; resolución máxima original/1080/720/480 (nunca amplía) | `_editado.<ext>`. H.264+AAC (MP4/MOV/MKV), VP8+Vorbis (WEBM), MPEG-4+MP3 (AVI). Subtítulos como pista seleccionable (mov_text, webvtt o srt), ajustados al tramo y la velocidad; AVI los omite con aviso |
| Corte rápido | Interruptor que solo aparece si el único cambio es el tramo: `-c copy`, corta en fotogramas clave | Extensión original |
| GIF | 10/15/24 fps; ancho 320/480/640/original; paleta optimizada; máx. 30 s de duración final | `_editado.gif` en bucle, sin audio ni subtítulos |
| Audio | MP3/WAV/M4A/OGG; bitrate 128–320 kbps salvo WAV. Bloqueado si se quitó el audio y no hay pistas | `_audio.<ext>` |
| Imagen | PNG o JPG del fotograma del cabezal con giro y volteo, sin FFmpeg | `_fotograma_12.3s.png` |

## Base común
- FFmpeg.wasm (@ffmpeg/ffmpeg, núcleo monohilo: no requiere COOP/COEP)
  se carga una sola vez y se precarga al abrir un video.
- Mientras exporta se bloquean los ajustes, la barra de herramientas y
  el menú «Archivo».
- Videos de más de 200 MB muestran un aviso de memoria.
- Archivo no admitido: error «Formato no admitido…».

## Proyecto guardado
- El video abierto, sus clips, las pistas de audio, las capas, la edición, el tramo y la herramienta
  activa se guardan en IndexedDB del navegador (base `editor-video`).
  Al recargar la página se recuperan solos.
- El video, los clips y las pistas solo se escriben cuando cambian; el resto, 0,4 s
  después del último ajuste.
- «Cerrar video» borra el proyecto guardado. Abrir otro video lo reemplaza.
- Si no se puede guardar (sin espacio o bloqueado), un aviso dice que
  recargar perderá el trabajo.
- El historial de deshacer y las opciones de exportación no se guardan.

## Proyecto en archivo (.vproy) y Google Drive
- «Guardar proyecto en Google Drive…» y «Descargar proyecto (.vproy)…»
  preguntan qué guardar: «Solo los ajustes» (archivo ligero) o «Ajustes,
  video y archivos» (con su tamaño). En Drive, la primera vez se elige la
  carpeta (la última se recuerda por cuenta); después se sobrescribe el
  mismo archivo salvo que se marque «Guardar como archivo nuevo». Abrir
  un proyecto de Drive lo vincula igual.
- Formato: ZIP hecho con fflate con extensión `.vproy` y tipo
  `application/vnd.mywebtools.vproy+zip`. Primer archivo `mimetype` (sin
  comprimir), luego `proyecto.json` (deflate; lleva `formato: 1`, la
  edición, el tramo, la herramienta y la lista de archivos) y, si se
  incluyen, `medios/<ref>-<nombre>` sin recomprimir. Cada archivo usado
  (video, clips, pistas, imágenes y videos de capas) aparece una vez,
  con su nombre, tipo, tamaño y huella: tamaño + SHA-256 de tres trozos de
  1 MB (inicio, mitad y final; el archivo entero si mide 3 MB o menos).
- Un proyecto de una versión del formato más nueva se rechaza con aviso.
- Al abrir uno sin archivos, el diálogo «Busca los archivos del proyecto»
  lista cada uno como Encontrado, «No coincide» (mismo nombre, otra
  huella: se usa igual, con aviso) o Falta. Los que ya están abiertos en
  el editor cuentan como encontrados. Se buscan con «Elegir archivos…»
  o en una carpeta (con subcarpetas); se empareja primero por huella
  (aunque cambie el nombre) y si no por nombre. Sin el video principal no
  se puede abrir; sin otros, «Abrir sin N archivos» quita lo que los usa.
- En Chrome y Edge (File System Access API) los archivos elegidos con el
  selector del sistema, incluido «Abrir video…», se recuerdan por huella
  en IndexedDB (`editor-video-archivos`); al abrir el proyecto, «Cargar
  los de este equipo» pide permiso de lectura con un clic. Sin esa API se
  usa `<input type="file">` (y `webkitdirectory` para la carpeta).
- La subida a Drive usa la subida reanudable (sirve para paquetes de
  cientos de MB). El navegador nunca da rutas reales de los archivos.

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
En otro caso se muestra «No se pudo exportar el video…».

## Atajos (fuera de campos de texto)
- Espacio: reproducir/pausar.
- ← / →: fotograma anterior/siguiente.
- I / O: entrada/salida del tramo en el cabezal.
- Supr o Retroceso: eliminar el tramo marcado.
- R, S, T, A, L, U, M, E: elegir herramienta.
- Ctrl+Z: deshacer. Ctrl+Y o Ctrl+Mayús+Z: rehacer (no mientras exporta).

## Historial
- Guarda la edición y el tramo antes de cada cambio del usuario (no
  las duraciones de clips que se calculan solas).
- Cambios seguidos del mismo tipo en menos de 0,8 s (arrastrar) son un
  solo paso. Máximo 100 pasos. Abrir otro video empieza de cero.

## Casos límite
- WebM de MediaRecorder con duración `Infinity`: se fuerza un salto al
  final para conocer la duración real.
- Tramo vacío o invertido: exportar se bloquea con el motivo.
- Todo el tramo eliminado: bloqueado con «No queda nada que exportar…».
- Partes eliminadas que se solapan: cuentan como una sola.
- Clip que entra dentro de una parte eliminada: entra justo después de ella.
- Clip o pista guardados sin duración conocida: se vuelven a medir al recargar.
- Pista que empieza dentro de una parte eliminada: empieza donde sigue el video.
- Pista más larga que el video: se corta al final del resultado.
- GIF de más de 30 s de duración final: bloqueado con el motivo.
- Imagen antes de cargar el video: error.
- Video sin pista de audio al exportar audio: error explicativo.

## Criterios de aceptación
- Una edición combinada (p. ej. tramo + 2× + 90° + subtítulos) se
  exporta en un paso y coincide con la vista previa.
- Cada tipo de salida genera un archivo descargable y su vista previa.
- Una grabación de pantalla o cámara se abre como video y se puede editar.
- Ninguna petición sube el video a un servidor.
- La interfaz se usa en móvil (columnas apiladas) y en escritorio.
- `tsc`, `eslint` y las pruebas de `app/video/lib` pasan.
