# Mi Batallón Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Amigos por nickname, muro opcional de entrenamientos con «¡Arriba!», retos de marca y constancia con medallas, y el panel «Mi Batallón» en Competencia.

**Architecture:** Todo dato social vive en Supabase (`supabase/04_batallon.sql`): tablas con RLS «solo lo propio» y funciones `security definer` `bat_*` que devuelven únicamente nickname + entrenamiento. En la app, un módulo nuevo `web/batallon.js` (objeto global `BAT`) hace las llamadas, pinta el panel y la hoja, y se engancha a los 4 puntos donde termina un entrenamiento.

**Tech Stack:** HTML/CSS/JS sin compilación, Supabase (PostgreSQL 15 + PostgREST), supabase-js v2.

**Spec:** `docs/superpowers/specs/2026-12-15-mi-batallon-design.md` (modelo: `2026-12-15-mi-batallon-modelo.html`, pantalla 1B).

## Global Constraints

- Nunca devolver a otro postulante: nombre, correo, ciudad, edad, peso, talla, IMC ni nada de «Tu cuerpo y nutrición». Solo `nickname`, puntos (ya públicos en el ranking), medallas y datos del entrenamiento.
- Sin texto libre entre postulantes: retos solo con opciones fijas.
- Publicar es opcional: `activities.published` nace en `false`.
- Hora de semana: `America/Lima`, lunes 00:00 a domingo 23:59.
- Límites: 20 solicitudes enviadas por día, 100 amigos, 3 retos activos por pareja.
- Metas de constancia: `km` ∈ {10, 15, 25}; `sessions` ∈ {3, 4, 5}; plazo `week` | `7d`. Retos de marca: 7 días.
- Medallas: marca → «Rompe Barrera»; constancia → «Vuelo Constante».
- Pruebas: `run` (2400 m, tiempo, menor es mejor), `nat` (50 m, tiempo, menor es mejor), `barras`, `abd`, `flex` (repeticiones, mayor es mejor).
- `04_batallon.sql` se ejecuta en Supabase **antes** de publicar la app.
- Archivos de `web/` con CRLF se mantienen con CRLF.

## Review Focus

1. Alguien sin amigos o recién registrado: el panel debe invitar a agregar, sin errores ni podio vacío roto.
2. Llamar a una función `bat_*` sobre alguien que **no** es amigo (id adivinado): debe negarse.
3. Enviar solicitud a quien ya me envió una: debe aceptar la amistad, no crear duplicado.
4. Reto de marca sobre una prueba sin marca propia: debe rechazarse con mensaje claro.
5. Base sin `04_batallon.sql` (app publicada antes): el panel debe ocultarse sin romper Competencia.

---

### Task 1: Base de datos (`supabase/04_batallon.sql`)

**Files:** Create `supabase/04_batallon.sql`; Test `tests/sql/batallon_test.sql` (+ `tests/sql/auth_stub.sql` para correr en Postgres local).

**Produces (RPC, todas requieren sesión; `auth.uid()` = yo):**
- `bat_search(nick text) → (user_id uuid, nickname text, status text)` status ∈ `none|sent|received|friends`; búsqueda exacta sin mayúsculas, nunca a uno mismo.
- `bat_request(target uuid) → text` (`sent|accepted`); si el otro ya me envió, acepta.
- `bat_respond(req_id bigint, accept boolean) → void`; `bat_remove(friend uuid) → void`.
- `bat_friends() → (user_id, nickname, points, medals int, trained_today bool, week_count int)`.
- `bat_requests() → (id, user_id, nickname, created_at)` (recibidas pendientes).
- `bat_log(kind text, title text, km numeric, seconds int, minutes int, test text, value_num numeric, value_txt text, score int) → bigint` crea actividad propia privada.
- `bat_publish(activity_id bigint, on boolean) → void` (solo propias).
- `bat_feed(lim int default 30) → (activity_id, user_id, nickname, is_me, kind, title, km, seconds, minutes, test, value_txt, score, created_at, kudos int, mine_kudo bool)`.
- `bat_kudo(activity_id bigint, on boolean) → int`; `bat_kudoers(activity_id bigint) → (nickname)`.
- `bat_podium() → (nickname, is_me, cnt)` top 3 de la semana con publicadas (yo + amigos), solo `cnt > 0`.
- `bat_best(test text) → numeric` mi mejor marca (actividades o `fitness_results`).
- `bat_challenge(target uuid, kind text, test text, metric text, goal numeric, span text) → bigint`.
- `bat_challenge_respond(id bigint, accept boolean) → void`.
- `bat_challenges() → (id, kind, role, other_nickname, test, metric, goal, progress numeric, status, starts_at, ends_at, created_at)` (actualiza `done|failed|expired` al leer).
- `bat_medals() → (kind, n)`; `bat_news() → (kind, nickname, detail, created_at, is_new)`; `bat_seen() → void`.

- [ ] Escribir `tests/sql/batallon_test.sql` con usuarios A, B, C (A y B amigos, C extraño) que afirme: búsqueda exacta; doble solicitud acepta; C no ve el feed ni puede dar ¡Arriba! a A; feed sin publicar vacío; publicar aparece; no ¡Arriba! a lo propio; marca sin marca propia falla; reto marca cumplido cuando B registra mejor marca; constancia 25 km suma; límite 3 retos; ninguna columna devuelta contiene full_name/email/city.
- [ ] Correr en Postgres local → falla (no existen funciones).
- [ ] Escribir `04_batallon.sql` (tablas `friendships`, `activities`, `kudos`, `challenges`; `profiles.social_seen_at`; RLS solo-propio; funciones; grants a `authenticated`; `notify pgrst`).
- [ ] Correr → pasa. Commit.

### Task 2: Registrar entrenamientos y «Publicar a mi batallón»

**Files:** Create `web/batallon.js`; Modify `web/index.html` (cargar script, `#finW`, `saveRun`/`end` de pruebas, carrera libre), `web/cuerpo.js` (sesión del plan), `web/sw.js` (SHELL + `airman-v2`).

**Produces:** `BAT.offer({kind,title,km,seconds,minutes,test,value_num,value_txt,score})` — llama `bat_log` y agrega al final de `#shBody` la tarjeta con «✈️ Publicar a mi batallón» → `bat_publish`, luego «Publicado · Ocultar».
- [ ] Probar en simulación: terminar rutina muestra botón; sin tocarlo, la actividad queda `published=false`; al tocar, `true`.

### Task 3: Panel en Competencia y hoja «Ver todo»

**Files:** Modify `web/batallon.js`, `web/index.html` (`rComp` antepone `BAT.panel()`), `web/cloud.js` (exponer `window.CLOUD_ME`, llamar `BAT.refresh()` tras entrar).

**Produces:** `BAT.panel() → string` (encabezado, fila de amigos con anillo, reto en curso, podio, lo último); `BAT.open(tab)` hoja con Muro · Amigos · Retos y Novedades; punto rojo en el botón `[data-tab=comp]`.
- [ ] Probar en simulación: sin amigos → invitaciones; con amigos → las 5 partes; ¡Arriba! suma/resta; buscar, enviar, aceptar, eliminar.

### Task 4: Retos y medallas

**Files:** Modify `web/batallon.js`.
- [ ] Pantalla «Retar a @x» (marca/constancia, opciones fijas, vista previa), recibir/aceptar/rechazar, barras de progreso, medallas.
- [ ] Probar en simulación: crear ambos tipos, aceptar, ver progreso y medalla.

### Task 5: Documentación y revisión final

- [ ] `GUIA.md`: paso para `04_batallon.sql`. Revisión completa del diff; commit.
