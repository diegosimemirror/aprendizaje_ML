/* ============================================================
   leccion-06.js: laboratorios de la lección 6 (árboles de decisión, bagging,
   bosque aleatorio y boosting; clase ML3 del curso de Machine Learning).
   Usa las herramientas compartidas de recursos/comun.js (objeto ML)
   y los datos de recursos/datos-leccion-06.js (DATOS_L6), que genera fuente/datos_leccion_06.py.
   ============================================================ */
(function () {
'use strict';
const D = window.DATOS_L6 || {};
const { css, num, m, teX, Grafico, superficie3D, girable, alRedibujar, arrastrar, hexARgb, marcarResuelto } = ML;
const porId = id => document.getElementById(id);

// botonesGrupo(selector, alElegir): botones con aria-pressed → solo uno activo; llama alElegir(botón).
function botonesGrupo(selector, alElegir) {
  const bs = Array.from(document.querySelectorAll(selector));
  bs.forEach(b => b.addEventListener('click', () => { bs.forEach(x => x.setAttribute('aria-pressed', String(x === b))); alElegir(b); }));
  return bs;
}
// mezcla(t): color entre «poco» (t = 0) y «mucho» (t = 1), según el tema
function mezcla(t) {
  const a = hexARgb(css('--g-mapa-alto')), b = hexARgb(css('--g-serie1'));
  t = Math.max(0, Math.min(1, t));
  return 'rgb(' + [0, 1, 2].map(k => Math.round(a[k] + (b[k] - a[k]) * t)).join(',') + ')';
}
// miles(lnS): logaritmo del salario (en miles de US$) → texto «US$ 165 mil»
const miles = lnS => 'US$ ' + num(Math.exp(lnS), 0) + ' mil';
// corteTxt(v): 4,5 · 117,5 · 0,5 (sin ceros de más)
const corteTxt = v => num(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : (Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 2));


/* ============================================================
   PROCESO 1: Herramientas de árboles
   Insumo:    puntos (columnas) y una respuesta y
   Resultado: el mejor corte de una variable, un árbol que crece de a un corte y su dibujo
   ============================================================ */
// sumaCuadrados(lista de índices, y): Σ (y − promedio)²
function sumaCuadrados(idx, y) {
  let s = 0, s2 = 0; idx.forEach(i => { s += y[i]; s2 += y[i] * y[i]; });
  return idx.length ? s2 - s * s / idx.length : 0;
}
// mejorCorte(idx, col, y, minimo): recorre los puntos medios entre valores distintos de col;
// devuelve {corte, sse} con la menor suma de cuadrados de las dos mitades (cada mitad con al menos «minimo» puntos)
function mejorCorte(idx, col, y, minimo) {
  const ord = idx.slice().sort((a, b) => col[a] - col[b]), n = ord.length;
  let S = 0, S2 = 0; ord.forEach(i => { S += y[i]; S2 += y[i] * y[i]; });
  let sl = 0, sl2 = 0, mejor = { corte: null, sse: Infinity };
  for (let i = 1; i < n; i++) {
    const v = y[ord[i - 1]]; sl += v; sl2 += v * v;
    if (i < minimo || n - i < minimo || col[ord[i]] === col[ord[i - 1]]) continue;
    const sr = S - sl, sr2 = S2 - sl2, sse = (sl2 - sl * sl / i) + (sr2 - sr * sr / (n - i));
    if (sse < mejor.sse - 1e-12) mejor = { corte: (col[ord[i]] + col[ord[i - 1]]) / 2, sse: sse };
  }
  return mejor;
}
// crecerArbol(cols, y, hojas, minimo): árbol de regresión «primero el mejor corte»: en cada paso divide
// la hoja donde el corte baja más la suma de cuadrados. Devuelve {nodos, pasos, rss, predecir}.
// Cada nodo: [variable, umbral, izquierda, derecha, n, promedio], como en datos_leccion_06.py.
function crecerArbol(cols, y, hojas, minimo) {
  const todos = y.map((_, i) => i), prom = idx => idx.reduce((s, i) => s + y[i], 0) / idx.length;
  const nodos = [[-1, 0, -1, -1, todos.length, prom(todos)]], abiertas = [{ id: 0, idx: todos }], pasos = [];
  const evaluar = h => {
    h.sse = sumaCuadrados(h.idx, y); h.mejor = null;
    cols.forEach((col, j) => { const c = mejorCorte(h.idx, col, y, minimo); if (c.corte !== null && (!h.mejor || c.sse < h.mejor.sse - 1e-12)) h.mejor = { j: j, corte: c.corte, sse: c.sse }; });
    h.gana = h.mejor ? h.sse - h.mejor.sse : -1;
  };
  evaluar(abiertas[0]);
  while (abiertas.length < hojas) {
    let k = -1; abiertas.forEach((h, i) => { if (h.gana > 1e-12 && (k < 0 || h.gana > abiertas[k].gana)) k = i; });
    if (k < 0) break;
    const h = abiertas[k], b = h.mejor;
    const iz = h.idx.filter(i => cols[b.j][i] < b.corte), de = h.idx.filter(i => cols[b.j][i] >= b.corte);
    const ni = nodos.length, nd = ni + 1;
    nodos.push([-1, 0, -1, -1, iz.length, prom(iz)], [-1, 0, -1, -1, de.length, prom(de)]);
    nodos[h.id][0] = b.j; nodos[h.id][1] = b.corte; nodos[h.id][2] = ni; nodos[h.id][3] = nd;
    pasos.push({ j: b.j, corte: b.corte, gana: h.gana, n: h.idx.length });
    const hi = { id: ni, idx: iz }, hd = { id: nd, idx: de }; evaluar(hi); evaluar(hd);
    abiertas.splice(k, 1, hi, hd);
  }
  const predecir = fila => { let i = 0; while (nodos[i][0] >= 0) i = fila[nodos[i][0]] < nodos[i][1] ? nodos[i][2] : nodos[i][3]; return nodos[i][5]; };
  const rss = abiertas.reduce((s, h) => s + h.sse, 0);
  return { nodos: nodos, pasos: pasos, rss: rss, hojas: abiertas, predecir: predecir };
}
// dibujarArbol(lienzo, nodos, op): dibuja un árbol con conectores en ángulo recto, como las diapositivas.
// op.etiqueta(nodo) → texto de la pregunta; op.ramas(nodo) → ['sí','no']; op.hoja(nodo) → {texto, sub, color}
function dibujarArbol(lienzo, nodos, op) {
  op = Object.assign({ altoNivel: 62, anchoHoja: 78 }, op);
  const prof = [], orden = [];
  (function rec(i, d) { prof[i] = d; const nd = nodos[i]; if (nd[0] < 0) orden.push(i); else { rec(nd[2], d + 1); rec(nd[3], d + 1); } })(0, 0);
  const L = orden.length, maxD = Math.max.apply(null, prof.filter(v => v !== undefined));
  const caja = lienzo.parentElement ? lienzo.parentElement.clientWidth : 600;
  lienzo.style.width = Math.max(caja, L * op.anchoHoja) + 'px';
  const alto = 34 + maxD * op.altoNivel + 50;
  const g = new Grafico(lienzo, { prop: 0.1, min: alto, max: alto, x: [0, 1], y: [0, 1], m: { i: 0, d: 0, s: 0, b: 0 } });
  const c = g.ctx, px = [], W = g.w;
  orden.forEach((i, k) => { px[i] = (k + 0.5) * W / L; });
  (function pos(i) { const nd = nodos[i]; if (nd[0] >= 0) { pos(nd[2]); pos(nd[3]); px[i] = (px[nd[2]] + px[nd[3]]) / 2; } })(0);
  const py = i => 22 + prof[i] * op.altoNivel;
  const arriba = op.esqueleto ? 3 : 12, abajo = op.esqueleto ? 0 : 9, medio = op.esqueleto ? 0.5 : 0.45;   // en el esqueleto, las líneas llegan al punto
  c.save(); c.strokeStyle = css('--g-eje'); c.lineWidth = op.esqueleto ? 1 : 1.3;
  nodos.forEach((nd, i) => {
    if (nd[0] < 0 || prof[i] === undefined) return;
    const yMedio = py(i) + op.altoNivel * medio;
    c.beginPath(); c.moveTo(px[nd[2]], py(nd[2]) - arriba); c.lineTo(px[nd[2]], yMedio); c.lineTo(px[nd[3]], yMedio); c.lineTo(px[nd[3]], py(nd[3]) - arriba);
    c.moveTo(px[i], py(i) + abajo); c.lineTo(px[i], yMedio); c.stroke();
  });
  c.restore();
  nodos.forEach((nd, i) => {
    if (prof[i] === undefined) return;
    if (op.esqueleto) { if (nd[0] < 0) { c.beginPath(); c.arc(px[i], py(i), 2.6, 0, 2 * Math.PI); c.fillStyle = op.hoja(nd).color; c.fill(); } return; }
    if (nd[0] >= 0) {
      g.textoPx(op.etiqueta(nd), px[i], py(i), { al: 'center', tam: 11.5, peso: 700, fondo: true });
      const r = op.ramas ? op.ramas(nd) : ['sí', 'no'], yR = py(i) + op.altoNivel * 0.45 - 8;
      g.textoPx(r[0], px[nd[2]] + 4, yR, { al: 'left', tam: 10, color: css('--tinta-suave') });
      g.textoPx(r[1], px[nd[3]] + 4, yR, { al: 'left', tam: 10, color: css('--tinta-suave') });
    } else {
      const h = op.hoja(nd);
      c.save(); c.fillStyle = h.color || css('--g-serie1'); c.fillRect(px[i] - 5, py(i) - 9, 10, 10); c.restore();
      g.textoPx(h.texto, px[i], py(i) + 12, { al: 'center', tam: 11.5, peso: 700 });
      if (h.sub) g.textoPx(h.sub, px[i], py(i) + 27, { al: 'center', tam: 10, color: css('--tinta-suave') });
    }
  });
  return g;
}
// Datos de Hitters con dos variables: columnas Years y Hits, y el logaritmo del salario
const PH = (D.hitters2 || {}).puntos || [];
const YEARS = PH.map(p => p[0]), HITS = PH.map(p => p[1]), LNS = PH.map(p => p[2]);
const NOMBRES2 = ['Years', 'Hits'];
const etiquetaReg = nombres => nd => nombres[nd[0]] + ' < ' + corteTxt(nd[1]);
const hojaReg = nd => ({ texto: num(nd[5], 2), sub: 'n = ' + nd[4], color: mezcla((nd[5] - 4.5) / 2.6) });


/* ============================================================
   PROCESO 2: Laboratorio 1 · Corta la nube en cajas
   Insumo:    263 jugadores (Years, Hits, logaritmo del salario)
   Resultado: tus cortes, el promedio de cada caja y la suma de cuadrados (RSS) frente a la de no cortar
   ============================================================ */
function labCajas() {
  const lienzo = porId('cajas-lienzo'), curva = porId('cajas-curva'); if (!lienzo || !PH.length) return;
  const s1 = porId('cajas-s1'), s2 = porId('cajas-s2'), o1 = porId('cajas-s1-out'), o2 = porId('cajas-s2-out');
  const bDos = porId('cajas-dos'), bMejor = porId('cajas-mejor'), lectura = porId('cajas-lectura');
  const todos = PH.map((_, i) => i), SCT = sumaCuadrados(todos, LNS);
  let dos = false, ultimo = 1;
  const prom = idx => idx.reduce((s, i) => s + LNS[i], 0) / idx.length;
  const regiones = () => {
    const a = +s1.value, b = +s2.value;
    const iz = todos.filter(i => YEARS[i] < a), de = todos.filter(i => YEARS[i] >= a);
    if (!dos) return [{ idx: iz, caja: [0, a, 0, 250], nombre: 'Years < ' + corteTxt(a) }, { idx: de, caja: [a, 25, 0, 250], nombre: 'Years ≥ ' + corteTxt(a) }];
    return [{ idx: iz, caja: [0, a, 0, 250], nombre: 'Years < ' + corteTxt(a) },
            { idx: de.filter(i => HITS[i] < b), caja: [a, 25, 0, b], nombre: 'Years ≥ ' + corteTxt(a) + ' y Hits < ' + corteTxt(b) },
            { idx: de.filter(i => HITS[i] >= b), caja: [a, 25, b, 250], nombre: 'Years ≥ ' + corteTxt(a) + ' y Hits ≥ ' + corteTxt(b) }];
  };
  // rssCon(a, b): RSS con el corte a en Years y, si dos, el corte b en Hits a la derecha
  const rssCon = (a, b) => {
    const iz = todos.filter(i => YEARS[i] < a), de = todos.filter(i => YEARS[i] >= a);
    if (!dos) return sumaCuadrados(iz, LNS) + sumaCuadrados(de, LNS);
    return sumaCuadrados(iz, LNS) + sumaCuadrados(de.filter(i => HITS[i] < b), LNS) + sumaCuadrados(de.filter(i => HITS[i] >= b), LNS);
  };
  function dibujar() {
    o1.textContent = corteTxt(+s1.value); o2.textContent = corteTxt(+s2.value);
    s2.disabled = !dos;
    const g = new Grafico(lienzo, { prop: 0.62, min: 280, max: 460, x: [0, 25], y: [0, 250], m: { i: 46, d: 14, s: 16, b: 44 } });
    const R = regiones();
    R.forEach(r => { if (r.idx.length) g.rect(r.caja[0], r.caja[2], r.caja[1], r.caja[3], mezcla((prom(r.idx) - 4.5) / 2.6), 0.32); });
    g.ejes({ xt: [0, 5, 10, 15, 20, 25], yt: [0, 50, 100, 150, 200, 250], ex: 'Years: años en las Grandes Ligas', ey: 'Hits en 1986' });
    PH.forEach(p => g.punto(p[0] + ((p[1] * 7) % 10 - 5) * 0.03, p[1], { r: 3.3, color: mezcla((p[2] - 4.5) / 2.6), borde: css('--papel-2') }));
    const naranja = css('--g-serie2');
    g.linea([[+s1.value, 0], [+s1.value, 250]], { color: naranja, ancho: 3 });
    if (dos) g.linea([[+s1.value, +s2.value], [25, +s2.value]], { color: naranja, ancho: 3 });
    R.forEach(r => { if (r.idx.length) g.texto(num(prom(r.idx), 2), (r.caja[0] + r.caja[1]) / 2, (r.caja[2] + r.caja[3]) / 2, { al: 'center', peso: 700, tam: 14, fondo: true }); });
    // La curva: RSS para cada posición del corte que moviste al final
    const h = new Grafico(curva, { prop: 0.3, min: 150, max: 200, x: ultimo === 1 ? [1, 24] : [0, 240], y: [0, SCT * 1.05], m: { i: 46, d: 14, s: 14, b: 40 } });
    h.ejes({ xt: ultimo === 1 ? [1, 5, 10, 15, 20, 24] : [0, 60, 120, 180, 240], yt: [0, 50, 100, 150, 200], ex: ultimo === 1 ? 'dónde cortas Years' : 'dónde cortas Hits (a la derecha)', ey: 'RSS' });
    h.linea([[h.op.x[0], SCT], [h.op.x[1], SCT]], { color: css('--g-serie3'), ancho: 1.2, guion: [4, 4] });
    const pts = [];
    for (let v = h.op.x[0]; v <= h.op.x[1] + 1e-9; v += ultimo === 1 ? 0.5 : 1) pts.push([v, ultimo === 1 ? rssCon(v, +s2.value) : rssCon(+s1.value, v)]);
    h.linea(pts, { color: css('--g-serie1'), ancho: 2.2 });
    const actual = rssCon(+s1.value, +s2.value);
    h.punto(ultimo === 1 ? +s1.value : +s2.value, actual, { r: 5.5, color: naranja });
    lectura.innerHTML = R.map(r => '<b>' + r.nombre + '</b>: ' + r.idx.length + ' jugadores; promedio ' + m('\\overline{\\ln S} = ' + teX(r.idx.length ? prom(r.idx) : 0, 3)) +
      (r.idx.length ? ' (unos ' + miles(prom(r.idx)) + ')' : '')).join('<br>') +
      '<br>Suma de cuadrados de los residuos: ' + m('\\text{RSS} = ' + teX(actual, 1)) + '. Sin cortar era ' + m(teX(SCT, 1)) + ': baja ' + num(100 * (1 - actual / SCT), 1) + ' %.';
  }
  s1.addEventListener('input', () => { ultimo = 1; dibujar(); });
  s2.addEventListener('input', () => { ultimo = 2; dibujar(); });
  bDos.addEventListener('click', () => { dos = !dos; bDos.setAttribute('aria-pressed', String(dos)); ultimo = dos ? 2 : 1; dibujar(); });
  bMejor.addEventListener('click', () => {
    const c1 = mejorCorte(todos, YEARS, LNS, 1); s1.value = c1.corte;
    if (dos) { const de = todos.filter(i => YEARS[i] >= c1.corte); s2.value = mejorCorte(de, HITS, LNS, 1).corte; }
    dibujar();
  });
  // Arrastrar en el gráfico mueve el corte más cercano
  arrastrar(lienzo, (px, py) => {
    const g = new Grafico(lienzo, { prop: 0.62, min: 280, max: 460, x: [0, 25], y: [0, 250], m: { i: 46, d: 14, s: 16, b: 44 } });
    const x = g.invX(px), y = g.invY(py);
    if (dos && x > +s1.value + 0.6 && Math.abs(y - s2.value) < 30) { s2.value = Math.round(y * 2) / 2; ultimo = 2; }
    else { s1.value = Math.max(1.5, Math.min(23.5, Math.round(x * 2) / 2)); ultimo = 1; }
    dibujar();
  });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 3: Laboratorio 2 · La escalera en 3D
   Insumo:    el árbol de 3, 8 o 14 hojas que crece con Years y Hits
   Resultado: la predicción como superficie: un escalón plano por hoja
   ============================================================ */
function labEscalera() {
  const lienzo = porId('escalera-lienzo'); if (!lienzo || !PH.length) return;
  const lectura = porId('escalera-lectura'), estado = { vista: [-0.75, 0.55] };
  let k = 3, arbol = crecerArbol([YEARS, HITS], LNS, 3, 5);
  const f = (x, y) => arbol.predecir([x, y * 10]);
  const dibujar = () => superficie3D(lienzo, { f: f, x: [1, 24], y: [0, 24], zMin: 4.5, zMax: 7.2, vista: estado.vista, nx: 69, ny: 72,
    rotuloX: 'Years', rotuloY: 'Hits ÷ 10', titulo: 'Altura = salario predicho (ln) · arrastra para girar', prop: 0.6, altura: 9 });
  const leer = () => { lectura.innerHTML = 'Con <b>' + k + ' hojas</b>, la superficie tiene ' + k + ' escalones planos. Dentro de cada escalón, todos los jugadores reciben la misma predicción: el promedio de su caja. RSS de entrenamiento: ' + m(teX(arbol.rss, 1)) + '.'; };
  botonesGrupo('#demo-escalera [data-hojas]', b => { k = +b.dataset.hojas; arbol = crecerArbol([YEARS, HITS], LNS, k, 5); leer(); dibujar(); });
  girable(lienzo, estado, dibujar);
  leer(); alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 4: Laboratorio 3 · Haz crecer el árbol, un corte a la vez
   Insumo:    los 263 jugadores; al menos 5 jugadores por hoja
   Resultado: la partición, el árbol y la RSS de entrenamiento después de cada corte
   ============================================================ */
function labCrecer() {
  const lienzo = porId('crecer-lienzo'), arbolL = porId('crecer-arbol'); if (!lienzo || !PH.length) return;
  const lectura = porId('crecer-lectura'), bMas = porId('crecer-mas'), bOtra = porId('crecer-reiniciar');
  let k = 1;
  function dibujar() {
    const a = crecerArbol([YEARS, HITS], LNS, k, 5);
    const g = new Grafico(lienzo, { prop: 0.62, min: 260, max: 420, x: [0, 25], y: [0, 250], m: { i: 46, d: 14, s: 16, b: 44 } });
    // Cajas de las hojas: se recorre el árbol desde la raíz
    (function caja(i, x0, x1, y0, y1) {
      const nd = a.nodos[i];
      if (nd[0] < 0) { g.rect(x0, y0, x1, y1, mezcla((nd[5] - 4.5) / 2.6), 0.4); return; }
      if (nd[0] === 0) { caja(nd[2], x0, nd[1], y0, y1); caja(nd[3], nd[1], x1, y0, y1); }
      else { caja(nd[2], x0, x1, y0, nd[1]); caja(nd[3], x0, x1, nd[1], y1); }
    })(0, 0, 25, 0, 250);
    g.ejes({ xt: [0, 5, 10, 15, 20, 25], yt: [0, 50, 100, 150, 200, 250], ex: 'Years', ey: 'Hits' });
    PH.forEach(p => g.punto(p[0], p[1], { r: 2.6, color: css('--g-serie3'), alfa: 0.55 }));
    (function lineas(i, x0, x1, y0, y1, nuevo) {
      const nd = a.nodos[i]; if (nd[0] < 0) return;
      const ultimoCorte = a.pasos.length && i === nuevo;
      const op = { color: ultimoCorte ? css('--g-serie2') : css('--g-serie3'), ancho: ultimoCorte ? 3 : 1.6 };
      if (nd[0] === 0) { g.linea([[nd[1], y0], [nd[1], y1]], op); lineas(nd[2], x0, nd[1], y0, y1, nuevo); lineas(nd[3], nd[1], x1, y0, y1, nuevo); }
      else { g.linea([[x0, nd[1]], [x1, nd[1]]], op); lineas(nd[2], x0, x1, y0, nd[1], nuevo); lineas(nd[3], x0, x1, nd[1], y1, nuevo); }
    })(0, 0, 25, 0, 250, ultimoPartido(a));
    dibujarArbol(arbolL, a.nodos, { etiqueta: etiquetaReg(NOMBRES2), hoja: hojaReg, anchoHoja: 70 });
    const p = a.pasos[a.pasos.length - 1], SCT = sumaCuadrados(PH.map((_, i) => i), LNS);
    lectura.innerHTML = '<b>' + k + (k === 1 ? ' hoja' : ' hojas') + '</b> · RSS de entrenamiento: ' + m(teX(a.rss, 2)) + ' (sin cortes: ' + m(teX(SCT, 2)) + ').' +
      (p ? '<br>Último corte: <b>' + NOMBRES2[p.j] + ' &lt; ' + corteTxt(p.corte) + '</b>, en una hoja de ' + p.n + ' jugadores. Bajó la RSS en ' + m(teX(p.gana, 2)) + '.' : '<br>Todavía no hay cortes: todos reciben el promedio, ' + m(teX(a.nodos[0][5], 3)) + '.') +
      (k >= 14 ? '<br>El laboratorio se detiene en 14 hojas.' : '');
  }
  // ultimoPartido(a): el nodo que se dividió en el último paso (el último nodo interno creado)
  function ultimoPartido(a) { let u = -1; a.nodos.forEach((nd, i) => { if (nd[0] >= 0 && (u < 0 || nd[2] > a.nodos[u][2])) u = i; }); return u; }
  bMas.addEventListener('click', () => { if (k < 14) { k++; dibujar(); } });
  bOtra.addEventListener('click', () => { k = 1; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 5: Laboratorio 4 · El tablero de ajedrez
   Insumo:    200 puntos simulados: y ≈ +1 en dos cuadrantes y −1 en los otros dos
   Resultado: lo que baja la RSS el mejor primer corte, el árbol codicioso de dos niveles y los cortes en el centro
   ============================================================ */
function labTablero() {
  const lienzo = porId('tablero-lienzo'); if (!lienzo || !D.tablero) return;
  const lectura = porId('tablero-lectura'), P = D.tablero.puntos;
  const X1 = P.map(p => p[0]), X2 = P.map(p => p[1]), Y = P.map(p => p[2]), todos = P.map((_, i) => i), SCT = sumaCuadrados(todos, Y);
  let modo = 'nada';
  function cortes() {
    if (modo === 'nada') return { lineas: [], grupos: [todos] };
    if (modo === 'centro') {
      const q = i => (X1[i] > 0.5 ? 2 : 0) + (X2[i] > 0.5 ? 1 : 0);
      return { lineas: [[[0.5, 0], [0.5, 1]], [[0, 0.5], [1, 0.5]]], grupos: [0, 1, 2, 3].map(k => todos.filter(i => q(i) === k)) };
    }
    const a = mejorCorte(todos, X1, Y, 1), b = mejorCorte(todos, X2, Y, 1), j = a.sse <= b.sse ? 0 : 1, c = j ? b : a, col = j ? X2 : X1;
    const iz = todos.filter(i => col[i] < c.corte), de = todos.filter(i => col[i] >= c.corte);
    const linea1 = j ? [[0, c.corte], [1, c.corte]] : [[c.corte, 0], [c.corte, 1]];
    if (modo === 'uno') return { lineas: [linea1], grupos: [iz, de], texto: (j ? 'x₂' : 'x₁') + ' < ' + num(c.corte, 3) };
    // codicioso de dos niveles: el mejor corte dentro de cada mitad
    const lineas = [linea1], grupos = [];
    [[iz, 0, c.corte], [de, c.corte, 1]].forEach(([idx, lo, hi]) => {
      const a2 = mejorCorte(idx, X1, Y, 1), b2 = mejorCorte(idx, X2, Y, 1), j2 = a2.sse <= b2.sse ? 0 : 1, c2 = j2 ? b2 : a2, col2 = j2 ? X2 : X1;
      grupos.push(idx.filter(i => col2[i] < c2.corte), idx.filter(i => col2[i] >= c2.corte));
      if (j === 0) lineas.push(j2 ? [[lo, c2.corte], [hi, c2.corte]] : [[c2.corte, 0], [c2.corte, 1]]);
      else lineas.push(j2 ? [[0, c2.corte], [1, c2.corte]] : [[c2.corte, lo], [c2.corte, hi]]);
    });
    return { lineas: lineas, grupos: grupos };
  }
  function dibujar() {
    const g = new Grafico(lienzo, { prop: 0.8, min: 260, max: 400, x: [0, 1], y: [0, 1], m: { i: 40, d: 14, s: 14, b: 40 } });
    g.ejes({ xt: [0, 0.5, 1], yt: [0, 0.5, 1], fx: v => num(v, 1), fy: v => num(v, 1), ex: 'x₁', ey: 'x₂' });
    P.forEach(p => g.punto(p[0], p[1], { r: 3.6, color: p[2] > 0 ? css('--g-serie2') : css('--g-serie1'), alfa: 0.85 }));
    const C = cortes();
    C.lineas.forEach(l => g.linea(l, { color: css('--g-serie3'), ancho: 2.6 }));
    const rss = C.grupos.reduce((s, idx) => s + sumaCuadrados(idx, Y), 0);
    const textos = {
      nada: 'Sin cortes, la predicción es el promedio de todos: casi 0. RSS = ' + m(teX(rss, 1)) + '.',
      uno: 'El mejor primer corte (' + C.texto + ') baja la RSS de ' + m(teX(SCT, 1)) + ' a ' + m(teX(rss, 1)) + ': solo <b>' + num(100 * (1 - rss / SCT), 1) + ' %</b>. Cada mitad sigue mezclada.',
      dos: 'Un segundo nivel codicioso, con el mejor corte de cada mitad: RSS = ' + m(teX(rss, 1)) + ', baja <b>' + num(100 * (1 - rss / SCT), 1) + ' %</b>. El primer corte quedó en un mal lugar y arrastra el error.',
      centro: 'Los dos cortes en 0,5, elegidos juntos: RSS = ' + m(teX(rss, 1)) + ', baja <b>' + num(100 * (1 - rss / SCT), 1) + ' %</b>. Lo que queda es el ruido.' };
    lectura.innerHTML = textos[modo];
  }
  botonesGrupo('#demo-tablero [data-modo]', b => { modo = b.dataset.modo; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 6: Laboratorio 5 · Poda con α
   Insumo:    los subárboles del camino de poda (131 jugadores para entrenar, 132 para probar, 19 variables)
   Resultado: el árbol podado, sus hojas y su error de entrenamiento, de validación cruzada y de prueba
   ============================================================ */
function labPoda() {
  const lienzo = porId('poda-lienzo'), arbolL = porId('poda-arbol'); if (!lienzo || !D.poda) return;
  const P = D.poda, F = P.filas, T0 = P.t0, control = porId('poda-alfa'), salida = porId('poda-alfa-out'), lectura = porId('poda-lectura'), bCv = porId('poda-cv');
  control.max = F.length - 1;
  const maxH = F[0].hojas, yMax = Math.max.apply(null, F.map(f => Math.max(f.cv, f.pru))) * 1.08;
  const lx = h => Math.log(h);
  // subarbol(k): T0 podado en el paso k del camino; un nodo interno sigue vivo si se poda en un paso posterior
  const subarbol = k => T0.nodos.map(nd => (nd[0] >= 0 && nd[6] > k) ? nd : [-1, 0, -1, -1, nd[4], nd[5], nd[6]]);
  function dibujar() {
    const i = +control.value, f = F[i];
    salida.textContent = num(f.alfa, 2);
    const g = new Grafico(lienzo, { prop: 0.45, min: 240, max: 340, x: [0, lx(maxH)], y: [0, yMax], m: { i: 48, d: 14, s: 16, b: 42 } });
    g.ejes({ xt: [1, 2, 5, 10, 20, 50, 100].filter(v => v <= maxH).map(lx), yt: [0, 0.2, 0.4, 0.6, 0.8, 1].filter(v => v <= yMax), fx: v => num(Math.exp(v), 0), fy: v => num(v, 1),
      ex: 'hojas del árbol (escala logarítmica)', ey: 'MSE (ln del salario)' });
    const serie = (k, color, guion) => g.linea(F.map(x => [lx(x.hojas), x[k]]).sort((a, b) => a[0] - b[0]), { color: color, ancho: 2.2, guion: guion });
    serie('ent', css('--g-serie3'), [5, 4]); serie('cv', css('--g-serie1')); serie('pru', css('--g-serie4'));
    g.linea([[lx(f.hojas), 0], [lx(f.hojas), yMax]], { color: css('--g-serie2'), ancho: 2.4 });
    const e = F[P.elegido]; g.punto(lx(e.hojas), e.cv, { r: 6, color: css('--g-serie1'), hueco: true });
    const grande = f.hojas > 30;
    dibujarArbol(arbolL, subarbol(i), { etiqueta: etiquetaReg(T0.nombres), hoja: hojaReg, anchoHoja: grande ? 9 : 64, altoNivel: grande ? 20 : 62, esqueleto: grande });
    lectura.innerHTML = m('\\alpha = ' + teX(f.alfa, 2)) + ' → <b>' + f.hojas + (f.hojas === 1 ? ' hoja' : ' hojas') + '</b>. MSE de entrenamiento ' + m(teX(f.ent, 3)) +
      ' · validación cruzada ' + m(teX(f.cv, 3)) + ' · prueba ' + m(teX(f.pru, 3)) + '.' +
      (i === P.elegido ? '<br><b>Es el α que elige la validación cruzada.</b>' : '') +
      (i === 0 ? '<br>Es el árbol sin podar: casi una hoja por jugador. El error de entrenamiento es casi 0, pero el de prueba es el más alto.' : '') +
      (grande ? '<br>Con más de 30 hojas, el árbol se dibuja sin rótulos: cada punto es una hoja.' : '');
  }
  control.addEventListener('input', dibujar);
  bCv.addEventListener('click', () => { control.value = P.elegido; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 7: Laboratorio 6 · ¿Qué tan mezclado está un nodo?
   Insumo:    la proporción p de pacientes con enfermedad en un nodo
   Resultado: las tres medidas de impureza: error de clasificación, Gini y entropía
   ============================================================ */
function labImpureza() {
  const lienzo = porId('impureza-lienzo'); if (!lienzo) return;
  const control = porId('impureza-p'), salida = porId('impureza-p-out'), lectura = porId('impureza-lectura');
  const err = p => Math.min(p, 1 - p), gini = p => 2 * p * (1 - p), ent = p => (p <= 0 || p >= 1) ? 0 : -(p * Math.log(p) + (1 - p) * Math.log(1 - p));
  function dibujar() {
    const p = +control.value; salida.textContent = num(p, 2);
    const g = new Grafico(lienzo, { prop: 0.5, min: 240, max: 360, x: [0, 1], y: [0, 0.75], m: { i: 44, d: 14, s: 16, b: 42 } });
    g.ejes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.25, 0.5, 0.75], fx: v => num(v, 2), fy: v => num(v, 2), ex: 'p: proporción con enfermedad en el nodo', ey: 'impureza' });
    g.funcion(err, { color: css('--g-serie3'), guion: [5, 4] }); g.funcion(gini, { color: css('--g-serie1') }); g.funcion(ent, { color: css('--g-serie4') });
    g.linea([[p, 0], [p, 0.75]], { color: css('--g-serie2'), ancho: 2 });
    [[err, '--g-serie3'], [gini, '--g-serie1'], [ent, '--g-serie4']].forEach(([fn, c]) => g.punto(p, fn(p), { r: 5, color: css(c) }));
    lectura.innerHTML = 'En un nodo con ' + num(100 * p, 0) + ' % de enfermos: error de clasificación ' + m(teX(err(p), 3)) + ' · Gini ' + m(teX(gini(p), 3)) + ' · entropía ' + m(teX(ent(p), 3)) +
      (p === 0 || p === 1 ? '. El nodo es <b>puro</b>: las tres valen 0.' : (Math.abs(p - 0.5) < 0.005 ? '. Mezcla máxima: las tres están en su punto más alto.' : '.'));
  }
  control.addEventListener('input', dibujar);
  document.querySelectorAll('#demo-impureza [data-p]').forEach(b => b.addEventListener('click', () => { control.value = b.dataset.p; dibujar(); }));
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 8: Laboratorio 7 · La primera pregunta del triaje
   Insumo:    los 297 pacientes de Heart; la mejor pregunta de cada variable
   Resultado: cómo reparte cada pregunta a los pacientes y cuánto baja cada impureza
   ============================================================ */
const CATEGORIA = { asymptomatic: 'asintomático', nonanginal: 'no anginoso', nontypical: 'atípico', typical: 'típico', fixed: 'defecto fijo', normal: 'normal', reversable: 'defecto reversible' };
// pregunta(col, corte): texto de la pregunta y qué rama es «sí» (scikit-learn manda a la izquierda los valores < corte)
function pregunta(col, corte) {
  const partes = col.split('_');
  if (partes.length === 2) return { texto: partes[0] + ' = ' + CATEGORIA[partes[1]], ramas: ['no', 'sí'], corto: partes[0] + ' = ' + CATEGORIA[partes[1]] };
  if (col === 'Sex') return { texto: '¿Es hombre? (Sex = 1)', ramas: ['no', 'sí'], corto: 'hombre' };
  if (col === 'ExAng') return { texto: '¿Tiene angina al hacer ejercicio?', ramas: ['no', 'sí'], corto: 'ExAng = 1' };
  if (col === 'Fbs') return { texto: '¿Glucosa en ayunas > 120 mg/dl?', ramas: ['no', 'sí'], corto: 'Fbs = 1' };
  return { texto: '¿' + col + ' < ' + corteTxt(corte) + '?', ramas: ['sí', 'no'], corto: col + ' < ' + corteTxt(corte) };
}
const etiquetaCls = nombres => nd => pregunta(nombres[nd[0]], nd[1]).corto;
const ramasCls = nombres => nd => pregunta(nombres[nd[0]], nd[1]).ramas;
const hojaCls = nd => ({ texto: (nd[5][1] > nd[5][0] ? 'Sí' : 'No'), sub: nd[5][1] + ' sí · ' + nd[5][0] + ' no', color: nd[5][1] > nd[5][0] ? css('--g-serie4') : css('--g-serie1') });

function labPregunta() {
  const lienzo = porId('pregunta-lienzo'), tabla = porId('pregunta-tabla'), botones = porId('pregunta-botones'); if (!lienzo || !D.preguntas) return;
  const Q = D.preguntas.lista, lectura = porId('pregunta-lectura');
  let elegida = Q.findIndex(q => q.var === 'Sex');
  if (elegida < 0) elegida = Q.length - 1;
  // Botones, en el orden de las variables de la base (no en el del ranking, para no regalar la respuesta)
  const ORDEN = ['Age', 'Sex', 'ChestPain', 'RestBP', 'Chol', 'Fbs', 'RestECG', 'MaxHR', 'ExAng', 'Oldpeak', 'Slope', 'Ca', 'Thal'];
  ORDEN.forEach(v => {
    const k = Q.findIndex(q => q.var === v); if (k < 0) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'boton boton--hueco'; b.textContent = v; b.dataset.k = k;
    b.setAttribute('aria-pressed', String(k === elegida)); botones.appendChild(b);
  });
  botonesGrupo('#pregunta-botones button', b => { elegida = +b.dataset.k; dibujar(); tablaRanking(true); });
  function dibujar() {
    const q = Q[elegida], P = pregunta(q.col, q.corte), c = q.cuentas;
    // ramas: izquierda (valores < corte) y derecha
    const ramas = [{ nombre: P.ramas[0], si: c[0], no: c[1] }, { nombre: P.ramas[1], si: c[2], no: c[3] }];
    const g = new Grafico(lienzo, { prop: 0.34, min: 170, max: 230, x: [0, 297], y: [0, 2], m: { i: 104, d: 14, s: 10, b: 34 } });
    g.ejes({ xt: [0, 50, 100, 150, 200, 250, 297], yt: [], ex: 'pacientes', rejillaY: false });
    ramas.forEach((r, k) => {
      const y0 = 1.15 - k * 0.95;
      g.rect(0, y0, r.si, y0 + 0.6, css('--g-serie4'), 0.85); g.rect(r.si, y0, r.si + r.no, y0 + 0.6, css('--g-serie1'), 0.85);
      g.textoPx('Respuesta «' + r.nombre + '»', g.x0 - 6, g.Y(y0 + 0.3), { al: 'right', tam: 11.5, peso: 700 });
      if (r.si > 14) g.texto(r.si + ' sí', r.si / 2, y0 + 0.3, { al: 'center', color: '#fff', peso: 700, tam: 11.5 });
      if (r.no > 14) g.texto(r.no + ' no', r.si + r.no / 2, y0 + 0.3, { al: 'center', color: '#fff', peso: 700, tam: 11.5 });
    });
    const pct = (a, b) => num(100 * a / (a + b), 0) + ' %';
    lectura.innerHTML = '<b>' + P.texto + '</b> Respuesta «' + ramas[0].nombre + '»: ' + (c[0] + c[1]) + ' pacientes, ' + pct(c[0], c[1]) + ' con enfermedad. Respuesta «' + ramas[1].nombre + '»: ' + (c[2] + c[3]) + ' pacientes, ' + pct(c[2], c[3]) + ' con enfermedad.' +
      '<br>Baja el error de clasificación en ' + m(teX(q.baja[0], 3)) + ', el Gini en ' + m(teX(q.baja[1], 3)) + ' y la entropía en ' + m(teX(q.baja[2], 3)) + '.' +
      (q.baja[0] < 1e-9 ? ' <b>El error de clasificación no cambia</b>: en las dos ramas sigue ganando la misma clase.' : '');
  }
  function tablaRanking(mostrar) {
    if (!mostrar) { tabla.innerHTML = ''; return; }
    const filas = Q.map((q, k) => '<tr' + (k === elegida ? ' class="destacada"' : '') + '><td>' + (k + 1) + '</td><td>' + pregunta(q.col, q.corte).corto + '</td><td>' + num(q.baja[1], 3) + '</td><td>' + num(q.baja[2], 3) + '</td><td>' + num(q.baja[0], 3) + '</td></tr>').join('');
    tabla.innerHTML = '<table class="datos"><thead><tr><th>Puesto por Gini</th><th>Mejor pregunta de la variable</th><th>Baja el Gini</th><th>Baja la entropía</th><th>Baja el error</th></tr></thead><tbody>' + filas + '</tbody></table>';
  }
  porId('pregunta-ranking').addEventListener('click', () => tablaRanking(true));
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 9: Laboratorio 8 · Otra muestra, otro árbol
   Insumo:    12 árboles de profundidad 2 hechos con muestras bootstrap de Heart, y la cuenta de 200 muestras
   Resultado: el árbol de cada muestra y con qué frecuencia cambia la primera pregunta
   ============================================================ */
function labInestable() {
  const arbolL = porId('inestable-arbol'), barras = porId('inestable-barras'); if (!arbolL || !D.inestable) return;
  const I = D.inestable, lectura = porId('inestable-lectura');
  let k = -1;   // −1: el árbol con todos los datos
  function dibujar() {
    const a = k < 0 ? I.completo : I.ejemplos[k];
    dibujarArbol(arbolL, a.nodos, { etiqueta: etiquetaCls(a.nombres), ramas: ramasCls(a.nombres), hoja: hojaCls, anchoHoja: 112, altoNivel: 66 });
    const raiz = pregunta(a.nombres[a.nodos[0][0]], a.nodos[0][1]).corto;
    lectura.innerHTML = (k < 0 ? '<b>Con los 297 pacientes</b>' : '<b>Muestra bootstrap ' + (k + 1) + ' de 12</b>') + ': la primera pregunta es <b>' + raiz + '</b>.';
    const lista = Object.entries(I.raices).sort((a, b) => b[1] - a[1]);
    const g = new Grafico(barras, { prop: 0.32, min: 52 + lista.length * 30, max: 52 + lista.length * 30, x: [0, 200], y: [0, lista.length], m: { i: 170, d: 40, s: 8, b: 44 } });
    g.ejes({ xt: [0, 50, 100, 150, 200], yt: [], ex: 'muestras (de 200) con esa primera pregunta', rejillaY: false });
    lista.forEach(([v, n], i) => {
      const y = lista.length - i - 0.85, actual = v === a.nombres[a.nodos[0][0]];
      g.rect(0, y, n, y + 0.7, actual ? css('--g-serie2') : css('--g-serie1'), 0.9);
      g.textoPx(v.indexOf('_') > 0 ? pregunta(v, 0.5).corto : v, g.x0 - 6, g.Y(y + 0.35), { al: 'right', tam: 11.5 });
      g.texto(String(n), n + 3, y + 0.35, { tam: 11.5, peso: 700 });
    });
  }
  porId('inestable-otra').addEventListener('click', () => { k = (k + 1) % I.ejemplos.length; dibujar(); });
  porId('inestable-todos').addEventListener('click', () => { k = -1; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 10: Laboratorio 9 · Más árboles, menos error
   Insumo:    error de prueba y error OOB de bagging y del bosque aleatorio con 1 a 300 árboles (Heart)
   Resultado: las curvas, el error de un solo árbol podado y la lectura en el número de árboles elegido
   ============================================================ */
function labBosque() {
  const lienzo = porId('bosque-lienzo'); if (!lienzo || !D.bosque) return;
  const Bq = D.bosque, control = porId('bosque-b'), salida = porId('bosque-b-out'), lectura = porId('bosque-lectura');
  const series = [['bagP', '--g-serie3', null, 'Bagging · prueba'], ['bagO', '--g-serie3', [5, 4], 'Bagging · OOB'], ['rfP', '--g-serie1', null, 'Bosque · prueba'], ['rfO', '--g-serie1', [5, 4], 'Bosque · OOB']];
  function dibujar() {
    const b = +control.value; salida.textContent = b;
    const g = new Grafico(lienzo, { prop: 0.5, min: 260, max: 380, x: [1, Bq.B], y: [0, 0.5], m: { i: 46, d: 14, s: 16, b: 42 } });
    g.ejes({ xt: [1, 50, 100, 150, 200, 250, 300], yt: [0, 0.1, 0.2, 0.3, 0.4, 0.5], fy: v => num(100 * v, 0) + ' %', ex: 'número de árboles B', ey: 'error' });
    g.linea([[1, Bq.uno], [Bq.B, Bq.uno]], { color: css('--g-serie4'), ancho: 1.6, guion: [2, 4] });
    g.texto('un árbol podado', Bq.B, Bq.uno + 0.012, { al: 'right', color: css('--g-serie4'), tam: 11 });
    series.forEach(([k, c, guion]) => g.linea(Bq[k].map((v, i) => [i + 1, v]), { color: css(c), ancho: 1.8, guion: guion }));
    g.linea([[b, 0], [b, 0.5]], { color: css('--g-serie2'), ancho: 2 });
    lectura.innerHTML = 'Con <b>B = ' + b + '</b> árboles: bagging se equivoca en ' + num(100 * Bq.bagP[b - 1], 1) + ' % de los pacientes de prueba (OOB: ' + num(100 * Bq.bagO[b - 1], 1) + ' %); el bosque aleatorio, en ' +
      num(100 * Bq.rfP[b - 1], 1) + ' % (OOB: ' + num(100 * Bq.rfO[b - 1], 1) + ' %). Un solo árbol podado: ' + num(100 * Bq.uno, 1) + ' %.';
  }
  control.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 11: Laboratorio 10 · Promediar árboles parecidos
   Insumo:    la correlación ρ entre árboles y el número de árboles B
   Resultado: la varianza del promedio, ρσ² + (1 − ρ)σ²/B, y las correlaciones medidas en Heart
   ============================================================ */
function labCorrelacion() {
  const lienzo = porId('correlacion-lienzo'); if (!lienzo || !D.bosque) return;
  const cR = porId('correlacion-rho'), oR = porId('correlacion-rho-out'), lectura = porId('correlacion-lectura');
  const v = (rho, B) => rho + (1 - rho) / B;
  function dibujar() {
    const rho = +cR.value; oR.textContent = num(rho, 2);
    const g = new Grafico(lienzo, { prop: 0.45, min: 240, max: 340, x: [1, 100], y: [0, 1], m: { i: 46, d: 14, s: 16, b: 42 } });
    g.ejes({ xt: [1, 20, 40, 60, 80, 100], yt: [0, 0.25, 0.5, 0.75, 1], fy: v => num(v, 2), ex: 'número de árboles B', ey: 'varianza del promedio ÷ σ²' });
    g.funcion(B => v(D.bosque.rhoBag, B), { color: css('--g-serie3'), guion: [5, 4], desde: 1 });
    g.funcion(B => v(D.bosque.rhoRf, B), { color: css('--g-serie1'), guion: [5, 4], desde: 1 });
    g.funcion(B => v(rho, B), { color: css('--g-serie2'), ancho: 3, desde: 1 });
    g.linea([[1, rho], [100, rho]], { color: css('--g-serie2'), ancho: 1, guion: [2, 4] });
    lectura.innerHTML = 'Con ' + m('\\rho = ' + teX(rho, 2)) + ', 10 árboles dejan ' + m(teX(v(rho, 10), 3) + '\\,\\sigma^2') + ' y 100 árboles, ' + m(teX(v(rho, 100), 3) + '\\,\\sigma^2') +
      '. Por más árboles que sumes, la varianza no baja de ' + m('\\rho\\,\\sigma^2 = ' + teX(rho, 2) + '\\,\\sigma^2') + '.<br>En Heart, los árboles de bagging tienen ' + m('\\rho \\approx ' + teX(D.bosque.rhoBag, 2)) +
      ' y los del bosque aleatorio, ' + m('\\rho \\approx ' + teX(D.bosque.rhoRf, 2)) + ' (líneas punteadas).';
  }
  cR.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 12: Laboratorio 11 · El jurado de Condorcet
   Insumo:    la probabilidad p de que cada juez acierte, el número de jueces n y la correlación ρ
   Resultado: la probabilidad de que acierte la mayoría
   ============================================================ */
// mayoria(n, p): P(más de la mitad de n jueces independientes acierta), con la binomial
function mayoria(n, p) {
  let f = Math.pow(1 - p, n), s = 0;
  for (let k = 0; k <= n; k++) { if (k > n / 2) s += f; f = f * (n - k) / (k + 1) * p / (1 - p); }
  return s;
}
function labJurado() {
  const lienzo = porId('jurado-lienzo'); if (!lienzo) return;
  const cP = porId('jurado-p'), oP = porId('jurado-p-out'), cR = porId('jurado-rho'), oR = porId('jurado-rho-out'), lectura = porId('jurado-lectura');
  const acierto = (n, p, rho) => rho * p + (1 - rho) * mayoria(n, p);
  function dibujar() {
    const p = +cP.value, rho = +cR.value; oP.textContent = num(p, 2); oR.textContent = num(rho, 2);
    const g = new Grafico(lienzo, { prop: 0.45, min: 240, max: 340, x: [1, 301], y: [0.5, 1], m: { i: 46, d: 14, s: 16, b: 42 } });
    g.ejes({ xt: [1, 51, 101, 151, 201, 251, 301], yt: [0.5, 0.6, 0.7, 0.8, 0.9, 1], fy: v => num(100 * v, 0) + ' %', ex: 'número de jueces (impar)', ey: 'acierta la mayoría' });
    const pts = n => { const r = []; for (let k = 1; k <= 301; k += 2) r.push([k, n(k)]); return r; };
    g.linea(pts(k => mayoria(k, p)), { color: css('--g-serie1'), ancho: 2, guion: [5, 4] });
    g.linea(pts(k => acierto(k, p, rho)), { color: css('--g-serie2'), ancho: 3 });
    g.linea([[1, p], [301, p]], { color: css('--g-serie3'), ancho: 1, guion: [2, 4] });
    lectura.innerHTML = 'Cada juez acierta ' + num(100 * p, 0) + ' % de las veces. Con 11 jueces independientes, la mayoría acierta ' + num(100 * mayoria(11, p), 1) + ' %; con 101, ' + num(100 * mayoria(101, p), 1) + ' %.' +
      '<br>Con ' + m('\\rho = ' + teX(rho, 2)) + ' (la probabilidad de que todos copien a un mismo juez), 101 jueces aciertan ' + num(100 * acierto(101, p, rho), 1) + ' %. El techo es ' + num(100 * (rho * p + (1 - rho)), 1) + ' %.';
  }
  cP.addEventListener('input', dibujar); cR.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 13: Laboratorio 12 · ¿Qué variables usa el bosque?
   Insumo:    importancia por impureza (Gini) y por permutación de un bosque de 500 árboles, con y sin una columna de ruido
   Resultado: barras ordenadas de mayor a menor
   ============================================================ */
function labImportancia() {
  const lienzo = porId('importancia-lienzo'); if (!lienzo || !D.importancia) return;
  const lectura = porId('importancia-lectura');
  let medida = 'gini', ruido = 'sin';
  function dibujar() {
    const I = D.importancia[ruido], datos = I[medida];
    const lista = Object.entries(datos).sort((a, b) => b[1] - a[1]);
    const maxG = Math.max.apply(null, Object.values(I.gini));
    const val = v => medida === 'gini' ? 100 * v / maxG : 100 * v;
    const tope = medida === 'gini' ? 100 : Math.max(2, Math.ceil(Math.max.apply(null, lista.map(x => val(x[1]))) + 1));
    const minimo = medida === 'gini' ? 0 : Math.min(0, Math.floor(Math.min.apply(null, lista.map(x => val(x[1])))));
    const g = new Grafico(lienzo, { prop: 0.6, min: 46 + lista.length * 24, max: 46 + lista.length * 24, x: [minimo, tope], y: [0, lista.length], m: { i: 92, d: 34, s: 6, b: 44 } });
    const marcasX = medida === 'gini' ? [0, 20, 40, 60, 80, 100] : ML.marcas(minimo, tope, 5);
    g.ejes({ xt: marcasX, yt: [], ex: medida === 'gini' ? 'importancia (la mayor = 100)' : 'puntos de exactitud que se pierden al barajar', rejillaY: false, fx: v => num(v, medida === 'gini' ? 0 : 1) });
    lista.forEach(([v, x], i) => {
      const y = lista.length - i - 0.85, color = v === 'Ruido' ? css('--g-serie4') : css('--g-serie1');
      g.rect(0, y, val(x), y + 0.68, color, 0.9);
      g.textoPx(v, g.x0 - 6, g.Y(y + 0.34), { al: 'right', tam: 11.5, peso: v === 'Ruido' ? 700 : 500, color: v === 'Ruido' ? css('--g-serie4') : css('--tinta') });
      g.texto(num(val(x), 1), Math.max(val(x), 0) + (tope - minimo) * 0.01, y + 0.34, { tam: 10.5, color: css('--tinta-suave') });
    });
    let texto = medida === 'gini'
      ? 'Por impureza: cuánto baja el Gini, sumado en todos los cortes donde aparece la variable y promediado en los árboles. Se calcula con los datos con que se entrenó cada bosque.'
      : 'Por permutación: cuánto cae la exactitud en los pacientes que el bosque no vio (' + num(100 * I.exactitud, 1) + ' % sin barajar) cuando se baraja una variable. Promedio de 20 bosques y 5 barajadas en cada uno.';
    if (ruido === 'con') {
      const pos = lista.findIndex(x => x[0] === 'Ruido') + 1;
      texto += '<br>La columna <b>Ruido</b> son números al azar, sin relación con la enfermedad. Aquí queda en el puesto <b>' + pos + ' de ' + lista.length + '</b>.';
    }
    lectura.innerHTML = texto;
  }
  botonesGrupo('#demo-importancia [data-medida]', b => { medida = b.dataset.medida; dibujar(); });
  botonesGrupo('#demo-importancia [data-ruido]', b => { ruido = b.dataset.ruido; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 14: Laboratorio 13 · Boosting: aprender de los errores
   Insumo:    los 263 jugadores, solo Years; λ (la tasa de aprendizaje); árboles de un corte (d = 1)
   Resultado: el ajuste después de B árboles, los residuos y el árbol siguiente
   ============================================================ */
function labBoosting() {
  const lienzo = porId('boosting-lienzo'), resid = porId('boosting-residuos'); if (!lienzo || !PH.length) return;
  const cL = porId('boosting-lambda'), oL = porId('boosting-lambda-out'), lectura = porId('boosting-lectura');
  const n = LNS.length, todos = LNS.map((_, i) => i), media = LNS.reduce((s, v) => s + v, 0) / n;
  let f, arboles, siguiente;
  const reiniciar = () => { f = LNS.map(() => media); arboles = []; siguiente = proximo(); };
  // proximo(): el árbol de un corte que mejor explica los residuos actuales
  function proximo() {
    const r = LNS.map((y, i) => y - f[i]), c = mejorCorte(todos, YEARS, r, 1);
    const iz = todos.filter(i => YEARS[i] < c.corte), de = todos.filter(i => YEARS[i] >= c.corte);
    const pi = iz.reduce((s, i) => s + r[i], 0) / iz.length, pd = de.reduce((s, i) => s + r[i], 0) / de.length;
    return { corte: c.corte, iz: pi, de: pd };
  }
  function sumar(k) {
    const lam = +cL.value;
    for (let t = 0; t < k; t++) {
      const a = siguiente;
      for (let i = 0; i < n; i++) f[i] += lam * (YEARS[i] < a.corte ? a.iz : a.de);
      arboles.push(a); siguiente = proximo();
    }
  }
  // ajuste(x): la predicción del modelo acumulado para un valor de Years
  const ajuste = x => arboles.reduce((s, a) => s + +cL.value * (x < a.corte ? a.iz : a.de), media);
  function dibujar() {
    oL.textContent = num(+cL.value, 2);
    const g = new Grafico(lienzo, { prop: 0.62, min: 240, max: 360, x: [0, 25], y: [4, 8], m: { i: 40, d: 12, s: 16, b: 42 } });
    g.ejes({ xt: [0, 5, 10, 15, 20, 25], yt: [4, 5, 6, 7, 8], ex: 'Years', ey: 'ln(salario)' });
    PH.forEach(p => g.punto(p[0], p[2], { r: 2.6, color: css('--g-serie3'), alfa: 0.35 }));
    const pts = []; for (let x = 0; x <= 25; x += 0.05) pts.push([x, ajuste(x)]);
    g.linea(pts, { color: css('--g-serie1'), ancho: 3 });
    const r = LNS.map((y, i) => y - f[i]);
    const h = new Grafico(resid, { prop: 0.62, min: 240, max: 360, x: [0, 25], y: [-2.5, 2.5], m: { i: 40, d: 12, s: 16, b: 42 } });
    h.ejes({ xt: [0, 5, 10, 15, 20, 25], yt: [-2, -1, 0, 1, 2], ex: 'Years', ey: 'residuo', fy: v => num(v, 0) });
    PH.forEach((p, i) => h.punto(p[0], r[i], { r: 2.6, color: css('--g-serie4'), alfa: 0.45 }));
    const s = siguiente;
    h.linea([[0, s.iz], [s.corte, s.iz], [s.corte, s.de], [25, s.de]], { color: css('--g-serie2'), ancho: 3 });
    const mse = r.reduce((a, v) => a + v * v, 0) / n;
    lectura.innerHTML = '<b>B = ' + arboles.length + '</b> árboles · ' + m('\\lambda = ' + teX(+cL.value, 2)) + ' · MSE de entrenamiento: ' + m(teX(mse, 4)) +
      ' (el promedio solo: ' + m(teX(LNS.reduce((a, y) => a + (y - media) * (y - media), 0) / n, 4)) + ').<br>El árbol siguiente (naranja, a la derecha) corta en <b>Years &lt; ' + corteTxt(s.corte) +
      '</b>: suma ' + m(teX(s.iz, 3)) + ' a la izquierda y ' + m(teX(s.de, 3)) + ' a la derecha. El modelo sumará ' + m('\\lambda') + ' veces eso.';
  }
  porId('boosting-1').addEventListener('click', () => { sumar(1); dibujar(); });
  porId('boosting-10').addEventListener('click', () => { sumar(10); dibujar(); });
  porId('boosting-100').addEventListener('click', () => { sumar(100); dibujar(); });
  porId('boosting-cero').addEventListener('click', () => { reiniciar(); dibujar(); });
  cL.addEventListener('change', () => { reiniciar(); dibujar(); });
  cL.addEventListener('input', () => { oL.textContent = num(+cL.value, 2); });
  reiniciar(); alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 15: Laboratorio 14 · La misma cancha
   Insumo:    el error de prueba de 8 modelos en las mismas 200 particiones 80/20 de Hitters
              (los 4 de la lección 4 y los 4 de árboles)
   Resultado: los 200 errores de cada modelo, su mediana y quién gana a quién
   ============================================================ */
function labCancha() {
  const lienzo = porId('cancha-lienzo'); if (!lienzo || !D.cancha) return;
  const C = D.cancha, E = C.errores, N = C.nombres, lectura = porId('cancha-lectura');
  const cP = porId('cancha-particion'), oP = porId('cancha-particion-out'), sA = porId('cancha-a'), sB = porId('cancha-b');
  N.forEach((nm, k) => { [sA, sB].forEach(s => { const o = document.createElement('option'); o.value = k; o.textContent = nm; s.appendChild(o); }); });
  sA.value = 6; sB.value = 3;
  const mediana = k => { const v = E.map(f => f[k]).sort((a, b) => a - b); return (v[99] + v[100]) / 2; };
  const TOPE = 300000;
  function dibujar() {
    const s = +cP.value; oP.textContent = s;
    const g = new Grafico(lienzo, { prop: 0.6, min: 300, max: 420, x: [0, TOPE / 1000], y: [0, N.length], m: { i: 120, d: 16, s: 8, b: 42 } });
    g.ejes({ xt: [0, 50, 100, 150, 200, 250, 300], yt: [], ex: 'error de prueba (MSE, en miles)', rejillaY: false });
    const azar = ML.azarConSemilla(3);
    N.forEach((nm, k) => {
      const y = N.length - k - 0.5, arbol = k >= 4;
      g.textoPx(nm, g.x0 - 8, g.Y(y), { al: 'right', tam: 11.5, peso: arbol ? 700 : 500 });
      E.forEach(f => g.punto(Math.min(f[k], TOPE) / 1000, y + (azar() - 0.5) * 0.5, { r: 2.2, color: arbol ? css('--g-serie1') : css('--g-serie3'), alfa: 0.28 }));
      const md = mediana(k) / 1000;
      g.linea([[md, y - 0.36], [md, y + 0.36]], { color: css('--g-serie3'), ancho: 3 });
    });
    g.linea(N.map((_, k) => [Math.min(E[s][k], TOPE) / 1000, N.length - k - 0.5]), { color: css('--g-serie2'), ancho: 1.6 });
    N.forEach((_, k) => g.punto(Math.min(E[s][k], TOPE) / 1000, N.length - k - 0.5, { r: 4.5, color: css('--g-serie2') }));
    const a = +sA.value, b = +sB.value, gana = E.filter(f => f[a] < f[b]).length;
    const orden = N.map((nm, k) => [nm, E[s][k]]).sort((x, y) => x[1] - y[1]);
    lectura.innerHTML = '<b>' + N[a] + '</b> tiene menor error que <b>' + N[b] + '</b> en <b>' + gana + ' de 200</b> particiones (' + num(gana / 2, 1) + ' %). Medianas: ' + num(mediana(a) / 1000, 1) + ' frente a ' + num(mediana(b) / 1000, 1) + ' mil.' +
      '<br>En la partición ' + s + ' (naranja) gana <b>' + orden[0][0] + '</b> y queda último <b>' + orden[orden.length - 1][0] + '</b>.';
  }
  [cP, sA, sB].forEach(el => el.addEventListener('input', dibujar));
  alRedibujar(dibujar);
}

ML.arrancar([labCajas, labEscalera, labCrecer, labTablero, labPoda, labImpureza, labPregunta, labInestable, labBosque, labCorrelacion, labJurado, labImportancia, labBoosting, labCancha]);
})();
