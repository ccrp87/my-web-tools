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
- /imagen/editar → editor de imágenes y vectores (antes /imagen/editar-svg).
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

## Editar imagen (/imagen/editar)
Antes «Editar SVG» en /imagen/editar-svg: la ruta antigua (también con
subdominio) redirige con 308 a la nueva y la sesión guardada y la última
carpeta de Drive se migran a las claves `imagen:editar:*`. Plan de
ampliación hacia una alternativa a Illustrator en specs/editar.md.

- Abre SVG o cualquier imagen (PNG, JPG, WEBP, GIF, BMP, AVIF, HEIC): la
  imagen se convierte en un documento SVG de su tamaño (reducida si pasa de
  2048 px) con ella dentro como `<image>`, y se nombra `<archivo>.svg`.
- Exportar › SVG con la casilla «SVG nativo» descarga `<nombre>_editado_nativo.svg`
  (también por mesa, selección o ZIP): sin atributos ni elementos `mwt:*`, sin
  el `<metadata>` de mesas, sin `data-alias` ni `data-bloqueado`, y cada `<use>`
  interno sustituido por un `<g>` con su transformación (`transform` del use y
  luego `translate(x y)`) y una copia de lo referenciado (un `<symbol>` con
  `viewBox` pasa a `<svg>` anidado); los `<symbol>` se quitan. Después se aplica
  la limpieza sin redondear ni compactar.
- Objetos editables (base para pinceles, texto en trayecto, ajustes…):
  `<g mwt:tipo="…" mwt:datos="{json}">` con los hijos ya expandidos; cada tipo
  se registra en `REGISTRO_OBJETOS` (`leer`, `expandir`). Un tipo no registrado
  o con datos inválidos se trata como grupo normal.
- Archivo › «Desconectar Google Drive (correo)» aparece si hay una cuenta
  conectada. Tras confirmar, retira el permiso en Google (revoke de Google
  Identity Services o POST a oauth2.googleapis.com/revoke), olvida el token y
  la cuenta guardada, y el documento queda solo en el navegador, sin vínculo
  con Drive. Si se desconecta desde otra herramienta, también se desvincula.
- Cada herramienta tiene su propio cursor (flecha negra, flecha blanca,
  pluma, lápiz, cruz con la figura, I de texto, cuentagotas) y la barra de
  estado muestra la herramienta activa con su atajo.

Editor de SVG en el navegador. El texto del SVG es la única fuente de verdad:
cada acción del lienzo o de los paneles lo reescribe y queda en el historial.
Ocupa toda la pantalla, sin migas ni encabezado, con disposición de app de
diseño: arriba una barra con volver al catálogo, el menú «Archivo», el nombre
editable, el estado del guardado, deshacer/rehacer y el selector de tema
compacto (el flotante global se oculta); a la izquierda la barra vertical de
herramientas y el panel de capas; en el centro el lienzo con barra de estado
(coordenadas, guías, rejilla y zoom); a la derecha el panel de propiedades con
pestañas «Diseño», «Documento» (tamaño, colores, limpiar, exportar) y
«Código». En pantallas estrechas los paneles se apilan y la página se
desplaza.
1. Entrada: al entrar sin documento se abre una ventana de inicio con lienzo
   en blanco (ancho × alto, 800 × 600 por defecto), abrir un `.svg` del equipo,
   abrir de Google Drive, pegar código o un ejemplo. «Archivo › Nuevo o
   abrir…» la vuelve a mostrar (cancelable) y avisa de que reemplaza el lienzo.
2. Lienzo: el SVG se dibuja en línea dentro de un shadow DOM (sus `<style>` no
   afectan a la página) sobre fondo de cuadros, con zoom (alejar, acercar,
   ajustar). Antes de dibujarlo se sanea: sin `<script>`, `<iframe>`, `<form>`,
   `<object>`, `<embed>`, `<link>`, `<base>`, eventos `on*`, enlaces
   `javascript:`, animaciones que cambien `href` ni `href` en `<a>`. Si el
   archivo los contiene se avisa; el archivo no se modifica hasta «Limpiar».
3. Código: pestaña sincronizada; si el XML no es válido se muestra el
   error y se bloquean las demás acciones.
4. Selección (herramienta Seleccionar, V): clic elige el elemento de primer
   nivel; doble clic entra en el grupo (o pasa a editar nodos); Ctrl/Cmd+clic
   elige el elemento más profundo. Mayús+clic (en el lienzo o en las capas)
   añade o quita de la selección; arrastrar en vacío dibuja un recuadro que
   elige lo que toca (Mayús: suma). Ctrl+A elige todo el nivel actual
   (sin bloqueados ni ocultos); Esc deselecciona. Los elementos bloqueados no
   se eligen en el lienzo.
5. Transformar: arrastrar mueve; las 8 manijas escalan desde la esquina o lado
   opuesto (Mayús: proporcional); la manija superior gira alrededor del centro
   (Mayús: de 15 en 15°). Con varios elementos se transforma su caja común.
   Las flechas mueven 1 unidad (Mayús: 10). El cambio se guarda en el atributo
   `transform` (`translate(...)` o `matrix(...)`). Campos X, Y, W, H y giro
   (Intro o al salir; candado para mantener proporción) y voltear en
   horizontal o vertical (Mayús+H, Mayús+V).
   - Ajuste magnético (activado por defecto, Alt lo anula al arrastrar):
     bordes y centros se pegan a los del dibujo y a los de otros elementos,
     con guías rosas. Rejilla opcional (paso automático o elegido) a la que
     también se ajusta. Al mover, Mayús bloquea el eje.
   - Alinear (izquierda, centro, derecha, arriba, medio, abajo) respecto a la
     selección o al lienzo (con un solo elemento, siempre al lienzo) y
     repartir en horizontal o vertical (3 o más).
   - Agrupar (Ctrl+G, elementos del mismo nivel) y desagrupar (Ctrl+Mayús+G):
     el `transform` del grupo pasa a los hijos.
   - Portapapeles: Ctrl+C/Ctrl+X copian el código SVG de la selección (con los
     `<defs>` que usa); Ctrl+V pega elementos o un SVG completo (de este u otro
     lienzo, o de otra app) con ids nuevos, desplazado en cada pegado.
   - Combinar formas (buscatrazos, con dos o más trazados, rectángulos,
     círculos, elipses, polígonos o polilíneas; no textos, imágenes, líneas
     ni grupos): unir, restar las de arriba a la de abajo, intersecar (lo
     común a todas) y excluir (quitar lo común). El resultado es un `<path>`
     que conserva las curvas, ocupa el lugar y toma el estilo y el id de la
     forma de arriba (al restar, de la de abajo); respeta los `transform` de
     las formas y de sus grupos. Si no queda nada se avisa y no se cambia.
     El cálculo usa paper.js, que solo se descarga la primera vez.
   - Recorte y máscara (dos o más elementos del mismo nivel): el de arriba
     hace de forma y los demás quedan en un `<g>` con `clip-path` o `mask`
     (definición `recorte-N` o `mascara-N` en el `<defs>` del final; la
     máscara en `userSpaceOnUse`). Para recortar, la forma debe ser una
     figura, trazado, texto o `<use>`; en la máscara lo claro deja ver y lo
     oscuro oculta. «Quitar recorte» devuelve la forma como último hijo del
     grupo (o encima del elemento, con su `transform`) y borra la definición
     si nadie más la usa.
6. Panel de selección: relleno y trazo como «Sin», «Plano» (color),
   «Lineal» o «Radial»; opacidad. Si el SVG usa `<style>` o la propiedad ya
   estaba en `style`, se escribe en `style`; si no, como atributo. Duplicar
   (Ctrl+D, sin repetir ids) y eliminar (Supr), también con varios.
   - Degradados: se crean en un `<defs>` al final del SVG (para no mover las
     rutas) con id libre (`degradado-N`), uno compartido por la selección;
     empiezan del color actual a blanco. Barra de paradas: clic añade una
     parada con el color interpolado, arrastrar la mueve; la elegida cambia
     de color y opacidad y se quita si quedan más de dos. El lineal tiene
     ángulo (la dirección cruza toda la caja). Cambiar entre lineal y radial
     conserva las paradas; las definiciones que dejan de usarse se borran.
   - Trazo: grosor, línea continua, guiones, puntos o guion-punto (el patrón
     escala con el grosor; uno ajeno se muestra como «personalizado»),
     extremos (plano, redondo, cuadrado) y esquinas (inglete, redonda,
     bisel). En `<line>`, `<polyline>` y `<path>`, flechas al inicio y al
     final como `<marker>` del editor (`data-flecha`) que siguen el color
     del trazo y se borran si nadie las usa.
   - Texto: contenido multilínea (cada línea es un `<tspan>` con `dy="1.2em"`),
     familia (genéricas, del sistema o Google Fonts), tamaño, negrita,
     cursiva y alineación (`text-anchor`). Las de Google se descargan (solo
     el subconjunto latino) y se incrustan como `@font-face` en
     `<style data-fuente>`, así el SVG se ve igual fuera del editor.
7. Capas: árbol de elementos (lo de arriba primero) para elegir, ocultar
   (`display="none"`), bloquear (`data-bloqueado`, que «Limpiar» quita) y
   subir o bajar en el orden de dibujo. Cada capa admite un alias (doble clic
   en el nombre o el lápiz): se guarda en `data-alias` (máx. 60 caracteres,
   «Limpiar» lo conserva), se muestra en lugar del id y vacío lo quita. Los
   grupos se pliegan y despliegan; las acciones salvo visibilidad aparecen al
   pasar por encima.
8. Dibujar: rectángulo (R), elipse (E), línea (L), polígono (Y) y estrella
   (S) arrastrando (Mayús: cuadrado, círculo, múltiplos de 45° o polígono y
   estrella derechos, con un vértice arriba); el número de lados (3–64) o
   de puntas se elige en la barra; texto (T) con un clic; pluma (P): clic añade
   un nodo recto, arrastrar crea una curva, clic en el primer nodo cierra,
   doble clic o Intro termina y Esc cancela; lápiz (N): dibujo a mano alzada
   que se simplifica y suaviza en curvas; si termina cerca de donde empezó se
   cierra con relleno, y la herramienta sigue activa para el siguiente trazo.
   Lo nuevo usa el relleno, trazo y
   grosor de la barra (las líneas solo trazo, el texto solo relleno), se añade
   al final del SVG y queda seleccionado.
9. Nodos (A) en `<path>`, `<line>`, `<polyline>` y `<polygon>`: arrastrar nodos
   y manijas de control; quitar nodo, añadir nodo en mitad del segmento,
   pasar el segmento a curva o a recta (solo en `<path>`). Rectángulos,
   círculos, elipses, líneas y polilíneas se pueden «Convertir en trazado».
   Los trazados se reescriben en coordenadas absolutas.
10. Colores: lista de colores de `fill`, `stroke`, `stop-color`, `flood-color`,
    `lighting-color` y `color` (atributos, `style` y `<style>`), agrupados
    (`#f00` = `rgb(255,0,0)`) y ordenados por usos. Elegir otro color lo cambia
    en todo el archivo y conserva la transparencia. Las referencias `url(#id)`
    y `href="#id"` no se tocan.
11. Tamaño: ancho y alto del SVG con proporción bloqueada por defecto; se
    añade `viewBox` si faltaba.
12. Limpiar: quita comentarios, `<metadata>` (salvo el de las mesas de trabajo), elementos y atributos de editores
    (Inkscape, Illustrator, Sketch, Serif, Figma, RDF, bloqueo del editor),
    `<script>`, eventos, enlaces `javascript:` y `<g>`/`<defs>` vacíos.
    Opcional: redondear la geometría a 1, 2 o 3 decimales y compactar. Informa
    del ahorro de peso. "Formatear código" sangra con dos espacios.
13. Deshacer y rehacer (Ctrl+Z, Ctrl+Y o Ctrl+Mayús+Z; hasta 100 pasos). Cada
    arrastre es un paso; teclear seguido, mover con flechas o arrastrar un
    selector de color cuenta como uno solo.
14. Descarga como SVG (`_editado.svg`) o como PNG, WEBP o JPG a 1×, 2× o 4×
    (lado mayor máximo 8192 px, calidad 0.92). Con mesas de trabajo o con
    algo seleccionado, «Área» elige todo el dibujo, solo lo seleccionado
    (`_seleccion.<ext>`: recortado a su caja más lo que sobresale el trazo,
    sin el resto de elementos gráficos), una mesa (`_<nombre-mesa>.<ext>`) o
    todas las mesas en un ZIP (`_mesas.zip`, un archivo por mesa).
15. Guardado en el navegador: nombre y código se guardan solos en
    `localStorage` (y al salir de la página), así que recargar (F5) restaura
    el documento; el historial de deshacer no se conserva. Ctrl+S guarda al
    momento. Si el navegador no deja guardar se avisa en la barra.
16. Google Drive (scope `drive.file`, como la pizarra): «Guardar en Google
    Drive…» pide la carpeta (última usada, una existente o una nueva) y crea
    `<nombre>.svg`; desde entonces cada cambio (y renombrar) se sube solo al
    mismo archivo, con estado «pendiente / subiendo / al día / error». El
    permiso de Google se guarda en la pestaña (`sessionStorage`) hasta que
    caduca (~1 h), así que recargar (F5) no lo pierde. Al caducar aparece
    «Drive: reconectar» y el siguiente clic o tecla en la página lo renueva
    (Google exige un gesto del usuario para abrir su ventana). «Abrir de
    Google Drive…» elige un SVG con el selector de Google y queda vinculado.
    Si el archivo se borró en Drive, el documento sigue solo en el navegador.
17. «Cerrar lienzo» borra la copia del navegador (el archivo de Drive no se
    toca) y vuelve a la ventana de inicio; si no está al día en Drive pide
    confirmación.
18. Cuentagotas (I): con elementos seleccionados, clic en otro copia su
    relleno (también degradado), trazo, grosor, patrón, extremos, esquinas y
    opacidad; si el origen es un texto, también la letra (solo a textos).
    Los valores por defecto no se escriben. Sin selección avisa.
19. Imágenes: «Insertar imagen» en la barra o pegar un archivo (Ctrl+V) añade
    PNG, JPG, WebP o GIF como `<image>` con URL de datos, centrada y sin
    pasar del 80 % del dibujo; las de más de 2048 px se reducen.
20. Vectorizar imagen (calco): con una sola imagen elegida, «Vectorizar»
    (2, 4, 8, 16 o 32 colores) la sustituye por un grupo de trazados, uno por
    color, en el mismo sitio (respeta `transform` y `preserveAspectRatio`).
    Usa imagetracerjs (se carga al usarlo) sobre la imagen reducida a 800 px
    como mucho; lo transparente se descarta. Las imágenes enlazadas desde
    otro sitio sin CORS no se pueden leer: se avisa.
21. Mesas de trabajo (pestaña Documento): zonas con nombre del dibujo, en
    unidades del viewBox. «Todo el dibujo» crea una del tamaño del viewBox;
    «De la selección» una que envuelve lo seleccionado. Nombre, X, Y, ancho
    y alto se editan (se aplica al salir del campo o con Intro) y cada mesa
    se puede eliminar; todo entra en deshacer. Se guardan dentro del SVG en
    un `<metadata>` al final con elementos del espacio
    `urn:my-web-tools:mesas-de-trabajo`. En el lienzo se ven como recuadros
    discontinuos con su nombre. Al exportar una mesa se recorta el viewBox a
    la mesa, el tamaño en píxeles sigue la escala del dibujo y el
    `<metadata>` de las mesas no se incluye.
22. Efectos (sección «Efectos» con algo seleccionado): modo de fusión
    (`mix-blend-mode`, siempre en `style` porque no es atributo SVG),
    desenfoque (0–20) y sombra paralela (X, Y, difuminado, color y
    opacidad). Desenfoque y sombra van en un `<filter id="efecto-N">` propio
    en `<defs>` (`feGaussianBlur` y `feDropShadow`, región del 200 % para no
    cortar). Si el filtro solo lo usa ese elemento se reescribe; si es
    compartido se crea otro; «Quitar efectos» borra la referencia y el filtro
    huérfano. Un filtro del archivo con otras primitivas se avisa y se
    reemplaza al cambiar.
23. Menú contextual (clic derecho en el lienzo): si lo de debajo no estaba
    elegido pasa a serlo. Con selección: cortar, copiar, pegar, duplicar,
    agrupar, desagrupar, traer al frente, subir, bajar, enviar al fondo,
    voltear horizontal y vertical, seleccionar todo y eliminar; sin
    selección: pegar y seleccionar todo. Cortar, copiar y pegar usan el
    portapapeles del navegador; si no lo permite se avisa y se sugiere el
    atajo. Se cierra con Escape, al pulsar fuera, al desplazar o al elegir.
24. Repetir alrededor de un punto (sección con algo seleccionado, fuera de
    la herramienta de nodos): «Girar» crea N copias (1–360), cada una girada
    el ángulo indicado respecto a la anterior; el botón «360°» reparte las
    copias más el original en una vuelta. «Reflejar» crea una copia volteada
    en un eje vertical u horizontal que pasa por el punto. El punto puede
    ser el centro de la selección, el centro del dibujo o unas coordenadas
    X/Y del dibujo. Las copias van justo encima de su original, sin `id`
    (ni en sus hijos) para no repetirlos, quedan elegidas y entran en
    deshacer.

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
- [ ] Puedo elegir, mover, escalar y girar un elemento de un SVG, y deshacerlo.
- [ ] Puedo dibujar formas, texto y trazados con la pluma, y editar sus nodos.
- [ ] Al recargar el editor de SVG sigo con el mismo dibujo y nombre.
- [ ] Puedo guardar el SVG en Google Drive, abrirlo desde allí y sus cambios se suben solos.
