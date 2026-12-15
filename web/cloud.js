/* =====================================================================
   RADAR OPERATIVO · Conexión con Supabase
   - Pantalla de ingreso / registro / recuperar contraseña
   - Guarda el progreso de cada postulante en la nube
   - Carga el banco de preguntas desde la base de datos
   - Ranking y comunidad reales
   Si config.js no está configurado, no hace nada (modo demo).
   ===================================================================== */
(() => {
  const C = window.RADAR_CONFIG || {};
  const READY = C.url && C.anonKey && !/TU_PROYECTO/.test(C.url) && !/TU_ANON/.test(C.anonKey) && window.supabase;
  if (!READY) { console.info('Radar Operativo: modo demo (Supabase no configurado)'); return; }

  // ¿Volvemos de Google? (se mira antes de que Supabase limpie la dirección)
  const BACK_FROM_OAUTH = /access_token=|[?&]code=/.test(location.hash + location.search);
  const OAUTH_ERROR = /[?&#]error=/.test(location.hash + location.search);
  const sb = window.supabase.createClient(C.url, C.anonKey);
  window.sb = sb;
  const REDIRECT = location.origin + location.pathname;
  let ME = null, PROF = null, entering = false, syncT = null, lastRank = 0;
  // Acuerdo de datos: CONSENT_ON es false si la base aún no tiene el script 05 (todo sigue como antes)
  let CONSENT = null, CONSENT_ON = false;
  window.healthOk = () => !CONSENT_ON || !!(CONSENT && CONSENT.health);
  let inRecovery = /type=recovery/.test(location.hash);

  /* ---------- estilos de la pantalla de ingreso ---------- */
  const st = document.createElement('style');
  st.textContent = `
  .auth{position:absolute;inset:0;z-index:70;display:flex;flex-direction:column;padding:70px 26px 30px;overflow-y:auto;
    background:radial-gradient(500px 360px at 50% 0%,rgba(66,180,250,.16),transparent 70%),linear-gradient(180deg,#0f2a58,#081936 55%,#06132b);
    transition:opacity .45s,transform .45s}
  .auth.out{opacity:0;transform:scale(1.04);pointer-events:none}
  .auth .logo{display:block;height:180px;width:auto;max-width:70%;margin:0 auto 16px;object-fit:contain;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6)) drop-shadow(0 0 40px rgba(255,210,90,.18));animation:logoIn .9s cubic-bezier(.2,.8,.2,1) both}
  .auth .logo.fallback{width:96px;height:96px;border-radius:28px;filter:drop-shadow(0 0 30px rgba(66,180,250,.4))}
  @keyframes logoIn{from{opacity:0;transform:translateY(-14px) scale(.92)}to{opacity:1;transform:none}}
  .auth{padding-top:56px!important}
  .auth h1{text-align:center;font-size:22px;letter-spacing:.16em;font-weight:600}
  .auth .sub{text-align:center;color:var(--mut);font-size:13px;margin:6px 0 26px}
  .auth form{display:grid;gap:12px}
  .auth label{font-size:12px;color:var(--mut);display:grid;gap:6px}
  .auth input{height:48px;border-radius:14px;border:1px solid var(--line2);background:rgba(255,255,255,.04);color:var(--text);
    padding:0 14px;font:inherit;font-size:15px;outline:none;transition:border-color .2s,box-shadow .2s}
  .auth input:focus{border-color:var(--g);box-shadow:0 0 0 3px rgba(66,180,250,.15)}
  .auth .err{min-height:18px;font-size:12.5px;color:var(--red);text-align:center}
  .auth .ok{font-size:13.5px;color:#cfdfe9;text-align:center;line-height:1.5;padding:14px;border-radius:14px;background:var(--gdim);border:1px solid var(--line2)}
  .auth .links{display:flex;justify-content:space-between;font-size:13px;margin-top:4px}
  .auth .links a{color:var(--g);cursor:pointer}
  .auth .or{display:flex;align-items:center;gap:10px;color:var(--mut2);font-size:12px;margin:6px 0}
  .auth .or::before,.auth .or::after{content:"";flex:1;height:1px;background:var(--line)}
  .auth .gbtn{background:#fff;color:#1f1f1f;box-shadow:none}
  .auth .spin{width:34px;height:34px;margin:40px auto;border-radius:50%;border:3px solid var(--line2);border-top-color:var(--g);animation:spin 1s linear infinite}
  .auth .foot{margin-top:auto;padding-top:20px;text-align:center;font-size:11px;color:var(--mut2)}
  .pf input{width:100%;height:46px;border-radius:13px;border:1px solid var(--line2);background:rgba(255,255,255,.04);color:var(--text);padding:0 14px;font:inherit;outline:none;margin:6px 0 12px}
  .pf input:focus{border-color:var(--g)}
  .pf label{font-size:12px;color:var(--mut)}
  .cm{position:absolute;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);animation:cmIn .2s ease-out}
  .cm .box{width:100%;max-width:340px;border-radius:22px;padding:22px 20px 18px;background:linear-gradient(180deg,#143468,#0a1d3d);border:1px solid var(--line2);
    box-shadow:0 24px 70px rgba(0,0,0,.55);text-align:center;font-size:14px;line-height:1.55;animation:cmPop .25s cubic-bezier(.2,.8,.2,1)}
  .cm .box .btn{margin-top:10px}
  @keyframes cmIn{from{opacity:0}to{opacity:1}}
  @keyframes cmPop{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
  .ck,.auth .ck{display:flex;gap:10px;align-items:flex-start;text-align:left;font-size:12.5px;line-height:1.5;color:#cfdfe9;cursor:pointer}
  .ck input,.auth .ck input{flex:none;width:20px;height:20px;margin:1px 0 0;padding:0;accent-color:var(--g);box-shadow:none}
  .ck a,.auth .foot a,.sheet a[data-doc],.cm a{color:var(--g);cursor:pointer}
  .auth .lgsum{max-height:210px;overflow-y:auto;font-size:12.5px;line-height:1.5;color:#cfdfe9;padding:4px 14px 4px 6px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid var(--line)}
  .lg-sum{padding-left:18px;margin:8px 0}.lg-sum li{margin-bottom:7px}
  .lg-box{background:rgba(66,180,250,.08);border:1px solid rgba(66,180,250,.25);border-radius:12px;padding:10px 12px}
  .cm .box ul{text-align:left;padding-left:18px;margin:10px 0}.cm .box li{margin-bottom:5px}
  .cm .btn.danger,.btn.danger{background:rgba(255,80,80,.14);color:#ff8a8a;border:1px solid rgba(255,80,80,.4);box-shadow:none}
  .lgm{position:absolute;inset:0;z-index:95;display:flex;flex-direction:column;background:linear-gradient(180deg,#0f2a58,#081936 55%,#06132b);animation:cmIn .2s}
  .lgm .hd{display:flex;align-items:center;gap:10px;padding:calc(18px + env(safe-area-inset-top)) 18px 12px;border-bottom:1px solid var(--line)}
  .lgm .hd b{flex:1;font-size:16px}
  .lgm .bd{flex:1;overflow-y:auto;padding:6px 20px 30px;font-size:13.5px;line-height:1.6;color:#d3e2ec}
  .lgm h3{font-size:14.5px;margin:18px 0 6px;color:var(--text)}
  .lgm a{color:var(--g)}`;
  document.head.appendChild(st);

  const ov = document.createElement('div');
  ov.className = 'auth';
  document.getElementById('phone').appendChild(ov);

  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ERR = {
    'Invalid login credentials': 'Correo o contraseña incorrectos.',
    'User already registered': 'Ese correo ya está registrado. Ingresa con tu contraseña.',
    'Email not confirmed': 'Primero confirma tu correo (revisa tu bandeja y spam).',
    'Password should be at least 6 characters.': 'La contraseña debe tener al menos 6 caracteres.',
    'Unable to validate email address: invalid format': 'El correo no es válido.',
    'Email rate limit exceeded': 'Demasiados intentos. Espera unos minutos.'
  };
  const tr = (e) => (e?.code === '23505' ? 'Ese nickname ya está en uso. Elige otro.' : e?.code === 'PGRST202' ? 'La app se está actualizando. Inténtalo de nuevo en unos minutos.' : ERR[e?.message] || e?.message || 'Ocurrió un error. Inténtalo otra vez.');

  /* ---------- nickname público (lo único que se ve en el ranking) ---------- */
  const NICK_RE = /^[A-Za-z0-9_.]{3,20}$/;
  const NICK_HINT = 'De 3 a 20 caracteres: letras, números, punto o guion bajo. Sin espacios.';
  const nickField = (val = '') => `<label>Nickname (usuario público)<input name="nick" autocomplete="username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" value="${esc(val)}" placeholder="Ej. Halcon_07">
               <span style="font-size:11px;color:var(--mut2)">Es lo único que verán los demás en el ranking. ${NICK_HINT}</span></label>`;
  // Revisa formato y que nadie más lo use. Devuelve null si está libre,
  // o { msg, sug } con el problema y, si ya existe, un nickname libre sugerido.
  async function nickCheck(nick) {
    if (!NICK_RE.test(nick)) return { msg: 'Nickname no válido. ' + NICK_HINT };
    const { data, error } = await sb.rpc('nickname_available', { nick });
    if (error) throw error;
    if (data) return null;
    const s = await sb.rpc('suggest_nickname', { nick });
    return { msg: `Ya existe alguien con el nickname «${nick}».`, sug: s.data || '' };
  }
  // Muestra el problema y la sugerencia; al tocar la sugerencia se copia al campo
  function showNickErr(err, input, r) {
    err.innerHTML = esc(r.msg) + (r.sug ? `<br>Prueba con: <a class="sug" style="color:var(--g);cursor:pointer;font-weight:700;text-decoration:underline">${esc(r.sug)}</a>` : '');
    const a = err.querySelector('.sug');
    if (a) a.onclick = () => { input.value = r.sug; err.textContent = ''; input.focus(); };
  }
  // Revisa el nickname apenas el postulante termina de escribirlo
  function liveNick(form) {
    const input = form.querySelector('[name=nick]'), err = form.querySelector('.err');
    if (!input) return;
    input.addEventListener('change', async () => {
      const nick = input.value.trim();
      if (!nick) return;
      try { const r = await nickCheck(nick); if (input.value.trim() !== nick) return; r ? showNickErr(err, input, r) : (err.textContent = ''); } catch (e) {}
    });
  }
  let nickDone = null;   // se resuelve cuando el postulante guarda su nickname

  /* ---------- límite de intentos de inicio de sesión ---------- */
  const MAX_TRIES = 3;                 // intentos permitidos antes de bloquear
  const LOCK_MS = 5 * 60 * 1000;       // tiempo de bloqueo tras fallar (5 min)
  const LK = 'radar-login-lock';
  const loadLock = () => { try { return JSON.parse(localStorage.getItem(LK)) || {}; } catch (e) { return {}; } };
  const keyOf = (email) => (email || '').trim().toLowerCase();
  const lockFor = (email) => loadLock()[keyOf(email)] || { fails: 0, until: 0 };
  const setLock = (email, rec) => {
    const all = loadLock(), k = keyOf(email);
    if (rec) all[k] = rec; else delete all[k];
    try { localStorage.setItem(LK, JSON.stringify(all)); } catch (e) {}
  };
  const leftTime = (until) => { const s = Math.max(1, Math.ceil((until - Date.now()) / 1000)); return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`; };

  /* ---------- validación de edad para participar (14 años a 21 años 11 meses) ---------- */
  const MIN_MESES = 14 * 12;        // 168 → 14 años cumplidos
  const MAX_MESES = 21 * 12 + 11;   // 263 → 21 años 11 meses (antes de cumplir 22)
  const hoyISO = () => new Date().toISOString().slice(0, 10);
  const edadMeses = (fecha) => {
    const b = new Date(fecha + 'T00:00:00'); if (isNaN(b)) return null;
    const n = new Date();
    let m = (n.getFullYear() - b.getFullYear()) * 12 + (n.getMonth() - b.getMonth());
    if (n.getDate() < b.getDate()) m--;   // aún no cumple el mes en curso
    return m;
  };

  /* ---------- portón de edad: 14 años a 21 años 11 meses, para TODOS los que entran ---------- */
  let gateBlocked = false;
  const edadOk = (bd) => { const m = edadMeses(bd); return m !== null && m >= MIN_MESES && m <= MAX_MESES; };

  // Resuelve true si el postulante puede entrar. Si falta la fecha (p. ej. cuentas de Google)
  // la pide antes de entrar; si la fecha guardada no cumple la regla, niega el acceso.
  function ageGate(user) {
    const bd = user.user_metadata && user.user_metadata.birthdate;
    if (bd) {
      if (edadOk(bd)) return Promise.resolve(true);
      blockAccess('La edad para participar es de 14 a 21 años 11 meses, y tu cuenta no cumple ese requisito.');
      return Promise.resolve(false);
    }
    return new Promise((resolve) => askBirth(resolve));
  }

  // Niega el acceso: mensaje + cierre de sesión (no puede usar la app).
  function blockAccess(msg) {
    ME = null; gateBlocked = true;
    sb.auth.signOut();
    ov.classList.remove('out');
    ov.innerHTML = AUTH_TOP + `<div class="ok" style="color:var(--red)">⛔ ${esc(msg)}</div>
      <button class="btn dark" style="margin-top:16px" id="back">Volver al inicio</button>` + AUTH_FOOT;
    ov.querySelector('#back').onclick = () => location.reload();
  }

  // Pide la fecha de nacimiento (usuarios sin fecha, p. ej. de Google) antes de entrar.
  function askBirth(resolve) {
    ov.classList.remove('out');
    ov.innerHTML = AUTH_TOP + `<form novalidate>
        <p class="ok" style="margin-bottom:12px">Para participar en AIRMAN necesitamos tu fecha de nacimiento.</p>
        <label>Fecha de nacimiento<input name="birth" type="date" required max="${hoyISO()}"></label>
        <div class="err"></div>
        <button class="btn" type="submit">Continuar</button>
        <div class="links"><span></span><a id="gateOut">Cerrar sesión</a></div></form>` + AUTH_FOOT;
    const form = ov.querySelector('form'), err = form.querySelector('.err'), btn = form.querySelector('[type=submit]');
    ov.querySelector('#gateOut').onclick = () => sb.auth.signOut();
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { err.textContent = 'Ingresa tu fecha de nacimiento.'; return; }
      const bd = new FormData(form).get('birth'), m = edadMeses(bd);
      if (m === null) { err.textContent = 'Ingresa una fecha de nacimiento válida.'; return; }
      if (m < MIN_MESES) { err.textContent = 'Debes tener al menos 14 años para participar.'; return; }
      if (m > MAX_MESES) { err.textContent = 'La edad máxima para participar es 21 años y 11 meses.'; return; }
      btn.disabled = true; err.textContent = '';
      try {
        const { error } = await sb.auth.updateUser({ data: { birthdate: bd } });
        if (error) throw error;
        resolve(true);
      } catch (ex) { err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  const google = () => C.google ? `<div class="or">o</div>
      <button type="button" class="btn gbtn" id="gBtn"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44 38 46.5 31.8 46.5 24.5z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#347ca8" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg> Continuar con Google</button>` : '';

  const AUTH_TOP = `<img class="logo" src="logo-eofap.png" alt="Escudo de la EOFAP" onerror="this.onerror=null;this.src='icon.svg';this.classList.add('fallback')"><h1>AIRMAN</h1><div class="sub">Preparación para postulantes EOFAP</div>`;
  const AUTH_FOOT = `<div class="foot">${window.LEGAL ? '<a data-doc="privacidad">Privacidad</a> · <a data-doc="terminos">Términos de uso</a><br>' : ''}«Siempre Arriba»</div>`;

  function view(v, msg = '') {
    ov.classList.remove('out');
    const top = AUTH_TOP, foot = AUTH_FOOT;
    if (v === 'loading') { ov.innerHTML = top + '<div class="spin"></div>'; return; }
    if (v === 'check') {
      ov.innerHTML = top + `<div class="ok">📩 Te enviamos un correo a <b>${esc(msg)}</b>.<br>Ábrelo y toca el enlace para activar tu cuenta. Luego vuelve aquí e ingresa.</div>
        <button class="btn dark" style="margin-top:16px" id="back">Volver a ingresar</button>` + foot;
      ov.querySelector('#back').onclick = () => view('login'); return;
    }
    const F = {
      login: { t: 'Ingresar', f: `<label>Correo<input name="email" type="email" autocomplete="email" required></label>
               <label>Contraseña<input name="pass" type="password" autocomplete="current-password" required minlength="6"></label>`,
               l: `<a data-v="reset">¿Olvidaste tu contraseña?</a><a data-v="signup">Crear cuenta</a>` },
      signup: { t: 'Crear cuenta', f: `<label>Nombre y apellido (privado)<input name="name" autocomplete="name" required maxlength="60"></label>
               ${nickField()}
               <label>Correo<input name="email" type="email" autocomplete="email" required></label>
               <label>Fecha de nacimiento<input name="birth" type="date" required max="${hoyISO()}"></label>
               <label>Contraseña (mínimo 6 caracteres)<input name="pass" type="password" autocomplete="new-password" required minlength="6"></label>
               ${consentBoxes()}`,
               l: `<span></span><a data-v="login">Ya tengo cuenta</a>` },
      reset: { t: 'Enviar enlace', f: `<label>Correo de tu cuenta<input name="email" type="email" autocomplete="email" required></label>`,
               l: `<span></span><a data-v="login">Volver</a>` },
      nick: { t: 'Guardar y entrar', f: `<div class="ok" style="text-align:left">Elige tu <b>nickname</b>: es el nombre con el que aparecerás en el ranking. Tu nombre, correo y datos personales no se muestran a nadie.</div>
               ${nickField()}`, l: `<span></span><a id="nickOut">Cerrar sesión</a>` },
      newpass: { t: 'Guardar contraseña', f: `<label>Nueva contraseña<input name="pass" type="password" autocomplete="new-password" required minlength="6"></label>`, l: '' }
    }[v];
    ov.innerHTML = top + `<form novalidate>${F.f}<div class="err">${esc(msg)}</div><button class="btn" type="submit">${F.t}</button>
      ${v === 'login' || v === 'signup' ? google() : ''}<div class="links">${F.l}</div></form>` + foot;
    ov.querySelectorAll('[data-v]').forEach((a) => (a.onclick = () => view(a.dataset.v)));
    const out = ov.querySelector('#nickOut');
    if (out) out.onclick = async () => { await sb.auth.signOut(); location.reload(); };
    const g = ov.querySelector('#gBtn');
    if (g) g.onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT } });
    const form = ov.querySelector('form');
    liveNick(form);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form)), btn = form.querySelector('[type=submit]'), err = form.querySelector('.err');
      if (!form.checkValidity()) { err.textContent = d.nick?.trim() && !NICK_RE.test(d.nick.trim()) ? 'Nickname no válido. ' + NICK_HINT : 'Completa todos los campos correctamente.'; return; }
      btn.disabled = true; err.textContent = '';
      try {
        if (v === 'login') {
          const email = d.email.trim();
          const rec = lockFor(email);
          // ¿sigue bloqueado por intentos previos?
          if (rec.until && Date.now() < rec.until) {
            err.textContent = `⛔ Demasiados intentos fallidos. Vuelve a intentar en ${leftTime(rec.until)}.`;
            btn.disabled = false; return;
          }
          const { error } = await sb.auth.signInWithPassword({ email, password: d.pass });
          if (error) {
            // solo contamos como intento fallido cuando la contraseña/correo son incorrectos
            if (error.message === 'Invalid login credentials') {
              const fails = (rec.fails || 0) + 1;
              if (fails >= MAX_TRIES) {
                setLock(email, { fails: 0, until: Date.now() + LOCK_MS });
                err.textContent = `⛔ Superaste los ${MAX_TRIES} intentos. Cuenta bloqueada por ${Math.round(LOCK_MS / 60000)} min.`;
              } else {
                setLock(email, { fails, until: 0 });
                const left = MAX_TRIES - fails;
                err.textContent = `Correo o contraseña incorrectos. Te queda${left === 1 ? '' : 'n'} ${left} intento${left === 1 ? '' : 's'}.`;
              }
              btn.disabled = false; return;
            }
            throw error; // otros errores (correo sin confirmar, red, etc.): flujo normal
          }
          setLock(email, null); // inicio correcto: limpia el contador
        } else if (v === 'signup') {
          // Edad permitida para participar: de 14 años a 21 años 11 meses
          const m = edadMeses(d.birth);
          if (m === null) { err.textContent = 'Ingresa una fecha de nacimiento válida.'; btn.disabled = false; return; }
          if (m < MIN_MESES) { err.textContent = 'Debes tener al menos 14 años para participar.'; btn.disabled = false; return; }
          if (m > MAX_MESES) { err.textContent = 'La edad máxima para participar es 21 años y 11 meses.'; btn.disabled = false; return; }
          // Acuerdo de datos: los términos son obligatorios; la salud es opcional (con aviso)
          if (window.LEGAL && !d.terms) { err.textContent = 'Para crear tu cuenta debes aceptar los Términos de uso y la Política de privacidad.'; btn.disabled = false; return; }
          if (window.LEGAL && !d.health && !(await noHealthWarn(false))) { btn.disabled = false; return; }
          const nick = d.nick.trim();
          const bad = await nickCheck(nick);
          if (bad) { showNickErr(err, form.querySelector('[name=nick]'), bad); btn.disabled = false; return; }
          const consent = window.LEGAL ? { version: LEGAL.version, health: !!d.health, at: new Date().toISOString() } : undefined;
          const { data, error } = await sb.auth.signUp({ email: d.email.trim(), password: d.pass, options: { data: { full_name: d.name.trim(), nickname: nick, birthdate: d.birth, consent }, emailRedirectTo: REDIRECT } });
          if (error) throw error;
          if (!data.session) return view('check', d.email.trim());
        } else if (v === 'nick') {
          const nick = d.nick.trim();
          const bad = await nickCheck(nick);
          if (bad) { showNickErr(err, form.querySelector('[name=nick]'), bad); btn.disabled = false; return; }
          const { error } = await sb.from('profiles').update({ nickname: nick }).eq('id', ME.id);
          if (error) throw error;
          PROF.nickname = nick;
          view('loading');
          nickDone?.();
          return;
        } else if (v === 'reset') {
          const { error } = await sb.auth.resetPasswordForEmail(d.email.trim(), { redirectTo: REDIRECT });
          if (error) throw error;
          return view('check', d.email.trim());
        } else if (v === 'newpass') {
          const { data, error } = await sb.auth.updateUser({ password: d.pass });
          if (error) throw error;
          toast(`${ic('check', 16)} Contraseña actualizada`);
          inRecovery = false;
          return enter(data.user);
        }
      } catch (ex) { err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  /* ---------- estado inicial de un postulante nuevo (todo en cero) ---------- */
  const fresh = () => defaults(); // todo en cero: solo datos reales del postulante
  const cloudPts = () => myPts();
  const COLORS = ['#ffd166', '#8ecae6', '#f4a261', '#cdb4db', '#6d9fbe', '#f28482', '#42b4fa'];
  const color = (id) => COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const short = (n) => { const p = (n || 'Postulante').trim().split(/\s+/); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); };
  const level = (p) => rankOf(p).name;

  async function refreshRank(force) {
    if (!ME || (!force && Date.now() - lastRank < 15000)) return;
    lastRank = Date.now();
    const [r, lb, cm] = await Promise.all([sb.rpc('my_rank'), sb.rpc('get_leaderboard', { lim: 20 }), sb.rpc('community_stats')]);
    if (r.data?.[0]) { window.CLOUD_RANK = Number(r.data[0].pos); window.CLOUD_TOTAL = Math.max(1, Number(r.data[0].total)); }
    if (lb.data) window.CLOUD_LB = lb.data.map((u) => ({ n: u.user_id === ME.id ? 'Tú' : (u.nickname || 'Postulante'), c: color(u.user_id), lv: level(u.points), p: u.points, me: u.user_id === ME.id }));
    if (cm.data?.[0]) window.CLOUD_COMM = { total: Number(cm.data[0].total), online: Math.max(1, Number(cm.data[0].online)) };
  }

  async function loadQuestions() {
    const { data, error } = await sb.from('questions').select('subject,question,options,answer,explanation').eq('active', true);
    if (error || !data?.length) return;
    const by = {};
    data.forEach((q) => (by[q.subject] ||= []).push([q.question, q.options, q.answer, q.explanation || '']));
    Object.keys(by).forEach((k) => { if (Q[k]) Q[k] = by[k]; });
  }

  async function loadNews() {
    const { data } = await sb.from('announcements').select('id,title,body,created_at').eq('active', true).order('created_at', { ascending: false }).limit(3);
    window.CLOUD_NEWS = data || [];
  }

  async function push() {
    if (!ME) return;
    const { tab, ...data } = S;
    if (!window.healthOk()) delete data.body;            // sin autorización, los datos de salud no se suben
    const { error } = await sb.from('progress').upsert({
      user_id: ME.id, data, points: cloudPts(), answered: S.answered, correct: S.correct, updated_at: new Date().toISOString()
    });
    if (error) console.warn('No se pudo guardar en la nube:', error.message);
    else refreshRank();
  }
  window.onSave = () => { if (!ME) return; clearTimeout(syncT); syncT = setTimeout(push, 1200); };
  window.addEventListener('pagehide', () => { if (syncT) { clearTimeout(syncT); push(); } });

  window.logAttempt = (kind, subject, correct, total) => ME && sb.from('attempts').insert({ kind, subject, correct, total }).then(({ error }) => error && console.warn(error.message));
  window.logFit = (test, value, score) => ME && sb.from('fitness_results').insert({ test, value, score }).then(({ error }) => error && console.warn(error.message));

  async function enter(user) {
    if (entering || ME?.id === user.id) return;
    entering = true;
    view('loading');
    try {
      // portón de edad: debe cumplir 14 a 21 años 11 meses antes de cargar nada
      if (!(await ageGate(user))) { entering = false; return; }
      // acuerdo de datos: aceptarlo antes de cargar nada
      if (!(await consentGate(user))) { entering = false; return; }
      ME = user;
      KEY = 'radar-eofap-v2:' + user.id;
      const [p, g] = await Promise.all([
        sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        sb.from('progress').select('data').eq('user_id', user.id).maybeSingle()
      ]);
      PROF = p.data || { full_name: user.email, role: 'postulante', email: user.email };
      // Nickname obligatorio: cuentas antiguas o creadas con Google lo eligen aquí
      if (p.data && !PROF.nickname) {
        await new Promise((ok) => { nickDone = ok; view('nick'); });
        nickDone = null;
      }
      const cloud = g.data?.data;
      let local = null; try { local = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      const base = cloud && Object.keys(cloud).length ? cloud : local || {};
      S = Object.assign(fresh(), base, { tab: S.tab || 'radar' });
      if (!window.healthOk() && S.body) delete S.body;     // sin autorización: se borran del celular
      rollover();
      await Promise.all([loadQuestions(), refreshRank(true), loadNews()]);
      const btn = document.getElementById('meBtn');
      btn.hidden = false; btn.textContent = (PROF.full_name || 'C').trim()[0].toUpperCase();
      history.replaceState(null, '', location.pathname); // limpia tokens de la URL
      ov.classList.add('out');
      window.BAT && BAT.init(sb, user.id);
      render(S.tab);
      save();
      if (!cloud || !Object.keys(cloud).length) toast(`${ic('target', 16)} ¡Bienvenido, ${esc(short(PROF.full_name))}!`);
      resumeGoogleNick();
      resumeGoogleDelete();
    } catch (ex) {
      ME = null; view('login', tr(ex));
    } finally { entering = false; }
  }

  /* ---------- perfil ---------- */
  document.getElementById('meBtn').onclick = () => {
    if (!PROF) return;
    const staff = PROF.role === 'admin' || PROF.role === 'docente';
    openSheet(head('users', 'Mi perfil', esc(PROF.email || ME.email)), `
      <div class="card glow row" style="gap:14px"><div class="av" style="width:54px;height:54px;font-size:22px;background:${color(ME.id)};margin:0">${esc((PROF.full_name || 'C')[0].toUpperCase())}</div>
        <div style="flex:1"><h4>${esc(PROF.full_name)}</h4><div class="mut" style="font-size:12.5px">@${esc(PROF.nickname || '—')}</div><span class="chip" style="margin-top:6px">${esc(PROF.role)}</span></div></div>
      <div class="card" style="margin-top:12px;padding:14px 16px"><div class="row between" style="gap:10px">
        <div style="min-width:0"><div class="mut" style="font-size:12px">Nickname (público, aparece en el ranking)</div><b style="font-size:16px">@${esc(PROF.nickname || '—')}</b>
          <div class="mut" style="font-size:11.5px;margin-top:3px">${(PROF.nickname_changes || 0) >= 1 ? 'Ya usaste tu único cambio de nickname.' : 'Puedes cambiarlo solo 1 vez.'}</div></div>
        <button type="button" class="btn ghost" id="nickChg" style="width:auto;padding:0 14px;height:40px;font-size:13px;flex:none">Cambiar</button></div></div>
      <form class="pf" id="pf" style="margin-top:12px"><label>Nombre y apellido (privado)</label><input name="full_name" value="${esc(PROF.full_name)}" maxlength="60" required>
        <label>Ciudad</label><input name="city" value="${esc(PROF.city || '')}" maxlength="40" placeholder="Ej. Lima">
        <button class="btn" type="submit">Guardar cambios</button></form>
      ${staff ? `<a class="btn ghost" style="margin-top:12px;text-decoration:none" href="admin.html">${ic('chart', 16)} Panel de administración</a>` : ''}
      ${privacyCard()}
      <button class="btn dark" style="margin-top:12px" id="logout">Cerrar sesión</button>
      ${CONSENT_ON ? '<button class="btn danger" style="margin-top:10px" id="delAcc">Eliminar mi cuenta</button>' : ''}`);
    document.getElementById('pf').onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      d.full_name = d.full_name.trim(); d.city = d.city.trim();
      if (!d.full_name) return toast('Escribe tu nombre');
      const { error } = await sb.from('profiles').update({ full_name: d.full_name, city: d.city }).eq('id', ME.id);
      if (error) return toast(esc(tr(error)));
      Object.assign(PROF, d); document.getElementById('meBtn').textContent = d.full_name[0].toUpperCase();
      toast(`${ic('check', 16)} Perfil actualizado`); refreshRank(true);
    };
    document.getElementById('nickChg').onclick = () => {
      if ((PROF.nickname_changes || 0) < 1) return changeNick();
      const m = centerBox(`<div style="font-size:34px;line-height:1">⛔</div>
        <h4 style="margin:10px 0 6px;font-size:17px">No puedes cambiar tu nickname</h4>
        <div class="mut">Ya cambiaste tu nickname una vez. No se puede cambiar de nuevo.</div>
        <button class="btn" data-ok>Entendido</button>`);
      m.querySelector('[data-ok]').onclick = () => m.remove();
    };
    document.getElementById('logout').onclick = async () => { await push(); await sb.auth.signOut(); location.reload(); };
    const hl = document.getElementById('hlBtn');
    if (hl) hl.onclick = () => (window.healthOk() ? revokeHealth() : window.askHealth());
    const del = document.getElementById('delAcc');
    if (del) del.onclick = deleteAccount;
  };

  /* ---------- ventana emergente centrada ---------- */
  function centerBox(html) {
    const m = document.createElement('div');
    m.className = 'cm';
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`;
    document.getElementById('phone').appendChild(m);
    return m;
  }

  /* ---------- cambio único de nickname (pide contraseña o Google, y confirmación) ---------- */
  // Cuentas creadas solo con Google no tienen contraseña: confirman eligiendo su cuenta de Google.
  const googleOnly = () => {
    const pr = ME?.app_metadata?.providers || [ME?.app_metadata?.provider];
    return pr.includes('google') && !pr.includes('email');
  };
  const NICK_PENDING = 'airman-nick-pendiente';
  const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function changeNickGoogle() {
    openSheet(head('users', 'Cambiar nickname', 'Paso 1 de 2 · verifica que eres tú'), `
      <div class="card" style="padding:12px 14px;font-size:13px;line-height:1.5">Tu nickname actual es <b>@${esc(PROF.nickname)}</b>. Solo puedes cambiarlo <b>una vez</b>.</div>
      <form class="pf auth-like" id="nkf" novalidate style="margin-top:12px">
        <label>Nuevo nickname</label><input name="nick" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" autocomplete="off" placeholder="Ej. Halcon_07">
        <div class="mut" style="font-size:11px;margin:-6px 0 12px">${NICK_HINT}</div>
        <div class="mut" style="font-size:12.5px;line-height:1.5;margin-bottom:10px">Entraste con Google, así que confirmarás que eres tú eligiendo tu cuenta de Google (<b>${esc(PROF.email || ME.email)}</b>).</div>
        <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);text-align:center;margin-bottom:10px"></div>
        <button class="btn" type="submit" style="background:#fff;color:#1f1f1f">${G_ICON} Confirmar con Google</button>
        <button class="btn dark" type="button" id="nkCancel" style="margin-top:10px">Cancelar</button></form>`);
    const form = document.getElementById('nkf'), err = form.querySelector('.err'), input = form.nick;
    liveNick(form);
    document.getElementById('nkCancel').onclick = () => document.getElementById('meBtn').click();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const nick = input.value.trim(), btn = form.querySelector('[type=submit]');
      if (!NICK_RE.test(nick)) { err.textContent = 'Nickname no válido. ' + NICK_HINT; return; }
      if (nick.toLowerCase() === (PROF.nickname || '').toLowerCase()) { err.textContent = 'Ese ya es tu nickname. Escribe uno nuevo.'; return; }
      btn.disabled = true; err.textContent = '';
      try {
        const bad = await nickCheck(nick);
        if (bad) { showNickErr(err, input, bad); btn.disabled = false; return; }
        await push();                                       // guarda el progreso antes de salir a Google
        sessionStorage.setItem(NICK_PENDING, JSON.stringify({ nick, uid: ME.id, t: Date.now() }));
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT, queryParams: { prompt: 'select_account' } } });
        if (error) throw error;
      } catch (ex) { sessionStorage.removeItem(NICK_PENDING); err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  // Al volver de Google: solo sigue si volvió la MISMA cuenta, recién confirmada y hace menos de 10 min.
  function resumeGoogleNick() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem(NICK_PENDING)); } catch (e) {}
    sessionStorage.removeItem(NICK_PENDING);
    if (!p) return;
    if (!BACK_FROM_OAUTH || OAUTH_ERROR || Date.now() - p.t > 10 * 60000) {
      return toast(`${ic('x', 16)} No se confirmó con Google. Tu nickname no cambió.`);
    }
    if (p.uid !== ME.id) return toast(`${ic('x', 16)} Elegiste otra cuenta de Google. El nickname no cambió.`);
    if ((PROF.nickname_changes || 0) >= 1) return;
    confirmNick(p.nick, 'Cuenta de Google verificada');
  }

  function changeNick() {
    if (googleOnly()) return changeNickGoogle();
    const email = PROF.email || ME.email;
    openSheet(head('users', 'Cambiar nickname', 'Paso 1 de 2 · verifica que eres tú'), `
      <div class="card" style="padding:12px 14px;font-size:13px;line-height:1.5">Tu nickname actual es <b>@${esc(PROF.nickname)}</b>. Solo puedes cambiarlo <b>una vez</b>.</div>
      <form class="pf auth-like" id="nkf" novalidate style="margin-top:12px">
        <label>Nuevo nickname</label><input name="nick" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" autocomplete="off" placeholder="Ej. Halcon_07">
        <div class="mut" style="font-size:11px;margin:-6px 0 12px">${NICK_HINT}</div>
        <label>Contraseña de tu cuenta</label><input name="pass" type="password" required minlength="6" autocomplete="current-password">
        <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);text-align:center;margin-bottom:10px"></div>
        <button class="btn" type="submit">Continuar</button>
        <button class="btn dark" type="button" id="nkCancel" style="margin-top:10px">Cancelar</button></form>`);
    const form = document.getElementById('nkf'), err = form.querySelector('.err'), input = form.nick;
    liveNick(form);
    document.getElementById('nkCancel').onclick = () => document.getElementById('meBtn').click();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const nick = input.value.trim(), pass = form.pass.value, btn = form.querySelector('[type=submit]');
      if (!NICK_RE.test(nick)) { err.textContent = 'Nickname no válido. ' + NICK_HINT; return; }
      if (nick.toLowerCase() === (PROF.nickname || '').toLowerCase()) { err.textContent = 'Ese ya es tu nickname. Escribe uno nuevo.'; return; }
      if (pass.length < 6) { err.textContent = 'Escribe la contraseña de tu cuenta.'; return; }
      const rec = lockFor(email);
      if (rec.until && Date.now() < rec.until) { err.textContent = `⛔ Demasiados intentos fallidos. Vuelve a intentar en ${leftTime(rec.until)}.`; return; }
      btn.disabled = true; err.textContent = '';
      try {
        const bad = await nickCheck(nick);
        if (bad) { showNickErr(err, input, bad); btn.disabled = false; return; }
        // Confirma que es el dueño de la cuenta: vuelve a iniciar sesión con su contraseña
        const { error } = await sb.auth.signInWithPassword({ email, password: pass });
        if (error) {
          if (error.message !== 'Invalid login credentials') throw error;
          const fails = (rec.fails || 0) + 1;
          if (fails >= MAX_TRIES) {
            setLock(email, { fails: 0, until: Date.now() + LOCK_MS });
            err.textContent = `⛔ Superaste los ${MAX_TRIES} intentos. Cuenta bloqueada por ${Math.round(LOCK_MS / 60000)} min.`;
          } else {
            setLock(email, { fails, until: 0 });
            const left = MAX_TRIES - fails;
            err.textContent = `Contraseña incorrecta. Te queda${left === 1 ? '' : 'n'} ${left} intento${left === 1 ? '' : 's'}.`;
          }
          btn.disabled = false; return;
        }
        setLock(email, null);
        confirmNick(nick);
      } catch (ex) { err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  function confirmNick(nick, ok = 'Contraseña verificada') {
    const m = centerBox(`<div style="font-size:13px;color:var(--g)">✅ ${ok}</div>
      <h4 style="margin:10px 0 8px;font-size:17px">¿Seguro que quieres cambiar tu nickname?</h4>
      <div>De <b>@${esc(PROF.nickname)}</b> a <b>@${esc(nick)}</b></div>
      <div style="margin-top:10px"><b style="color:var(--red)">Este cambio solo se puede hacer una vez.</b> Después no podrás volver a cambiar tu nickname.</div>
      <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);margin-top:8px"></div>
      <button class="btn" data-yes>Sí, cambiar mi nickname</button>
      <button class="btn dark" data-no>Cancelar</button>`);
    const close = () => m.remove();
    m.querySelector('[data-no]').onclick = () => { close(); document.getElementById('meBtn').click(); };
    m.querySelector('[data-yes]').onclick = async (e) => {
      e.target.disabled = true;
      const { error } = await sb.from('profiles').update({ nickname: nick }).eq('id', ME.id);
      if (error) { m.querySelector('.err').textContent = tr(error); e.target.disabled = false; return; }
      PROF.nickname = nick; PROF.nickname_changes = (PROF.nickname_changes || 0) + 1;
      close();
      refreshRank(true);
      document.getElementById('meBtn').click();
      toast(`${ic('check', 16)} Ahora eres @${esc(nick)}`);
    };
  }

  /* =================== ACUERDO DE DATOS (Ley N.° 29733) ===================
     · Al registrarse con correo: casillas en el formulario (se guardan en la cuenta
       y se registran en la base al primer ingreso).
     · Google, cuentas existentes y versión nueva del texto: pantalla «Antes de empezar».
     · La salud es opcional: si no se autoriza o se quita, se avisa antes y se borran
       peso, talla, edad y sexo (la base también los borra de la nube).
     · Eliminar la cuenta: aviso → verificar identidad → confirmación final. */
  const NOT_INSTALLED = (e) => ['PGRST205', 'PGRST202', '42P01', '42883'].includes(e?.code);

  const consentBoxes = () => window.LEGAL ? `
    <label class="ck"><input type="checkbox" name="terms"><span>${LEGAL.terminosLabel}</span></label>
    <label class="ck"><input type="checkbox" name="health"><span>${LEGAL.saludLabel}</span></label>` : '';

  // Texto completo en una ventana encima de todo (no se pierde lo escrito en el formulario)
  function docModal(kind) {
    if (!window.LEGAL) return;
    const m = document.createElement('div');
    m.className = 'lgm';
    const body = kind === 'privacidad' ? `<h3>${LEGAL.titulos.resumen}</h3>${LEGAL.resumen}${LEGAL.privacidad}` : LEGAL[kind];
    m.innerHTML = `<div class="hd" role="dialog" aria-modal="true"><b>${LEGAL.titulos[kind]}</b>
      <button type="button" class="btn dark" style="width:auto;height:38px;padding:0 16px">Cerrar</button></div>
      <div class="bd">${body}<p class="mut" style="font-size:12px;margin-top:18px">Versión ${LEGAL.version}</p></div>`;
    m.querySelector('.hd button').onclick = () => m.remove();
    document.getElementById('phone').appendChild(m);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-doc]');
    if (!a) return;
    e.preventDefault();          // evita que el enlace marque la casilla
    docModal(a.dataset.doc);
  });

  // Aviso cuando no se autoriza la salud. Devuelve true si decide continuar sin autorizar.
  function noHealthWarn(hadData) {
    return new Promise((ok) => {
      const m = centerBox(`<div style="font-size:34px;line-height:1">⚠️</div>
        <h4 style="margin:10px 0 6px;font-size:17px">Sin autorización de datos de salud</h4>
        <div style="text-align:left">Si continúas sin autorizarlo:
          <ul>${hadData ? '<li>Se <b>borrarán</b> tu peso, talla, edad y sexo guardados, en tu celular y en la nube.</li>' : ''}
            <li>La sección <b>«Tu cuerpo y nutrición»</b> quedará bloqueada.</li>
            <li>No se calcularán tu IMC, tus calorías ni tu plan de comidas.</li>
            <li>Todo lo demás de AIRMAN funciona igual.</li></ul>
          Puedes autorizarlo después desde <b>Mi perfil</b>.</div>
        <button class="btn ${hadData ? 'danger' : ''}" data-go>${hadData ? 'Sí, borrar mis datos de salud' : 'Continuar sin autorizar'}</button>
        <button class="btn dark" data-back>Volver</button>`);
      m.querySelector('[data-go]').onclick = () => { m.remove(); ok(true); };
      m.querySelector('[data-back]').onclick = () => { m.remove(); ok(false); };
    });
  }

  // ¿Tiene datos de salud guardados (en el celular o en la nube)?
  async function hasBodyData(uid) {
    try { if (JSON.parse(localStorage.getItem('radar-eofap-v2:' + uid))?.body) return true; } catch (e) {}
    const { data } = await sb.from('progress').select('data').eq('user_id', uid).maybeSingle();
    return !!data?.data?.body;
  }

  async function consentGate(user) {
    if (!window.LEGAL) return true;
    const { data, error } = await sb.from('consents').select('version,health').eq('user_id', user.id).maybeSingle();
    if (error) {
      if (NOT_INSTALLED(error)) { CONSENT_ON = false; return true; }   // la base aún no tiene el script 05
      throw error;
    }
    CONSENT_ON = true;
    if (data && data.version === LEGAL.version) { CONSENT = data; return true; }
    // Se registró con correo y ya aceptó en el formulario: se registra ahora, sin volver a preguntar
    const md = user.user_metadata && user.user_metadata.consent;
    if (!data && md && md.version === LEGAL.version) {
      const { error: e2 } = await sb.rpc('consent_accept', { p_version: LEGAL.version, p_health: !!md.health });
      if (!e2) { CONSENT = { version: LEGAL.version, health: !!md.health }; return true; }
    }
    return new Promise((resolve) => askConsent(user, data, resolve));
  }

  function askConsent(user, prev, resolve) {
    const upd = !!prev;
    ov.classList.remove('out');
    ov.innerHTML = AUTH_TOP + `<form novalidate>
        <h2 style="font-size:18px;text-align:center;margin:0">${upd ? 'Actualizamos el acuerdo de datos' : 'Antes de empezar'}</h2>
        <p class="ok" style="text-align:left;margin:0">${upd ? 'Cambiamos cómo explicamos el uso de tus datos. Léelo y acéptalo para seguir usando AIRMAN.'
          : 'AIRMAN es la app oficial de la EOFAP. Lee cómo cuidamos tus datos y acepta el acuerdo para continuar.'}</p>
        <div class="lgsum"><b style="display:block;margin:8px 6px 0">${LEGAL.titulos.resumen}</b>${LEGAL.resumen}</div>
        ${consentBoxes()}
        <div class="err"></div>
        <button class="btn" type="submit">Aceptar y continuar</button>
        <div class="links"><a data-doc="privacidad">Leer la política completa</a><a id="cOut">Cerrar sesión</a></div></form>` + AUTH_FOOT;
    const form = ov.querySelector('form'), err = form.querySelector('.err'), btn = form.querySelector('[type=submit]');
    ov.querySelector('#cOut').onclick = () => { resolve(false); sb.auth.signOut(); };
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!form.terms.checked) { err.textContent = 'Para usar AIRMAN debes aceptar los Términos de uso y la Política de privacidad.'; return; }
      btn.disabled = true; err.textContent = '';
      const health = form.health.checked;
      try {
        if (!health && !(await noHealthWarn(await hasBodyData(user.id)))) { btn.disabled = false; return; }
        const { error } = await sb.rpc('consent_accept', { p_version: LEGAL.version, p_health: health });
        if (error) throw error;
        CONSENT = { version: LEGAL.version, health };
        view('loading');
        resolve(true);
      } catch (ex) { err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  // Autorizar la salud (desde «Tu cuerpo y nutrición» o Mi perfil)
  window.askHealth = () => {
    if (!CONSENT_ON || !ME) return;
    const m = centerBox(`<div style="font-size:32px;line-height:1">🩺</div>
      <h4 style="margin:10px 0 6px;font-size:17px">Autorizar tus datos de salud</h4>
      <div style="text-align:left">${LEGAL.saludLabel.replace('<b>Opcional:</b> autorizo', 'Autorizo')}
        <div class="mut" style="font-size:12px;margin-top:8px">Detalles en la <a data-doc="privacidad">Política de privacidad</a>.</div></div>
      <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);margin-top:8px"></div>
      <button class="btn" data-yes>Autorizo</button>
      <button class="btn dark" data-no>Ahora no</button>`);
    m.querySelector('[data-no]').onclick = () => m.remove();
    m.querySelector('[data-yes]').onclick = async (e) => {
      e.target.disabled = true;
      const { error } = await sb.rpc('consent_health', { p_on: true });
      if (error) { m.querySelector('.err').textContent = tr(error); e.target.disabled = false; return; }
      CONSENT.health = true;
      m.remove();
      if (document.getElementById('sheet')?.classList.contains('on')) closeSheet(); else render(S.tab);
      toast(`${ic('check', 16)} Autorización guardada. Ya puedes ingresar tu peso y talla.`);
    };
  };

  function privacyCard() {
    if (!window.LEGAL) return '';
    const ok = window.healthOk();
    return `<div class="card" style="margin-top:12px;padding:14px 16px">
      <div class="mut" style="font-size:12px;margin-bottom:8px">Privacidad y datos</div>
      ${CONSENT_ON ? `<div class="row between" style="gap:10px"><div style="min-width:0"><b style="font-size:14px">Datos de salud</b>
          <div class="mut" style="font-size:11.5px;margin-top:2px">${ok ? 'Autorizado: peso, talla, edad y sexo' : 'No autorizado: «Tu cuerpo y nutrición» está bloqueada'}</div></div>
        <button type="button" class="btn ghost" id="hlBtn" style="width:auto;padding:0 14px;height:38px;font-size:13px;flex:none">${ok ? 'Quitar' : 'Autorizar'}</button></div>` : ''}
      <div class="row" style="gap:16px;margin-top:10px;font-size:13px;flex-wrap:wrap"><a data-doc="privacidad" href="#">Política de privacidad</a><a data-doc="terminos" href="#">Términos de uso</a></div></div>`;
  }

  function revokeHealth() {
    const m = centerBox(`<div style="font-size:34px;line-height:1">⚠️</div>
      <h4 style="margin:10px 0 6px;font-size:17px">¿Quitar la autorización de tus datos de salud?</h4>
      <div style="text-align:left">Si la quitas:
        <ul><li>Se <b>borrarán</b> tu peso, talla, edad y sexo, en tu celular y en la nube.</li>
          <li>La sección <b>«Tu cuerpo y nutrición»</b> quedará bloqueada.</li>
          <li>Ya no se calcularán tu IMC, tus calorías ni tu plan de comidas.</li></ul>
        Puedes volver a autorizarlo cuando quieras, pero tendrás que ingresar tus datos de nuevo.</div>
      <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);margin-top:8px"></div>
      <button class="btn danger" data-yes>Sí, quitar y borrar mis datos de salud</button>
      <button class="btn dark" data-no>Cancelar</button>`);
    m.querySelector('[data-no]').onclick = () => m.remove();
    m.querySelector('[data-yes]').onclick = async (e) => {
      e.target.disabled = true;
      const { error } = await sb.rpc('consent_health', { p_on: false });
      if (error) { m.querySelector('.err').textContent = tr(error); e.target.disabled = false; return; }
      CONSENT.health = false;
      delete S.body; save();
      m.remove();
      document.getElementById('meBtn').click();
      toast(`${ic('check', 16)} Autorización quitada. Tus datos de salud se borraron.`);
    };
  }

  /* ---------- eliminar la cuenta ---------- */
  const DEL_PENDING = 'airman-borrar-pendiente';
  function deleteAccount() {
    const m = centerBox(`<div style="font-size:34px;line-height:1">⚠️</div>
      <h4 style="margin:10px 0 6px;font-size:17px">¿Eliminar tu cuenta?</h4>
      <div style="text-align:left">Se borrará <b>para siempre</b>:
        <ul><li>Tu progreso, tus puntos y tu rango.</li>
          <li>Tu lugar en el ranking y tu nickname <b>@${esc(PROF.nickname || '—')}</b>.</li>
          <li>Tu batallón: amigos, publicaciones, «¡Arriba!» y retos.</li>
          <li>Tus resultados de pruebas físicas y entrenamientos.</li>
          <li>Tus datos personales y de salud.</li></ul>
        <b style="color:var(--red)">Esta acción no se puede deshacer.</b></div>
      <button class="btn danger" data-go>Continuar</button>
      <button class="btn dark" data-no>Cancelar</button>`);
    m.querySelector('[data-no]').onclick = () => m.remove();
    m.querySelector('[data-go]').onclick = () => { m.remove(); googleOnly() ? deleteGoogle() : deletePassword(); };
  }

  function deletePassword() {
    const email = PROF.email || ME.email;
    openSheet(head('users', 'Eliminar mi cuenta', 'Paso 1 de 2 · verifica que eres tú'), `
      <form class="pf auth-like" id="dlf" novalidate>
        <label>Contraseña de tu cuenta</label><input name="pass" type="password" required minlength="6" autocomplete="current-password">
        <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);text-align:center;margin-bottom:10px"></div>
        <button class="btn danger" type="submit">Verificar</button>
        <button class="btn dark" type="button" id="dlCancel" style="margin-top:10px">Cancelar</button></form>`);
    const form = document.getElementById('dlf'), err = form.querySelector('.err');
    document.getElementById('dlCancel').onclick = () => document.getElementById('meBtn').click();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const pass = form.pass.value, btn = form.querySelector('[type=submit]');
      if (pass.length < 6) { err.textContent = 'Escribe la contraseña de tu cuenta.'; return; }
      const rec = lockFor(email);
      if (rec.until && Date.now() < rec.until) { err.textContent = `⛔ Demasiados intentos fallidos. Vuelve a intentar en ${leftTime(rec.until)}.`; return; }
      btn.disabled = true; err.textContent = '';
      try {
        const { error } = await sb.auth.signInWithPassword({ email, password: pass });
        if (error) {
          if (error.message !== 'Invalid login credentials') throw error;
          const fails = (rec.fails || 0) + 1;
          if (fails >= MAX_TRIES) {
            setLock(email, { fails: 0, until: Date.now() + LOCK_MS });
            err.textContent = `⛔ Superaste los ${MAX_TRIES} intentos. Cuenta bloqueada por ${Math.round(LOCK_MS / 60000)} min.`;
          } else {
            setLock(email, { fails, until: 0 });
            const left = MAX_TRIES - fails;
            err.textContent = `Contraseña incorrecta. Te queda${left === 1 ? '' : 'n'} ${left} intento${left === 1 ? '' : 's'}.`;
          }
          btn.disabled = false; return;
        }
        setLock(email, null);
        closeSheet();
        confirmDelete('Contraseña verificada');
      } catch (ex) { err.textContent = tr(ex); btn.disabled = false; }
    };
  }

  function deleteGoogle() {
    openSheet(head('users', 'Eliminar mi cuenta', 'Paso 1 de 2 · verifica que eres tú'), `
      <div class="mut" style="font-size:13px;line-height:1.55;margin-bottom:14px">Entraste con Google, así que confirmarás que eres tú eligiendo tu cuenta de Google (<b>${esc(PROF.email || ME.email)}</b>). Al volver te pediremos una última confirmación.</div>
      <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);text-align:center;margin-bottom:10px"></div>
      <button class="btn" id="dlG" style="background:#fff;color:#1f1f1f">${G_ICON} Confirmar con Google</button>
      <button class="btn dark" id="dlCancel" style="margin-top:10px">Cancelar</button>`);
    document.getElementById('dlCancel').onclick = () => document.getElementById('meBtn').click();
    document.getElementById('dlG').onclick = async (e) => {
      e.target.disabled = true;
      try {
        await push();
        sessionStorage.setItem(DEL_PENDING, JSON.stringify({ uid: ME.id, t: Date.now() }));
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT, queryParams: { prompt: 'select_account' } } });
        if (error) throw error;
      } catch (ex) { sessionStorage.removeItem(DEL_PENDING); document.querySelector('#shBody .err').textContent = tr(ex); e.target.disabled = false; }
    };
  }

  // Al volver de Google: solo sigue si es la MISMA cuenta, recién confirmada y hace menos de 10 min.
  function resumeGoogleDelete() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem(DEL_PENDING)); } catch (e) {}
    sessionStorage.removeItem(DEL_PENDING);
    if (!p) return;
    if (!BACK_FROM_OAUTH || OAUTH_ERROR || Date.now() - p.t > 10 * 60000) {
      return toast(`${ic('x', 16)} No se confirmó con Google. Tu cuenta no se eliminó.`);
    }
    if (p.uid !== ME.id) return toast(`${ic('x', 16)} Elegiste otra cuenta de Google. No se eliminó ninguna cuenta.`);
    confirmDelete('Cuenta de Google verificada');
  }

  function confirmDelete(ok) {
    const m = centerBox(`<div style="font-size:13px;color:var(--g)">✅ ${ok}</div>
      <h4 style="margin:10px 0 8px;font-size:17px">¿Eliminar tu cuenta definitivamente?</h4>
      <div>Se borrarán tu cuenta <b>@${esc(PROF.nickname || '—')}</b> y todos tus datos.</div>
      <div style="margin-top:8px"><b style="color:var(--red)">No se puede deshacer.</b></div>
      <div class="err" style="min-height:18px;font-size:12.5px;color:var(--red);margin-top:8px"></div>
      <button class="btn danger" data-yes>Sí, eliminar mi cuenta</button>
      <button class="btn dark" data-no>Cancelar</button>`);
    m.querySelector('[data-no]').onclick = () => { m.remove(); toast('Tu cuenta no se eliminó.'); };
    m.querySelector('[data-yes]').onclick = async (e) => {
      e.target.disabled = true;
      const { error } = await sb.rpc('delete_my_account');
      if (error) { m.querySelector('.err').textContent = tr(error); e.target.disabled = false; return; }
      const uid = ME.id;
      clearTimeout(syncT); ME = null; PROF = null;
      Object.keys(localStorage).filter((k) => k.includes(uid)).forEach((k) => localStorage.removeItem(k));
      m.remove();
      gateBlocked = true;                 // al cerrar sesión, no volver a la pantalla de ingreso
      document.getElementById('meBtn').hidden = true;
      if (document.getElementById('sheet')?.classList.contains('on')) closeSheet();
      ov.classList.remove('out');
      ov.innerHTML = AUTH_TOP + `<div class="ok">Tu cuenta y todos tus datos fueron eliminados.<br>Gracias por prepararte con AIRMAN. ¡Siempre Arriba!</div>
        <button class="btn dark" style="margin-top:16px" id="back">Volver al inicio</button>` + AUTH_FOOT;
      ov.querySelector('#back').onclick = () => location.reload();
      sb.auth.signOut().catch(() => {});
    };
  }


  /* ---------- arranque ---------- */
  view('loading');
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') inRecovery = true;
    if (inRecovery) { if (session) { ME = null; view('newpass'); } return; }
    if (session?.user && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) setTimeout(() => enter(session.user), 0);
    if (ev === 'INITIAL_SESSION' && !session) view('login');
    if (ev === 'SIGNED_OUT') { ME = null; entering = false; if (gateBlocked) { gateBlocked = false; return; } view('login'); }
  });
})();
