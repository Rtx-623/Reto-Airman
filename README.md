# Reto AIRMAN

App web de preparación para postulantes a la Escuela de Oficiales FAP (EOFAP): academia, entrenamiento físico, nutrición, plan de carrera, rangos y competencia.

**En línea:** https://voluble-pony-7f6558.netlify.app

## Estructura

| Carpeta / archivo | Contenido |
|---|---|
| `web/` | La app. Es la carpeta que se publica en Netlify. |
| `web/index.html` | App de los postulantes |
| `web/admin.html` | Panel de administración (`/admin.html`) |
| `web/config.js` | URL y clave pública (anon) de Supabase |
| `web/cloud.js` | Inicio de sesión y guardado en la nube |
| `web/cuerpo.js` | IMC, calorías, menús y plan de carrera |
| `web/ranks.js` | Escala de rangos |
| `web/importer.js` | Carga inteligente de preguntas |
| `supabase/` | Scripts SQL de la base de datos |
| [`GUIA.md`](GUIA.md) | Guía paso a paso para configurar Supabase y publicar |

## Tecnología

HTML, CSS y JavaScript sin dependencias de compilación. Base de datos y cuentas en [Supabase](https://supabase.com); hosting en [Netlify](https://netlify.com).

## Publicar

Arrastra la carpeta `web` a Netlify (**Activity** → Publicar nueva versión). Si conectas este repositorio a Netlify, usa `web` como carpeta de publicación y deja vacío el comando de compilación.

> La clave de `config.js` es la pública (anon), pensada para estar en el navegador. Nunca subas la clave `service_role`.
