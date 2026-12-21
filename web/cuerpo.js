/* =====================================================================
   RADAR OPERATIVO · Cuerpo, nutrición y carrera progresiva
   1) IMC con talla y peso (clasificación OMS para adultos)
   2) Calorías del día: Mifflin-St Jeor + el entrenamiento de hoy
   3) Comidas del día con porciones ajustadas a esas calorías
   4) Plan de carrera: de 1 km a 2,4 km en 6 semanas
   Los cálculos son estimaciones; no reemplazan a un profesional de salud.
   ===================================================================== */

/* ---------- 1. IMC ---------- */
const IMC_CATS = [
  { max: 18.5, n: 'Bajo peso', c: '#7cc4ff', adj: 300, msg: 'Estás por debajo del rango saludable. La meta es ganar peso poco a poco, con más comida y trabajo de fuerza.' },
  { max: 25, n: 'Peso saludable', c: '#3dff7a', adj: 0, msg: 'Estás en el rango saludable. La meta es mantenerte y rendir mejor en tus pruebas.' },
  /* los tres niveles de sobrepeso son una división propia de la app, para dar metas cortas */
  { max: 26.5, n: 'Sobrepeso leve', c: '#ffe08a', adj: -0.10, msg: 'Estás muy cerca del rango saludable. Con constancia en tus entrenamientos y tus comidas, lo alcanzas.' },
  { max: 28.5, n: 'Sobrepeso moderado', c: '#ffc24b', adj: -0.10, msg: 'Vas a notar el cambio en cada carrera. Avanza una meta a la vez y no te saltes comidas.' },
  { max: 30, n: 'Sobrepeso alto', c: '#ff9a3d', adj: -0.10, msg: 'Cada entrenamiento suma desde hoy. Empieza por la primera meta, a tu ritmo y sin saltarte comidas.' },
  { max: Infinity, n: 'Obesidad', c: '#ff5d6c', adj: -0.15, msg: 'Este es tu punto de partida, y se puede cambiar paso a paso. Antes de empezar el plan de carrera, pasa por un control médico.' }
];
const milTxt = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' '); // 2 380, para no confundir con los decimales
const imcOf = (kg, cm) => kg / Math.pow(cm / 100, 2);
const imcCat = v => IMC_CATS.find(c => v < c.max);
/* próxima meta: el nivel anterior o bajar 5 % del peso, lo que esté más cerca */
function nextGoal(kg, cm) {
  const i = IMC_CATS.indexOf(imcCat(imcOf(kg, cm))); if (i < 2) return null;
  const lim = IMC_CATS[i - 1].max * Math.pow(cm / 100, 2), step = Math.floor(lim * 2 - 1e-9) / 2, soft = Math.round(kg * 0.95 * 2) / 2;
  return step >= soft ? { kg: step, n: IMC_CATS[i - 1].n } : { kg: soft, n: '' };
}
const okRange = cm => [Math.ceil(18.5 * Math.pow(cm / 100, 2)), Math.floor(24.99 * Math.pow(cm / 100, 2))];

/* ---------- Rutina recomendada según categoría de IMC + edad ----------
   Cortes de IMC de Texas Heart (sobrepeso ≥25, obesidad ≥30). Los grados de
   obesidad (I 30–34,9 · II 35–39,9 · III ≥40) son de la OMS. Orientada a las
   pruebas FAP (carrera 2400 m, barras, abdominales, flexiones, natación). */
const obGrade = v => (v < 35 ? 'I' : v < 40 ? 'II' : 'III');
function routineFor(b) {
  if (!b || !b.kg || !b.cm) return null;
  const v = imcOf(b.kg, b.cm);
  if (b.age < 18) return {
    foco: 'Técnica y pruebas, sin dietas', freq: '3 fuerza + 3 carrera',
    items: ['Enfócate en la técnica: carrera, barras y abdominales', 'No hagas déficit de calorías: todavía estás creciendo', 'Sigue el plan de carrera a tu propio ritmo', 'Pide que te revisen en un control de salud'],
    aviso: ''
  };
  if (v < 18.5) return {
    foco: 'Fuerza y ganar masa', freq: '4 fuerza + 2 cardio suave',
    items: ['Prioriza la fuerza: barras/dominadas, flexiones, sentadillas', 'Sube el peso o las repeticiones poco a poco', 'Cardio ligero y corto: no quemes de más', 'Come en superávit (mira tus calorías abajo)'],
    aviso: ''
  };
  if (v < 25) return {
    foco: 'Equilibrio y rendimiento FAP', freq: '3 fuerza + 3 carrera',
    items: ['Sigue el plan de carrera progresiva hasta los 2400 m', 'Entrena las pruebas FAP: barras, flexiones y abdominales', 'Suma un día de natación si puedes', 'Mantén tu peso y mejora tus marcas'],
    aviso: ''
  };
  if (v < 30) return {
    foco: 'Cardio + fuerza, bajada gradual', freq: '3–4 cardio + 2–3 fuerza',
    items: ['Prioriza la carrera progresiva y la caminata rápida', 'Fuerza de cuerpo completo, sin saltos de alto impacto al inicio', 'Déficit leve de calorías (mira el total de abajo)', 'Avanza una meta a la vez, con constancia'],
    aviso: ''
  };
  const g = obGrade(v);
  if (g === 'I') return {
    foco: 'Bajo impacto · Obesidad grado I', freq: '4–5 días de actividad suave',
    items: ['Empieza caminando: haz en caminata las primeras sesiones de carrera', 'Natación o bicicleta: cuidan rodillas y tobillos', 'Fuerza sin impacto: bandas, mancuernas livianas, plancha', 'Progresa muy de a poco, sin apuro'],
    aviso: 'Pasa por un control médico antes de subir la intensidad.'
  };
  if (g === 'II') return {
    foco: 'Movilidad y bajo impacto · Obesidad grado II', freq: '20–30 min de caminata al día',
    items: ['Camina 20–30 min diarios como base del plan', 'Natación o bicicleta en lugar de correr al inicio', 'Movilidad articular y fuerza suave (isométricos)', 'Evita saltos y carrera de impacto por ahora'],
    aviso: 'Se recomienda un control médico antes de empezar.'
  };
  return {
    foco: 'Actividad guiada · Obesidad grado III', freq: 'Diaria, suave y progresiva',
    items: ['Prioriza la caminata y la movilidad articular', 'La natación es ideal: casi no carga las articulaciones', 'Evita el alto impacto hasta que avances', 'Busca el acompañamiento de un profesional'],
    aviso: 'Importante: pide un control médico y, de ser posible, guía profesional antes de entrenar fuerte.'
  };
}

/* ---------- 2. Calorías ---------- */
const FZA_MIN = 42;
const bmrOf = b => 10 * b.kg + 6.25 * b.cm - 5 * b.age + (b.sex === 'm' ? 5 : -161);
const kcalFza = kg => Math.round(5 * kg * FZA_MIN / 60 / 10) * 10;    // fuerza: 5 MET
const kcalRun = (kg, km) => Math.round(kg * km / 10) * 10;            // carrera: ~1 kcal por kg y km
function kcalPlan(b, train) { // train: {fza:boolean, km:number}
  const bmr = bmrOf(b), ex = (train.fza ? kcalFza(b.kg) : 0) + kcalRun(b.kg, train.km || 0);
  const r = n => Math.round(n / 10) * 10, base = r(bmr * 1.4);
  const cat = b.age >= 18 ? imcCat(imcOf(b.kg, b.cm)) : null;         // menores: sin categoría ni déficit
  const adj = !cat ? 0 : r(Math.abs(cat.adj) < 1 ? (base + ex) * cat.adj : cat.adj);
  return { total: Math.max(Math.ceil(bmr / 10) * 10, base + ex + adj), base, ex, adj, cat };
}

/* ---------- 3. Comidas ----------
   [nombre, kcal por 100 g (ya cocido) o por unidad, medida, plural] */
const FOOD = {
  avena: ['avena', 380, 'g'], leche: ['leche', 61, 'ml'], yogur: ['yogur natural', 61, 'g'], griego: ['yogur griego', 97, 'g'], platano: ['plátano', 105, 'u', 'plátanos'], manzana: ['manzana', 95, 'u', 'manzanas'],
  naranja: ['naranja', 65, 'u', 'naranjas'], mandarina: ['mandarina', 47, 'u', 'mandarinas'], papaya: ['papaya', 43, 'g'], fresa: ['fresas', 32, 'g'], arandano: ['arándanos', 57, 'g'],
  huevo: ['huevo', 75, 'u', 'huevos'], pan: ['pan', 85, 'u', 'panes'], integral: ['pan integral', 90, 'u', 'panes integrales'], palta: ['palta', 160, 'g'], queso: ['queso fresco', 260, 'g'],
  arroz: ['arroz cocido', 130, 'g'], fideo: ['fideos cocidos', 158, 'g'], quinua: ['quinua cocida', 120, 'g'], papa: ['papa sancochada', 87, 'g'], camote: ['camote sancochado', 90, 'g'], choclo: ['choclo', 96, 'g'],
  lenteja: ['lentejas cocidas', 116, 'g'], frejol: ['frejoles cocidos', 127, 'g'], arveja: ['arvejas partidas cocidas', 118, 'g'], garbanzo: ['garbanzos cocidos', 164, 'g'],
  sangre: ['sangrecita cocida', 100, 'g'], higado: ['hígado de pollo', 167, 'g'], pollo: ['pollo sin piel', 165, 'g'], pescado: ['pescado a la plancha', 150, 'g'], atun: ['atún en agua', 116, 'g'],
  pavita: ['pavita', 160, 'g'], carne: ['carne magra de res', 200, 'g'], trucha: ['trucha a la plancha', 170, 'g'], lomo: ['lomo fino de res', 190, 'g'],
  ensalada: ['ensalada de verduras', 25, 'g'], aceite: ['aceite vegetal', 800, 'ml'], mani: ['maní sin sal', 567, 'g'], almendra: ['almendras', 579, 'g']
};
const MEALS = [['des', 'Desayuno', .25], ['mm', 'Media mañana', .10], ['alm', 'Almuerzo', .35], ['mt', 'Media tarde', .10], ['cen', 'Cena', .20]];
/* 35 menús: 5 grupos de 7 en orden progresivo. Cada alimento: [clave, cantidad base]; con * la porción es fija */
const ENS = [['ensalada*', 120], ['aceite*', 5]];
const MENUS = [
  { des: ['Avena con plátano', [['avena', 60], ['leche', 100], ['platano', 1]]], mm: ['Camote sancochado', [['camote', 200]]], alm: ['Lentejas con arroz', [['lenteja', 220], ['arroz', 200], ...ENS]], mt: ['Pan con huevo', [['pan', 1], ['huevo', 1], ['leche', 60]]], cen: ['Arroz con huevo', [['arroz', 170], ['huevo', 2], ...ENS]] },
  { des: ['Avena con leche y naranja', [['avena', 60], ['leche', 180], ['naranja', 1]]], mm: ['Huevo con camote', [['huevo', 1], ['camote', 110]]], alm: ['Frejoles con arroz y huevo', [['frejol', 200], ['arroz', 180], ['huevo', 1], ...ENS]], mt: ['Camote con leche', [['camote', 130], ['leche', 150]]], cen: ['Tallarín con sangrecita', [['fideo', 180], ['sangre', 120], ...ENS]] },
  { des: ['Pan con huevo y leche', [['pan', 2], ['huevo', 2], ['leche', 150]]], mm: ['Plátano con avena', [['platano', 1], ['avena', 25]]], alm: ['Sangrecita con arroz y camote', [['sangre', 120], ['arroz', 200], ['camote', 130], ...ENS]], mt: ['Choclo sancochado', [['choclo', 200]]], cen: ['Puré de arvejas con arroz', [['arveja', 180], ['arroz', 140], ...ENS]] },
  { des: ['Pan con camote y leche', [['pan', 2], ['camote', 80], ['leche', 150]]], mm: ['Plátano con leche', [['platano', 1], ['leche', 150]]], alm: ['Tallarín con huevo y arvejas', [['fideo', 220], ['huevo', 1], ['arveja', 60], ...ENS]], mt: ['Avena con leche', [['avena', 30], ['leche', 150]]], cen: ['Frejoles con arroz', [['frejol', 150], ['arroz', 150], ...ENS]] },
  { des: ['Pan con huevo, plátano y leche', [['pan', 2], ['huevo', 1], ['platano', 1], ['leche', 100]]], mm: ['Choclo sancochado', [['choclo', 180]]], alm: ['Sangrecita con frejoles y arroz', [['sangre', 110], ['frejol', 120], ['arroz', 170], ...ENS]], mt: ['Pan con camote', [['pan', 1], ['camote', 80]]], cen: ['Lentejas con camote', [['lenteja', 180], ['camote', 150], ...ENS]] },
  { des: ['Avena con leche y plátano', [['avena', 50], ['leche', 200], ['platano', 1]]], mm: ['Pan con huevo sancochado', [['pan', 1], ['huevo', 1], ['leche', 60]]], alm: ['Arvejas partidas con arroz y huevo', [['arveja', 200], ['arroz', 170], ['huevo', 1], ...ENS]], mt: ['Camote sancochado', [['camote', 160]]], cen: ['Sangrecita con papa', [['sangre', 120], ['papa', 200], ...ENS]] },
  { des: ['Camote con avena y leche', [['camote', 150], ['avena', 30], ['leche', 180]]], mm: ['Pan con huevo', [['pan', 1], ['huevo', 1], ['leche', 60]]], alm: ['Frejoles con camote y arroz', [['frejol', 180], ['camote', 120], ['arroz', 140], ...ENS]], mt: ['Leche con plátano', [['leche', 180], ['platano', 1]]], cen: ['Fideos con huevo', [['fideo', 170], ['huevo', 2], ...ENS]] },
  { des: ['Camote con huevo y leche', [['camote', 160], ['huevo', 2], ['leche', 200]]], mm: ['Avena con mandarina', [['avena', 35], ['mandarina', 1]]], alm: ['Hígado de pollo con arroz y papa', [['higado', 120], ['arroz', 160], ['papa', 120], ...ENS]], mt: ['Plátano con maní', [['platano', 1], ['mani', 12]]], cen: ['Lentejas con arroz y huevo', [['lenteja', 170], ['arroz', 100], ['huevo', 1], ...ENS]] },
  { des: ['Pan con huevo y papaya', [['pan', 2], ['huevo', 2], ['papaya', 180]]], mm: ['Leche con avena', [['leche', 200], ['avena', 20]]], alm: ['Garbanzos con arroz y huevo', [['garbanzo', 200], ['arroz', 150], ['huevo', 1], ...ENS]], mt: ['Mandarina con maní', [['mandarina', 1], ['mani', 18]]], cen: ['Hígado de pollo con papa', [['higado', 130], ['papa', 200], ...ENS]] },
  { des: ['Avena con leche y papaya', [['avena', 50], ['leche', 200], ['papaya', 150]]], mm: ['Pan con camote', [['pan', 1], ['camote', 70]]], alm: ['Lentejas con hígado de pollo y arroz', [['lenteja', 160], ['higado', 90], ['arroz', 150], ...ENS]], mt: ['Papaya con avena', [['papaya', 200], ['avena', 15]]], cen: ['Garbanzos con papa', [['garbanzo', 160], ['papa', 150], ...ENS]] },
  { des: ['Pan con huevo, leche y mandarina', [['pan', 2], ['huevo', 2], ['leche', 150], ['mandarina', 1]]], mm: ['Leche con plátano', [['leche', 180], ['platano', 1]]], alm: ['Pollo con papa y arroz', [['pollo', 110], ['papa', 150], ['arroz', 150], ...ENS]], mt: ['Choclo sancochado', [['choclo', 180]]], cen: ['Hígado de pollo con camote', [['higado', 120], ['camote', 180], ...ENS]] },
  { des: ['Avena con leche, manzana y maní', [['avena', 55], ['leche', 200], ['manzana', 1], ['mani', 8]]], mm: ['Pan con huevo', [['pan', 1], ['huevo', 1], ['leche', 60]]], alm: ['Tallarín con pollo y arvejas', [['fideo', 200], ['pollo', 90], ['arveja', 50], ...ENS]], mt: ['Papaya con maní', [['papaya', 200], ['mani', 12]]], cen: ['Sangrecita con papa y arroz', [['sangre', 110], ['papa', 130], ['arroz', 100], ...ENS]] },
  { des: ['Camote con huevo y papaya', [['camote', 140], ['huevo', 2], ['papaya', 150]]], mm: ['Avena con naranja', [['avena', 30], ['naranja', 1]]], alm: ['Garbanzos con pollo y arroz', [['garbanzo', 140], ['pollo', 80], ['arroz', 150], ...ENS]], mt: ['Choclo con maní', [['choclo', 120], ['mani', 10]]], cen: ['Huevo revuelto con papa', [['huevo', 2], ['papa', 220], ...ENS]] },
  { des: ['Avena, leche y manzana', [['avena', 55], ['leche', 250], ['manzana', 1]]], mm: ['Choclo con huevo', [['choclo', 110], ['huevo', 1]]], alm: ['Arroz con pollo', [['arroz', 210], ['pollo', 110], ['arveja', 60], ...ENS]], mt: ['Naranja con maní', [['naranja', 1], ['mani', 18]]], cen: ['Tortilla con arroz', [['huevo', 2], ['arroz', 150], ...ENS]] },
  { des: ['Quinua con leche y plátano', [['quinua', 180], ['leche', 200], ['platano', 1]]], mm: ['Yogur con avena', [['yogur', 150], ['avena', 20]]], alm: ['Pescado con frejoles y arroz', [['pescado', 120], ['frejol', 130], ['arroz', 150], ...ENS]], mt: ['Plátano con maní', [['platano', 1], ['mani', 12]]], cen: ['Fideos con pollo', [['fideo', 170], ['pollo', 80], ...ENS]] },
  { des: ['Pan con queso y papaya', [['pan', 2], ['queso', 45], ['papaya', 200]]], mm: ['Yogur con plátano', [['yogur', 130], ['platano', 1]]], alm: ['Pollo con camote y arroz', [['pollo', 130], ['camote', 170], ['arroz', 120], ...ENS]], mt: ['Naranja con maní', [['naranja', 1], ['mani', 18]]], cen: ['Pescado con papa', [['pescado', 110], ['papa', 200], ...ENS]] },
  { des: ['Yogur con avena y plátano', [['yogur', 250], ['avena', 45], ['platano', 1]]], mm: ['Pan con palta', [['pan', 1], ['palta', 60]]], alm: ['Pescado con quinua', [['pescado', 170], ['quinua', 250], ...ENS]], mt: ['Choclo con queso', [['choclo', 110], ['queso', 30]]], cen: ['Pollo con papa', [['pollo', 130], ['papa', 180], ...ENS]] },
  { des: ['Pan con queso y leche', [['pan', 2], ['queso', 40], ['leche', 200]]], mm: ['Yogur con papaya', [['yogur', 150], ['papaya', 150]]], alm: ['Pescado con arroz y camote', [['pescado', 140], ['arroz', 150], ['camote', 120], ...ENS]], mt: ['Mandarina con maní', [['mandarina', 1], ['mani', 15]]], cen: ['Pollo con arroz y lentejas', [['pollo', 100], ['arroz', 120], ['lenteja', 100], ...ENS]] },
  { des: ['Quinua con leche y manzana', [['quinua', 180], ['leche', 200], ['manzana', 1]]], mm: ['Pan con huevo', [['pan', 1], ['huevo', 1], ['leche', 60]]], alm: ['Pollo con frejoles y arroz', [['pollo', 120], ['frejol', 120], ['arroz', 150], ...ENS]], mt: ['Yogur con mandarina', [['yogur', 150], ['mandarina', 1]]], cen: ['Pescado con arroz', [['pescado', 130], ['arroz', 160], ...ENS]] },
  { des: ['Yogur con avena y papaya', [['yogur', 220], ['avena', 40], ['papaya', 150]]], mm: ['Choclo con huevo', [['choclo', 110], ['huevo', 1]]], alm: ['Pescado con papa y lentejas', [['pescado', 130], ['papa', 130], ['lenteja', 110], ...ENS]], mt: ['Pan con queso', [['pan', 1], ['queso', 30]]], cen: ['Pollo con camote', [['pollo', 130], ['camote', 170], ...ENS]] },
  { des: ['Pan con huevo, queso y naranja', [['pan', 2], ['huevo', 1], ['queso', 30], ['naranja', 1]]], mm: ['Plátano con maní', [['platano', 1], ['mani', 12]]], alm: ['Pollo con choclo y arroz', [['pollo', 130], ['choclo', 100], ['arroz', 150], ...ENS]], mt: ['Quinua con leche', [['quinua', 120], ['leche', 150]]], cen: ['Tortilla con papa', [['huevo', 2], ['papa', 200], ...ENS]] },
  { des: ['Pan integral con palta y huevo', [['integral', 2], ['palta', 70], ['huevo', 2]]], mm: ['Yogur con manzana', [['yogur', 170], ['manzana', 1]]], alm: ['Pollo con quinua', [['pollo', 180], ['quinua', 230], ...ENS]], mt: ['Pan integral con queso', [['integral', 1], ['queso', 40]]], cen: ['Pescado con camote', [['pescado', 160], ['camote', 160], ...ENS]] },
  { des: ['Yogur con avena y fresas', [['yogur', 250], ['avena', 55], ['fresa', 130]]], mm: ['Pan integral con pavita', [['integral', 1], ['pavita', 50]]], alm: ['Pavita con arroz y garbanzos', [['pavita', 160], ['arroz', 150], ['garbanzo', 80], ...ENS]], mt: ['Manzana con maní', [['manzana', 1], ['mani', 18]]], cen: ['Ensalada de atún con papa', [['atun', 150], ['papa', 180], ...ENS]] },
  { des: ['Pan integral con huevo y palta', [['integral', 2], ['huevo', 2], ['palta', 80]]], mm: ['Yogur griego con fresas', [['griego', 180], ['fresa', 120]]], alm: ['Carne de res con arroz y frejoles', [['carne', 150], ['arroz', 140], ['frejol', 80], ...ENS]], mt: ['Choclo con queso', [['choclo', 110], ['queso', 40]]], cen: ['Pavita con quinua', [['pavita', 150], ['quinua', 160], ...ENS]] },
  { des: ['Pan integral con atún y leche', [['integral', 2], ['atun', 80], ['leche', 150]]], mm: ['Yogur con fresas', [['yogur', 170], ['fresa', 120]]], alm: ['Atún con arroz y frejoles', [['atun', 130], ['arroz', 150], ['frejol', 100], ...ENS]], mt: ['Pan integral con palta', [['integral', 1], ['palta', 40]]], cen: ['Pavita con papa', [['pavita', 140], ['papa', 180], ...ENS]] },
  { des: ['Yogur griego con avena y manzana', [['griego', 220], ['avena', 40], ['manzana', 1]]], mm: ['Pan integral con huevo', [['integral', 1], ['huevo', 1]]], alm: ['Carne de res con quinua', [['carne', 140], ['quinua', 200], ...ENS]], mt: ['Fresas con maní', [['fresa', 150], ['mani', 15]]], cen: ['Atún con quinua', [['atun', 140], ['quinua', 160], ...ENS]] },
  { des: ['Pan integral con queso y papaya', [['integral', 2], ['queso', 40], ['papaya', 200]]], mm: ['Yogur griego con plátano', [['griego', 150], ['platano', 1]]], alm: ['Pescado con arroz y palta', [['pescado', 160], ['arroz', 160], ['palta', 40], ['ensalada*', 120]]], mt: ['Plátano con maní', [['platano', 1], ['mani', 12]]], cen: ['Carne de res con papa', [['carne', 120], ['papa', 180], ...ENS]] },
  { des: ['Quinua con yogur y fresas', [['quinua', 150], ['yogur', 180], ['fresa', 120]]], mm: ['Pan integral con palta', [['integral', 1], ['palta', 50]]], alm: ['Pavita con camote y frejoles', [['pavita', 140], ['camote', 140], ['frejol', 90], ...ENS]], mt: ['Yogur con avena', [['yogur', 150], ['avena', 20]]], cen: ['Pollo con quinua y palta', [['pollo', 140], ['quinua', 140], ['palta', 40], ['ensalada*', 120]]] },
  { des: ['Yogur griego con avena y plátano', [['griego', 280], ['avena', 40], ['platano', 1]]], mm: ['Pan integral con palta y pavita', [['integral', 1], ['palta', 40], ['pavita', 35]]], alm: ['Trucha con quinua', [['trucha', 190], ['quinua', 230], ...ENS]], mt: ['Fresas con almendras', [['fresa', 150], ['almendra', 22]]], cen: ['Carne de res con camote', [['carne', 130], ['camote', 160], ...ENS]] },
  { des: ['Pan integral con pavita, queso y palta', [['integral', 2], ['pavita', 80], ['queso', 40], ['palta', 60]]], mm: ['Yogur griego con arándanos', [['griego', 180], ['arandano', 80]]], alm: ['Carne de res con papa y quinua', [['carne', 190], ['papa', 140], ['quinua', 100], ...ENS]], mt: ['Manzana con almendras', [['manzana', 1], ['almendra', 22]]], cen: ['Trucha con papa', [['trucha', 190], ['papa', 120], ...ENS]] },
  { des: ['Yogur griego, avena y arándanos', [['griego', 300], ['avena', 35], ['arandano', 130]]], mm: ['Pan integral con palta y queso', [['integral', 1], ['palta', 50], ['queso', 30]]], alm: ['Lomo de res con quinua', [['lomo', 220], ['quinua', 200], ...ENS]], mt: ['Arándanos con almendras', [['arandano', 100], ['almendra', 28]]], cen: ['Trucha con camote y palta', [['trucha', 180], ['camote', 110], ['palta', 50], ['ensalada*', 120]]] },
  { des: ['Pan integral con huevo y queso', [['integral', 2], ['huevo', 2], ['queso', 40]]], mm: ['Yogur griego con fresas', [['griego', 180], ['fresa', 120]]], alm: ['Trucha con arroz y frejoles', [['trucha', 160], ['arroz', 140], ['frejol', 90], ...ENS]], mt: ['Plátano con almendras', [['platano', 1], ['almendra', 15]]], cen: ['Lomo de res con papa', [['lomo', 140], ['papa', 180], ...ENS]] },
  { des: ['Quinua con yogur griego y arándanos', [['quinua', 140], ['griego', 200], ['arandano', 100]]], mm: ['Pan integral con atún', [['integral', 1], ['atun', 60]]], alm: ['Lomo saltado con arroz', [['lomo', 160], ['arroz', 180], ['papa', 80], ...ENS]], mt: ['Papaya con almendras', [['papaya', 200], ['almendra', 15]]], cen: ['Trucha con quinua y palta', [['trucha', 160], ['quinua', 140], ['palta', 40], ['ensalada*', 120]]] },
  { des: ['Yogur griego con fresas y almendras', [['griego', 250], ['fresa', 150], ['almendra', 15]]], mm: ['Pan integral con huevo y palta', [['integral', 1], ['huevo', 1], ['palta', 30]]], alm: ['Trucha con arroz y camote', [['trucha', 180], ['arroz', 130], ['camote', 120], ...ENS]], mt: ['Yogur griego con plátano', [['griego', 150], ['platano', 1]]], cen: ['Carne de res con quinua y palta', [['carne', 140], ['quinua', 140], ['palta', 40], ['ensalada*', 120]]] },
  { des: ['Pan integral con pavita y huevo', [['integral', 2], ['pavita', 70], ['huevo', 1]]], mm: ['Yogur con arándanos', [['yogur', 170], ['arandano', 80]]], alm: ['Lomo de res con papa y arroz', [['lomo', 180], ['papa', 130], ['arroz', 120], ...ENS]], mt: ['Pan integral con queso', [['integral', 1], ['queso', 35]]], cen: ['Pescado con quinua y palta', [['pescado', 170], ['quinua', 140], ['palta', 40], ['ensalada*', 120]]] }
];
const kcalFood = (k, q) => FOOD[k][1] * q / (FOOD[k][2] === 'u' ? 1 : 100);
const qtyTxt = (k, q) => {
  const [n, , u, pl] = FOOD[k];
  if (u !== 'u') return `${q} ${u} de ${n}`;
  const e = Math.floor(q), h = q % 1 ? '½' : '';
  return `${[e || '', h].filter(Boolean).join(' ')} ${q > 1 ? pl : n}`;
};
function buildMeal(items, target) {
  const list = items.map(([k, q]) => ({ k: k.replace('*', ''), q, fix: k.endsWith('*') })), sum = a => a.reduce((t, x) => t + kcalFood(x.k, x.q), 0);
  const free = list.filter(x => !x.fix), units = free.filter(x => FOOD[x.k][2] === 'u'), grams = free.filter(x => FOOD[x.k][2] !== 'u');
  const f = (target - sum(list.filter(x => x.fix))) / sum(free);
  units.forEach(x => (x.q = x.k === 'huevo' ? Math.max(1, Math.min(3, Math.round(x.q * f))) : Math.max(.5, Math.min(/^(pan|integral)$/.test(x.k) ? 4 : 2, Math.round(x.q * f * 2) / 2))));
  // las unidades se redondean: el resto se completa con los alimentos que van por peso
  const g = Math.max(.35, (target - sum(list.filter(x => !grams.includes(x)))) / sum(grams));
  grams.forEach(x => (x.q = Math.max(5, Math.round(x.q * g / 5) * 5)));
  return { items: list, kcal: Math.round(sum(list)) };
}
const dayMenu = (total, idx) => MEALS.map(([k, n, p]) => { const [title, items] = MENUS[idx][k]; return { n, title, ...buildMeal(items, total * p) }; });

/* El menú elegido se queda todo el día; los días siguientes rota entre los 7 de su mismo grupo (una semana sin repetir) */
const GRUPO = 7;
function menuIdx(b, today) {
  if (b.mv !== 2) { const o = b.menu || 0; b.menu = Math.floor(o / 3) * GRUPO + o % 3; b.mv = 2; } // antes: grupos de 3
  const m = b.menu % MENUS.length, from = b.mday || (b.at || today).slice(0, 10), days = Math.max(0, Math.round((new Date(today + 'T12:00') - new Date(from + 'T12:00')) / 864e5));
  return Math.floor(m / GRUPO) * GRUPO + (m + days) % GRUPO;
}

/* ---------- 4. Plan de carrera: 6 semanas, 3 sesiones por semana ---------- */
const RUN_PLAN = [
  [1.0, 'Alterna trote y caminata. Solo completa la distancia.'], [1.0, 'Trota más y camina menos que la vez pasada.'], [1.2, 'Ritmo cómodo: debes poder hablar.'],
  [1.2, 'Intenta no caminar.'], [1.4, 'Ritmo cómodo y parejo.'], [1.5, 'Primeros 1,5 km seguidos.'],
  [1.5, 'Termina un poco más rápido de lo que empezaste.'], [1.6, 'Ritmo cómodo.'], [1.8, 'No salgas rápido: guarda energía.'],
  [1.8, 'Mismo ritmo de inicio a fin.'], [1.8, 'Últimos 400 m más rápidos.'], [2.0, 'Tus primeros 2 km.'],
  [2.0, 'Ritmo cómodo.'], [2.0, 'Último kilómetro más rápido.'], [2.2, 'Casi la distancia de la prueba.'],
  [2.2, 'Practica el ritmo que quieres en la prueba.'], [1.5, 'Trote suave para llegar descansado.'], [2.4, 'Distancia completa de la prueba.']
];
const kmTxt = km => String(Math.round(km * 100) / 100).replace('.', ',');
const rp = () => S.rplan || (S.rplan = { done: [], skip: false });
const runNext = () => rp().done.length;                                          // índice de la próxima sesión
const runOpen = () => rp().skip || runNext() >= RUN_PLAN.length || !!S.fit.run;  // ¿prueba de 2400 m habilitada?
function runWhen() { // día desde el que se puede hacer la próxima sesión (un día de descanso entre sesiones)
  const l = rp().done.at(-1); if (!l) return null;
  const d = new Date(l.d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 2);
  return d > new Date() ? d : null;
}
const runToday = () => S.runs.filter(r => dkey(r.d) === dkey()).reduce((a, r) => a + r.km, 0);
const runInfo = () => { const i = runNext(); return { n: `Carrera progresiva · ${kmTxt(RUN_PLAN[i][0])} km`, d: `Semana ${Math.floor(i / 3) + 1} de 6 · sesión ${i % 3 + 1} de 3` }; };

/* ---------- Entrenamiento de hoy: lo ya hecho, o lo que el postulante elige ---------- */
function trainToday() {
  const b = S.body || {}, fzaDone = S.wlog.some(w => dkey(w.d) === dkey()), kmDone = runToday(), end = runNext() >= RUN_PLAN.length;
  const canRun = !end && !runWhen(), kmPlan = end ? 2.4 : RUN_PLAN[runNext()][0];
  const t = b.tday === dkey() ? b.t : fzaDone || kmDone ? '' : canRun ? 'run' : 'fza';
  const fza = fzaDone || t === 'fza' || t === 'both', run = kmDone > 0 || t === 'run' || t === 'both';
  return { t: fza && run ? 'both' : fza ? 'fza' : run ? 'run' : 'rest', fza, km: kmDone || (run ? kmPlan : 0), fzaDone, kmDone };
}
const fzaTxt = () => (S.body ? `≈${kcalFza(S.body.kg)}` : '');

/* ---------- Autorización de datos de salud (acuerdo de datos, en cloud.js) ---------- */
// Sin la autorización, la sección queda bloqueada y no se piden ni guardan peso, talla, edad ni sexo.
const healthOk = () => !window.healthOk || window.healthOk();
const askHealth = () => window.askHealth && window.askHealth();

/* ---------- Tarjetas en Escuadrón Fit ---------- */
function bodyCard() {
  if (!healthOk()) return `<div class="card tap" style="margin-top:12px" data-act="body"><div class="row"><div class="ico">${ic('heart', 22)}</div><div style="flex:1"><h4>Tu cuerpo y nutrición</h4><div class="mut">🔒 Necesita tu autorización para usar tus datos de salud. Toca para autorizar.</div></div></div></div>`;
  const b = S.body;
  if (!b) return `<div class="card tap" style="margin-top:12px" data-act="body"><div class="row"><div class="ico">${ic('heart', 22)}</div><div style="flex:1"><h4>Tu cuerpo y nutrición</h4><div class="mut">Ingresa tu talla y peso para ver tu IMC, tus calorías y tus comidas del día</div></div>${ic('chev', 18)}</div></div>`;
  const p = kcalPlan(b, trainToday());
  return `<div class="card tap" style="margin-top:12px" data-act="body">${cardHead('heart', 'Tu cuerpo y nutrición')}
    <div class="row between" style="margin-top:12px;align-items:flex-end"><div><div class="big">${imcOf(b.kg, b.cm).toFixed(1).replace('.', ',')}</div><div class="mut">IMC${p.cat ? ` · <b style="color:${p.cat.c}">${p.cat.n}</b>` : ''}</div></div>
    <div style="text-align:right"><div class="big">${milTxt(p.total)}</div><div class="mut">kcal para hoy</div></div></div></div>`;
}
function runCard() {
  const i = runNext(), end = i >= RUN_PLAN.length, w = runWhen();
  return `<div class="card tap" style="margin-top:12px" data-act="runplan">${cardHead('run', 'Plan de carrera')}
    <div class="row between" style="margin:12px 0"><div><h4 style="font-size:18px">${end ? 'Plan completado' : `${kmTxt(RUN_PLAN[i][0])} km`}</h4><div class="mut">${end ? 'Ya puedes rendir la prueba de 2400 m' : runInfo().d}</div></div><span class="chip">${end ? 'Listo' : w ? 'Descanso' : 'Disponible'}</span></div>${bar(i / RUN_PLAN.length * 100)}</div>`;
}

/* ---------- Formulario ---------- */
function bodyForm() {
  if (!healthOk()) return askHealth();
  clearT(); const b = S.body || {};
  openSheet(head('heart', 'Tus datos', 'Para calcular tu IMC y tus calorías'), `
    <form class="bf" id="bf" novalidate>
      <div class="grid2"><label>Talla (cm)<input name="cm" inputmode="decimal" placeholder="Ej. 172" value="${b.cm || ''}"></label><label>Peso (kg)<input name="kg" inputmode="decimal" placeholder="Ej. 68,5" value="${b.kg ? String(b.kg).replace('.', ',') : ''}"></label></div>
      <div class="grid2"><label>Edad<input name="age" inputmode="numeric" placeholder="Ej. 18" value="${b.age || ''}"></label><label>Sexo<select name="sex"><option value="">Elige</option><option value="m" ${b.sex === 'm' ? 'selected' : ''}>Hombre</option><option value="f" ${b.sex === 'f' ? 'selected' : ''}>Mujer</option></select></label></div>
      <div id="bErr" role="alert" style="color:var(--red);font-size:13px;min-height:20px"></div>
      <button class="btn" type="submit">Guardar y calcular</button></form>
    <p class="mut" style="margin-top:14px">La edad y el sexo se usan solo en la fórmula de calorías. Estos datos se guardan en tu cuenta: no aparecen en el ranking ni los ven otros postulantes. El equipo que administra la app sí puede acceder a ellos.</p>`);
  $('#bf').onsubmit = e => {
    e.preventDefault(); const f = e.target, num = v => parseFloat(String(v).replace(',', '.'));
    let cm = num(f.cm.value); if (cm > 1 && cm < 2.5) cm *= 100; cm = Math.round(cm);
    const kg = Math.round(num(f.kg.value) * 10) / 10, age = Math.floor(num(f.age.value)), sex = f.sex.value;
    const err = !(cm >= 130 && cm <= 220) ? 'Revisa tu talla: debe estar entre 130 y 220 cm.' : !(kg >= 35 && kg <= 200) ? 'Revisa tu peso: debe estar entre 35 y 200 kg.' : !(age >= 14 && age <= 70) ? 'Revisa tu edad: debe estar entre 14 y 70 años.' : !sex ? 'Elige tu sexo para calcular las calorías.' : '';
    if (err) { $('#bErr').textContent = err; return; }
    S.body = { menu: 0, mv: 2, mday: dkey(), ...b, cm, kg, age, sex, at: new Date().toISOString() }; save(); showBody();
  };
}

/* ---------- Pantalla de resultados ---------- */
function showBody() {
  if (!healthOk()) return askHealth();
  if (!S.body) return bodyForm();
  clearT(); const b = S.body, v = imcOf(b.kg, b.cm), T = trainToday(), p = kcalPlan(b, T), cat = p.cat, goal = cat && nextGoal(b.kg, b.cm), [lo, hi] = okRange(b.cm);
  const pos = Math.max(1, Math.min(99, (v - 15) / 20 * 100)), mi = menuIdx(b, dkey()), menu = dayMenu(p.total, mi);
  const opt = (k, n) => { const off = (T.fzaDone && (k === 'run' || k === 'rest')) || (T.kmDone && (k === 'fza' || k === 'rest')); return `<button class="tag ${T.t === k ? 'on' : ''}" data-tt="${k}" aria-pressed="${T.t === k}" ${off ? 'disabled style="opacity:.35"' : ''}>${n}</button>`; };
  openSheet(head('heart', 'Tu cuerpo y nutrición', `${b.cm} cm · ${String(b.kg).replace('.', ',')} kg · ${b.age} años`), `
    <div class="card glow">
      <div class="row between"><div><div class="mut">Índice de masa corporal</div><div class="big" style="font-size:44px;line-height:1.1">${v.toFixed(1).replace('.', ',')}</div></div>${cat ? `<b style="color:${cat.c};font-size:18px;text-align:right">${cat.n}</b>` : ''}</div>
      ${cat ? `<div class="imcbar"><i style="width:17.5%;background:#7cc4ff"></i><i style="width:32.5%;background:#3dff7a"></i><i style="width:7.5%;background:#ffe08a"></i><i style="width:10%;background:#ffc24b"></i><i style="width:7.5%;background:#ff9a3d"></i><i style="width:25%;background:#ff5d6c"></i><b style="left:${pos}%"></b></div>
      <p style="font-size:14px;line-height:1.5;margin-top:14px">${cat.msg}</p>${goal ? `<div class="kl" style="margin-top:12px"><span>Tu próxima meta</span><b style="color:var(--g)">${String(goal.kg).replace('.', ',')} kg${goal.n ? ` · ${goal.n}` : ''}</b></div>` : ''}<p class="mut" style="margin-top:8px">Rango saludable para tu talla: ${lo} a ${hi} kg.</p>`
      : `<p style="font-size:14px;line-height:1.5;margin-top:12px">Antes de los 18 años, el IMC se interpreta con tablas según la edad, así que aquí no te asignamos una categoría. Pide que lo revisen en un control de salud. Tus calorías están calculadas para mantener tu peso.</p>`}
      <button class="btn dark" style="margin-top:14px;height:44px" id="bEd">Actualizar mis datos</button></div>
    ${(() => { const R = routineFor(b); return R ? `${sec('Rutina recomendada', 'dumbbell')}
    <div class="card"><div class="row between" style="align-items:flex-start"><div><h4 style="font-size:17px">${R.foco}</h4><div class="mut" style="margin-top:2px">${R.freq} por semana</div></div><span class="chip">Según tu IMC</span></div>
      <ul style="margin:12px 0 0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#cfe3d6">${R.items.map(x => `<li>${x}</li>`).join('')}</ul>
      ${R.aviso ? `<p style="font-size:13px;line-height:1.5;margin-top:10px;color:var(--amber)">${R.aviso}</p>` : ''}
      <p class="mut" style="margin-top:10px">Encuentra el plan de carrera y la rutina de fuerza en <b>Escuadrón Fit</b>.</p></div>` : ''; })()}
    ${sec('Calorías de hoy', 'fire')}
    <div class="card"><div class="mut" style="margin-bottom:8px">¿Qué entrenas hoy?</div><div class="tags" style="margin:0 0 16px">${opt('rest', 'Descanso')}${opt('fza', 'Fuerza')}${opt('run', 'Carrera')}${opt('both', 'Fuerza + carrera')}</div>
      <div class="big" style="font-size:38px" id="bTot">${milTxt(p.total)} <span style="font-size:16px;font-weight:500">kcal</span></div>
      <div class="kl"><span>Tu cuerpo y tu rutina diaria</span><b>${milTxt(p.base)}</b></div>
      ${T.fza ? `<div class="kl"><span>Fuerza, ${FZA_MIN} min</span><b>+${kcalFza(b.kg)}</b></div>` : ''}${T.km ? `<div class="kl"><span>Carrera, ${kmTxt(T.km)} km</span><b>+${kcalRun(b.kg, T.km)}</b></div>` : ''}
      ${p.adj ? `<div class="kl"><span>${p.adj > 0 ? 'Para ganar peso' : 'Para bajar de forma gradual'}</span><b>${p.adj > 0 ? '+' : '−'}${Math.abs(p.adj)}</b></div>` : ''}</div>
    ${sec('Comidas de hoy', 'calendar')}
    <div class="mut" style="margin:-4px 2px 10px">Menú ${mi + 1} de ${MENUS.length}</div>
    <div class="btnrow" style="margin-bottom:14px"><button class="btn dark" style="height:42px" data-menu="-1">Menú anterior</button><button class="btn ghost" data-menu="1">Cambiar menú</button></div>
    ${menu.map(m => `<div class="card" style="padding:14px 16px"><div class="row between"><span class="mut">${m.n}</span><span class="mut">${m.kcal} kcal</span></div><h4 style="margin:4px 0 6px">${m.title}</h4><div style="font-size:13.5px;line-height:1.6;color:#cfe3d6">${m.items.map(x => qtyTxt(x.k, x.q)).join(', ')}</div></div>`).join('')}
    <p class="mut" style="margin:16px 0 4px">Son estimaciones generales. Si tienes una enfermedad, una alergia, una lesión o una relación difícil con la comida, consulta a un nutricionista o médico antes de seguirlas. El IMC no distingue músculo de grasa.</p>`);
  $('#bEd').onclick = bodyForm;
  const keep = fn => { const y = $('#shBody').scrollTop; fn(); save(); showBody(); $('#shBody').scrollTop = y; };
  document.querySelectorAll('[data-menu]').forEach(el => (el.onclick = () => keep(() => { b.menu = (mi + +el.dataset.menu + MENUS.length) % MENUS.length; b.mday = dkey(); })));
  document.querySelectorAll('[data-tt]').forEach(el => (el.onclick = () => keep(() => { b.tday = dkey(); b.t = el.dataset.tt; })));
}

/* ---------- Plan de carrera ---------- */
function showRunPlan() {
  clearT(); const i = runNext(), end = i >= RUN_PLAN.length, w = runWhen(), P = rp(), ob = S.body && S.body.age >= 18 && imcOf(S.body.kg, S.body.cm) >= 30;
  openSheet(head('run', 'Plan de carrera', 'De 1 km a 2,4 km en 6 semanas'), `
    <div class="card glow">${end ? `<h3>Plan completado</h3><p class="mut" style="margin:6px 0 14px">Ya corriste la distancia completa. Ahora mide tu tiempo en la prueba.</p><button class="btn" id="rTest">${ic('flag', 16)} Ir a la prueba de 2400 m</button>`
      : `<div class="mut">${runInfo().d}</div><div class="big" style="font-size:44px;line-height:1.2">${kmTxt(RUN_PLAN[i][0])} km</div><p style="font-size:14px;margin:6px 0 14px">${RUN_PLAN[i][1]}</p>
      ${w ? `<button class="btn" disabled>Disponible el ${w.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</button><p class="mut" style="margin-top:10px">Ahora toca recuperar las piernas. El descanso también es parte del plan.</p>` : `<button class="btn" id="rGo">${ic('play', 16)} Empezar sesión</button>`}
      ${ob && !i ? '<p style="font-size:13px;margin-top:12px;color:var(--amber)">Antes de empezar, pasa por un control médico. Puedes hacer estas primeras sesiones caminando.</p>' : ''}`}</div>
    ${[0, 1, 2, 3, 4, 5].map(s => `<div class="card" style="padding:12px 14px"><div class="row between" style="margin-bottom:10px"><b style="font-size:14px">Semana ${s + 1}</b><span class="mut">${P.done.filter(x => Math.floor(x.i / 3) === s).length}/3</span></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[0, 1, 2].map(k => { const n = s * 3 + k, d = P.done[n]; return `<div class="rs ${d ? 'done' : n === i ? 'next' : ''}"><b>${kmTxt(RUN_PLAN[n][0])} km</b><small>${d ? fmtTime(d.sec) : n === i ? 'Siguiente' : 'Pendiente'}</small></div>`; }).join('')}</div></div>`).join('')}
    <p class="mut">Si sientes dolor en el pecho, mareo o falta de aire, detente y busca atención médica.</p>
    ${end ? '' : runOpen() ? `<button class="btn ghost" style="margin-top:14px" id="rTest">Hacer la prueba de 2400 m</button>` : `<button class="btn ghost" style="margin-top:14px" id="rSkip">Ya corro 2,4 km sin parar</button>`}`);
  $('#rGo') && ($('#rGo').onclick = () => runSession(i));
  $('#rTest') && ($('#rTest').onclick = () => startFit('run'));
  $('#rSkip') && ($('#rSkip').onclick = () => { P.skip = true; save(); startFit('run'); });
}
function runSession(i) {
  clearT(); const [km, tip] = RUN_PLAN[i]; let start = 0, el = 0, on = false;
  openSheet(head('run', `Sesión de ${kmTxt(km)} km`, `Semana ${Math.floor(i / 3) + 1} · sesión ${i % 3 + 1}`), '');
  const draw = () => {
    $('#shBody').innerHTML = `<div class="clock" id="cl">${fmtTime(el / 1000)}</div><p style="text-align:center;font-size:14px;margin:8px 0 24px">${tip}</p>
      <div class="btnrow">${on ? `<button class="btn" id="a">${ic('pause', 16, 2.6)} Pausar</button>` : `<button class="btn ${el ? 'dark' : ''}" id="a">${ic('play', 16)} ${el ? 'Reanudar' : 'Iniciar'}</button>${el ? `<button class="btn" id="z">Completé ${kmTxt(km)} km</button>` : ''}`}</div>
      <p class="mut" style="text-align:center;margin-top:16px">Son ${kmTxt(km / .4)} vueltas a una pista de 400 m. Al terminar, pausa y confirma.</p>`;
    $('#a').onclick = () => { if (on) { el = Date.now() - start; on = false; clearT(); } else { start = Date.now() - el; on = true; timers.push(setInterval(() => { el = Date.now() - start; const c = $('#cl'); if (c) c.textContent = fmtTime(el / 1000); }, 250)); } buzz(); draw(); };
    $('#z') && ($('#z').onclick = () => {
      const sec = Math.round(el / 1000);
      if (sec / km < 150) return toast('Ese tiempo es muy corto para la distancia');
      const d = new Date().toISOString(); rp().done.push({ i, d, km, sec }); S.runs.push({ d, km, sec }); save();
      const nx = runNext(), w = runWhen();
      $('#shBody').innerHTML = `<div class="result">${ring(nx, RUN_PLAN.length, `${nx}/${RUN_PLAN.length}`, 150, 9)}<h2>${kmTxt(km)} km completados</h2><p class="mut">${nx < RUN_PLAN.length ? `Próxima sesión: ${kmTxt(RUN_PLAN[nx][0])} km${w ? `, desde el ${w.toLocaleDateString('es-PE', { weekday: 'long' })}` : ''}` : 'Terminaste el plan. Ya puedes rendir la prueba de 2400 m.'}</p>
        <div class="kpis" style="${S.body ? '' : 'grid-template-columns:1fr 1fr'}"><div class="kpi"><b>${fmtTime(sec)}</b><small>Tiempo</small></div><div class="kpi"><b>${paceOf(km, sec)}</b><small>Ritmo /km</small></div>${S.body ? `<div class="kpi"><b>≈${kcalRun(S.body.kg, km)}</b><small>kcal</small></div>` : ''}</div>
        <button class="btn" id="ig2" style="margin-bottom:10px">${ic('share', 16)} Compartir</button><button class="btn dark" id="c2">Ver mi plan</button></div>`;
      setTimeout(() => animateIn($('#shBody')), 60); confetti();
      window.BAT && BAT.offer({ kind: 'run', title: 'Plan de carrera', km, seconds: sec });
      $('#ig2').onclick = () => shareRun({ km, sec, saved: true }); $('#c2').onclick = showRunPlan;
    });
  };
  draw();
}

if (typeof module !== 'undefined') module.exports = { IMC_CATS, imcOf, imcCat, nextGoal, okRange, obGrade, routineFor, bmrOf, kcalFza, kcalRun, kcalPlan, dayMenu, menuIdx, qtyTxt, MENUS, MEALS, FOOD, RUN_PLAN };
