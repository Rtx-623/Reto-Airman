// =====================================================================
//  CONFIGURACIÓN DE SUPABASE
//  Supabase → tu proyecto → Project Settings → API (o botón "Connect")
//   · url     → "Project URL"
//   · anonKey → la clave "anon / public" (o "publishable")
//  La clave anon es PÚBLICA por diseño: es seguro ponerla aquí.
//  ⚠ NUNCA pongas aquí la clave "service_role" / "secret".
//
//  Mientras estos valores digan TU_..., la app funciona en "modo demo"
//  (sin cuentas, todo se guarda solo en el celular).
// =====================================================================
window.RADAR_CONFIG = {
  url: 'https://gaqabqjuxspufqeacpaa.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdhcWFicWp1eHNwdWZxZWFjcGFhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNTQ5NDYsImV4cCI6MjExMTczMDk0Nn0.KATU8zLgIq4A77tI12PyhFV8q1dXCbnSgkA_LZZlit4',
  google: true,   // Google activado: requiere el proveedor "Google" configurado en Supabase → Authentication → Providers
  instagram: '@eofap'   // ⚠ cuenta de Instagram a etiquetar: confirma el usuario exacto de la EOFAP
};
