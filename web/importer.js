/* =====================================================================
   RADAR OPERATIVO · Cargador inteligente de preguntas
   - Lee preguntas desde texto libre (copiado de Word/PDF/WhatsApp),
     y desde filas de Excel/CSV.
   - Detecta alternativas (A–E), respuesta correcta, explicación y claves.
   - Clasifica automáticamente materia, tema y dificultad.
   Sin dependencias: funciona en el navegador y en Node (para pruebas).
   ===================================================================== */
(function (root) {
  const L = 'ABCDE';
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

  /* ---------- palabras clave por materia y tema ---------- */
  const KW = {
    mat: {
      'Álgebra': ['ecuacion', 'ecuaciones', 'polinomio', 'factoriza', 'factorizar', 'inecuacion', 'expresion algebraica', 'despeja', 'valor de x', 'x²', 'x^2', 'raiz cuadrada', 'exponente', 'logaritmo', 'funcion', 'f(x)', 'binomio', 'productos notables', 'monomio'],
      'Aritmética': ['porcentaje', '%', 'fraccion', 'fracciones', 'mcm', 'mcd', 'razon', 'proporcion', 'regla de tres', 'promedio', 'divisor', 'divisores', 'multiplo', 'numero primo', 'interes', 'descuento', 'decimal'],
      'Geometría': ['triangulo', 'angulo', 'angulos', 'area', 'perimetro', 'circunferencia', 'circulo', 'poligono', 'hexagono', 'pentagono', 'cuadrado', 'rectangulo', 'volumen', 'cubo', 'radio', 'diametro', 'pitagoras', 'hipotenusa', 'cateto', 'trapecio', 'esfera', 'cilindro'],
      'Trigonometría': ['sen', 'seno', 'coseno', 'cos', 'tangente', 'tan', 'tg', 'radian', 'radianes', 'trigonometrica', 'cot', 'sec', 'csc', 'angulo notable'],
      'Razonamiento matemático': ['sucesion', 'serie', 'que numero sigue', 'numero que falta', 'edad', 'edades', 'operador', 'cuantos', 'cuadrado magico', 'conteo de figuras', 'distribucion grafica']
    },
    fis: {
      'Cinemática': ['velocidad', 'rapidez', 'aceleracion', 'mru', 'mruv', 'caida libre', 'm/s', 'km/h', 'movil', 'trayectoria', 'desplazamiento', 'tiro parabolico', 'movimiento'],
      'Dinámica': ['fuerza', 'fuerzas', 'newton', 'masa', 'rozamiento', 'friccion', 'peso', 'inercia', 'leyes de newton'],
      'Energía y trabajo': ['trabajo', 'energia', 'potencia', 'joule', 'joules', 'watt', 'cinetica', 'potencial', 'conservacion de la energia'],
      'Electricidad': ['corriente', 'voltaje', 'resistencia', 'ohm', 'carga electrica', 'coulomb', 'circuito', 'amperio', 'amperios', 'voltios', 'electrico'],
      'Hidrostática': ['presion', 'densidad', 'empuje', 'pascal', 'fluido', 'arquimedes', 'hidrostatica', 'flotacion'],
      'Ondas y óptica': ['onda', 'ondas', 'frecuencia', 'luz', 'lente', 'espejo', 'sonido', 'longitud de onda', 'refraccion', 'reflexion'],
      'Magnitudes': ['magnitud', 'magnitudes', 'sistema internacional', 'unidad de', 'vector', 'vectores', 'analisis dimensional']
    },
    qui: {
      'Átomo': ['proton', 'protones', 'electron', 'electrones', 'neutron', 'neutrones', 'numero atomico', 'numero de masa', 'isotopo', 'isotopos', 'atomo', 'orbital', 'configuracion electronica', 'nucleones'],
      'Tabla periódica': ['tabla periodica', 'periodo', 'gas noble', 'gases nobles', 'halogeno', 'alcalino', 'alcalinoterreo', 'metal', 'no metal', 'elemento quimico', 'electronegatividad'],
      'Nomenclatura': ['oxido', 'acido', 'hidroxido', 'sal', 'peroxido', 'nomenclatura', 'valencia', 'formula de', 'anhidrido', 'hidruro'],
      'Estequiometría': ['mol', 'moles', 'masa molar', 'g/mol', 'avogadro', 'reactivo limitante', 'balancear', 'estequiometria', 'rendimiento'],
      'Soluciones': ['ph', 'molaridad', 'normalidad', 'concentracion', 'solucion', 'soluto', 'solvente', 'disolucion'],
      'Materia': ['materia', 'mezcla', 'sustancia', 'estado de agregacion', 'cambio fisico', 'cambio quimico', 'sublimacion', 'propiedades de la materia'],
      'Enlace químico': ['enlace', 'ionico', 'covalente', 'enlace metalico', 'lewis']
    },
    len: {
      'Ortografía': ['tilde', 'tildes', 'aguda', 'agudas', 'grave', 'llana', 'esdrujula', 'sobresdrujula', 'acentuacion', 'correctamente escrita', 'ortografia', 'mayuscula', 'diptongo', 'hiato'],
      'Gramática': ['sujeto', 'predicado', 'sustantivo', 'verbo', 'adjetivo', 'adverbio', 'oracion', 'pronombre', 'preposicion', 'conjuncion', 'nucleo del sujeto', 'complemento'],
      'Semántica': ['sinonimo', 'antonimo', 'significado', 'paronimo', 'paronimos', 'homonimo', 'homonimos', 'acepcion', 'denotativo', 'connotativo'],
      'Razonamiento verbal': ['analogia', 'termino excluido', 'oraciones incompletas', 'plan de redaccion', 'series verbales', 'eliminacion de oraciones'],
      'Comprensión lectora': ['texto', 'lectura', 'autor', 'idea principal', 'se infiere', 'parrafo', 'tema central', 'segun el texto'],
      'Literatura': ['obra', 'novela', 'poema', 'escritor', 'vallejo', 'garcilaso', 'vargas llosa', 'arguedas', 'literario', 'genero literario']
    },
    bio: {
      'Célula': ['celula', 'celulas', 'organela', 'organelo', 'mitocondria', 'ribosoma', 'membrana', 'citoplasma', 'lisosoma', 'golgi', 'cloroplasto', 'cloroplastos', 'eucariota', 'eucariotas', 'procariota', 'nucleo celular'],
      'Genética': ['adn', 'arn', 'gen', 'genes', 'cromosoma', 'cromosomas', 'herencia', 'mendel', 'alelo', 'mutacion', 'genotipo', 'fenotipo'],
      'Anatomía humana': ['corazon', 'sangre', 'globulo', 'globulos', 'organo', 'hueso', 'huesos', 'musculo', 'sistema digestivo', 'sistema respiratorio', 'sistema nervioso', 'sistema circulatorio', 'rinon', 'higado', 'eritrocito', 'eritrocitos', 'leucocito', 'leucocitos', 'hormona', 'pulmon', 'neurona'],
      'Ecología': ['ecosistema', 'cadena alimenticia', 'cadena trofica', 'bioma', 'poblacion', 'especie', 'habitat', 'biodiversidad', 'productores', 'consumidores'],
      'Botánica': ['fotosintesis', 'planta', 'plantas', 'clorofila', 'tallo', 'hoja', 'flor', 'estoma', 'xilema', 'floema'],
      'Seres vivos': ['ser vivo', 'seres vivos', 'reino', 'virus', 'bacteria', 'bacterias', 'hongo', 'hongos', 'taxonomia']
    }
  };
  const SUBJ_NAME = { mat: 'Matemática', fis: 'Física', qui: 'Química', len: 'Lengua', bio: 'Biología' };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RX = {};
  for (const [s, topics] of Object.entries(KW)) {
    RX[s] = {};
    for (const [t, words] of Object.entries(topics)) RX[s][t] = words.map((w) => {
      const n = norm(w);
      return new RegExp((/^[a-z0-9]/.test(n) ? '(^|[^a-z0-9])' : '') + esc(n) + (/[a-z0-9]$/.test(n) ? '($|[^a-z0-9])' : ''));
    });
  }

  /* Encabezados de sección reconocidos (ej. "FÍSICA", "Tema: Álgebra") */
  const HEAD = {};
  const addHead = (k, s, t) => (HEAD[norm(k)] = { s, t });
  [['matematica', 'mat'], ['matematicas', 'mat'], ['razonamiento matematico', 'mat', 'Razonamiento matemático'], ['algebra', 'mat', 'Álgebra'], ['aritmetica', 'mat', 'Aritmética'],
   ['geometria', 'mat', 'Geometría'], ['trigonometria', 'mat', 'Trigonometría'], ['fisica', 'fis'], ['quimica', 'qui'], ['lenguaje', 'len'], ['lengua', 'len'],
   ['comunicacion', 'len'], ['razonamiento verbal', 'len', 'Razonamiento verbal'], ['comprension lectora', 'len', 'Comprensión lectora'], ['literatura', 'len', 'Literatura'],
   ['biologia', 'bio'], ['ciencias naturales', 'bio']].forEach((h) => addHead(...h));
  const headOf = (line) => {
    const n = norm(line).replace(/^(curso|area|materia|asignatura|seccion)\s*:?\s*/, '').replace(/[:\-–—.]+$/, '').trim();
    return HEAD[n] || null;
  };
  const subjectFromName = (v) => {
    const n = norm(v);
    if (SUBJ_NAME[n]) return n;
    const h = HEAD[n];
    return h ? h.s : null;
  };

  /* ---------- clasificación automática ---------- */
  function scoreTopics(subject, text) {
    let tb = null, tbs = 0, total = 0;
    for (const [t, rxs] of Object.entries(RX[subject] || {})) {
      const n = rxs.reduce((a, r) => a + (r.test(text) ? 1 : 0), 0);
      total += n;
      if (n > tbs) { tbs = n; tb = t; }
    }
    return { topic: tb, total };
  }
  function classify(q, opts = []) {
    const text = ' ' + norm(q + ' ' + opts.join(' ')) + ' ';
    let best = { s: null, t: null, score: 0 };
    for (const s of Object.keys(RX)) {
      const r = scoreTopics(s, text);
      if (r.total > best.score) best = { s, t: r.topic, score: r.total };
    }
    return { subject: best.s, topic: best.t, confidence: best.score >= 2 ? 'alta' : best.score === 1 ? 'media' : 'baja' };
  }
  const topicFor = (subject, q, opts = []) => scoreTopics(subject, ' ' + norm(q + ' ' + opts.join(' ')) + ' ').topic;
  function difficulty(q, opts = []) {
    const len = q.length, digits = (q.match(/\d/g) || []).length, longOpts = opts.some((o) => o.length > 60);
    if (len > 200 || digits > 12 || (len > 140 && longOpts)) return 3;
    if (len < 70 && digits <= 4) return 1;
    return 2;
  }

  /* ---------- lector de texto libre ---------- */
  const MARK = /\s*(\(\s*correcta\s*\)|\[\s*x\s*\]|\(\s*x\s*\)|\*+|✓|✔|✅)\s*$/i;
  const KEY_RX = /(\d{1,4})\s*[-.):=]\s*\(?([A-Ea-e])\)?(?![a-z])/g;
  function parseText(raw) {
    const lines = String(raw || '').replace(/\r/g, '').replace(/ /g, ' ').split('\n').map((l) => l.replace(/\t/g, ' ').trim());
    const out = [], keys = {}, warnings = [];
    let cur = null, ctx = { s: null, t: null }, inKeys = false;
    const push = () => { if (cur && cur.q) out.push(cur); cur = null; };
    const start = (n, q) => { push(); cur = { n, q: q.trim(), opts: [], ans: -1, exp: '', inExp: false, ctxS: ctx.s, ctxT: ctx.t }; };

    for (const line of lines) {
      if (!line) continue;

      // Bloque de claves: "CLAVES", "Respuestas:", "1-B 2-C 3-A"
      if (/^(claves?|respuestas?|solucionario|hoja de respuestas|clave de respuestas)\s*:?\s*$/i.test(line)) { push(); inKeys = true; continue; }
      const kms = [...line.matchAll(KEY_RX)];
      const rest = line.replace(KEY_RX, '').replace(/^(claves?|respuestas?)\s*:?/i, '').replace(/[\s,;|/]/g, '');
      if (kms.length && !rest && (inKeys || kms.length >= 2)) { push(); kms.forEach((m) => (keys[+m[1]] = L.indexOf(m[2].toUpperCase()))); continue; }

      // Encabezado de materia o tema
      if (line.length < 50 && !/^\d/.test(line) && !/^\(?[a-e]\s*[).]/i.test(line)) {
        const h = headOf(line);
        if (h) { push(); inKeys = false; ctx = { s: h.s, t: h.t || null }; continue; }
      }
      const tm = line.match(/^tema\s*:\s*(.+)$/i);
      if (tm) { ctx.t = tm[1].trim(); continue; }

      // Respuesta: "Respuesta: B", "Rpta: c) 5", "Clave: D"
      const am = line.match(/^(?:resp(?:uesta)?(?:\s+correcta)?|rpta\.?|clave|correcta|alternativa\s+correcta)\s*[:.\-=]?\s*\(?([A-Ea-e])(?:\)|\.|(?=\s)|$)(.*)$/i);
      if (am && cur) {
        cur.ans = L.indexOf(am[1].toUpperCase());
        const r = am[2].replace(/^[\s.:\-–)]+/, '');
        if (r.length > 12) cur.exp = (cur.exp ? cur.exp + ' ' : '') + r;
        cur.inExp = false;
        continue;
      }
      // Explicación
      const em = line.match(/^(?:explicaci[oó]n|justificaci[oó]n|resoluci[oó]n|soluci[oó]n|sustento|porque)\s*[:.\-]\s*(.*)$/i);
      if (em && cur) { cur.exp = (cur.exp ? cur.exp + ' ' : '') + em[1]; cur.inExp = true; continue; }

      // Alternativas en una sola línea: "A) 4  B) 6  C) 5  D) 18"
      if (cur && cur.opts.length === 0) {
        const ms = [...line.matchAll(/(?:^|\s)(\*?)\(?([A-Ea-e])\s*[).]\s+/g)];
        const letters = ms.map((m) => m[2].toUpperCase()).join('');
        if (ms.length >= 3 && ms[0].index === 0 && L.startsWith(letters)) {
          ms.forEach((m, k) => {
            const from = m.index + m[0].length, to = k + 1 < ms.length ? ms[k + 1].index : line.length;
            let t = line.slice(from, to).trim();
            if (m[1] || MARK.test(t)) { cur.ans = k; t = t.replace(MARK, '').trim(); }
            cur.opts.push(t);
          });
          cur.inExp = false;
          continue;
        }
      }
      // Alternativa individual: "a) texto", "(B) texto", "C. texto", "*d) texto"
      const om = line.match(/^(\*?)\s*[(\[]?([A-Ea-e])\s*[)\].:-]\s*(.*)$/);
      if (cur && om && L.indexOf(om[2].toUpperCase()) === cur.opts.length && cur.opts.length < 5) {
        let t = om[3].trim();
        if (om[1] || MARK.test(t)) { cur.ans = cur.opts.length; t = t.replace(MARK, '').trim(); }
        cur.opts.push(t);
        cur.inExp = false;
        continue;
      }
      // Nueva pregunta: "1. ...", "2) ...", "Pregunta 3: ...", "4.- ..."
      const qm = line.match(/^(?:pregunta|preg\.?)?\s*(?:n[°º]\s*)?(\d{1,4})\s*(?:\.-|[.)\-:°º])\s*(.+)$/i);
      if (qm && (!cur || cur.opts.length >= 2)) { inKeys = false; start(+qm[1], qm[2]); continue; }

      // Continuación
      if (cur) {
        if (cur.inExp) cur.exp += ' ' + line;
        else if (cur.opts.length === 0) cur.q += ' ' + line;
        else if (cur.opts.length < 4 && cur.ans < 0) cur.opts[cur.opts.length - 1] += ' ' + line;
        else warnings.push('Texto ignorado: «' + line.slice(0, 60) + '»');
      } else if (/[?:]$/.test(line) && line.length > 12) {
        start(out.length + 1, line);
      }
    }
    push();
    out.forEach((q) => { if (q.ans < 0 && keys[q.n] != null) q.ans = keys[q.n]; });
    return { items: out.map(finish), warnings };
  }

  /* ---------- filas de Excel / CSV ---------- */
  function parseRows(rows) {
    if (!rows.length) return { items: [], warnings: ['El archivo está vacío'] };
    const H = rows[0].map((h) => norm(h));
    const col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } return -1; };
    const c = {
      materia: col('materia', 'curso', 'asignatura', 'area'), tema: col('tema', 'subtema', 'capitulo'),
      pregunta: col('pregunta', 'enunciado', 'question'), a: col('a', 'alternativa a', 'opcion a'), b: col('b', 'alternativa b', 'opcion b'),
      c: col('c', 'alternativa c', 'opcion c'), d: col('d', 'alternativa d', 'opcion d'), e: col('e', 'alternativa e', 'opcion e'),
      correcta: col('correcta', 'respuesta', 'clave', 'rpta'), exp: col('explicacion', 'solucion', 'justificacion'), dif: col('dificultad', 'nivel')
    };
    if (c.pregunta < 0 || c.a < 0 || c.b < 0) return { items: [], warnings: ['No encontré las columnas "pregunta", "a", "b"… Descarga la plantilla para ver el formato.'] };
    const items = rows.slice(1).filter((r) => r.some((v) => String(v ?? '').trim())).map((r, i) => {
      const g = (k) => (c[k] >= 0 ? String(r[c[k]] ?? '').trim() : '');
      const opts = ['a', 'b', 'c', 'd', 'e'].map(g);
      while (opts.length > 4 && !opts[opts.length - 1]) opts.pop();
      const k = g('correcta').toUpperCase().replace(/[^A-E1-5]/g, '').slice(0, 1);
      const ans = k ? (L.indexOf(k) >= 0 ? L.indexOf(k) : +k - 1) : -1;
      const dif = { facil: 1, baja: 1, '1': 1, media: 2, medio: 2, '2': 2, dificil: 3, alta: 3, alto: 3, '3': 3 }[norm(g('dif'))];
      return finish({ n: i + 2, q: g('pregunta'), opts, ans, exp: g('exp'), ctxS: subjectFromName(g('materia')), ctxT: g('tema') || null, dif });
    });
    return { items, warnings: [] };
  }

  /* ---------- completar, clasificar y validar ---------- */
  function finish(it) {
    const opts = it.opts.map((o) => String(o).replace(/\s+/g, ' ').trim());
    const q = String(it.q).replace(/\s+/g, ' ').trim();
    const auto = classify(q, opts);
    // Un título de sección ("FÍSICA") manda, salvo que la pregunta no tenga nada de esa
    // materia y sí palabras claras de otra: entonces se reasigna y se marca para revisar.
    let ctxS = it.ctxS, ctxT = it.ctxT, conflict = false;
    if (ctxS && auto.subject && auto.subject !== ctxS && scoreTopics(ctxS, ' ' + norm(q + ' ' + opts.join(' ')) + ' ').total === 0) {
      ctxS = null; ctxT = null; conflict = true;
    }
    const subject = ctxS || auto.subject || 'mat';
    const topic = ctxT || (ctxS ? topicFor(subject, q, opts) : auto.topic) || '';
    const issues = [];
    if (opts.length < 4) issues.push('Faltan alternativas');
    else if (opts.some((o) => !o)) issues.push('Alternativa vacía');
    if (it.ans < 0 || it.ans >= opts.length) issues.push('Sin respuesta');
    return {
      n: it.n, question: q, options: opts, answer: it.ans >= 0 && it.ans < opts.length ? it.ans : -1,
      explanation: (it.exp || '').replace(/\s+/g, ' ').trim(), subject, topic, difficulty: it.dif || difficulty(q, opts),
      confidence: conflict ? 'revisar' : ctxS ? 'sección' : auto.confidence, issues
    };
  }

  /* ---------- duplicados ---------- */
  const key = (q) => norm(q).replace(/[^a-z0-9]/g, '');
  function markDuplicates(items, existing) {
    const seen = new Set(existing.map((q) => key(q)));
    items.forEach((it) => { const k = key(it.question); it.duplicate = seen.has(k); seen.add(k); });
    return items;
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    text = String(text).replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0];
    const sc = (first.match(/;/g) || []).length, cc = (first.match(/,/g) || []).length;
    const sep = first.includes('\t') && !sc && !cc ? '\t' : sc > cc ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((v) => v.trim()));
  }

  const api = { parseText, parseRows, parseCSV, classify, difficulty, markDuplicates, norm, SUBJ_NAME, KW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Importer = api;
})(typeof window !== 'undefined' ? window : globalThis);
