/* =====================================================================
   AIRMAN · Mi Batallón
   Amigos por nickname, muro opcional con «¡Arriba!» y retos con medallas.
   - Solo funciona con sesión iniciada (cloud.js llama a BAT.init).
   - Entre postulantes solo viaja el nickname y el entrenamiento: todo
     pasa por las funciones bat_* de supabase/04_batallon.sql.
   - Sin chats ni texto libre: los retos se arman con opciones fijas.
   ===================================================================== */
(function () {
  'use strict';

  let sb = null, uid = null, on = false, loading = null, timer = null;
  let view = null, seenBusy = false, failed = false, target = null, pick = { kind: 'marca', test: null, metric: 'km', goal: 10, span: 'week' };
  let bests = {}, found = null, confirmDel = null;
  const D = { friends: [], requests: [], feed: [], podium: [], challenges: [], medals: [], news: [] };

  const TEST = {
    run: { n: 'Carrera 2400 m', time: true }, nat: { n: 'Natación 50 m', time: true },
    barras: { n: 'Barras', u: 'barras' }, abd: { n: 'Abdominales', u: 'abdominales' }, flex: { n: 'Flexiones', u: 'flexiones' }
  };
  const MEDAL = { marca: ['Rompe Barrera', '⚡', ''], constancia: ['Vuelo Constante', '🔥', 'b'] };
  const COLORS = ['#ffd166', '#8ecae6', '#f4a261', '#cdb4db', '#6d9fbe', '#f28482', '#42b4fa'];

  const e = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const color = (n) => COLORS[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (n, size = 40) => `<div class="bav" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .4)}px;background:${color(n)}">${e(String(n)[0] || '?').toUpperCase()}</div>`;
  const who = (n, me) => (me ? 'Tú' : '@' + e(n));
  const num = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const mark = (t, v) => (v == null ? '—' : TEST[t]?.time ? mmss(v) : `${Math.round(v)} ${TEST[t]?.u || 'reps'}`);
  const limaDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const ago = (d) => {
    const m = Math.max(0, (Date.now() - new Date(d)) / 60000);
    if (m < 1) return 'ahora'; if (m < 60) return `hace ${Math.floor(m)} min`;
    if (m < 1440) return `hace ${Math.floor(m / 60)} h`; const k = Math.floor(m / 1440);
    return k === 1 ? 'ayer' : `hace ${k} días`;
  };
  const left = (d) => {
    const h = (new Date(d) - Date.now()) / 3600000;
    if (h <= 0) return 'terminó'; if (h < 24) return `quedan ${Math.ceil(h)} h`;
    const k = Math.ceil(h / 24); return `quedan ${k} día${k === 1 ? '' : 's'}`;
  };
  const err = (x) => (x?.message || 'No se pudo completar. Revisa tu conexión.').replace(/^.*?ERROR:\s*/, '');
  const rpc = async (fn, args) => {
    const { data, error } = await sb.rpc(fn, args || {});
    if (error) throw error;
    return data;
  };
  const say = (h) => window.toast && toast(h);

  /* ---------- textos de entrenamientos y retos ---------- */
  function actLine(a) {
    if (a.kind === 'workout') return { ic: 'dumbbell', h: e(a.title || 'Entrenamiento'), s: a.minutes ? `${a.minutes} min` : '' };
    if (a.kind === 'run') return { ic: 'run', h: `Carrera de ${num(a.km)} km`, s: a.seconds ? `${mmss(a.seconds)} · ritmo ${mmss(a.seconds / a.km)}/km` : '' };
    return { ic: 'target', h: `Prueba: ${TEST[a.test]?.n || 'física'}`, s: `${mark(a.test, a.value_num)}${a.score != null ? ` · ${a.score} pts` : ''}` };
  }
  function spanTxt(c) {
    const week = Math.abs(new Date(c.ends_at) - new Date(c.starts_at) - 7 * 864e5) < 6e4 && new Date(c.starts_at) < new Date(c.created_at) - 6e4;
    return week ? 'esta semana' : 'en 7 días';
  }
  function chTitle(c) {
    if (c.kind === 'marca') return TEST[c.test]?.time ? `Supera mi ${mmss(c.goal)} en ${TEST[c.test].n}` : `Supera mis ${Math.round(c.goal)} ${TEST[c.test]?.u}`;
    return c.metric === 'km' ? `Corre ${num(c.goal)} km ${spanTxt(c)}` : `Completa ${Math.round(c.goal)} entrenamientos ${spanTxt(c)}`;
  }
  function chPct(c) {
    const p = Number(c.progress);
    if (!p) return 0;
    if (c.kind === 'marca') return Math.min(100, Math.round(TEST[c.test]?.time ? c.goal / p * 100 : p / (Number(c.goal) + 1) * 100));
    return Math.min(100, Math.round(p / c.goal * 100));
  }
  function chProg(c) {
    if (c.kind === 'marca') return c.progress == null ? `Registra la prueba de ${TEST[c.test]?.n}` : `Tu mejor marca: ${mark(c.test, Number(c.progress))}`;
    return c.metric === 'km' ? `${num(Number(c.progress) || 0)} de ${num(c.goal)} km` : `${Math.round(c.progress || 0)} de ${Math.round(c.goal)}`;
  }

  /* ---------- datos ---------- */
  async function refresh() {
    if (!sb) return;
    if (loading) return loading;
    loading = (async () => {
      try {
        const [friends, requests, feed, podium, challenges, medals, news] = await Promise.all([
          rpc('bat_friends'), rpc('bat_requests'), rpc('bat_feed', { lim: 30 }), rpc('bat_podium'),
          rpc('bat_challenges'), rpc('bat_medals'), rpc('bat_news')
        ]);
        Object.assign(D, { friends, requests, feed, podium, challenges, medals, news });
        on = true; failed = false;
      } catch (x) {
        // Base sin 04_batallon.sql o sin conexión: Mi Batallón se oculta sin romper nada
        if (!on) { failed = true; console.info('Mi Batallón no disponible:', x?.message); }
        if (x?.code === 'PGRST202') clearInterval(timer);   // falta 04_batallon.sql: deja de preguntar
      } finally { loading = null; }
      paint();
    })();
    return loading;
  }
  const unseen = () => D.news.filter((n) => n.is_new).length;
  const medalsN = () => D.medals.reduce((a, m) => a + m.n, 0);

  /* ---------- pestaña «Batallón» ---------- */
  // Parte de arriba: amigos, reto en curso y podio. Debajo: Muro · Amigos · Retos.
  function top() {
    const today = limaDay(new Date());
    const meToday = D.feed.some((a) => a.is_me && limaDay(a.created_at) === today);
    const strip = [{ nickname: 'Tú', me: 1, t: meToday }, ...D.friends.map((f) => ({ nickname: f.nickname, t: f.trained_today }))]
      .map((f) => `<button class="bst" data-bat="${f.me ? 'tab:muro' : 'tab:amigos'}"><div class="bring ${f.t ? 'on' : ''}">${av(f.nickname, 46)}</div><span>${f.me ? 'Tú' : '@' + e(f.nickname)}</span></button>`).join('')
      + `<button class="bst" data-bat="tab:amigos"><div class="bring add">+</div><span>Agregar</span></button>`;

    const live = D.challenges.filter((c) => c.status === 'accepted' && c.role === 'challenged').sort((a, b) => new Date(a.ends_at) - new Date(b.ends_at))[0];
    const pend = D.challenges.find((c) => c.status === 'pending' && c.role === 'challenged');
    const reto = live ? `<div class="card glow tap" data-bat="tab:retos"><div class="row between"><span class="chip">${ic('fire', 12)} Reto en curso</span><span class="mut" style="font-size:11.5px">${left(live.ends_at)}</span></div>
        <div class="row" style="gap:14px;margin-top:12px">${ring(chPct(live), 100, chPct(live) + '%', 64, 5)}<div style="flex:1;min-width:0"><h4>«${chTitle(live)}»</h4><div class="mut" style="margin-top:3px">Reto de @${e(live.other_nickname)} · ${chProg(live)}</div>
        <div class="mut" style="font-size:11.5px;margin-top:5px">Premio: medalla <b style="color:var(--g)">${MEDAL[live.kind][0]}</b></div></div></div></div>`
      : pend ? `<div class="card glow tap" data-bat="tab:retos"><div class="row between"><span class="chip solid">${ic('swords', 12)} Te retaron</span><span class="mut" style="font-size:11.5px">${left(pend.ends_at)}</span></div>
        <h4 style="margin-top:10px">@${e(pend.other_nickname)}: «${chTitle(pend)}»</h4><div class="mut" style="margin-top:3px">Toca para aceptar o rechazar</div></div>`
      : D.friends.length ? `<div class="card tap" data-bat="tab:amigos"><div class="row" style="gap:12px"><div class="ico sm">${ic('swords', 18)}</div><div style="flex:1"><h4>Reta a un amigo</h4><div class="mut">Supera su marca o corre más km esta semana y gana medallas</div></div>${ic('chev', 16)}</div></div>`
      : `<div class="card glow tap" data-bat="tab:amigos"><div class="row" style="gap:12px"><div class="ico sm">${ic('users', 18)}</div><div style="flex:1"><h4>Arma tu batallón</h4><div class="mut">Agrega amigos por su nickname para entrenar juntos, darse ¡Arriba! y retarse</div></div>${ic('chev', 16)}</div></div>`;

    const tp = D.podium.filter((p) => p.cnt > 0);
    const pod = D.friends.length >= 1 && tp.length
      ? `<div class="card"><div class="row" style="gap:8px"><span style="color:var(--gold);display:flex">${ic('trophy', 18)}</span><div><h4>Top del batallón</h4><div class="mut" style="font-size:11px">Esta semana · entrenamientos publicados</div></div></div>
        <div class="bpod">${[1, 0, 2].map((i) => tp[i]).map((p, j) => p ? `<div class="bpd p${[2, 1, 3][j]}">${av(p.nickname, 36)}<b>${who(p.nickname, p.is_me)}</b><div class="col"><span>${['🥇', '🥈', '🥉'][[2, 1, 3][j] - 1]}</span>${p.cnt}</div></div>` : '<div></div>').join('')}</div></div>`
      : '';
    return `<div class="bstrip">${strip}</div>${reto}${pod}`;
  }

  function screen() {
    const title = `<div class="row mb ttl" style="margin-top:2px"><div class="ico round">${ic('users')}</div><div><h3>Mi Batallón</h3><div class="mut">${on ? `${D.friends.length + 1} miembro${D.friends.length ? 's' : ''} · ${medalsN()} medalla${medalsN() === 1 ? '' : 's'} · sin chats` : 'Entrena con tus amigos. Sin chats.'}</div></div></div>`;
    if (!on) {
      const msg = !sb ? ['Necesitas tu cuenta', 'Inicia sesión para agregar amigos, publicar tus entrenamientos y retarte con tu batallón.']
        : failed ? ['Muy pronto', 'Mi Batallón se está activando. Vuelve en unos minutos.']
        : ['Cargando tu batallón…', 'Un momento.'];
      return `<div class="grp">${title}<div class="card glow" style="text-align:center;padding:26px 18px"><div style="font-size:34px">✈️</div><h4 style="margin:10px 0 6px">${msg[0]}</h4><div class="mut">${msg[1]}</div></div></div>`;
    }
    if (!view) view = D.friends.length ? 'muro' : 'amigos';
    if (unseen() && !seenBusy) {
      seenBusy = true;
      rpc('bat_seen').then(() => { D.news.forEach((x) => (x.is_new = false)); paint(); }).catch(() => {}).finally(() => { seenBusy = false; });
    }
    return `<div class="grp">${title}<div id="batTop">${top()}</div><div id="batBody" style="margin-top:6px">${body()}</div></div>`;
  }

  function kudoBtn(a, small) {
    if (a.is_me) return `<button class="bkudo mine" data-bat="who:${a.activity_id}">🙌 <span>${a.kudos}</span>${small ? '' : ' ¡Arriba!'}</button>`;
    return `<button class="bkudo ${a.mine_kudo ? 'on' : ''}" data-bat="kudo:${a.activity_id}">🙌 ${small ? '' : '¡Arriba! · '}<span>${a.kudos}</span></button>`;
  }

  function open(tab) {
    view = tab || view; found = null; confirmDel = null;
    if (document.getElementById('sheet')?.classList.contains('on')) closeSheet();
    if (S.tab !== 'bat') { render('bat'); document.getElementById('scroll')?.scrollTo({ top: 0 }); } else draw();
  }
  function body() {
    const dotA = D.requests.length, dotR = D.challenges.some((c) => c.status === 'pending' && c.role === 'challenged');
    const tabs = view === 'retar' ? '' : `<div class="btabs">${[['muro', 'Muro', 0], ['amigos', 'Amigos', dotA], ['retos', 'Retos', dotR]]
      .map(([k, t, d]) => `<button class="${view === k ? 'on' : ''}" data-bat="tab:${k}">${t}${d ? '<i class="bdot"></i>' : ''}</button>`).join('')}</div>`;
    return tabs + ({ muro, amigos, retos, retar }[view])();
  }
  function draw() {
    const box = document.getElementById('batBody');
    if (!box) return;
    box.innerHTML = body();
    window.animateIn && animateIn(box);
  }

  function newsLine(n) {
    const w = `@${e(n.nickname)}`;
    return ({
      request: `${w} quiere unirse a tu batallón`,
      accepted: `${w} aceptó tu solicitud. ¡Ya están en el mismo batallón!`,
      kudo: `${w} te dio <b style="color:var(--gold)">¡Arriba!</b> · ${e(n.detail)}`,
      challenge: `${w} te retó (${n.detail === 'marca' ? 'superar marca' : 'constancia'})`,
      result_done: `Reto con ${w}: <b style="color:var(--ok)">cumplido</b>`,
      result_failed: `Reto con ${w}: no se logró esta vez`
    })[n.kind] || w;
  }
  function muro() {
    const news = D.news.slice(0, 5);
    return `${news.length ? `<div class="card" style="padding:12px 14px"><div class="mut" style="font-size:11px;letter-spacing:.06em;margin-bottom:2px">NOVEDADES</div>
      ${news.map((n) => `<div class="bnotif ${n.is_new ? 'new' : ''}" data-bat="${n.kind === 'request' ? 'tab:amigos' : n.kind === 'kudo' ? 'tab:muro' : 'tab:retos'}">${av(n.nickname, 30)}<div style="flex:1">${newsLine(n)} <span class="mut" style="font-size:11px">· ${ago(n.created_at)}</span></div></div>`).join('')}</div>` : ''}
      ${D.feed.length ? D.feed.map((a) => { const l = actLine(a); return `<div class="card">
        <div class="row" style="gap:10px">${av(a.nickname, 40)}<div style="flex:1;min-width:0"><b>${who(a.nickname, a.is_me)}</b><div class="mut" style="font-size:11.5px">${ago(a.created_at)}</div></div><div class="ico sm">${ic(l.ic, 18)}</div></div>
        <h4 style="margin:12px 0 2px">${l.h}</h4><div class="mut">${l.s}</div>
        <div class="row between" style="margin-top:12px">${kudoBtn(a)}${a.is_me ? `<button class="blink" data-bat="hide:${a.activity_id}">Ocultar</button>` : ''}</div></div>`; }).join('')
      : `<div class="card" style="text-align:center;padding:22px 16px"><div style="font-size:30px">✈️</div><h4 style="margin:8px 0 4px">El muro está vacío</h4><div class="mut">Al terminar un entrenamiento toca «Publicar a mi batallón». ${D.friends.length ? '' : 'Y agrega amigos en la pestaña Amigos.'}</div></div>`}`;
  }

  function amigos() {
    const res = found === null ? '' : !found.length ? '<div class="card mut" style="text-align:center;font-size:13px">No hay ningún postulante con ese nickname. Revisa que esté escrito igual.</div>'
      : found.map((f) => `<div class="card glow"><div class="row" style="gap:10px">${av(f.nickname, 40)}<div style="flex:1"><b>@${e(f.nickname)}</b></div>
        ${f.status === 'none' ? `<button class="btn bsm" data-bat="add:${f.user_id}">Agregar</button>` : f.status === 'sent' ? '<span class="chip">Solicitud enviada</span>'
          : f.status === 'received' ? `<button class="btn bsm" data-bat="add:${f.user_id}">Aceptar</button>` : '<span class="chip">En tu batallón</span>'}</div></div>`).join('');
    return `<form class="row" id="batQ" style="gap:8px;margin-bottom:12px"><input name="q" class="binput" placeholder="Buscar por nickname exacto" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="btn bsm" type="submit">Buscar</button></form>
      ${res}
      ${D.requests.length ? `<div class="mut blbl">SOLICITUDES RECIBIDAS</div>${D.requests.map((r) => `<div class="card glow"><div class="row" style="gap:10px">${av(r.nickname, 40)}<div style="flex:1"><b>@${e(r.nickname)}</b><div class="mut" style="font-size:11.5px">quiere unirse a tu batallón · ${ago(r.created_at)}</div></div></div>
        <div class="row" style="gap:8px;margin-top:12px"><button class="btn bsm bok" style="flex:1" data-bat="yes:${r.id}">Aceptar</button><button class="btn dark bsm" style="flex:1" data-bat="no:${r.id}">Rechazar</button></div></div>`).join('')}` : ''}
      <div class="mut blbl">MI BATALLÓN · ${D.friends.length}</div>
      ${D.friends.length ? D.friends.map((f) => `<div class="card" style="padding:12px 14px"><div class="row" style="gap:10px">${av(f.nickname, 40)}<div style="flex:1;min-width:0"><b>@${e(f.nickname)}</b><div class="mut" style="font-size:11.5px">${e(rankOf(f.points).name)} · ${f.medals} medalla${f.medals === 1 ? '' : 's'}</div></div>
        ${confirmDel === f.user_id ? `<button class="btn bsm bred" data-bat="del:${f.user_id}">Eliminar</button><button class="btn dark bsm" data-bat="nodel">No</button>`
          : `<button class="btn bsm" data-bat="vs:${f.user_id}">${ic('swords', 14)} Retar</button><button class="bmore" data-bat="ask:${f.user_id}" aria-label="Eliminar a @${e(f.nickname)}">${ic('x', 14)}</button>`}</div></div>`).join('')
        : '<div class="card mut" style="text-align:center;font-size:13px">Aún no tienes amigos en tu batallón. Pídeles su nickname y búscalos arriba.</div>'}
      <div class="mut" style="text-align:center;font-size:11.5px;margin-top:6px">Tus amigos solo ven tu nickname y lo que publicas. Nunca tu nombre, peso ni edad.</div>`;
  }

  function chCard(c) {
    const head2 = c.role === 'challenged' ? `Reto de @${e(c.other_nickname)}` : `Retaste a @${e(c.other_nickname)}`;
    const chip = c.kind === 'marca' ? '⚡ Marca' : '🔥 Constancia';
    if (c.status === 'pending' && c.role === 'challenged') return `<div class="card glow"><div class="row" style="gap:10px">${av(c.other_nickname, 40)}<div style="flex:1"><b>@${e(c.other_nickname)} te retó</b><div class="mut" style="font-size:11.5px">${ago(c.created_at)}</div></div><span class="chip">${chip}</span></div>
      <h4 style="margin:12px 0 4px">«${chTitle(c)}»</h4><div class="mut">${c.kind === 'marca' ? 'Tienes 7 días' : `Termina ${new Date(c.ends_at).toLocaleString('es-PE', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' })}`} · Premio: medalla «${MEDAL[c.kind][0]}»</div>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn bsm bok" style="flex:1" data-bat="cy:${c.id}">Aceptar</button><button class="btn dark bsm" style="flex:1" data-bat="cn:${c.id}">Rechazar</button></div></div>`;
    if (c.status === 'pending') return `<div class="card"><div class="row between"><b>${head2}: «${chTitle(c)}»</b><span class="chip">${chip}</span></div><div class="mut" style="font-size:11.5px;margin-top:4px">Esperando que acepte · ${left(c.ends_at)}</div></div>`;
    if (c.status === 'accepted') return `<div class="card"><div class="row between" style="gap:8px"><b>${c.role === 'challenged' ? '' : head2 + ': '}«${chTitle(c)}»</b><span class="chip">${chip}</span></div>
      <div class="mut" style="font-size:11.5px;margin:2px 0 10px">${c.role === 'challenged' ? head2 + ' · ' : ''}${left(c.ends_at)}</div>
      ${bar(chPct(c))}<div class="row between mut" style="margin-top:6px;font-size:12px"><span>${c.role === 'challenged' ? chProg(c) : `Avance de @${e(c.other_nickname)}`}</span><span>${chPct(c)} %</span></div></div>`;
    const tag = { done: '<span class="chip" style="color:var(--ok);border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.12)">Cumplido</span>', failed: '<span class="chip" style="color:var(--mut)">No se logró</span>', declined: '<span class="chip" style="color:var(--mut)">Rechazado</span>', expired: '<span class="chip" style="color:var(--mut)">Venció</span>' }[c.status];
    return `<div class="card" style="opacity:.8"><div class="row between" style="gap:8px"><b>${head2}: «${chTitle(c)}»</b>${tag}</div>${c.status === 'done' ? `<div class="mut" style="font-size:11.5px;margin-top:4px">${c.role === 'challenged' ? 'Ganaste' : `@${e(c.other_nickname)} ganó`} «${MEDAL[c.kind][0]}»</div>` : ''}</div>`;
  }
  function retos() {
    const g = (f) => D.challenges.filter(f);
    const rec = g((c) => c.status === 'pending' && c.role === 'challenged');
    const live = g((c) => c.status === 'accepted' || (c.status === 'pending' && c.role === 'challenger'));
    const past = g((c) => !['pending', 'accepted'].includes(c.status));
    const m = Object.fromEntries(D.medals.map((x) => [x.kind, x.n]));
    const medals = Object.entries(MEDAL).map(([k, [n, icn, cls]]) => `<div class="bmedal ${m[k] ? '' : 'off'}"><div class="m ${cls}">${icn}</div>${n}<b>× ${m[k] || 0}</b></div>`).join('');
    return `${rec.length ? `<div class="mut blbl" style="margin-top:0">RETOS RECIBIDOS</div>${rec.map(chCard).join('')}` : ''}
      <div class="mut blbl"${rec.length ? '' : ' style="margin-top:0"'}>EN CURSO</div>
      ${live.length ? live.map(chCard).join('') : `<div class="card mut" style="text-align:center;font-size:13px">No tienes retos en curso. ${D.friends.length ? 'Ve a Amigos y toca «Retar».' : 'Primero agrega amigos.'}</div>`}
      <div class="mut blbl">MIS MEDALLAS · ${medalsN()}</div><div class="card"><div class="row" style="justify-content:space-around">${medals}</div>
      <div class="mut" style="font-size:11.5px;text-align:center;margin-top:10px">⚡ Rompe Barrera: supera la marca de un amigo · 🔥 Vuelo Constante: cumple un reto de constancia</div></div>
      ${past.length ? `<div class="mut blbl">TERMINADOS</div>${past.map(chCard).join('')}` : ''}`;
  }

  function retar() {
    const f = D.friends.find((x) => x.user_id === target);
    if (!f) { view = 'amigos'; return amigos(); }
    const P = pick;
    const tests = Object.keys(TEST).map((k) => {
      const has = bests[k] != null;
      return `<button class="bopt ${P.test === k ? 'on' : ''}" ${has ? `data-bat="pt:${k}"` : 'disabled'}><i class="r"></i><div style="flex:1;text-align:left"><b>${TEST[k].n}</b><div class="mut" style="font-size:12px">${has ? `Tu marca: ${mark(k, bests[k])}` : bests[k] === undefined ? 'Cargando…' : 'Sin marca: registra esta prueba primero'}</div></div></button>`;
    }).join('');
    const goals = [['km', 10], ['km', 15], ['km', 25], ['sessions', 3], ['sessions', 4], ['sessions', 5]]
      .map(([mt, g]) => `<button class="bpill ${P.metric === mt && P.goal === g ? 'on' : ''}" data-bat="pg:${mt}:${g}">${mt === 'km' ? `${ic('run', 14)} ${g} km` : `${ic('dumbbell', 14)} ${g}`}</button>`).join('');
    const prev = P.kind === 'marca'
      ? (P.test ? `«${chTitle({ kind: 'marca', test: P.test, goal: bests[P.test] })} en 7 días»` : 'Elige una de tus marcas')
      : `«${P.metric === 'km' ? `Corre ${P.goal} km` : `Completa ${P.goal} entrenamientos`} ${P.span === 'week' ? 'esta semana' : 'en 7 días'}»`;
    const ready = P.kind === 'constancia' || P.test;
    return `<div class="row" style="gap:10px;margin-bottom:12px"><button class="bmore" data-bat="tab:amigos" aria-label="Volver">‹</button><div>${av(f.nickname, 36)}</div><div><h4>Retar a @${e(f.nickname)}</h4><div class="mut" style="font-size:12px">Elige el tipo de reto</div></div></div>
      <div class="btabs"><button class="${P.kind === 'marca' ? 'on' : ''}" data-bat="pk:marca">⚡ Superar marca</button><button class="${P.kind === 'constancia' ? 'on' : ''}" data-bat="pk:constancia">🔥 Constancia</button></div>
      ${P.kind === 'marca' ? `<div class="mut" style="margin-bottom:10px">Elige una de <b>tus</b> marcas. @${e(f.nickname)} tendrá <b>7 días</b> para superarla.</div>${tests}`
        : `<div class="mut" style="margin-bottom:8px">Meta (correr o entrenamientos: rutinas y carreras)</div><div class="bgrid">${goals}</div>
           <div class="mut" style="margin:6px 0 8px">Plazo</div><div class="bgrid" style="grid-template-columns:1fr 1fr">${[['week', 'Esta semana'], ['7d', '7 días']].map(([k, t]) => `<button class="bpill ${P.span === k ? 'on' : ''}" data-bat="ps:${k}">${t}</button>`).join('')}</div>`}
      <div class="card glow" style="text-align:center;margin-top:8px"><div class="mut" style="font-size:12px">Así lo verá @${e(f.nickname)}</div><h4 style="margin-top:6px">${prev}</h4>
        <div class="mut" style="font-size:11.5px;margin-top:4px">Premio: medalla «${MEDAL[P.kind][0]}»</div></div>
      <button class="btn" data-bat="send" ${ready ? '' : 'disabled'}>${ic('swords', 16)} Enviar reto</button>`;
  }

  /* ---------- acciones ---------- */
  async function act(cmd, el) {
    const [k, a, b] = cmd.split(':');
    const run = async (fn, okMsg) => {
      try { el && (el.disabled = true); await fn(); if (okMsg) say(okMsg); await refresh(); }
      catch (x) { say(e(err(x))); if (el) el.disabled = false; }
    };
    switch (k) {
      case 'open': return open(a);
      case 'tab': return open(a);
      case 'kudo': {
        const p = D.feed.find((x) => String(x.activity_id) === a); if (!p) return;
        p.mine_kudo = !p.mine_kudo; p.kudos += p.mine_kudo ? 1 : -1;     // respuesta inmediata
        document.querySelectorAll(`[data-bat="kudo:${a}"]`).forEach((btn) => { btn.classList.toggle('on', p.mine_kudo); btn.querySelector('span').textContent = p.kudos; btn.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 220 }); });
        window.buzz && buzz(10);
        if (p.mine_kudo) say(`🙌 Le diste ¡Arriba! a @${e(p.nickname)}`);
        try { p.kudos = await rpc('bat_kudo', { activity_id: p.activity_id, on_: p.mine_kudo }); }
        catch (x) { p.mine_kudo = !p.mine_kudo; say(e(err(x))); }
        return paint();
      }
      case 'who': {
        try {
          const l = await rpc('bat_kudoers', { activity_id: Number(a) });
          say(l.length ? `🙌 ¡Arriba! de ${l.slice(0, 3).map((x) => '@' + e(x.nickname)).join(', ')}${l.length > 3 ? ` y ${l.length - 3} más` : ''}` : 'Aún nadie te dio ¡Arriba!');
        } catch (x) { say(e(err(x))); }
        return;
      }
      case 'hide': return run(() => rpc('bat_publish', { activity_id: Number(a), on_: false }), 'Publicación ocultada');
      case 'add': return run(async () => {
        const r = await rpc('bat_request', { target: a });
        say(r === 'accepted' ? '¡Ya están en el mismo batallón!' : 'Solicitud enviada');
        found = found && found.map((f) => (f.user_id === a ? { ...f, status: r === 'accepted' ? 'friends' : 'sent' } : f));
      });
      case 'yes': return run(() => rpc('bat_respond', { req_id: Number(a), accept: true }), '¡Nuevo miembro en tu batallón!');
      case 'no': return run(() => rpc('bat_respond', { req_id: Number(a), accept: false }), 'Solicitud rechazada');
      case 'ask': confirmDel = a; return draw();
      case 'nodel': confirmDel = null; return draw();
      case 'del': confirmDel = null; return run(() => rpc('bat_remove', { friend: a }), 'Eliminado de tu batallón');
      case 'cy': return run(() => rpc('bat_challenge_respond', { challenge_id: Number(a), accept: true }), '¡Reto aceptado! A volar 🔥');
      case 'cn': return run(() => rpc('bat_challenge_respond', { challenge_id: Number(a), accept: false }), 'Reto rechazado');
      case 'vs':
        target = a; view = 'retar'; bests = {}; pick = { kind: 'marca', test: null, metric: 'km', goal: 10, span: 'week' }; draw();
        document.getElementById('batBody')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        await Promise.all(Object.keys(TEST).map(async (t) => {
          try { const v = await rpc('bat_best', { test: t }); bests[t] = v == null ? null : Number(v); } catch (x) { bests[t] = null; }
        }));
        if (view === 'retar') draw();
        return;
      case 'pk': pick.kind = a; return draw();
      case 'pt': pick.test = a; return draw();
      case 'pg': pick.metric = a; pick.goal = Number(b); return draw();
      case 'ps': pick.span = a; return draw();
      case 'send': {
        const f = D.friends.find((x) => x.user_id === target);
        const args = pick.kind === 'marca' ? { target, kind: 'marca', test: pick.test }
          : { target, kind: 'constancia', metric: pick.metric, goal: pick.goal, span: pick.span };
        return run(async () => { await rpc('bat_challenge', args); view = 'retos'; }, `⚔️ Reto enviado a @${e(f?.nickname)}`);
      }
    }
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-bat]');
    if (!el || !sb) return;
    ev.preventDefault(); ev.stopPropagation();
    act(el.dataset.bat, el);
  });
  document.addEventListener('submit', async (ev) => {
    if (ev.target.id !== 'batQ') return;
    ev.preventDefault();
    const q = ev.target.q.value.trim();
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(q)) return say('El nickname tiene de 3 a 20 letras, números, _ o .');
    try { found = await rpc('bat_search', { nick: q }); draw(); } catch (x) { say(e(err(x))); }
  });

  /* ---------- pintar ---------- */
  function paint() {
    const scr = document.getElementById('s-bat');
    if (scr && S.tab === 'bat') {
      const tp = document.getElementById('batTop');
      if (!tp) { scr.innerHTML = screen(); window.animateIn && animateIn(scr); }      // se activó recién
      else {
        tp.innerHTML = top();
        // no borrar lo que el postulante está escribiendo en el buscador
        if (!document.getElementById('batBody')?.contains(document.activeElement)) draw();
      }
    }
    // punto rojo en el botón Batallón
    const i = (typeof TABS !== 'undefined' ? TABS : []).findIndex((t) => t[0] === 'bat');
    const btn = i >= 0 && document.querySelectorAll('.nav button')[i];
    if (btn) {
      let d = btn.querySelector('.bnav');
      const show = on && (unseen() > 0 || D.requests.length > 0 || D.challenges.some((c) => c.status === 'pending' && c.role === 'challenged'));
      if (show && !d) { d = document.createElement('i'); d.className = 'bnav'; btn.appendChild(d); }
      if (!show && d) d.remove();
    }
  }

  /* ---------- al terminar un entrenamiento ---------- */
  // act: { kind:'workout'|'run'|'test', title, km, seconds, minutes, test, value_num, score }
  async function offer(a) {
    if (!sb) return;
    const res = document.querySelector('#shBody .result');
    const box = document.createElement('div');
    box.className = 'bpub';
    const anchor = res && res.querySelector(':scope > button, :scope > .btnrow');
    anchor ? res.insertBefore(box, anchor) : (res || document.getElementById('shBody')).appendChild(box);
    const l = actLine({ ...a, value_num: a.value_num });
    let id = null, pub = false;
    const show = (hint) => {
      box.innerHTML = pub
        ? `<div class="card glow" style="text-align:center"><div style="font-size:24px">✈️</div><h4 style="margin:6px 0 4px">Publicado en tu batallón</h4><div class="mut">${D.friends.length ? `Tus ${D.friends.length} amigo${D.friends.length === 1 ? '' : 's'} ya pueden darte ¡Arriba!` : 'Agrega amigos para que te den ¡Arriba!'}</div>
           <button class="btn dark bsm" style="margin:12px auto 0" data-pub="0">Ocultar publicación</button></div>`
        : `<button class="btn" data-pub="1" ${id ? '' : 'disabled'}>✈️ Publicar a mi batallón</button>
           <div class="mut" style="text-align:center;font-size:11.5px;margin:8px 0 12px">Solo verán: «${l.h}${l.s ? ' · ' + l.s : ''}». Nada de tu peso, edad ni nombre.</div>`;
      if (hint) box.insertAdjacentHTML('afterbegin', hint);
    };
    let hint = '';
    show();
    box.onclick = async (ev) => {
      const b = ev.target.closest('[data-pub]'); if (!b || !id) return;
      b.disabled = true;
      try { await rpc('bat_publish', { activity_id: id, on_: b.dataset.pub === '1' }); pub = b.dataset.pub === '1'; say(pub ? '✈️ Publicado en Mi Batallón' : 'Publicación ocultada'); window.buzz && buzz(12); }
      catch (x) { say(e(err(x))); }
      show(hint); refresh();
    };
    try {
      id = await rpc('bat_log', {
        kind: a.kind, title: a.title ?? null, km: a.km ?? null, seconds: a.seconds ?? null, minutes: a.minutes ?? null,
        test: a.test ?? null, value_num: a.value_num ?? null, score: a.score ?? null
      });
    } catch (x) { box.remove(); return; }       // sin Mi Batallón en la base: no se muestra nada
    const before = D.challenges.filter((c) => c.status === 'accepted' && c.role === 'challenged').map((c) => c.id);
    await refresh();
    const won = D.challenges.find((c) => c.status === 'done' && before.includes(c.id));
    const live = D.challenges.find((c) => c.status === 'accepted' && c.role === 'challenged' && (c.kind === 'constancia' ? a.kind !== 'test' || a.km : c.test === a.test));
    if (won) { hint = `<div class="card glow" style="text-align:center;font-size:13.5px"><div style="font-size:30px">${MEDAL[won.kind][1]}</div><b>¡Reto cumplido!</b> Ganaste la medalla <b style="color:var(--gold)">«${MEDAL[won.kind][0]}»</b></div>`; window.confetti && confetti(); }
    else if (live) hint = `<div class="card row" style="gap:10px;font-size:13px;line-height:1.5;text-align:left"><span style="color:var(--amber);display:flex;flex:none">${ic('fire', 18)}</span><div>Suma a tu reto <b>«${chTitle(live)}»</b>: <b style="color:var(--g)">${chProg(live)}</b></div></div>`;
    show(hint);
  }

  /* ---------- estilos propios ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .bav{border-radius:50%;display:grid;place-items:center;font-weight:800;color:#0b1d3a;flex:none}
  .bstrip{display:flex;gap:12px;overflow-x:auto;padding:2px 2px 14px;scrollbar-width:none}.bstrip::-webkit-scrollbar{display:none}
  .bst{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:10.5px;color:var(--mut);flex:none;width:58px;background:none;border:0;padding:0;font-family:inherit;cursor:pointer}
  .bst span{max-width:58px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bring{padding:3px;border-radius:50%;border:2px solid var(--line2)}.bring.on{border-color:var(--ok);box-shadow:0 0 12px rgba(52,211,153,.4)}
  .bring.add{width:56px;height:56px;display:grid;place-items:center;font-size:24px;color:var(--g);border-style:dashed}
  .bsm{height:36px!important;width:auto!important;padding:0 14px!important;font-size:13px!important;border-radius:12px!important;flex:none}
  .bok{background:linear-gradient(180deg,#5ee6b0,#2fc690)!important;color:#05301f!important}
  .bred{background:rgba(255,93,108,.15)!important;color:var(--red)!important;border:1px solid rgba(255,93,108,.5)!important;box-shadow:none!important}
  .bbadge{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--red);color:#fff;font-size:11.5px;font-weight:800;display:inline-grid;place-items:center}
  .bpod{display:grid;grid-template-columns:repeat(3,1fr);align-items:end;gap:8px;margin-top:14px}
  .bpd{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11.5px;min-width:0}.bpd b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bpd .col span{font-size:20px;line-height:1}.bpd .col{width:100%;border-radius:12px 12px 4px 4px;background:linear-gradient(180deg,rgba(66,180,250,.35),rgba(66,180,250,.06));display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:16px;gap:2px}
  .bpd.p1 .col{height:86px;background:linear-gradient(180deg,rgba(245,198,79,.45),rgba(245,198,79,.06))}.bpd.p2 .col{height:64px}.bpd.p3 .col{height:50px}
  .bkudo{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 13px;border-radius:12px;border:1px solid var(--line2);background:transparent;color:var(--mut);font:inherit;font-weight:700;font-size:13px;cursor:pointer;transition:.2s;flex:none}
  .bkudo.on{background:rgba(245,198,79,.14);border-color:rgba(245,198,79,.55);color:var(--gold)}.bkudo.mine{border-style:dashed}
  .btabs{display:flex;gap:6px;background:rgba(255,255,255,.04);border:1px solid var(--line);padding:4px;border-radius:14px;margin:0 0 14px}
  .btabs button{flex:1;height:36px;border-radius:10px;border:0;background:transparent;color:var(--mut);font:inherit;font-size:13px;font-weight:600;cursor:pointer;position:relative}
  .btabs button.on{background:var(--gdim);color:var(--text);box-shadow:inset 0 0 0 1px var(--line2)}
  .bdot,.bnav{position:absolute;width:8px;height:8px;border-radius:50%;background:var(--red);box-shadow:0 0 0 3px rgba(255,93,108,.25)}
  .bdot{top:8px;right:10px}.bnav{top:8px;right:calc(50% - 18px)}
  .bnotif{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line);font-size:13px;cursor:pointer}.bnotif:last-child{border:0}
  .bnotif.new{color:var(--text);font-weight:600}
  .blbl{font-size:11px;letter-spacing:.06em;margin:16px 2px 8px}
  .binput{flex:1;min-width:0;height:44px;border-radius:14px;border:1px solid var(--line2);background:rgba(255,255,255,.04);color:var(--text);padding:0 14px;font:inherit;font-size:15px;outline:none}
  .bmore{width:34px;height:34px;border-radius:11px;border:1px solid var(--line);background:transparent;color:var(--mut);display:grid;place-items:center;cursor:pointer;flex:none;font-size:18px;margin-left:6px}
  .blink{background:none;border:0;color:var(--mut);font:inherit;font-size:12px;cursor:pointer;text-decoration:underline}
  .bopt{width:100%;border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:8px;cursor:pointer;display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.02);color:var(--text);font:inherit}
  .bopt:disabled{opacity:.45;cursor:default}.bopt.on{border-color:var(--g);background:var(--gdim)}
  .bopt .r{width:18px;height:18px;border-radius:50%;border:2px solid var(--line2);flex:none}.bopt.on .r{border:5px solid var(--g)}
  .bgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}
  .bpill{border:1px solid var(--line);border-radius:12px;height:40px;display:flex;align-items:center;justify-content:center;gap:6px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer;background:transparent;color:var(--text)}
  .bpill.on{border-color:var(--g);background:var(--gdim);color:var(--g)}
  .bmedal{width:96px;text-align:center;font-size:11px;color:var(--mut);display:flex;flex-direction:column;align-items:center;gap:3px}.bmedal b{color:var(--text)}
  .bmedal .m{width:54px;height:54px;margin-bottom:3px;border-radius:50%;display:grid;place-items:center;font-size:26px;background:radial-gradient(circle at 35% 30%,#fff3c4,#f5c64f 45%,#a8781a);box-shadow:0 6px 18px rgba(245,198,79,.35)}
  .bmedal .m.b{background:radial-gradient(circle at 35% 30%,#e2f4ff,#42b4fa 45%,#1a5f8f);box-shadow:0 6px 18px rgba(66,180,250,.35)}
  .bmedal.off .m{filter:grayscale(1) brightness(.45);box-shadow:none}
  .bpub{width:100%;margin:4px 0 6px;text-align:left}`;
  document.head.appendChild(css);

  window.BAT = {
    init(client, userId) {
      sb = client; uid = userId; refresh();
      clearInterval(timer); timer = setInterval(() => { if (!document.hidden) refresh(); }, 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    },
    screen, open, offer, refresh
  };
})();
