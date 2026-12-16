# Acuerdo de tratamiento de datos — diseño

## Para qué
AIRMAN es la app **oficial de la EOFAP** para preparar a postulantes de **14 a 21 años y 11 meses**: muchos son menores de edad. Hoy la cuenta se crea sin aceptar ningún acuerdo, y la app guarda **datos de salud** (peso, talla, edad y sexo) en la nube. La Ley N.° 29733 (Perú) y su reglamento exigen consentimiento previo, informado, expreso e inequívoco, y **por escrito** para datos sensibles (salud). Desde los 14 años el adolescente puede consentir él mismo, con información en lenguaje comprensible para su edad.

## Responsable de los datos (dato del usuario, verificado en eofap.edu.pe)
Escuela de Oficiales de la Fuerza Aérea del Perú (EOFAP) · Av. Jorge Chávez S/N, Base Aérea Las Palmas, Santiago de Surco, Lima · Admisión: admision@eofap.edu.pe · +51 969 261 692. A confirmar con Admisión antes de publicar.

## Enfoques considerados
1. **Casillas explícitas + registro en la base (elegido).** Prueba de qué versión aceptó cada uno y cuándo; la de salud es aparte y opcional.
2. Texto pasivo «Al registrarte aceptas…» (como Instagram). Descartado: no sirve para datos de salud de menores (exigen consentimiento expreso).
3. Consentimiento de padres. Innecesario por ley desde los 14 años; el texto recomienda conversarlo con ellos.

## Lo que ve el postulante
- **Registro con correo:** dos casillas sin marcar: Términos + Política (obligatoria) y datos de salud (opcional). Enlaces abren el texto completo sin perder lo escrito.
- **Google, cuentas existentes y cambio de versión:** pantalla «Antes de empezar» (o «Actualizamos el acuerdo») con las mismas casillas, una sola vez.
- **Texto:** «Resumen en 1 minuto» en lenguaje simple + Política de privacidad + Términos de uso. También en `/privacidad.html` (pública) y en el pie del inicio de sesión.
- **Sin autorización de salud:** antes de seguir, un aviso explica qué pasa (se borran peso, talla, edad y sexo; la sección «Tu cuerpo y nutrición» queda bloqueada; se puede autorizar después). La sección muestra «Necesita tu autorización».
- **Mi perfil → Privacidad y datos:** estado de la autorización de salud (Quitar/Autorizar, con aviso antes de borrar), leer los textos y **Eliminar mi cuenta**: aviso con todo lo que se pierde y que no se puede deshacer → **código de 6 dígitos enviado al correo** de la cuenta (para todos, también Google; pedido del usuario) → confirmación final.

## Reglas
- Casillas nunca premarcadas. Sin la obligatoria no se crea la cuenta ni se entra.
- La base guarda versión, fecha de aceptación y de autorización de salud, y un historial de cambios.
- Quitar la autorización de salud borra esos datos en el celular y en la nube (lo hace la base, no solo la app), y la app deja de subirlos.
- Eliminar la cuenta borra todo (perfil, progreso, resultados, batallón) y exige haber ingresado el código del correo en los últimos 10 minutos: la base lo comprueba con el `amr` del token (método `otp`); la contraseña o Google solos no bastan. Requiere la plantilla «Magic Link» con `{{ .Token }}` (GUIA, paso 3b).
- Si el script de la base no está instalado, la app sigue funcionando como antes (sin pantalla de acuerdo).
- Los textos los debe revisar el área legal de la EOFAP antes de publicar.

## A criterio del que construye
Redacción exacta (dentro de la ley), estilos, nombres internos.
