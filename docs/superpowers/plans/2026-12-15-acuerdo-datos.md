# Acuerdo de datos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consentimiento expreso (términos + salud opcional) al registrarse o entrar, con registro en la base, retiro de salud con aviso y eliminación de cuenta con verificación.

**Architecture:** Un script SQL (`05_consentimiento.sql`) con tablas `consents` y `consent_log` cerradas, y tres RPC `security definer`. Un archivo de textos (`legal.js`) compartido por la app y una página pública. La puerta de acuerdo va en `cloud.js` después del portón de edad; `cuerpo.js` consulta `window.healthOk()`.

**Tech Stack:** HTML/CSS/JS sin compilación, Supabase (Postgres + RLS), pruebas SQL en Postgres 16 local.

**Spec:** `docs/superpowers/specs/2026-12-15-acuerdo-datos-design.md`

## Global Constraints
- Responsable: EOFAP · Av. Jorge Chávez S/N, Base Aérea Las Palmas, Santiago de Surco, Lima · admision@eofap.edu.pe · +51 969 261 692.
- Versión de los textos: `LEGAL.version = '2026-12-15'`.
- Casillas nunca premarcadas; salud opcional y separada.
- Funciones nuevas: `revoke ... from public, anon, authenticated` y `grant execute ... to authenticated` (lección de 04).
- Archivos `web/*.js` e `index.html` usan CRLF.
- Si `consents` no existe (script sin correr), la app funciona como antes.

## Review Focus
1. Cuenta creada por correo con confirmación: al primer ingreso debe registrarse el consentimiento guardado en `user_metadata.consent` sin volver a preguntar.
2. Quitar salud con datos ya sincronizados: la base debe borrar `progress.data->'body'`, y `push()` no debe volver a subirlos.
3. Volver de Google para eliminar con otra cuenta o tarde (>10 min): no se elimina nada.
4. Sesión vieja (refrescada) que llama `delete_my_account`: la base la rechaza.
5. Cuenta existente con versión anterior: ve «Actualizamos el acuerdo» y no pierde progreso.

---

### Task 1: SQL `05_consentimiento.sql` con pruebas
**Files:** Create `supabase/05_consentimiento.sql`, `tests/sql/consent_test.sql`; Modify `tests/sql/auth_stub.sql` (agregar `auth.jwt()` leyendo `request.jwt.claims`), `tests/sql/run.sh` (cargar 05 y correr ambos archivos de prueba).
**Produces:** `public.consents(user_id pk, version, accepted_at, health, health_at, updated_at)`; `public.consent_log(id, user_id, version, action in ('acepta','salud_si','salud_no'), at)`; RPC `consent_accept(p_version text, p_health boolean) returns void`; `consent_health(p_on boolean) returns void`; `delete_my_account() returns void`.
- [ ] Pruebas: aceptar crea fila y log; versión vacía o >20 falla; salud=false borra `progress.data->'body'`; `consent_health(false)` sin fila previa falla; quitar/dar salud registra log; un usuario no lee consentimientos de otro, staff sí; tablas no se escriben directo; anon no ejecuta las RPC; `delete_my_account` falla sin `amr` reciente (>600 s) y con `amr` reciente borra usuario y todo en cascada; las funciones internas no quedan abiertas.
- [ ] Correr `sh tests/sql/run.sh` → falla (script no existe). Implementar. Correr → todo pasa, incluidas las 51 de batallón.
- [ ] Commit.

### Task 2: Textos `web/legal.js` y `web/privacidad.html`
**Produces:** `window.LEGAL = { version, resumen, privacidad, terminos, saludLabel, contacto }` (HTML seguro, sin datos del usuario). `privacidad.html` pública renderiza los tres textos (anclas `#privacidad`, `#terminos`). Agregar ambos a `sw.js` SHELL y subir caché a `airman-v4`; cargar `legal.js` antes de `cloud.js` en `index.html`.
- [ ] Revisar en el navegador que `/privacidad.html` muestra resumen, política y términos sin errores de la CSP.
- [ ] Commit.

### Task 3: Puerta de acuerdo, registro y avisos (`cloud.js`, estilos en `index.html`)
**Consumes:** Task 1 RPC, Task 2 `LEGAL`.
**Produces:** `window.healthOk(): boolean` (true si la tabla no existe o `CONSENT.health`); `window.askHealth(): void` (modal para autorizar); `docModal(kind: 'resumen'|'privacidad'|'terminos')`; `warnBox(html): HTMLElement` (modal fijo por encima de todo).
- [ ] Registro: dos casillas + enlaces; sin la obligatoria → error; sin salud → aviso antes de crear la cuenta; `signUp` guarda `consent: {version, health, at}` en metadata.
- [ ] `consentGate(user)` tras `ageGate`: usa fila vigente, o metadata vigente (llama `consent_accept`), o muestra «Antes de empezar»/«Actualizamos el acuerdo» con aviso si no autoriza salud.
- [ ] Sin salud: borrar `S.body` local; `push()` no sube `body`.
- [ ] Pie del inicio de sesión: enlaces Privacidad · Términos.
- [ ] Probar en la simulación: registro (con y sin salud), Google, cuenta existente, versión vieja, script ausente.
- [ ] Commit.

### Task 4: Perfil — privacidad, quitar/dar salud y eliminar cuenta (`cloud.js`)
- [ ] Tarjeta «Privacidad y datos» con estado de salud (Quitar/Autorizar), enlaces a textos, botón «Eliminar mi cuenta».
- [ ] Quitar: aviso → `consent_health(false)` → borrar `S.body` → toast. Autorizar: modal con la cláusula → `consent_health(true)`.
- [ ] Eliminar: aviso con lo que se pierde y «no se puede deshacer» → contraseña (con los mismos bloqueos que el nickname) o Google (pendiente en `sessionStorage` 'airman-borrar-pendiente', misma cuenta, <10 min) → confirmación final → `delete_my_account` → borrar datos locales, cerrar sesión, pantalla de despedida.
- [ ] Probar en la simulación todos los caminos, incluidos cancelar y otra cuenta de Google.
- [ ] Commit.

### Task 5: Sección del cuerpo bloqueada (`cuerpo.js`)
- [ ] `bodyCard`, `showBody`, `bodyForm`: si `!healthOk()`, tarjeta «Necesita tu autorización» y el toque abre `askHealth()`.
- [ ] Probar en la simulación con y sin autorización.
- [ ] Commit.
