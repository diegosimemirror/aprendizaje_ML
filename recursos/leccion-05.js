/* ============================================================
   leccion-05.js: laboratorios de la lección 5 (métricas de desempeño).
   Usa las herramientas compartidas de recursos/comun.js (objeto ML)
   y los datos de recursos/datos-leccion-05.js (DATOS_L5),
   que genera fuente/datos_leccion_05.py.
   ============================================================ */
(function () {
'use strict';
const D = window.DATOS_L5 || {};
const { css, num, m, teX, Grafico, alRedibujar, arrastrar } = ML;
const porId = id => document.getElementById(id);

// botonesGrupo(selector, alElegir): botones con aria-pressed → solo uno activo; llama alElegir(botón).
function botonesGrupo(selector, alElegir) {
  const bs = Array.from(document.querySelectorAll(selector));
  bs.forEach(b => b.addEventListener('click', () => { bs.forEach(x => x.setAttribute('aria-pressed', String(x === b))); alElegir(b); }));
  return bs;
}
// metricas({VP, FP, FN, VN}) → exactitud, precisión, sensibilidad, especificidad, TFP y F1 (NaN si el cociente es 0/0)
function metricas(c) {
  const n = c.VP + c.FP + c.FN + c.VN;
  const prec = c.VP + c.FP ? c.VP / (c.VP + c.FP) : NaN;
  const sens = c.VP + c.FN ? c.VP / (c.VP + c.FN) : NaN;
  return { n, exactitud: (c.VP + c.VN) / n, precision: prec, sensibilidad: sens,
    especificidad: c.VN + c.FP ? c.VN / (c.VN + c.FP) : NaN, tfp: c.FP + c.VN ? c.FP / (c.FP + c.VN) : NaN,
    f1: c.VP ? 2 * c.VP / (2 * c.VP + c.FP + c.FN) : 0 };
}
// casillas(puntaje, real, u) → {VP, FP, FN, VN} con la regla «se marca si puntaje ≥ u» (la misma del script de Python)
function casillas(puntaje, real, u) {
  let VP = 0, FP = 0, FN = 0, VN = 0;
  for (let i = 0; i < puntaje.length; i++) {
    const marca = puntaje[i] >= u - 1e-12, pos = real[i] === 1;
    if (marca && pos) VP++; else if (marca) FP++; else if (pos) FN++; else VN++;
  }
  return { VP, FP, FN, VN };
}
// ent(1697) → '1 697' (separador de miles también con 4 cifras, como el resto del curso); enteroT(1697) → '1\,697' para TeX
const ent = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const enteroT = v => ent(v).replace(/ /g, '\\,');


/* ============================================================
   PROCESO 1: Laboratorio 1 · Una pérdida suave y una métrica a saltos
   Insumo:    la probabilidad que el modelo da a lo que de verdad pasó (control)
   Resultado: la curva −ln p, la escalera del error 0-1 y sus valores en el punto elegido
   ============================================================ */
function labPerdida() {
  const lienzo = porId('perdida-lienzo'); if (!lienzo) return;
  const control = porId('perdida-p'), salida = porId('perdida-p-out'), lectura = porId('perdida-lectura');
  function dibujar() {
    const p = Number(control.value);
    salida.textContent = num(p, 2);
    const g = new Grafico(lienzo, { prop: 0.42, min: 250, max: 380, x: [0, 1], y: [0, 4.6], m: { i: 46, d: 16, s: 18, b: 46 } });
    g.ejes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 1, 2, 3, 4], fx: v => num(v, 2), ex: 'probabilidad que el modelo da a lo que pasó', ey: 'pérdida' });
    const c1 = css('--g-serie1'), c2 = css('--g-serie2'), c4 = css('--g-serie4');
    g.linea([[0.5, 0], [0.5, 4.3]], { color: css('--g-eje'), ancho: 1, guion: [3, 4] });
    g.textoPx('umbral 0,5', g.X(0.5) + 6, g.Y(3.7), { color: css('--tinta-suave'), tam: 11 });
    g.linea([[0, 1], [0.5, 1]], { color: c4, ancho: 3 });
    g.linea([[0.5, 0], [1, 0]], { color: c4, ancho: 3 });
    g.punto(0.5, 1, { r: 4, color: c4, hueco: true });
    g.funcion(x => -Math.log(x), { desde: 0.018, hasta: 1, color: c1, ancho: 3 });
    const perdida = -Math.log(p), acierta = p >= 0.5;
    g.linea([[p, 0], [p, 4.3]], { color: c2, ancho: 1.5, guion: [5, 4] });
    g.punto(p, perdida, { r: 6, color: c1, borde: css('--papel-2') });
    g.punto(p, acierta ? 0 : 1, { r: 6, color: c4, borde: css('--papel-2') });
    lectura.innerHTML = 'Pérdida logarítmica: ' + m('\\ell_{\\log} = -\\ln ' + teX(p, 2) + ' = ' + teX(perdida, 3)) +
      '. Decisión con umbral 0,5: <b>' + (acierta ? 'informal (acierta)' : 'formal (falla)') + '</b>, así que ' +
      m('\\ell_{0\\text{-}1} = ' + (acierta ? 0 : 1)) + '. ' +
      (acierta ? 'Mientras pases de 0,5, la escalera no se mueve; la pérdida sigue bajando si el modelo está más seguro.'
        : 'La pérdida crece sin límite cuando el modelo está seguro de lo contrario de lo que pasó.');
  }
  control.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 2: Laboratorio 2 · Cien pacientes, cinco preguntas
   Insumo:    las casillas de la diapositiva 5 (y dos modelos alternativos)
   Resultado: 100 cuadros por casilla; los del denominador encendidos y los del numerador con un punto
   ============================================================ */
function labPacientes() {
  const lienzo = porId('pacientes-lienzo'); if (!lienzo || !D.cancer) return;
  const lectura = porId('pacientes-lectura'), leyenda = porId('pacientes-leyenda');
  const MODELOS = { clase: D.cancer, nadie: { VP: 0, FP: 0, FN: 30, VN: 70 }, sesenta: { VP: 30, FP: 30, FN: 0, VN: 40 } };
  const NOMBRE_MODELO = { clase: 'el modelo de la clase', nadie: '«nadie tiene cáncer»', sesenta: 'el modelo que marca a 60' };
  // Qué casillas van en el numerador y en el denominador de cada métrica
  const DEF = {
    exactitud: { num: ['VP', 'VN'], den: ['VP', 'FN', 'FP', 'VN'], tex: '\\text{Exactitud} = \\frac{VP + VN}{n}', frase: 'de todos los pacientes, ¿en cuántos acertó?' },
    precision: { num: ['VP'], den: ['VP', 'FP'], tex: '\\text{Precisión} = \\frac{VP}{VP + FP}', frase: 'de los pacientes marcados, ¿cuántos tienen cáncer?' },
    sensibilidad: { num: ['VP'], den: ['VP', 'FN'], tex: '\\text{Sensibilidad} = \\frac{VP}{VP + FN}', frase: 'de los pacientes con cáncer, ¿a cuántos marcó?' },
    especificidad: { num: ['VN'], den: ['VN', 'FP'], tex: '\\text{Especificidad} = \\frac{VN}{VN + FP}', frase: 'de los pacientes sanos, ¿a cuántos dejó tranquilos?' }
  };
  let metrica = 'exactitud', modelo = 'clase';
  const color = k => css({ VP: '--g-serie1', FN: '--g-serie4', FP: '--g-serie2', VN: '--g-eje' }[k]);

  function dibujar() {
    const c = MODELOS[modelo], def = DEF[metrica];
    const w = Math.max(260, lienzo.clientWidth || 600);
    const lado = Math.max(18, Math.min(34, Math.floor((w - 24) / 10))), hueco = 3, sep = 26, arriba = 22;
    const alto = arriba + 3 * lado + sep + 7 * lado + 6;
    const g = new Grafico(lienzo, { prop: alto / w, min: alto, max: alto, x: [0, 1], y: [0, 1], m: { i: 0, d: 0, s: 0, b: 0 } });
    const ctx = g.ctx, x0 = Math.round((g.w - 10 * lado) / 2);
    // Orden: los 30 con cáncer (VP y luego FN) en las filas 1 a 3; los 70 sanos (FP y luego VN) en las filas 4 a 10
    const lista = [].concat(Array(c.VP).fill('VP'), Array(c.FN).fill('FN'), Array(c.FP).fill('FP'), Array(c.VN).fill('VN'));
    g.textoPx('Con cáncer: 30', x0, 11, { color: css('--tinta-suave'), tam: 11.5, peso: 600 });
    g.textoPx('Sanos: 70', x0, arriba + 3 * lado + sep / 2 + 1, { color: css('--tinta-suave'), tam: 11.5, peso: 600 });
    lista.forEach((k, i) => {
      const fila = Math.floor(i / 10), col = i % 10;
      const y = arriba + fila * lado + (fila >= 3 ? sep : 0), x = x0 + col * lado;
      const enDen = def.den.includes(k), enNum = def.num.includes(k);
      ctx.save(); ctx.globalAlpha = enDen ? 1 : 0.13; ctx.fillStyle = color(k);
      ctx.fillRect(x + hueco / 2, y + hueco / 2, lado - hueco, lado - hueco); ctx.restore();
      if (enNum) { ctx.beginPath(); ctx.arc(x + lado / 2, y + lado / 2, Math.max(2.5, lado * 0.13), 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    });
    leyenda.innerHTML =
      '<span style="--c:var(--g-serie1)">VP: con cáncer y marcado (' + c.VP + ')</span>' +
      '<span style="--c:var(--g-serie4)">FN: con cáncer, no marcado (' + c.FN + ')</span>' +
      '<span style="--c:var(--g-serie2)">FP: sano y marcado (' + c.FP + ')</span>' +
      '<span style="--c:var(--g-eje)">VN: sano, no marcado (' + c.VN + ')</span>';
    const arriba_ = def.num.reduce((s, k) => s + c[k], 0), abajo = def.den.reduce((s, k) => s + c[k], 0);
    let texto = 'Con ' + NOMBRE_MODELO[modelo] + ': ' + def.frase + ' ';
    if (abajo === 0) texto += m(def.tex + ' = \\frac{0}{0}') + ': no marcó a nadie, así que la precisión no se puede calcular. scikit-learn devuelve 0 y avisa.';
    else texto += m(def.tex + ' = \\frac{' + arriba_ + '}{' + abajo + '} = ' + teX(arriba_ / abajo, 3)) + '.';
    const r = metricas(c);
    texto += '<br>Las cuatro: exactitud ' + num(r.exactitud, 3) + ' · precisión ' + (isNaN(r.precision) ? '—' : num(r.precision, 3)) +
      ' · sensibilidad ' + num(r.sensibilidad, 3) + ' · especificidad ' + num(r.especificidad, 3) + ' · F1 ' + num(r.f1, 3) + '.';
    lectura.innerHTML = texto;
  }
  botonesGrupo('#demo-pacientes [data-metrica]', b => { metrica = b.dataset.metrica; dibujar(); });
  botonesGrupo('#demo-pacientes [data-modelo]', b => { modelo = b.dataset.modelo; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 3: Laboratorio 3 · La misma calidad, distinta prevalencia
   Insumo:    sensibilidad 25/30 y especificidad 65/70 de la diapositiva 5; deserción e ISLP como referencias
   Resultado: exactitud del modelo y del clasificador nulo, y precisión, según la prevalencia
   ============================================================ */
function labTrampa() {
  const lienzo = porId('trampa-lienzo'); if (!lienzo) return;
  const control = porId('trampa-pi'), salida = porId('trampa-pi-out'), lectura = porId('trampa-lectura');
  const s = 25 / 30, e = 65 / 70, cruce = (1 - e) / (1 - e + s);
  const exactitud = p => p * s + (1 - p) * e, nulo = p => Math.max(p, 1 - p), precision = p => p * s / (p * s + (1 - p) * (1 - e));
  function dibujar() {
    const p = Number(control.value);
    salida.textContent = num(p * 100, p < 0.1 ? 1 : 0) + ' %';
    const g = new Grafico(lienzo, { prop: 0.5, min: 280, max: 420, x: [0, 0.5], y: [0, 1.07], m: { i: 46, d: 16, s: 12, b: 46 } });
    g.ejes({ xt: [0, 0.1, 0.2, 0.3, 0.4, 0.5], yt: [0, 0.25, 0.5, 0.75, 1], fx: v => num(v * 100, 0) + ' %', fy: v => num(v * 100, 0) + ' %',
      ex: 'prevalencia (proporción con cáncer)' });
    const c1 = css('--g-serie1'), c2 = css('--g-serie2'), c3 = css('--g-serie3'), c4 = css('--g-serie4');
    g.funcion(precision, { color: c3, ancho: 2, guion: [6, 5] });
    g.funcion(nulo, { color: c4, ancho: 3 });
    g.funcion(exactitud, { color: c1, ancho: 3 });
    g.linea([[cruce, 0], [cruce, nulo(cruce)]], { color: css('--g-eje'), ancho: 1, guion: [3, 4] });
    g.textoPx('7,9 %', g.X(cruce) + 4, g.Y(0.06), { color: css('--tinta-suave'), tam: 11 });
    // Referencias reales: deserción (el modelo del cuaderno 3 = el nulo) e ISLP (LDA en la base Default)
    g.punto(555 / 3671, 1 - 555 / 3671, { r: 5, color: c4, hueco: true });
    g.textoPx('Deserción: 84,9 %', g.X(555 / 3671) + 8, g.Y(1 - 555 / 3671) + 12, { tam: 11, color: css('--tinta'), fondo: true });
    g.punto(333 / 10000, 0.9725, { r: 5, color: c1, hueco: true });
    g.textoPx('Default (ISLP): LDA 97,3 %', g.X(333 / 10000) + 8, g.Y(1.035), { tam: 11, color: css('--tinta'), fondo: true });
    // Tu prevalencia
    g.linea([[p, 0], [p, 1]], { color: c2, ancho: 1.5, guion: [5, 4] });
    g.punto(p, exactitud(p), { r: 6, color: c1, borde: css('--papel-2') });
    g.punto(p, nulo(p), { r: 6, color: c4, borde: css('--papel-2') });
    g.punto(p, precision(p), { r: 5, color: c3, borde: css('--papel-2') });
    const gana = exactitud(p) > nulo(p) + 1e-9 ? 'el modelo' : exactitud(p) < nulo(p) - 1e-9 ? '«nadie tiene cáncer»' : 'ninguno: empatan';
    lectura.innerHTML = 'Exactitud del modelo: ' + m(teX(p, 3) + '\\cdot 0{,}833 + ' + teX(1 - p, 3) + '\\cdot 0{,}929 = ' + teX(exactitud(p), 3)) +
      '. Exactitud de «nadie tiene cáncer»: ' + m(teX(nulo(p), 3)) + '. Gana en exactitud: <b>' + gana + '</b>.<br>' +
      'Pero el nulo no encuentra a ningún enfermo, y el modelo encuentra a 5 de cada 6. La precisión del modelo es ' + m(teX(precision(p), 3)) +
      (p < 0.05 ? ': casi todos sus marcados son falsas alarmas, porque los sanos son muchos.' : '.');
  }
  control.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 4: Laboratorio 4 · Filtración o subcobertura
   Insumo:    2 714 puntajes de «informal», su clase real y dos precios elegidos por quien decide
   Resultado: el costo total para cada umbral, el umbral más barato, la matriz y las métricas
   ============================================================ */
function labCosto() {
  const lienzo = porId('costo-lienzo'); if (!lienzo || !D.informal) return;
  const P = D.informal.puntaje, R = D.informal.real;
  const cu = porId('costo-u'), cfn = porId('costo-fn'), cfp = porId('costo-fp');
  const matriz = porId('costo-matriz'), metricasEl = porId('costo-metricas'), lectura = porId('costo-lectura');
  // Las casillas para los 99 umbrales de 0,01 a 0,99 se cuentan una sola vez
  const UMBRALES = [], TABLA = [];
  for (let k = 1; k <= 99; k++) { const u = k / 100; UMBRALES.push(u); TABLA.push(casillas(P, R, u)); }
  function mejor(a, b) {
    let iMin = 0, cMin = Infinity;
    TABLA.forEach((c, i) => { const costo = a * c.FN + b * c.FP; if (costo < cMin) { cMin = costo; iMin = i; } });
    return { i: iMin, costo: cMin };
  }
  function dibujar() {
    const u = Number(cu.value), a = Number(cfn.value), b = Number(cfp.value);
    porId('costo-u-out').textContent = num(u, 2); porId('costo-fn-out').textContent = a; porId('costo-fp-out').textContent = b;
    const iu = Math.round(u * 100) - 1, c = TABLA[iu], costo = a * c.FN + b * c.FP, best = mejor(a, b), uMejor = UMBRALES[best.i];
    const costos = TABLA.map(t => a * t.FN + b * t.FP), tope = Math.max(...costos);
    const yt = ML.marcas(0, tope, 4);
    const g = new Grafico(lienzo, { prop: 0.62, min: 250, max: 360, x: [0, 1], y: [0, yt[yt.length - 1] < tope ? tope * 1.05 : yt[yt.length - 1]], m: { i: 54, d: 12, s: 16, b: 46 } });
    g.ejes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: yt, fx: v => num(v, 2), fy: v => ent(v), ex: 'umbral', ey: 'costo total (puntos)' });
    g.linea(UMBRALES.map((x, i) => [x, costos[i]]), { color: css('--g-serie1'), ancho: 3 });
    g.linea([[u, 0], [u, costo]], { color: css('--g-serie2'), ancho: 1.5, guion: [5, 4] });
    g.punto(u, costo, { r: 6, color: css('--g-serie2'), borde: css('--papel-2') });
    // Rombo en el umbral más barato
    const ctx = g.ctx, X = g.X(uMejor), Y = g.Y(best.costo);
    ctx.save(); ctx.fillStyle = css('--g-serie3'); ctx.beginPath(); ctx.moveTo(X, Y - 8); ctx.lineTo(X + 7, Y); ctx.lineTo(X, Y + 8); ctx.lineTo(X - 7, Y); ctx.closePath(); ctx.fill(); ctx.restore();
    matriz.innerHTML =
      '<thead><tr><th></th><th>Recibe el bono</th><th>No recibe</th></tr></thead><tbody>' +
      '<tr><th>Informal</th><td class="bien"><b>' + ent(c.VP) + '</b><small>VP: llega a quien debe</small></td><td class="mal"><b>' + ent(c.FN) + '</b><small>FN: subcobertura</small></td></tr>' +
      '<tr><th>Formal</th><td class="mal"><b>' + ent(c.FP) + '</b><small>FP: filtración</small></td><td class="bien"><b>' + ent(c.VN) + '</b><small>VN: bien excluido</small></td></tr></tbody>';
    const r = metricas(c);
    metricasEl.innerHTML = 'Precisión ' + m(teX(r.precision, 3)) + ' · sensibilidad ' + m(teX(r.sensibilidad, 3)) + '<br>F1 ' + m(teX(r.f1, 3)) + ' · exactitud ' + m(teX(r.exactitud, 3));
    const regla = b / (a + b);
    lectura.innerHTML = 'Con umbral ' + num(u, 2) + ': ' + m('C = ' + a + '\\cdot ' + enteroT(c.FN) + ' + ' + b + '\\cdot ' + enteroT(c.FP) + ' = ' + enteroT(costo)) + ' puntos. ' +
      'El umbral más barato es <b>' + num(uMejor, 2) + '</b> (' + ent(best.costo) + ' puntos). La regla ' +
      m('\\tfrac{c_{FP}}{c_{FP} + c_{FN}} = \\tfrac{' + b + '}{' + (a + b) + '} = ' + teX(regla, 2)) + ' lo anticipa' + (Math.abs(regla - uMejor) > 0.05 ? ' solo en parte: el modelo no está bien calibrado en esa zona.' : '.');
  }
  [cu, cfn, cfp].forEach(el => el.addEventListener('input', dibujar));
  porId('costo-mejor').addEventListener('click', () => { const best = mejor(Number(cfn.value), Number(cfp.value)); cu.value = UMBRALES[best.i]; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 5: Laboratorio 5 · Dos promedios para dos métricas
   Insumo:    precisión y sensibilidad (controles o modelos de ejemplo)
   Resultado: barras de las dos métricas, su media aritmética y la F1
   ============================================================ */
function labF1() {
  const lienzo = porId('f1-lienzo'); if (!lienzo) return;
  const cp = porId('f1-p'), cs = porId('f1-s'), lectura = porId('f1-lectura');
  const PARES = { real: [1697 / 1995, 1697 / 1871], cauto: [1, 0.02], desercion: [555 / 3671, 1], informal: [1871 / 2714, 1] };
  const NOMBRE = { real: 'Modelo del bono con umbral 0,5.', cauto: 'Muy cauto: solo marca cuando está seguro, y casi nunca lo está.',
    desercion: '«Todos desertan»: marca a los 3 671 estudiantes.', informal: '«Todos son informales»: marca a los 2 714 trabajadores.' };
  let pAct = 0.85, sAct = 0.91, nombre = '';
  function dibujar() {
    const P = pAct, S = sAct, ar = (P + S) / 2, f1 = 2 * P * S / (P + S);
    porId('f1-p-out').textContent = num(P, 3); porId('f1-s-out').textContent = num(S, 3);
    const g = new Grafico(lienzo, { prop: 0.36, min: 200, max: 270, x: [0, 1], y: [0, 4], m: { i: 128, d: 50, s: 8, b: 34 } });
    g.ejes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [], fx: v => num(v, 2) });
    const filas = [['Precisión', P, css('--g-serie1')], ['Sensibilidad', S, css('--g-serie1')], ['Media aritmética', ar, css('--g-serie3')], ['F1 (armónica)', f1, css('--g-serie2')]];
    filas.forEach((f, i) => {
      const y = 3.5 - i, alto = 0.62;
      g.rect(0, y - alto / 2, f[1], y + alto / 2, f[2], i < 2 ? 0.55 : 1);
      g.textoPx(f[0], g.x0 - 8, g.Y(y), { al: 'right', tam: 12, peso: 600, color: css('--tinta') });
      g.textoPx(num(f[1], 3), g.X(f[1]) + 6, g.Y(y), { tam: 12, peso: 700, color: css('--tinta') });
    });
    lectura.innerHTML = (nombre ? nombre + '<br>' : '') + 'Media aritmética: ' + m('\\tfrac{' + teX(P, 3) + ' + ' + teX(S, 3) + '}{2} = ' + teX(ar, 3)) +
      '. F1: ' + m('\\tfrac{2\\cdot ' + teX(P, 3) + '\\cdot ' + teX(S, 3) + '}{' + teX(P, 3) + ' + ' + teX(S, 3) + '} = ' + teX(f1, 3)) + '. ' +
      (ar - f1 > 0.15 ? 'La F1 queda cerca de la métrica más baja: no deja que la buena esconda a la mala.' : 'Si las dos métricas se parecen, las dos medias también.');
  }
  function desdeControles() { pAct = Number(cp.value); sAct = Number(cs.value); nombre = ''; dibujar(); }
  cp.addEventListener('input', desdeControles); cs.addEventListener('input', desdeControles);
  document.querySelectorAll('#demo-f1 [data-par]').forEach(b => b.addEventListener('click', () => {
    const par = PARES[b.dataset.par]; pAct = par[0]; sAct = par[1]; cp.value = par[0]; cs.value = par[1]; nombre = NOMBRE[b.dataset.par]; dibujar();
  }));
  pAct = PARES.real[0]; sAct = PARES.real[1]; cp.value = pAct; cs.value = sAct; nombre = NOMBRE.real;
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 6: Laboratorio 6 · Barre el umbral y dibuja la curva
   Insumo:    puntajes y clases reales de los dos modelos (informalidad y deserción)
   Resultado: histogramas por clase, la curva ROC con el punto del umbral, el AUC y un sorteo de pares
   ============================================================ */
function labRoc() {
  const hist = porId('roc-hist'), curva = porId('roc-curva'); if (!hist || !curva || !D.informal) return;
  const control = porId('roc-u'), salida = porId('roc-u-out'), lectura = porId('roc-lectura'), sorteo = porId('roc-sorteo'), leyenda = porId('roc-leyenda');
  const azar = ML.azarConSemilla(2026);
  const BASES = {
    informal: { datos: D.informal, rango: [0, 1], paso: 0.01, inicio: 0.5, etqPos: 'informales', etqNeg: 'formales', uno: 'informal', otro: 'formal', marcas: [0, 0.25, 0.5, 0.75, 1] },
    desercion: { datos: D.desercion, rango: [0.125, 0.175], paso: 0.001, inicio: 0.15, etqPos: 'desertores', etqNeg: 'no desertores', uno: 'desertor', otro: 'no desertor', marcas: [0.13, 0.14, 0.15, 0.16, 0.17] }
  };
  // preparar(base): separa los puntajes por clase, cuenta el histograma, arma la curva ROC y calcula el AUC por pares
  function preparar(b) {
    if (b.listo) return b;
    const P = b.datos.puntaje, R = b.datos.real, pos = [], neg = [];
    P.forEach((p, i) => (R[i] === 1 ? pos : neg).push(p));
    pos.sort((x, y) => x - y); neg.sort((x, y) => x - y);
    // Curva ROC: un punto por cada puntaje distinto, de mayor a menor (como roc_curve de scikit-learn)
    const unicos = Array.from(new Set(P)).sort((x, y) => y - x), puntos = [[0, 0]];
    let iP = pos.length - 1, iN = neg.length - 1, vp = 0, fp = 0;
    unicos.forEach(u => {
      while (iP >= 0 && pos[iP] >= u) { vp++; iP--; }
      while (iN >= 0 && neg[iN] >= u) { fp++; iN--; }
      puntos.push([fp / neg.length, vp / pos.length]);
    });
    // AUC por pares: para cada positivo, cuántos negativos tienen menos puntaje (y la mitad de los empates)
    let suma = 0, j = 0, k = 0;
    pos.forEach(s => { while (j < neg.length && neg[j] < s) j++; k = Math.max(k, j); while (k < neg.length && neg[k] === s) k++; suma += j + 0.5 * (k - j); });
    b.auc = suma / (pos.length * neg.length);
    // Histograma: proporción de cada clase por intervalo (40 intervalos en el rango de la base)
    const NB = 40, ancho = (b.rango[1] - b.rango[0]) / NB, hPos = Array(NB).fill(0), hNeg = Array(NB).fill(0);
    const caja = p => Math.max(0, Math.min(NB - 1, Math.floor((p - b.rango[0]) / ancho)));
    pos.forEach(p => hPos[caja(p)]++); neg.forEach(p => hNeg[caja(p)]++);
    Object.assign(b, { pos, neg, puntos, hPos: hPos.map(v => v / pos.length), hNeg: hNeg.map(v => v / neg.length), NB, ancho, listo: true, gana: 0, pares: 0, ultimo: null });
    return b;
  }
  let base = preparar(BASES.informal);

  function dibujar() {
    const u = Number(control.value), b = base;
    salida.textContent = num(u, b.paso < 0.01 ? 3 : 2);
    const c1 = css('--g-serie1'), c2 = css('--g-serie2'), c3 = css('--g-serie3');
    // Izquierda: histogramas
    const tope = Math.max(...b.hPos, ...b.hNeg) * 1.12;
    const g = new Grafico(hist, { prop: 0.78, min: 240, max: 380, x: b.rango, y: [0, tope], m: { i: 40, d: 10, s: 16, b: 46 } });
    g.ejes({ xt: b.marcas, yt: ML.marcas(0, tope, 3), fx: v => num(v, b.paso < 0.01 ? 2 : 2), fy: v => num(v * 100, 0) + ' %', ex: 'puntaje del modelo', ey: 'parte de cada clase' });
    for (let i = 0; i < b.NB; i++) {
      const xa = b.rango[0] + i * b.ancho, xb = xa + b.ancho;
      g.rect(xa, 0, xb, b.hNeg[i], c3, 0.28);
      g.rect(xa, 0, xb, b.hPos[i], c1, 0.55);
    }
    g.linea([[u, 0], [u, tope]], { color: c2, ancho: 2.5 });
    g.textoPx('umbral', g.X(u) + (u > b.rango[0] + 0.8 * (b.rango[1] - b.rango[0]) ? -6 : 6), g.y1 + 8, { al: u > b.rango[0] + 0.8 * (b.rango[1] - b.rango[0]) ? 'right' : 'left', color: c2, peso: 700, tam: 11.5, fondo: true });
    if (b.ultimo) {
      const tri = (x, col) => { const X = g.X(Math.max(b.rango[0], Math.min(b.rango[1], x))), Y = g.y0; g.ctx.save(); g.ctx.fillStyle = col; g.ctx.beginPath(); g.ctx.moveTo(X, Y - 2); g.ctx.lineTo(X - 6, Y - 13); g.ctx.lineTo(X + 6, Y - 13); g.ctx.closePath(); g.ctx.fill(); g.ctx.restore(); };
      tri(b.ultimo[1], c3); tri(b.ultimo[0], c1);
    }
    // Derecha: curva ROC
    const h = new Grafico(curva, { prop: 0.78, min: 240, max: 380, x: [0, 1], y: [0, 1], m: { i: 44, d: 14, s: 16, b: 46 } });
    h.ejes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.25, 0.5, 0.75, 1], fx: v => num(v, 2), fy: v => num(v, 2), ex: 'TFP (falsas alarmas)', ey: 'TVP (sensibilidad)' });
    const ctx = h.ctx;
    ctx.save(); ctx.globalAlpha = 0.14; ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(h.X(0), h.Y(0));
    b.puntos.forEach(p => ctx.lineTo(h.X(p[0]), h.Y(p[1]))); ctx.lineTo(h.X(1), h.Y(0)); ctx.closePath(); ctx.fill(); ctx.restore();
    h.linea([[0, 0], [1, 1]], { color: css('--g-eje'), ancho: 1.5, guion: [6, 5] });
    h.textoPx('azar', h.X(0.62), h.Y(0.55), { color: css('--tinta-suave'), tam: 11 });
    h.linea(b.puntos, { color: c1, ancho: 3 });
    const c = casillas(b.datos.puntaje, b.datos.real, u), r = metricas(c);
    h.punto(r.tfp, r.sensibilidad, { r: 7, color: c2, borde: css('--papel-2') });
    h.textoPx('AUC = ' + num(b.auc, 3), h.X(0.96), h.Y(0.08), { al: 'right', peso: 700, tam: 12.5, color: css('--tinta'), fondo: true });
    leyenda.innerHTML = '<span style="--c:var(--g-serie1)">Positivos: ' + ent(b.pos.length) + ' ' + b.etqPos + '</span>' +
      '<span style="--c:var(--g-serie3)">Negativos: ' + ent(b.neg.length) + ' ' + b.etqNeg + '</span><span style="--c:var(--g-serie2)">Umbral y su punto en la curva</span>';
    lectura.innerHTML = 'Con umbral ' + num(u, b.paso < 0.01 ? 3 : 2) + ', el modelo marca a ' + ent(c.VP + c.FP) + ' de ' + ent(r.n) + '. ' +
      m('\\text{TVP} = \\tfrac{' + enteroT(c.VP) + '}{' + enteroT(c.VP + c.FN) + '} = ' + teX(r.sensibilidad, 3)) + ' y ' +
      m('\\text{TFP} = \\tfrac{' + enteroT(c.FP) + '}{' + enteroT(c.FP + c.VN) + '} = ' + teX(r.tfp, 3)) + '. ' +
      (b === BASES.desercion ? 'La curva se pega a la diagonal: ningún umbral separa a los desertores.' : 'Baja el umbral: el punto sube y se va a la derecha.');
    escribirSorteo();
  }
  function escribirSorteo() {
    const b = base;
    if (!b.pares) { sorteo.innerHTML = 'Aún no sorteas ningún par. Cada sorteo toma un ' + b.uno + ' y un ' + b.otro + ' al azar y mira a cuál le da más puntaje el modelo.'; return; }
    const ult = b.ultimo, res = ult[0] > ult[1] ? 'gana el ' + b.uno : ult[0] < ult[1] ? 'gana el ' + b.otro : 'empate (medio punto)';
    sorteo.innerHTML = 'Último par: ' + b.uno + ' con ' + num(ult[0], 3) + ' frente a ' + b.otro + ' con ' + num(ult[1], 3) + ': <b>' + res + '</b>. ' +
      'Llevas ' + m('\\tfrac{' + teX(b.gana, b.gana % 1 ? 1 : 0) + '}{' + enteroT(b.pares) + '} = ' + teX(b.gana / b.pares, 3)) + '. El AUC es ' + m(teX(b.auc, 3)) + ': con más pares, la proporción se acerca a ese número.';
  }
  function sortear(n) {
    const b = base;
    for (let i = 0; i < n; i++) {
      const sp = b.pos[Math.floor(azar() * b.pos.length)], sn = b.neg[Math.floor(azar() * b.neg.length)];
      b.gana += sp > sn ? 1 : sp === sn ? 0.5 : 0; b.pares++; b.ultimo = [sp, sn];
    }
    dibujar();
  }
  botonesGrupo('#demo-roc [data-base]', btn => {
    base = preparar(BASES[btn.dataset.base]);
    control.min = base.rango[0]; control.max = base.rango[1]; control.step = base.paso; control.value = base.inicio;
    dibujar();
  });
  porId('roc-par1').addEventListener('click', () => sortear(1));
  porId('roc-par500').addEventListener('click', () => sortear(500));
  porId('roc-reiniciar').addEventListener('click', () => { base.gana = 0; base.pares = 0; base.ultimo = null; dibujar(); });
  control.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 7: Laboratorio 7 · Arrastra la caja del modelo
   Insumo:    la caja verdadera [4, 3, 10, 9] en una cuadrícula de 18 × 12 cuadros (imagen inventada)
   Resultado: la caja del modelo que mueves, el área común, la unión y el IoU
   ============================================================ */
function labIou() {
  const lienzo = porId('iou-lienzo'); if (!lienzo || !D.iou) return;
  const lectura = porId('iou-lectura');
  const W = D.iou.ancho, H = D.iou.alto, V = D.iou.verdad;
  const CAJAS = { inicial: D.iou.inicial, medio: [7, 3, 13, 9], doble: [4, 3, 16, 9], igual: V.slice() };
  let B = CAJAS.inicial.slice(), modo = null, ancla = [0, 0], geo = null;
  lienzo.style.touchAction = 'none';
  const area = c => (c[2] - c[0]) * (c[3] - c[1]);
  function iou(a, b) {
    const an = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), al = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const comun = an * al; return { an, al, comun, union: area(a) + area(b) - comun };
  }
  function dibujar() {
    const w = Math.max(260, lienzo.clientWidth || 600), lado = Math.max(14, Math.min(40, Math.floor((w - 12) / W))), alto = H * lado + 12;
    const g = new Grafico(lienzo, { prop: alto / w, min: alto, max: alto, x: [0, 1], y: [0, 1], m: { i: 0, d: 0, s: 0, b: 0 } });
    const ctx = g.ctx, ox = Math.round((g.w - W * lado) / 2), oy = 6;
    geo = { ox, oy, lado };
    const px = x => ox + x * lado, py = y => oy + y * lado;
    // Fondo: terreno, un río y la zona del huaico (dibujo esquemático, inventado)
    ctx.fillStyle = css('--gris-tr') || css('--papel-2'); ctx.fillRect(px(0), py(0), W * lado, H * lado);
    ctx.save(); ctx.strokeStyle = 'rgba(60, 130, 200, 0.55)'; ctx.lineWidth = lado * 0.7; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(px(0), py(10.5)); ctx.bezierCurveTo(px(5), py(9.5), px(9), py(11.8), px(18), py(7.5)); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(150, 100, 55, 0.55)'; ctx.beginPath();
    ctx.moveTo(px(5.2), py(3.4)); ctx.bezierCurveTo(px(7.5), py(2.9), px(9.8), py(4.4), px(9.4), py(6.2));
    ctx.bezierCurveTo(px(9.9), py(8.2), px(8.4), py(9.0), px(6.6), py(8.6)); ctx.bezierCurveTo(px(4.2), py(8.8), px(4.0), py(6.4), px(4.6), py(5.2));
    ctx.closePath(); ctx.fill(); ctx.restore();
    // Cuadrícula
    ctx.save(); ctx.strokeStyle = css('--g-rejilla'); ctx.lineWidth = 1; ctx.globalAlpha = 0.9;
    for (let i = 0; i <= W; i++) { ctx.beginPath(); ctx.moveTo(px(i) + 0.5, py(0)); ctx.lineTo(px(i) + 0.5, py(H)); ctx.stroke(); }
    for (let j = 0; j <= H; j++) { ctx.beginPath(); ctx.moveTo(px(0), py(j) + 0.5); ctx.lineTo(px(W), py(j) + 0.5); ctx.stroke(); }
    ctx.restore();
    // Área común
    const r = iou(V, B);
    if (r.comun > 0) {
      ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = css('--g-serie1');
      ctx.fillRect(px(Math.max(V[0], B[0])), py(Math.max(V[1], B[1])), r.an * lado, r.al * lado); ctx.restore();
    }
    // Caja verdadera (punteada) y caja del modelo (con su asa)
    ctx.save(); ctx.strokeStyle = css('--g-serie3'); ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
    ctx.strokeRect(px(V[0]), py(V[1]), (V[2] - V[0]) * lado, (V[3] - V[1]) * lado); ctx.restore();
    ctx.save(); ctx.strokeStyle = css('--g-serie2'); ctx.lineWidth = 3; ctx.strokeRect(px(B[0]), py(B[1]), (B[2] - B[0]) * lado, (B[3] - B[1]) * lado);
    ctx.fillStyle = css('--g-serie2'); ctx.fillRect(px(B[2]) - 7, py(B[3]) - 7, 14, 14); ctx.restore();
    g.textoPx('verdad', px(V[0]) + 4, py(V[1]) - 0 + 9, { tam: 11, peso: 700, color: css('--g-serie3'), fondo: true });
    g.textoPx('modelo', px(B[0]) + 4, py(B[3]) - 9, { tam: 11, peso: 700, color: css('--g-serie2'), fondo: true });
    const valor = r.comun / r.union;
    lectura.innerHTML = 'Caja verdadera: ' + m('6 \\times 6 = 36') + ' cuadros. Caja del modelo: ' + m((B[2] - B[0]) + ' \\times ' + (B[3] - B[1]) + ' = ' + area(B)) + '. ' +
      'Área común: ' + m(r.an + ' \\times ' + r.al + ' = ' + r.comun) + '. Unión: ' + m('36 + ' + area(B) + ' - ' + r.comun + ' = ' + r.union) + '.<br>' +
      m('\\text{IoU} = \\tfrac{' + r.comun + '}{' + r.union + '} = ' + teX(valor, 3)) + '. ' +
      (valor >= 0.5 - 1e-9 ? 'Con la regla de 0,5, <b>cuenta como acierto</b>.' : 'Con la regla de 0,5, <b>cuenta como fallo</b>.');
  }
  // Arrastre: desde el asa cambia el tamaño; desde dentro de la caja la mueve. Todo se ajusta a cuadros enteros.
  arrastrar(lienzo, (x, y, tipo) => {
    if (!geo) return;
    const cx = (x - geo.ox) / geo.lado, cy = (y - geo.oy) / geo.lado;
    if (tipo === 'pointerdown') {
      const dAsa = Math.hypot(x - (geo.ox + B[2] * geo.lado), y - (geo.oy + B[3] * geo.lado));
      if (dAsa < 16) modo = 'tamano';
      else if (cx > B[0] && cx < B[2] && cy > B[1] && cy < B[3]) { modo = 'mover'; ancla = [cx - B[0], cy - B[1]]; }
      else modo = null;
      return;
    }
    if (modo === 'tamano') {
      B[2] = Math.max(B[0] + 1, Math.min(W, Math.round(cx))); B[3] = Math.max(B[1] + 1, Math.min(H, Math.round(cy)));
    } else if (modo === 'mover') {
      const an = B[2] - B[0], al = B[3] - B[1];
      const nx = Math.max(0, Math.min(W - an, Math.round(cx - ancla[0]))), ny = Math.max(0, Math.min(H - al, Math.round(cy - ancla[1])));
      B = [nx, ny, nx + an, ny + al];
    } else return;
    dibujar();
  });
  document.querySelectorAll('#demo-iou [data-caja]').forEach(b => b.addEventListener('click', () => { B = CAJAS[b.dataset.caja].slice(); dibujar(); }));
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 8: Figura · El mIoU de cuatro modelos (Feng y otros, 2024)
   Insumo:    las cuatro etiquetas de la diapositiva 17
   Resultado: las barras con el eje desde 0 o recortado, y cuánto exagera el recorte
   ============================================================ */
function labMiou() {
  const lienzo = porId('miou-lienzo'); if (!lienzo || !D.feng) return;
  const lectura = porId('miou-lectura');
  const nombres = ['ResNet34', 'ResNet18', 'TMS', 'TML'];
  let eje = 'cero';
  function dibujar() {
    const desde = eje === 'cero' ? 0 : 0.6, hasta = eje === 'cero' ? 0.7 : 0.65;
    const g = new Grafico(lienzo, { prop: 0.5, min: 230, max: 330, x: [0, 4], y: [desde, hasta], m: { i: 48, d: 12, s: 22, b: 34 } });
    g.ejes({ xt: [], yt: eje === 'cero' ? [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7] : [0.6, 0.61, 0.62, 0.63, 0.64, 0.65], fy: v => num(v, 2), rejillaX: false });
    nombres.forEach((n, i) => {
      const v = D.feng[n];
      g.rect(i + 0.2, desde, i + 0.8, v, i === 0 ? css('--g-serie1') : css('--g-serie3'), i === 0 ? 0.9 : 0.35);
      g.textoPx(num(v, 4), g.X(i + 0.5), g.Y(v) - 9, { al: 'center', tam: 11.5, peso: 700, color: css('--tinta') });
      g.textoPx(n, g.X(i + 0.5), g.y0 + 14, { al: 'center', tam: 11.5, peso: 600, color: css('--tinta-suave') });
    });
    const a = D.feng.ResNet34, b = D.feng.ResNet18;
    lectura.innerHTML = eje === 'cero'
      ? 'Desde 0, las barras se ven casi iguales, y lo son: ResNet34 supera a ResNet18 por ' + num(a - b, 4) + ' puntos de mIoU, un ' + num((a / b - 1) * 100, 1) + ' % más.'
      : 'Desde 0,60, la barra de ResNet34 mide ' + m('\\tfrac{' + teX(a, 4) + ' - 0{,}60}{' + teX(b, 4) + ' - 0{,}60} = ' + teX((a - 0.6) / (b - 0.6), 1)) + ' veces la de ResNet18, aunque su valor es solo un 5 % mayor. El recorte exagera la diferencia.';
  }
  botonesGrupo('#fig-miou [data-eje]', b => { eje = b.dataset.eje; dibujar(); });
  alRedibujar(dibujar);
}

ML.arrancar([labPerdida, labPacientes, labTrampa, labCosto, labF1, labRoc, labIou, labMiou]);
})();
