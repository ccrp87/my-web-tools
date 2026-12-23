# Spec (plan): Editar imagen — alternativa a Illustrator

Estado: **plan aprobado**; se construye por fases.
El editor actual está descrito en `specs/imagen-herramientas.md`, sección
«Editar SVG» (funciones 1–24). Este plan lo amplía; no lo reemplaza.

## Objetivo
Convertir el editor SVG en un editor de ilustración y de imagen completo, una
alternativa a Illustrator en el navegador: funciones que SVG no tiene
(pinceles, ancho variable, texto avanzado, símbolos, ajustes de imagen…) y
edición de cualquier imagen (PNG, JPG, WEBP, GIF, HEIC), no solo SVG. Todo
sigue ocurriendo en el navegador, sin subir archivos a ningún servidor.

## Decisiones tomadas
1. **Modelo de documento: SVG + metadatos.** El documento sigue siendo un SVG
   válido que se ve igual en cualquier visor. Lo que SVG no sabe expresar se
   guarda como datos editables junto a su resultado ya dibujado en SVG.
2. **Exportar SVG nativo:** además del SVG editable, se puede descargar un SVG
   «nativo» sin ningún metadato del editor.
3. **Ruta nueva:** `/imagen/editar`, con el nombre «Editar imagen». Abre
   imágenes de cualquier formato además de SVG.
4. **Plan primero:** este documento se revisa antes de escribir código; luego
   se construye por fases y se publica función a función, como hasta ahora.

## Arquitectura

### Objetos editables (SVG + metadatos)
- Espacio de nombres propio: `xmlns:mwt="urn:my-web-tools:editar"`.
- Un objeto no nativo (pincel, texto en trayecto, fusión, símbolo con
  ajustes, ajuste de imagen…) es un `<g mwt:tipo="…" mwt:datos="{json}">`.
  Sus hijos son el **resultado expandido**: trazados, `<image>`, filtros…
  Eso es lo que ve cualquier visor.
- El editor lee `mwt:datos`, muestra los controles del objeto y, al cambiar
  algo, vuelve a generar los hijos. Si alguien edita los hijos a mano desde
  la pestaña Código, el objeto pasa a ser un grupo normal (se avisa).
- Cada tipo de objeto es un módulo con la misma interfaz
  (`leer(datos) → opciones`, `expandir(opciones) → Element[]`,
  `Panel`), registrado en una lista. Añadir un tipo nuevo no toca el núcleo
  (abierto/cerrado).
- Datos grandes (mapas de bits pintados, fuentes) van en `<defs>` o en
  `<metadata>` y se referencian por id, no se repiten.

### Exportar
- **SVG editable** (`.svg`): el documento tal cual, con metadatos. Se reabre
  en el editor con todo editable.
- **SVG nativo** (`_nativo.svg`): mismo dibujo sin `mwt:*`, sin el
  `<metadata>` de mesas, sin `data-alias`, `data-bloqueado` ni otros datos del
  editor, y con cada `<use>` sustituido por una copia del símbolo.
  Reutiliza la limpieza de la función 12.
- PNG, WEBP y JPG como hoy; se añade **PDF** (vectorial, una página por mesa
  de trabajo) en la fase 6.

### Imágenes de mapa de bits
- Abrir una imagen que no es SVG crea un documento del tamaño de la imagen
  con ella como primera capa (`<image>` con URL de datos, como la función 19).
  HEIC se convierte con `heic2any`, que ya está en el proyecto.
- Los ajustes de imagen son **no destructivos**: un objeto `mwt:tipo="ajuste"`
  con un filtro SVG (`feColorMatrix`, `feComponentTransfer`…) generado a
  partir de los valores. Se pueden cambiar o quitar en cualquier momento.
- Las herramientas que pintan píxeles (pincel de píxeles, borrador, tampón)
  trabajan sobre un `<canvas>` y guardan el resultado como un nuevo `<image>`
  que entra en deshacer.

### Ruta y migración
- Mover `app/imagen/editar-svg/` a `app/imagen/editar/`.
- Redirección permanente `/imagen/editar-svg` → `/imagen/editar` en
  `RUTAS_RENOMBRADAS` de `next.config.ts`, para no romper enlaces.
- Migrar las claves de `localStorage`/`sessionStorage`
  (`imagen:editar-svg:sesion`, `imagen:editar-svg:drive-carpeta`) a
  `imagen:editar:*` la primera vez, para no perder la sesión guardada.
- Actualizar `app/imagen/herramientas.ts`, el título de la página, los
  prefijos de los mensajes de consola y la sección de la spec.
- Revisar la guía de Next.js en `node_modules/next/dist/docs/` (versión
  16.3.2) antes de tocar rutas o redirecciones.

## Fases

Cada fase se publica por funciones sueltas, cada una con tests, prueba en el
navegador, su punto en la spec y subida de la versión de `imagen`.

### Fase 0 — Base (hecha)
1. Renombrar la ruta y migrar las claves (ver arriba).
2. **Cursor según la herramienta.** Hoy Seleccionar y Nodos usan el mismo
   cursor de flecha y todas las de dibujo usan la misma cruz, así que no se
   sabe qué herramienta está activa. Cada herramienta tendrá su propio cursor
   SVG con el icono de la barra (flecha negra, flecha blanca, pluma, lápiz,
   rectángulo, elipse, texto, cuentagotas…). La barra de estado mostrará el
   nombre de la herramienta activa y su atajo.
3. Registro de objetos editables y lectura y escritura de `mwt:*`
   (`app/imagen/lib/svgObjetos.ts`; aún sin tipos registrados: el primero
   llega en la fase 1).
4. Exportar SVG nativo (`app/imagen/lib/svgNativo.ts`, casilla «SVG nativo»
   en Exportar, archivo `_nativo.svg`).

### Fase 1 — Documento y flujo
1. Mover el lienzo con espacio + arrastrar, herramienta Mano (H) y
   herramienta Zoom (Z), y zoom con Ctrl+rueda hacia el cursor.
2. Reglas en los bordes y guías que se arrastran desde ellas, con ajuste
   magnético a las guías.
3. Símbolos: convertir la selección en `<symbol>` y colocar instancias con
   `<use>`; al editar el símbolo cambian todas sus copias. Panel de
   símbolos.
4. Muestras globales: colores con nombre del documento; cambiar una muestra
   cambia todo lo que la usa.
5. Estilos gráficos: guardar relleno, trazo, efectos y opacidad de un
   elemento y aplicarlos a otros con un clic.
6. Seleccionar lo mismo: mismo relleno, trazo, grosor u opacidad.
7. Rotar y escalar con un punto de referencia elegido, sesgar, y repetir la
   última transformación.

### Fase 2 — Trazados y formas
1. Esquinas redondeadas: radio de `<rect>` (`rx`/`ry`) y radio por esquina en
   trazados (con manijas en el lienzo).
2. Desplazar trazado (offset, con tipo de esquina).
3. Contornear trazo: pasar el trazo a una forma rellena.
4. Tijeras (cortar un trazado en un punto) y cuchilla (cortar formas con una
   línea a mano alzada).
5. Unir extremos de dos trazados abiertos y cerrar un trazado.
6. Simplificar un trazado existente (menos nodos, con un control de
   tolerancia).
7. Generador de formas: arrastrar sobre formas que se solapan para unir sus
   regiones; con Alt, borrarlas.
8. Fusión: pasos intermedios de forma y color entre dos objetos. Es un objeto
   editable que se puede expandir.
9. Figuras nuevas: arco, espiral, rejilla rectangular y rejilla polar.

Los cálculos geométricos usan paper.js, que ya se carga bajo demanda para
«Combinar formas». Offset y contornear trazo necesitan un algoritmo propio
sobre paper.js o una librería pequeña; se decide al empezar la fase.

### Fase 3 — Texto avanzado
1. Texto a trazados (contornear texto) con `opentype.js`, cargado bajo
   demanda, usando las mismas fuentes de Google que ya se incrustan.
2. Texto en un trazado (`<textPath>`): elegir un trazado y escribir sobre él,
   con desplazamiento inicial y lado del trazado.
3. Texto de párrafo: una caja con ajuste de línea automático y alineación
   justificada. SVG no ajusta líneas solo, así que es un objeto editable que
   calcula las líneas.
4. Interletrado, interlineado, desplazamiento vertical, mayúsculas y
   versalitas.
5. Estilos de carácter y de párrafo con nombre.

### Fase 4 — Pinceles y trazo variable
1. Herramienta Ancho: arrastrar sobre un trazo para hacerlo más grueso o más
   fino en ese punto. Se guarda el perfil de anchos y se expande a una forma
   rellena.
2. Pincel caligráfico: ángulo, redondez y presión del lápiz digital (usa
   `perfect-freehand`, que ya está en el proyecto).
3. Pincel de patrón: repite una pieza a lo largo del trazado, con esquinas.
4. Pincel disperso: copias de un objeto esparcidas por el trazado, con
   tamaño, separación y giro aleatorios.
5. Borrador vectorial: borra partes de formas arrastrando (resta con
   paper.js).

Todos son objetos editables: se puede cambiar el pincel o el trazado después.

### Fase 5 — Editar imágenes de mapa de bits
1. Abrir cualquier imagen (PNG, JPG, WEBP, GIF, HEIC) como documento.
2. Ajustes no destructivos: brillo, contraste, saturación, tono, exposición,
   temperatura, niveles, blanco y negro, invertir.
3. Recortar, enderezar y voltear la imagen dentro del documento.
4. Pincel y borrador de píxeles, tampón de clonar y relleno.
5. Quitar el fondo de una imagen con el mismo motor de `/imagen/quitar-fondo`
   (`@imgly/background-removal`).
6. Mezclar libremente imágenes y vectores en el mismo documento.

### Fase 6 — Distorsión y exportación avanzada (opcional)
1. Envolventes y deformación con malla, como objeto editable (cada trazado
   deformado se recalcula).
2. Distorsión libre y perspectiva.
3. Malla de degradado, aproximada con un mapa de bits incrustado porque SVG
   no la soporta.
4. Exportar a PDF vectorial y abrir PDF (solo la primera capa vectorial).

## Fuera de alcance
- Abrir archivos `.ai` antiguos (formato cerrado). Los `.ai` modernos son PDF
  por dentro; se intentarán con la apertura de PDF de la fase 6.
- Gráficos de datos, pintura interactiva y perspectiva 3D.
- Colaboración en tiempo real.

## Versiones
- La fase 0 (renombre con redirección y migración de sesión) no rompe
  enlaces ni datos guardados: versión menor.
- Al terminar la fase 5, cuando el editor ya abre cualquier imagen, pasar
  `imagen` a 2.0.0.

## Decisiones de la revisión
1. «Editar imagen» sustituye la tarjeta «Editar SVG» del portal. La tarjeta
   describe una herramienta completa de edición de imágenes y vectores.
2. El orden de las fases lo define este plan (0 → 6).
3. El SVG nativo convierte cada `<use>` en una copia normal del dibujo del
   símbolo (y quita los `<symbol>` que dejan de usarse), para que lo lean
   también los programas que no entienden `<use>`.

## Criterios de aceptación (plan)
- [x] `/imagen/editar-svg` redirige a `/imagen/editar` y la sesión guardada
      se conserva.
- [x] Cada herramienta tiene un cursor distinto y la barra de estado nombra
      la herramienta activa.
- [ ] Un objeto editable (por ejemplo, un pincel) se ve igual en otro visor y
      se vuelve a editar al reabrir el archivo en el editor.
- [x] El SVG nativo exportado no contiene `mwt:` ni datos del editor.
- [ ] Puedo abrir un JPG, ajustar brillo y contraste, dibujar vectores encima
      y exportar a PNG.
