# Radar Operativo · Guía para conectar Supabase

## Qué hay en esta carpeta

| Carpeta / archivo | Para qué sirve |
|---|---|
| `web/` | **La app.** Esta es la carpeta que se sube a Netlify. |
| `web/index.html` | La app de los postulantes |
| `web/admin.html` | Tu panel de administración (`tu-enlace.netlify.app/admin.html`) |
| `web/config.js` | Aquí van la URL y la clave pública de Supabase |
| `web/cloud.js` | Conexión con Supabase: login, guardado en la nube, ranking |
| `supabase/schema.sql` | Crea la base de datos completa (se ejecuta una sola vez) |

> Mientras `config.js` diga `TU_PROYECTO`, la app funciona en **modo demo** (sin cuentas).

---

## Paso 1 · Crear el proyecto en Supabase
1. Entra a **supabase.com** → *Start your project* → regístrate (con GitHub o correo).
2. *New project*:
   - **Name:** `radar-operativo`
   - **Database password:** pulsa *Generate* y **guárdala en un lugar seguro**.
   - **Region:** *South America (São Paulo)* (la más cercana a Perú).
3. Espera 1–2 minutos a que termine de crearse.

## Paso 2 · Crear la base de datos
1. Menú izquierdo → **SQL Editor** → *New query*.
2. Abre `supabase/schema.sql` (con el Bloc de notas), copia **todo** y pégalo.
3. Pulsa **Run**. Debe decir *Success. No rows returned*.
4. Repite con `supabase/02_admin_v2.sql` (5 alternativas, dificultad y avisos).
5. Repite con `supabase/03_nickname.sql` (nickname público: el ranking muestra solo el nickname, nunca el nombre ni el correo).
6. Repite con `supabase/04_batallon.sql` (Mi Batallón: amigos, muro con ¡Arriba! y retos). Supabase avisará de "operaciones destructivas": es normal, confirma.
7. Repite con `supabase/05_consentimiento.sql` (acuerdo de tratamiento de datos y eliminar cuenta). Luego haz el **Paso 3b**.
8. Comprueba en **Table Editor** que existen: `profiles`, `progress`, `questions` (con 27 preguntas), `attempts`, `fitness_results`, `announcements`, `friendships`, `activities`, `kudos`, `challenges`, `consents`, `consent_log`.

> En tu proyecto AIRMAN EOFAP ya están ejecutados `schema.sql`, `02_admin_v2.sql` y `03_nickname.sql`. **Falta ejecutar `04_batallon.sql`** antes de publicar la versión con Mi Batallón. (Si la app se publica antes, Mi Batallón simplemente no aparece; nada se rompe.)
>
> Para probar los scripts SQL sin tocar Supabase: `tests/sql/run.sh` los corre en un PostgreSQL local.

## Paso 3 · Configurar los enlaces de inicio de sesión
Menú → **Authentication** → **URL Configuration**:
- **Site URL:** `https://voluble-pony-7f6558.netlify.app`
- **Redirect URLs** → *Add URL*: `https://voluble-pony-7f6558.netlify.app/**`

(Si cambias el nombre del sitio en Netlify, actualiza estos dos campos.)

## Paso 3b · Código por correo para eliminar la cuenta
Para eliminar su cuenta, el postulante escribe un **código de 6 dígitos** que le llega al correo (la base lo exige: ni la contraseña ni Google bastan). Para que el correo traiga el código y no solo un enlace:

Menú → **Authentication** → **Emails** → **Templates** → **Magic Link**, y reemplaza el contenido por:

```html
<h2>Código de verificación de AIRMAN</h2>
<p>Usa este código para confirmar que eres tú:</p>
<p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p>
<p>Vence en unos minutos. Si no lo pediste, ignora este correo: nadie puede usarlo sin tu celular.</p>
```

Asunto sugerido: `Tu código de AIRMAN`. Guarda.

> Con el correo gratis de Supabase solo salen **2 correos por hora en todo el proyecto** (incluye los de confirmar cuenta). Para el lanzamiento configura un SMTP propio (ver «Antes de lanzar»).

## Paso 4 · Copiar las claves a `config.js`
Menú → **Project Settings** → **API** (o botón **Connect** arriba):
- **Project URL** → algo como `https://abcdxyz.supabase.co`
- **anon / public key** (o *publishable key*) → un texto largo

Abre `web/config.js` con el Bloc de notas y reemplaza `TU_PROYECTO...` y `TU_ANON_KEY` por esos valores. Guarda.

> ✅ La clave **anon / publishable** es pública: es seguro ponerla en la app.
> ⛔ **Nunca** pongas ni compartas la clave **service_role / secret**: da control total de tu base de datos.

## Paso 5 · Subir la nueva versión a Netlify
1. **app.netlify.com** → tu sitio → **Deploys**.
2. Arrastra la carpeta **`web`** (¡ahora es `web`, no `radar-operativo`!) al recuadro de *Deploys*.
3. Espera unos segundos. El enlace es el mismo.

## Paso 6 · Crear tu cuenta y hacerte administrador
1. Abre tu enlace → **Crear cuenta** → pon tu nombre, correo y contraseña.
2. Abre el correo de confirmación y toca el enlace (revisa spam).
3. Vuelve a Supabase → **SQL Editor** → *New query* → pega esto con **tu** correo → **Run**:
   ```sql
   update public.profiles set role = 'admin' where email = 'TU_CORREO@gmail.com';
   ```
4. Entra a `https://voluble-pony-7f6558.netlify.app/admin.html` con tu correo y contraseña. 🎉

Desde el panel puedes:
- **Resumen:** postulantes, actividad, acierto por materia, top del ranking.
- **Postulantes:** buscar, exportar a Excel (CSV) y **cambiar roles** (postulante / docente / admin).
- **Preguntas:** crear, editar, ocultar, borrar e **importar desde Excel** (botón *Plantilla* para ver el formato).

En la app, el botón redondo con tu inicial (arriba a la derecha) abre tu perfil, el acceso al panel y *Cerrar sesión*.

---

## Antes de lanzar a muchos postulantes

- **Correos de confirmación:** el servidor de correo gratis de Supabase envía muy pocos correos por hora (solo para pruebas). Para el lanzamiento configura un SMTP propio en **Authentication → Emails → SMTP Settings** (por ejemplo **Resend** o **Brevo**, que tienen plan gratis).
- **Para pruebas rápidas** puedes desactivar la confirmación: **Authentication → Sign In / Providers → Email → Confirm email** (apágalo). Vuelve a encenderlo antes del lanzamiento.
- **Iniciar sesión con Google (opcional):** **Authentication → Sign In / Providers → Google**. Necesitas crear un "OAuth Client" en Google Cloud Console (Supabase muestra la guía en esa misma pantalla). Luego en `config.js` pon `google: true` y vuelve a subir `web`.
- **Respaldo:** el plan gratis pausa proyectos sin actividad durante 7 días; con postulantes usándolo no pasa. Puedes exportar tus tablas desde **Table Editor → Export to CSV**.

## Qué sigue siendo simulado (próximas fases)
- Los **combates en vivo** aún son contra rivales simulados (el resultado sí suma a tu ranking real).
- Los **puntos** se calculan en el celular; más adelante conviene calcularlos en el servidor para evitar trampas.
