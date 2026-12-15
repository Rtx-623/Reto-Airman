# Mi Batallón · diseño

Modelo clicable: [2026-12-15-mi-batallon-modelo.html](2026-12-15-mi-batallon-modelo.html)
(la pantalla elegida es «1B · Competencia (panel)»).

Función social de AIRMAN: los postulantes se agregan como amigos, comparten
los entrenamientos que quieran, se dan «¡Arriba!» y se retan. Sin chats.

## Por qué

Que la presión sana entre amigos haga volver a los postulantes a entrenar y no
abandonen la preparación. Los postulantes tienen de 14 a 21 años: por eso no hay
forma de escribirse y solo se ve el nickname y el entrenamiento.

## Metas

- Agregar amigos buscando su **nickname**; el otro debe **aceptar** la solicitud.
- Compartir un entrenamiento es **opcional**: al terminar uno aparece el botón
  **«Publicar a mi batallón»**. Lo que no se publica no lo ve nadie.
- Reaccionar con **«¡Arriba!»** (tipo kudos) a lo que publican los amigos.
- **Retos entre amigos**, de dos tipos, que dan una **medalla** al cumplirse:
  - **Superar marca**: «Supera mis 12 barras en 7 días».
  - **Constancia**: «Corre 25 km esta semana», «Completa 3 entrenamientos esta semana».
- Avisos dentro de la app (solicitudes, ¡Arriba!, retos) para invitar a volver.

## No metas

- Chats, comentarios, mensajes o texto libre entre postulantes (ni en retos:
  los retos se arman con opciones fijas, sin escribir nada).
- Notificaciones push al celular (solo avisos dentro de la app, por ahora).
- Batallones con nombre propio, metas grupales o ranking general entre amigos
  (solo el podio semanal descrito abajo; lo demás se puede sumar después).
- Ver el academia/cuestionarios de los amigos: solo entrenamiento físico.

## Anti-metas (sería un fracaso aunque funcione)

- Que se vea el nombre, correo, ciudad, edad, peso, talla, IMC o cualquier dato
  de «Tu cuerpo y nutrición» de un postulante a otro.
- Que alguien pueda contactar o escribir a otro.
- Que un postulante aparezca en el batallón de alguien sin haber aceptado.
- Que se publique un entrenamiento sin que el postulante toque «Publicar».

## Restricciones

- App en HTML/JS sin compilación (`web/`), datos en Supabase con RLS. Seguir el
  estilo de `cloud.js` y las tarjetas/hojas (`openSheet`, `toast`) de `index.html`.
- Depende del nickname (`profiles.nickname`), ya en producción.
- Todo lo de otros postulantes se lee con funciones `security definer` que
  devuelven solo nickname + datos del entrenamiento; las tablas nunca exponen
  `profiles` a otros postulantes.
- Un script SQL nuevo, `supabase/04_batallon.sql`, que **se ejecuta en
  Supabase antes de publicar la app** (lección del nickname).
- Las marcas y kilómetros los registra el propio postulante (como hoy): no hay
  forma de verificar que sean reales.

## Enfoques considerados

1. **Tablas propias en Supabase + funciones seguras (elegido).** Una tabla de
   actividades donde la app guarda cada entrenamiento terminado (privado por
   defecto, con marca `publicado`), más tablas de amistades, ¡Arriba! y retos.
   El progreso de los retos lo calcula la base con todas las actividades
   (publicadas o no) y solo devuelve el número. Encaja con lo que ya existe.
2. **Leer el progreso guardado de cada postulante (`progress.data`).** Ya tiene
   carreras y rutinas, pero es un JSON con datos privados (peso, IMC…): daría
   acceso a demasiado y no permite publicar entrenamiento por entrenamiento.
   Descartado.
3. **Servicio externo de feed social.** Otra cuenta, otro costo y datos de
   menores fuera de Supabase. Descartado.

## Diseño

### Dónde vive en la app

En la pestaña **Competencia**, arriba, un **panel «Mi Batallón»** (versión B del
modelo, estilo Strava). Un punto rojo en el ícono de Competencia de la barra
inferior avisa cuando hay novedades. (No se agrega una quinta pestaña: la barra
está diseñada para 4.)

El panel, de arriba hacia abajo:

1. **Encabezado**: escudo, «Mi Batallón», «6 miembros · 🎖️ 3 medallas» (medallas
   propias) y botón **«Ver todo»** con el número de avisos sin ver.
2. **Fila de amigos** (desliza a los lados): avatar con inicial y nickname. Un
   **anillo verde** si ese amigo **publicó** un entrenamiento hoy. El primero eres
   tú y el último es **«+ Agregar»** (abre Amigos con el buscador).
3. **Reto en curso**: el reto aceptado que vence antes, con anillo de progreso,
   quién lo propuso, días que quedan y la medalla que da. Si no hay ninguno, una
   invitación «Reta a un amigo».
4. **Top del batallón · esta semana**: podio de 3 (🥇🥈🥉) con quien más
   entrenamientos **publicados** tiene esta semana (tú incluido). Con menos de
   2 amigos se muestra una invitación a agregar amigos en su lugar.
5. **Lo último del batallón**: las 2 publicaciones más recientes de amigos, con
   el botón ¡Arriba! a mano, y el enlace **«Ver muro ›»**.

Debajo sigue lo que ya existe en Competencia (combate contrarreloj, ranking
nacional), sin cambios.

«Ver todo» abre una hoja con tres secciones: **Muro · Amigos · Retos**, más la
lista de **Novedades** arriba del muro.

```
Mi Batallón                       [Ver todo 🔴3]
 (Tú) (@Halcon_07●) (@Condor●) (@Kuntur●) (+)
┌ 🔥 RETO EN CURSO · quedan 3 días ─────────┐
│ (2/3) «Completa 3 entrenamientos…»        │
└───────────────────────────────────────────┘
┌ 🏆 Top del batallón · esta semana ────────┐
│     🥈 @Condor  🥇 @Halcon_07  🥉 Tú       │
└───────────────────────────────────────────┘
Lo último del batallón              Ver muro ›
 @Halcon_07 · 🏃 Corrió 5 km en 27:40   🙌 4
```

Muro
  @Halcon_07 · hace 2 h
  🏃 Corrió 5 km en 27:40 · ritmo 5:32/km
  [ 🙌 ¡Arriba! · 4 ]

  @Condor · ayer
  💪 Tren superior · 42 min
  [ 🙌 ¡Arriba! · 1 ]
```

### Publicar un entrenamiento

Cada vez que se termina un entrenamiento la app guarda una **actividad
privada** en Supabase:

| Dónde termina | Tipo | Datos que se guardan |
|---|---|---|
| Rutina de Escuadrón Fit (`#finW`) | `workout` | título del día, minutos |
| Sesión del plan de carrera (`cuerpo.js`) | `run` | km, segundos |
| Carrera libre registrada a mano | `run` | km, segundos (no la foto) |
| Prueba física (`logFit`) | `test` | prueba, marca, puntaje |

En la pantalla de resultado aparece **«Publicar a mi batallón»**. Al tocarlo
la actividad pasa a `publicada` y aparece en el muro de los amigos con la fecha.
Si no hay amigos, el botón invita a agregarlos. Un entrenamiento publicado se
puede volver a ocultar desde el muro propio.

### Amigos

- Buscar por nickname exacto (sin distinguir mayúsculas). No hay listado ni
  sugerencias de desconocidos.
- Enviar solicitud → el otro la ve en **Amigos** con **Aceptar / Rechazar**.
- Lista de amigos con su nickname y su rango (insignia). Opción **Eliminar**.
- Límite: 20 solicitudes enviadas por día (evita abuso). Máximo 100 amigos.

### ¡Arriba!

- Un botón por publicación, uno por amigo (tocar de nuevo lo quita). No se
  puede dar ¡Arriba! a lo propio.
- Se muestra el número total. Al tocar el número se ven los nicknames.
- El dueño recibe el aviso «@Condor te dio ¡Arriba!».

### Retos

Se crean desde la ficha de un amigo con opciones fijas:

- **Superar marca**: se elige una de **tus** pruebas físicas con marca
  registrada (barras, abdominales, flexiones, carrera 2400 m, natación 50 m).
  El amigo debe superarla en **7 días**. Se cumple cuando él registra esa prueba
  con mejor marca (más repeticiones, o menos tiempo en carrera y natación).
- **Constancia**: se elige una meta de una lista fija, para **esta semana**
  (lunes a domingo) o **7 días**:
  - Correr 10 / 15 / 25 km.
  - Completar 3 / 4 / 5 entrenamientos (rutinas + carreras).
  Se cumple cuando la suma de sus actividades (publicadas o no) en el plazo
  llega a la meta.

El amigo **acepta o rechaza**. Una vez aceptado ve una barra de progreso.
Al vencer: **Cumplido** (gana la medalla) o **No cumplido**. Quien retó ve el
resultado. Máximo 3 retos activos por pareja.

### Medallas

Cada reto cumplido da una medalla con nombre FAP según el tipo:
- Superar marca → **«Rompe Barrera»**.
- Constancia → **«Vuelo Constante»**.
Se muestran en Mi Batallón (y los amigos ven el total de medallas).

### Avisos

Lista en la hoja de Mi Batallón y contador en la tarjeta:
solicitud recibida, solicitud aceptada, ¡Arriba! recibido, reto recibido, reto
cumplido o vencido. Se marcan como vistos al abrir la hoja. Sin texto libre.

### Datos (Supabase)

- `friendships(id, requester, addressee, status 'pending'|'accepted', created_at)`,
  pareja única en cualquier orden.
- `activities(id, user_id, kind 'run'|'workout'|'test', title, km, seconds,
  minutes, test, value_num, value_txt, score, published, created_at)`.
- `kudos(activity_id, user_id, created_at)`, clave doble.
- `challenges(id, kind 'marca'|'constancia', challenger, challenged, test,
  target_num, metric 'km'|'sessions', target, starts_at, ends_at,
  status 'pending'|'accepted'|'declined'|'done'|'failed', done_at, created_at)`.
- `notifications` no es tabla: se arma con una función a partir de las demás,
  más `profiles.social_seen_at` para saber qué es nuevo.
- RLS: cada uno ve solo sus filas. Todo lo de amigos sale por funciones
  `security definer` (`squad_feed`, `squad_friends`, `squad_search`,
  `squad_challenges`, `squad_notifications`…) que devuelven **solo nickname y
  datos del entrenamiento**, y verifican la amistad.
- El estado de los retos (cumplido/vencido) lo calcula una función al leerlos,
  sin tareas programadas.

## Lo que queda para quien lo programe

- Textos exactos, íconos y animaciones (seguir el estilo actual).
- Cómo paginar el muro (sugerido: 30 publicaciones, «ver más»).
- Cuánto tiempo guardar avisos (sugerido: 30 días).

## Decisiones tomadas por Claude (revisables)

- Dentro de Competencia (panel versión B, elegido en el modelo) y no como quinta pestaña.
- El anillo verde y el podio solo usan entrenamientos publicados.
- Plazos de 7 días / semana actual y metas de lista fija.
- Nombres «Rompe Barrera» y «Vuelo Constante».
- Límites de solicitudes, amigos y retos.
- Los retos de constancia cuentan también lo no publicado (solo se muestra el total).
- «Esta semana» se calcula con la hora de Perú (America/Lima), de lunes 00:00 a domingo 23:59.
- La marca a superar se toma de la mejor marca del retador en `fitness_results`
  (texto «12 reps» u «11:20» convertido a número); desde ahora también se guarda
  como número en `activities.value_num`.
- Los retos solo cuentan actividades registradas desde que existe Mi Batallón.
- Las actividades se guardan solo si hay sesión iniciada (en modo demo no hay batallón).
