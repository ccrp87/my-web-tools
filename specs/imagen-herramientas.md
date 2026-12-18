# Spec: Herramientas de imagen

## Objetivo
Reunir en un portal varias herramientas de imagen que procesan todo en el
navegador (las imágenes no se suben a ningún servidor).

## Rutas
- /imagen → portal con catálogo de herramientas.
- /imagen/comprimir → comprimir imágenes en lote.
- /imagen/recortar → recortar, girar y voltear.
- /imagen/quitar-fondo → quitar fondo (ver specs/imagen.md).
- /imagen/redimensionar, /imagen/convertir, /imagen/marca-agua → lote.
- /imagen/meme, /imagen/pixelar, /imagen/ampliar → una imagen a la vez.
- /imagen/editar-svg → editor de SVG (fase 1).
- Con subdominio: imagen.<dominio>/<herramienta> se reescribe a /imagen/<herramienta>.

## Portal (/imagen)
1. Pestañas de categoría (Todas, Optimizar, Editar, Convertir, Crear, Seguridad) filtran el catálogo.
2. Cada herramienta es una tarjeta que enlaza a su ruta. Una herramienta con
   ruta `null` se muestra como "Próximamente" y no es clicable.
3. En el subdominio `imagen.<dominio>` los enlaces van sin el prefijo
   (`/comprimir`); en el dominio raíz, con él (`/imagen/comprimir`).
4. El catálogo se define en `app/imagen/herramientas.ts` (ruta `null` = no disponible).
5. Sección "Cómo funciona" en 3 pasos.

## Comprimir (/imagen/comprimir)
1. Zona de subida con arrastrar, clic o pegar (Ctrl+V); admite varias imágenes JPG, PNG y WEBP.
2. Ajustes: calidad 10–100 (por defecto 75) y formato de salida
   (Mantener, JPG, PNG, WEBP). La calidad se deshabilita si la salida es solo PNG.
3. "Comprimir N imágenes" procesa en secuencia; cada fila muestra estado,
   tamaño antes/después y % de ahorro.
4. Si el resultado no es menor y el formato no cambia, se conserva el
   original y se marca "Sin cambios".
5. Cambiar ajustes invalida los resultados previos.
6. Descarga individual o "Descargar ZIP" (fflate, sin compresión extra).
7. Nombre de salida: sufijo "_comprimida" y extensión del formato final.
8. Al recodificar se pierden los metadatos EXIF; JPG se pinta sobre fondo blanco.

## Recortar (/imagen/recortar)
1. Escenario con la imagen y un marco de recorte: arrastrar para mover,
   esquinas para redimensionar, flechas para mover (Shift = 10 px).
2. Proporciones: Libre, 1:1, 4:3, 3:2, 16:9, 9:16.
3. Campos de ancho y alto en px; se aplican al salir o con Enter.
4. Girar ±90° y voltear horizontal/vertical; reinician el marco.
5. Varias imágenes: tira de miniaturas para elegir la activa y casilla
   "Aplicar los cambios a las N imágenes" (activa por defecto), que traslada
   el recorte a las demás en posición relativa.
6. Descarga de la imagen actual o de todas en ZIP; conserva el formato
   original (calidad 0.92) con sufijo "_recortada".
7. Las coordenadas del recorte son píxeles de la imagen ya orientada (EXIF incluido).
8. También admite SVG, que se descarga como SVG vectorial: el original se
   envuelve en un SVG cuyo viewBox es el recorte, con el giro y el volteo como
   `transform`. Se trabaja con el lado mayor entre 1024 y 4096 px (los iconos
   se amplían y los enormes se reducen) y la salida vuelve a la escala del
   archivo original. La vista previa rasteriza el SVG mediante `<img>`.

## Herramientas en lote (comunes)
Redimensionar, Convertir y Marca de agua usan la plantilla
`components/lote/HerramientaLote.tsx`: subida múltiple, lista con estado por
imagen, panel de ajustes, botón "<Acción> N imágenes" y descarga individual o
en ZIP. Cambiar un ajuste descarta los resultados anteriores.

## Redimensionar (/imagen/redimensionar)
1. Modo Porcentaje (1–400 %, por defecto 50) o Píxeles (ancho y/o alto).
2. Con un solo lado, el otro sale por proporción. Con ambos y "Mantener
   proporción", la imagen cabe dentro de la caja; sin ella, se estira.
3. "No ampliar imágenes más pequeñas" activo por defecto.
4. Reducción en pasos de 1/2 con suavizado alto. Salida en el formato
   original (calidad 0.92), sufijo "_redimensionada".
5. También admite SVG, que sigue siendo vectorial: solo cambian `width` y
   `height` (se añade `viewBox` si faltaba). El tamaño original sale de
   width/height o del viewBox. Si sin "Mantener proporción" el destino cambia
   la proporción, se usa `preserveAspectRatio="none"` para estirarlo.

## Convertir formato (/imagen/convertir)
1. Entrada: JPG, PNG, WEBP, GIF (primer fotograma), BMP, AVIF y HEIC/HEIF.
   HEIC se detecta también por extensión y se decodifica con `heic2any`
   (carga diferida) si el navegador no puede.
2. Destino JPG, PNG o WEBP; calidad 10–100 solo para JPG y WEBP.
3. JPG rellena la transparencia de blanco (se avisa).
4. Solo cambia la extensión del nombre; la insignia indica "PNG → WEBP".

## Marca de agua (/imagen/marca-agua)
1. Tipo Texto (contenido, color, negrita) o Logo (imagen subida).
2. Tamaño 5–50 % del ancho, opacidad 10–100 %, rotación ±45°.
3. Posición en cuadrícula 3×3 o Mosaico (repetida en diagonal).
4. Vista previa en vivo de la primera imagen del lote.
5. Sin logo o sin texto, el botón queda bloqueado con el motivo.
6. Salida en el formato original (calidad 0.92), sufijo "_marca".

## Crear meme (/imagen/meme)
1. Una imagen; textos superior e inferior en mayúsculas, fuente Impact,
   relleno blanco y borde negro proporcional.
2. Ajuste de línea automático; la letra se reduce si no cabe en el 30 %
   del alto.
3. Vista previa y descarga usan el mismo dibujo. Descarga JPG 0.92,
   sufijo "_meme".

## Pixelar caras (/imagen/pixelar)
1. Una imagen. "Detectar caras" usa MediaPipe FaceDetector
   (blaze_face_short_range), cargado solo al pulsar; WASM desde jsDelivr y
   modelo desde storage.googleapis.com. La imagen no se envía a ningún sitio.
2. Las cajas detectadas se agrandan un 20 %. Una nueva detección sustituye
   las caras automáticas y conserva las zonas a mano.
3. Zonas a mano arrastrando; se mueven, se seleccionan y se borran
   (X o Supr). Flechas para mover (Shift = 10 px).
4. Efecto Pixelar o Difuminar con intensidad 1–100.
5. Descarga en el formato original (calidad 0.92), sufijo "_pixelada".

## Ampliar imagen (/imagen/ampliar)
1. Una imagen; factor ×2 (Xenova/swin2SR-classical-sr-x2-64) o ×4
   (Xenova/swin2SR-realworld-sr-x4-64-bsrgan-psnr) con @xenova/transformers
   en un Web Worker. El modelo (~21 MB) se descarga la primera vez.
2. Procesa por teselas de 160 px con solape de 12 px y muestra progreso.
3. Límite: lado mayor 1024 px (×2) o 512 px (×4); si se supera, ofrece
   "Reducir y ampliar".
4. Comparación antes/después, botón Cancelar. Descarga PNG con sufijo
   "_x2"/"_x4". Se pierde la transparencia (el modelo trabaja en RGB).

## Editar SVG (/imagen/editar-svg)
Fase 1 de un editor de SVG: operaciones sobre el archivo completo, sin
seleccionar elementos.
1. Entrada: un archivo `.svg`, código pegado o un ejemplo.
2. Vista previa sobre fondo de cuadros mediante `<img>` con URL `data:`, para
   que nunca se ejecuten scripts del SVG. Si contiene `<script>`, eventos
   `on*` o enlaces `javascript:`, se avisa.
3. Panel de código sincronizado: lo que se escribe se ve al momento; si el
   XML no es válido se muestra el error y se bloquean las demás acciones.
4. Colores: lista de colores de `fill`, `stroke`, `stop-color`, `flood-color`,
   `lighting-color` y `color` (atributos, `style` y `<style>`), agrupados
   (`#f00` = `rgb(255,0,0)`) y ordenados por usos. Elegir otro color lo cambia
   en todo el archivo y conserva la transparencia. Las referencias `url(#id)`
   y `href="#id"` no se tocan.
5. Tamaño: ancho y alto del SVG con proporción bloqueada por defecto; se
   añade `viewBox` si faltaba.
6. Limpiar: quita comentarios, `<metadata>`, elementos y atributos de editores
   (Inkscape, Illustrator, Sketch, Serif, Figma, RDF), `<script>`, eventos,
   enlaces `javascript:` y `<g>`/`<defs>` vacíos. Opcional: redondear la
   geometría a 1, 2 o 3 decimales y compactar. Informa del ahorro de peso.
   "Formatear código" sangra con dos espacios.
7. Deshacer y rehacer (hasta 100 pasos); teclear seguido o arrastrar el
   selector de color cuenta como un paso.
8. Descarga como SVG (`_editado.svg`) o como PNG, WEBP o JPG a 1×, 2× o 4×
   (lado mayor máximo 8192 px, calidad 0.92).

## Casos límite
- Archivos que no son JPG, PNG o WEBP → se ignoran con aviso.
- Nombres repetidos dentro del ZIP → se renombran "a (2).jpg".
- Error al leer o exportar una imagen → mensaje y el resto continúa.

## Criterios de aceptación
- [ ] El portal filtra por categoría y solo enlaza herramientas disponibles.
- [ ] Puedo comprimir varias imágenes y descargarlas en un ZIP.
- [ ] Veo el ahorro por imagen y total.
- [ ] Puedo recortar con proporción fija y aplicar el mismo recorte a varias imágenes.
- [ ] Girar y voltear se reflejan en la imagen descargada.
- [ ] Puedo redimensionar por porcentaje o por píxeles un lote.
- [ ] Puedo convertir un HEIC del iPhone a JPG.
- [ ] Puedo poner una marca de texto o logo en mosaico a varias imágenes.
- [ ] Puedo crear un meme y descargarlo.
- [ ] Puedo detectar y pixelar caras, y añadir zonas a mano.
- [ ] Puedo ampliar ×2 una imagen y compararla con la original.
