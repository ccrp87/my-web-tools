# Spec: Herramientas de imagen

## Objetivo
Reunir en un portal varias herramientas de imagen que procesan todo en el
navegador (las imágenes no se suben a ningún servidor).

## Rutas
- /imagen → portal con catálogo de herramientas.
- /imagen/comprimir → comprimir imágenes en lote.
- /imagen/recortar → recortar, girar y voltear.
- /imagen/quitar-fondo → quitar fondo (ver specs/imagen.md).
- Con subdominio: imagen.<dominio>/<herramienta> se reescribe a /imagen/<herramienta>.

## Portal (/imagen)
1. Pestañas de categoría (Todas, Optimizar, Editar, Convertir, Crear, Seguridad) filtran el catálogo.
2. Cada herramienta es una tarjeta. Las disponibles enlazan a su ruta; las
   demás se muestran como "Próximamente" y no son clicables.
3. El catálogo se define en `app/imagen/herramientas.ts` (ruta `null` = no disponible).
4. Sección "Cómo funciona" en 3 pasos.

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
