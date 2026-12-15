# Compartir al estilo Strava — diseño

## Para qué
Que el postulante publique su entrenamiento en **Historias de Instagram** y **Estados de WhatsApp** (y en Facebook), con su propia foto, igual de fácil que en Strava. Así muestra su avance y hace conocer AIRMAN.

## Límite de la plataforma
AIRMAN es una web/PWA. Strava abre Historias con un toque porque es app nativa registrada con Meta; una web no puede. Lo más directo posible es el **menú de compartir del celular** con la imagen, donde aparecen «Historias» de Instagram y «Mi estado» de WhatsApp. En la computadora solo se puede guardar la imagen.

## Enfoques considerados
1. **Web con menú de compartir del celular (elegido).** 2 toques, sin instalar nada, funciona ya.
2. App nativa (tienda) con la API de Historias de Meta. 1 toque, pero es un proyecto aparte grande (empaquetar la app, cuenta de desarrollador, revisión de Meta).
3. Solo descargar la imagen. Descartado: es lo que el usuario no quiere.

## Lo que ve el postulante
- Al terminar una rutina, prueba física o carrera: botón azul **«Compartir»**.
- Pantalla de compartir:
  - **Carrusel** de 3 diseños que se deslizan: **Con foto** (su foto con los datos encima), **Radar AIRMAN** (diseño actual) y **Sticker** (solo datos, fondo transparente).
  - Botones **«Tomar foto»** (abre la cámara) y **«Galería»**. Al elegir foto, el carrusel salta al diseño «Con foto».
  - **Fila de destinos** con íconos redondos: Historia (Instagram), Estado (WhatsApp), Facebook, Guardar, Más.
  - En el celular, cada destino abre el menú de compartir con la imagen del diseño visible y muestra qué tocar («Elige Instagram → Historias»). El texto se copia solo.
  - Diseño Sticker: además **«Copiar sticker»**, para pegarlo sobre una foto dentro de la historia.
  - En la computadora: los destinos guardan la imagen y avisan que publicar en historias se hace desde el celular.
- La carrera libre sigue pidiendo km y tiempo antes; la foto pasa a la pantalla de compartir.

## Ajuste tras probar en un celular (aprobado)
- **Android, botón Historia:** guarda la imagen y abre directo la cámara de Historias de Instagram (`intent://story-camera`); el postulante elige la imagen en la galería, donde aparece primera. Así no tiene que buscar Instagram en el menú.
- **iPhone:** sigue el menú de compartir (la web guarda en «Archivos», no en «Fotos», y Instagram no la vería).
- WhatsApp no tiene acceso directo a «Mi estado»: sigue el menú.

## Reglas
- La imagen solo lleva el entrenamiento, el rango, la fecha y @eofap. Nunca nombre, peso ni datos del cuerpo.
- La foto no sale del celular: se usa solo para dibujar la imagen.
- Sin enlace a la app (exige crear cuenta).
- Subir la versión del caché de la app (`airman-v3`) para que los celulares tomen la nueva versión.

## A criterio del que construye
Tamaños exactos del sticker, textos de ayuda, orden de los íconos.
