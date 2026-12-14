/* =====================================================================
   RADAR OPERATIVO · Escala de rangos
   Los postulantes suben de rango con sus PUNTOS DE MÉRITO:
     respuesta correcta = 5 · punto de combate = 3 · % físico = 2
   ===================================================================== */
(function (root) {
  const RANKS = [
    { name: 'Recluta',          min: 0,     color: '#8e9ea8', motto: 'Todo comienza aquí. Demuestra de qué estás hecho.' },
    { name: 'Centinela',        min: 300,   color: '#42b4fa', motto: 'Vigilas, aprendes, resistes.' },
    { name: 'Halcón',           min: 800,   color: '#42b4fa', motto: 'Tu mirada ya está en el objetivo.' },
    { name: 'Vanguardia',       min: 1500,  color: '#42b4fa', motto: 'Siempre al frente. Nunca atrás.' },
    { name: 'Comando Tigre',    min: 2500,  color: '#9fb4c7', motto: 'Disciplina de acero, mente afilada.' },
    { name: 'Ala de Hierro',    min: 4000,  color: '#9fb4c7', motto: 'Nada te dobla. Nada te detiene.' },
    { name: 'Depredador',       min: 6000,  color: '#ff5d6c', motto: 'Cazas cada pregunta. No dejas presas.' },
    { name: 'Espectro',         min: 8500,  color: '#ff5d6c', motto: 'Cuando te ven venir, ya es tarde.' },
    { name: 'Dragón Operativo', min: 10000, color: '#ff8a3d', motto: 'Donde otros retroceden, tú enciendes el cielo.' },
    { name: 'Águila de Guerra', min: 12000, color: '#ffc24b', motto: 'Dominas el cielo y el examen.' },
    { name: 'As Supremo',       min: 16000, color: '#ffc24b', motto: 'La élite de la élite. Leyenda viva.' },
    { name: 'Azor',             min: 21000, color: '#e8eef7', motto: 'Los más grandes, los dioses de la Escuela.' }
  ];
  const rankIndex = (pts) => { let i = 0; RANKS.forEach((r, k) => { if ((pts || 0) >= r.min) i = k; }); return i; };
  const rankOf = (pts) => RANKS[rankIndex(pts)];
  /* progreso hacia el siguiente rango: {pct, cur, need, next} */
  const rankProgress = (pts) => {
    const i = rankIndex(pts), r = RANKS[i], n = RANKS[i + 1];
    if (!n) return { pct: 100, cur: pts - r.min, need: 0, next: null };
    return { pct: Math.round(((pts - r.min) / (n.min - r.min)) * 100), cur: pts - r.min, need: n.min - pts, next: n };
  };

  /* Insignia SVG del rango: escudo + galones / alas / estrellas */
  function insignia(i, size = 40) {
    const r = RANKS[i] || RANKS[0], c = r.color, id = 'ins' + i + '_' + size;
    const chev = (y) => `<path d="M12 ${y} L20 ${y - 5} L28 ${y}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const star = (x, y, s = 3.2) => {
      let p = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? s * 0.45 : s; p += (k ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1); }
      return `<path d="${p}Z" fill="${c}"/>`;
    };
    const wings = `<path d="M4 17 C8 15 11 16 14 19 L11 21 C9 19 6 18 4 17Z M36 17 C32 15 29 16 26 19 L29 21 C31 19 34 18 36 17Z" fill="${c}" opacity=".9"/>`;
    let body = '';
    if (i === 0) body = `<circle cx="20" cy="20" r="3.5" fill="none" stroke="${c}" stroke-width="2"/>`;
    else if (i <= 3) body = [26, 20, 14].slice(0, i).map(chev).join('');
    else if (i <= 5) body = wings + chev(27) + (i === 4 ? star(20, 15) : star(16.5, 15) + star(23.5, 15));
    else if (i <= 7) body = wings + `<path d="M20 9 L23 18 L20 30 L17 18Z" fill="${c}"/>` + (i === 7 ? star(13, 27, 2.6) + star(27, 27, 2.6) : '');
    else if (i === 8) body = `<path d="M9 8 C10 13 12 15 15 16 L13 21 L17 24 L18 31 L20 33 L22 31 L23 24 L27 21 L25 16 C28 15 30 13 31 8 C28 11 25 12 22 12 L20 10 L18 12 C15 12 12 11 9 8Z" fill="${c}"/><path d="M15.5 19 L18.5 20.5 M24.5 19 L21.5 20.5" stroke="#1a0800" stroke-width="1.6" stroke-linecap="round"/>`;
    else if (i === 11) body = star(20, 9.5, 3.6) + `<path d="M20 15 C21.2 15 22 16 22 17.5 C26 17 30 15 33 11 C33 16 31.500 19 29 21 L30.500 21.500 C28.500 24 26 25.500 23 26 L24.500 33 L20 30.500 L15.500 33 L17 26 C14 25.500 11.500 24 9.500 21.500 L11 21 C8.500 19 7 16 7 11 C10 15 14 17 18 17.500 C18 16 18.800 15 20 15Z" fill="${c}"/>`;
    else body = wings + star(20, 14, 4.5) + (i === 10 ? star(13, 24, 2.8) + star(27, 24, 2.8) + chev(31) : chev(29));
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-label="Insignia ${r.name}">
      <defs><radialGradient id="${id}" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="#0c1729" stop-opacity=".95"/></radialGradient></defs>
      <path d="M20 2 L35 8 V20 C35 29 28 35 20 38 C12 35 5 29 5 20 V8 Z" fill="url(#${id})" stroke="${c}" stroke-width="1.6"/>
      ${body}</svg>`;
  }

  Object.assign(root, { RANKS, rankIndex, rankOf, rankProgress, insignia });
})(typeof window !== 'undefined' ? window : globalThis);
