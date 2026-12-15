/* =====================================================================
   AIRMAN · Textos del acuerdo de datos (Ley N.° 29733 y su reglamento)
   - Los usa la app (registro, «Antes de empezar», Mi perfil) y la página
     pública privacidad.html.
   - Si cambias el contenido de forma importante, cambia `version`: a
     todos se les pedirá aceptar de nuevo.
   - ⚠ Debe revisarlo el área legal de la EOFAP antes de publicarlo.
   ===================================================================== */
(() => {
  const C = {
    nombre: 'Escuela de Oficiales de la Fuerza Aérea del Perú (EOFAP)',
    direccion: 'Av. Jorge Chávez S/N, Base Aérea Las Palmas, Santiago de Surco, Lima, Perú',
    correo: 'admision@eofap.edu.pe',
    telefono: '+51 969 261 692',
    telLink: '+51969261692'
  };
  const contacto = `<b>${C.nombre}</b> · Departamento de Admisión<br>${C.direccion}<br>
    Correo: <a href="mailto:${C.correo}">${C.correo}</a> · Teléfono: <a href="tel:${C.telLink}">${C.telefono}</a>`;

  const resumen = `
    <ul class="lg-sum">
      <li><b>Quién cuida tus datos:</b> la EOFAP, que es la responsable de AIRMAN.</li>
      <li><b>Qué pedimos:</b> tu nombre, correo, fecha de nacimiento y un nickname. También guardamos tu avance: respuestas, puntajes, pruebas físicas y entrenamientos.</li>
      <li><b>Para qué:</b> para crear tu cuenta, comprobar tu edad y ayudarte a prepararte. No vendemos tus datos ni los usamos para publicidad.</li>
      <li><b>Quién te ve:</b> los demás postulantes solo ven tu <b>nickname</b> y los entrenamientos que tú compartes. Nunca tu nombre, correo, edad ni peso.</li>
      <li><b>Datos de salud (opcional):</b> tu peso, talla, edad y sexo solo se usan si tú lo autorizas, para calcular tu IMC y tu plan de comidas. Puedes quitar la autorización cuando quieras: se borran.</li>
      <li><b>Tus derechos:</b> puedes ver, corregir y borrar tus datos, o eliminar tu cuenta desde <b>Mi perfil</b>. Si tienes dudas, escribe a <a href="mailto:${C.correo}">${C.correo}</a>.</li>
      <li><b>Si eres menor de edad:</b> desde los 14 años puedes aceptar tú mismo, pero te recomendamos leer esto con tus padres o tutores.</li>
    </ul>`;

  const privacidad = `
    <h3>1. Quién es responsable de tus datos</h3>
    <p>El responsable del tratamiento de tus datos personales y del banco de datos de AIRMAN es la ${C.nombre}:</p>
    <p class="lg-box">${contacto}</p>

    <h3>2. Qué datos tratamos</h3>
    <ul>
      <li><b>De tu cuenta:</b> nombre y apellido, correo electrónico, fecha de nacimiento, nickname y, si la escribes, tu ciudad. Tu contraseña se guarda cifrada: nadie puede verla. Si entras con Google, recibimos tu nombre, tu correo y un identificador de tu cuenta de Google.</li>
      <li><b>De tu preparación:</b> respuestas y puntajes de la Academia, resultados de pruebas físicas, carreras, rutinas, rango y puntos.</li>
      <li><b>De Mi Batallón:</b> tus amigos, los entrenamientos que decides publicar, las reacciones «¡Arriba!» y los retos.</li>
      <li><b>Datos de salud, solo si los autorizas:</b> peso, talla, edad y sexo, que ingresas en «Tu cuerpo y nutrición».</li>
    </ul>
    <p>Las fotos que eliges al compartir un entrenamiento <b>no se suben</b> a AIRMAN: solo se usan en tu celular para crear la imagen.</p>

    <h3>3. Para qué los usamos</h3>
    <ul>
      <li>Crear tu cuenta, mantenerla segura y comprobar que tienes entre 14 y 21 años y 11 meses.</li>
      <li>Darte las preguntas, los entrenamientos y el seguimiento de tu avance.</li>
      <li>Mostrar el ranking y Mi Batallón usando solo tu nickname.</li>
      <li>Con tu autorización, calcular tu IMC, tus calorías y tu plan de comidas.</li>
      <li>Preparar estadísticas generales, sin identificar a nadie, para mejorar la preparación de los postulantes.</li>
    </ul>
    <p>Tus datos <b>no se venden</b>, <b>no se usan para publicidad</b> y no se usan para fines distintos de los de esta política.</p>

    <h3>4. Quién puede ver tus datos</h3>
    <ul>
      <li><b>Otros postulantes:</b> solo tu nickname, tus puntos en el ranking y los entrenamientos que tú publiques. Nunca tu nombre, correo, edad, ciudad ni datos de salud.</li>
      <li><b>Personal autorizado de la EOFAP</b> (administradores y docentes de AIRMAN): para administrar la app y apoyar tu preparación.</li>
      <li><b>Proveedores que nos dan el servicio</b>, solo para hacer funcionar la app: Supabase (base de datos y cuentas) y Vercel (publicación de la app). Si entras con Google, Google te identifica.</li>
    </ul>

    <h3>5. Transferencia fuera del Perú</h3>
    <p>Los servidores de estos proveedores pueden estar fuera del Perú (por ejemplo, en Estados Unidos). Al aceptar, autorizas este envío, que se hace solo para prestarte el servicio y con medidas de seguridad.</p>

    <h3>6. Tus datos de salud</h3>
    <p>El peso, la talla, la edad y el sexo son <b>datos sensibles</b>. Solo los tratamos si marcas la casilla de autorización, que es <b>opcional</b>. Si no la marcas, puedes usar todo AIRMAN menos «Tu cuerpo y nutrición». Puedes quitar la autorización en cualquier momento desde Mi perfil: tus datos de salud se borran de tu celular y de nuestra base de datos.</p>
    <p>El IMC y las calorías son <b>solo referenciales</b>. No reemplazan la evaluación de un médico ni las evaluaciones oficiales del proceso de admisión.</p>

    <h3>7. Si eres menor de edad</h3>
    <p>AIRMAN es para postulantes de 14 a 21 años y 11 meses. La ley peruana permite que, desde los 14 años, aceptes tú mismo el tratamiento de tus datos. Aun así, te recomendamos revisar esta política con tus padres o tutores. Ellos también pueden escribirnos para ejercer tus derechos.</p>

    <h3>8. Cuánto tiempo los guardamos</h3>
    <p>Mientras tu cuenta exista. Si eliminas tu cuenta, tus datos se borran de inmediato. Las copias de seguridad de nuestros proveedores pueden conservarlos un tiempo limitado, después del cual también se eliminan.</p>

    <h3>9. Tus derechos</h3>
    <p>Tienes derecho a <b>acceder</b> a tus datos, <b>rectificarlos</b>, <b>cancelarlos</b> (borrarlos) y <b>oponerte</b> a su uso, y a retirar tu consentimiento cuando quieras.</p>
    <ul>
      <li>Desde la app: en <b>Mi perfil</b> puedes corregir tu nombre y ciudad, quitar la autorización de salud y eliminar tu cuenta.</li>
      <li>Por escrito: envía un correo a <a href="mailto:${C.correo}">${C.correo}</a> desde el correo de tu cuenta, indicando qué derecho quieres ejercer. Responderemos en los plazos que fija la ley.</li>
    </ul>
    <p>Si no estás conforme con la respuesta, puedes presentar un reclamo ante la <b>Autoridad Nacional de Protección de Datos Personales</b> del Ministerio de Justicia y Derechos Humanos.</p>

    <h3>10. Seguridad</h3>
    <p>La conexión con AIRMAN está cifrada (HTTPS), las reglas de la base de datos impiden que un postulante vea los datos de otro y las contraseñas nunca se guardan a la vista.</p>

    <h3>11. Cambios en esta política</h3>
    <p>Si la cambiamos de forma importante, te lo avisaremos en la app y te pediremos aceptarla de nuevo. Versión vigente: <b>${'2026-12-15'}</b>.</p>`;

  const terminos = `
    <h3>1. Qué es AIRMAN</h3>
    <p>AIRMAN es la app oficial de la ${C.nombre} para que los postulantes se preparen para el proceso de admisión. Es gratuita.</p>

    <h3>2. Quién puede usarla</h3>
    <p>Personas de 14 años a 21 años y 11 meses. Debes dar datos verdaderos, sobre todo tu fecha de nacimiento.</p>

    <h3>3. Tu cuenta</h3>
    <ul>
      <li>Es personal: no la compartas ni le des tu contraseña a nadie.</li>
      <li>Tu nickname no puede ser ofensivo ni hacerse pasar por otra persona.</li>
      <li>Si alguien usa tu cuenta sin permiso, avísanos a <a href="mailto:${C.correo}">${C.correo}</a>.</li>
    </ul>

    <h3>4. Uso correcto</h3>
    <ul>
      <li>No hagas trampa en los puntajes ni registres entrenamientos falsos.</li>
      <li>No publiques datos de otras personas.</li>
      <li>No intentes entrar a cuentas ajenas ni dañar la app.</li>
    </ul>
    <p>La EOFAP puede suspender o eliminar las cuentas que no cumplan estas reglas.</p>

    <h3>5. Entrenamiento y salud</h3>
    <p>Los entrenamientos, el IMC y los planes de comida son <b>orientativos</b>. Antes de hacer ejercicio intenso, consulta con un médico, sobre todo si tienes alguna condición de salud. Detente si sientes dolor, mareo o falta de aire.</p>

    <h3>6. Sobre la admisión</h3>
    <p>Usar AIRMAN, tus puntajes y tu ranking <b>no garantizan</b> tu ingreso ni reemplazan los requisitos, evaluaciones y comunicados oficiales del proceso de admisión de la EOFAP.</p>

    <h3>7. Contenido</h3>
    <p>Las preguntas, textos, imágenes y el diseño de AIRMAN pertenecen a la EOFAP. Puedes usarlos para tu preparación personal, no para venderlos ni copiarlos.</p>

    <h3>8. Cambios y ley aplicable</h3>
    <p>Podemos actualizar estos términos y te avisaremos en la app. Se rigen por las leyes del Perú.</p>
    <p class="lg-box">${contacto}</p>`;

  window.LEGAL = {
    version: '2026-12-15',
    contacto, resumen, privacidad, terminos,
    terminosLabel: 'Leí y acepto los <a href="#" data-doc="terminos">Términos de uso</a> y la <a href="#" data-doc="privacidad">Política de privacidad</a>.',
    saludLabel: '<b>Opcional:</b> autorizo a la EOFAP a usar mis <b>datos de salud</b> (peso, talla, edad y sexo) para calcular mi IMC, mis calorías y mi plan de comidas. Puedo quitar esta autorización cuando quiera.',
    titulos: { resumen: 'Resumen en 1 minuto', privacidad: 'Política de privacidad', terminos: 'Términos de uso' }
  };
})();
