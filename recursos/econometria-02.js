/* ============================================================
   econometria-02.js: laboratorios de la lección de Econometría, clase 2
   (regresión lineal simple y múltiple).
   Usa las herramientas compartidas de recursos/comun.js (objeto ML)
   y los datos de la ENAHO 2023 de recursos/datos-econometria-02.js (DATOS_ECO2),
   que genera fuente/datos_econometria_02.py.
   ============================================================ */
(function () {
'use strict';
const D = window.DATOS_ECO2 || {};
const { css, num, m, teX, Grafico, alRedibujar } = ML;
const porId = id => document.getElementById(id);

// botonesGrupo(selector, alElegir): botones con aria-pressed → solo uno activo; llama alElegir(botón).
function botonesGrupo(selector, alElegir) {
  const bs = Array.from(document.querySelectorAll(selector));
  bs.forEach(b => b.addEventListener('click', () => { bs.forEach(x => x.setAttribute('aria-pressed', String(x === b))); alElegir(b); }));
  return bs;
}
// conSigno(12.3, 1) → '+12,3';  conSigno(-4, 0) → '−4'
const conSigno = (v, d) => (v > 0 ? '+' : '') + num(v, d);
// exacto(b) → cambio porcentual exacto de un coeficiente con ln(y): 100·(e^b − 1)
const exacto = b => 100 * (Math.exp(b) - 1);
// valorP(p) → 'p < 0,001' o 'p = 0,042'
const valorP = p => (p < 0.001 ? 'p < 0,001' : 'p = ' + num(p, 3));

const NIVELES = { 1: 'Sin nivel', 2: 'Inicial', 3: 'Primaria incompleta', 4: 'Primaria completa', 5: 'Secundaria incompleta',
  6: 'Secundaria completa', 7: 'Superior no universitaria incompleta', 8: 'Superior no universitaria completa',
  9: 'Universitaria incompleta', 10: 'Universitaria completa', 11: 'Maestría o doctorado', 12: 'Básica especial' };
const CORTO_NIVEL = { 1: 'Sin nivel', 2: 'Inicial', 3: 'Prim. inc.', 4: 'Prim. comp.', 5: 'Sec. inc.', 6: 'Sec. comp.', 7: 'Téc. inc.',
  8: 'Téc. comp.', 9: 'Univ. inc.', 10: 'Univ. comp.', 11: 'Posgrado', 12: 'Básica esp.' };
const CLAVE_NIVEL = { 1: 'sin_nivel', 2: 'inicial', 3: 'prim_inc', 4: 'prim_comp', 5: 'sec_inc', 6: 'sec_comp', 7: 'snu_inc',
  8: 'snu_comp', 9: 'su_inc', 10: 'su_comp', 11: 'posgrado', 12: 'bas_esp' };


/* ============================================================
   PROCESO 1: Laboratorio 1 · 600 trabajadores peruanos
   Insumo:    600 pares (horas al mes, ingreso mensual) y la recta de los 24 868
   Resultado: la nube en soles o en logaritmo, con la recta de la clase si se pide
   ============================================================ */
function labNube() {
  const lienzo = porId('nube-lienzo'); if (!lienzo || !D.nube) return;
  const lectura = porId('nube-lectura'), bRecta = porId('nube-recta');
  const R = D.recta, TOPE = 8000;
  // Desplazamiento fijo en x (±1,5 horas) para que los puntos con las mismas horas no se tapen (solo para dibujar).
  const azar = ML.azarConSemilla(7), mover = D.nube.map(() => (azar() - 0.5) * 3);
  const sobreTope = D.nube.filter(p => p[1] > TOPE).length;
  let escala = 'soles', recta = false;

  function dibujar() {
    const log = escala === 'log';
    const g = new Grafico(lienzo, { prop: 0.5, min: 280, max: 440, x: [0, 400], y: log ? [2, 11] : [0, TOPE], m: { i: 58, d: 14, s: 20, b: 46 } });
    g.ejes({ xt: [0, 80, 160, 240, 320, 400], yt: log ? [2, 4, 6, 8, 10] : [0, 2000, 4000, 6000, 8000],
      fy: v => log ? num(v, 0) : 'S/ ' + num(v, 0), ex: 'horas trabajadas al mes', ey: log ? 'ln(ingreso mensual)' : 'ingreso mensual' });
    const c1 = css('--g-serie1'), c2 = css('--g-serie2');
    D.nube.forEach((p, i) => {
      const x = p[0] + mover[i];
      if (log) g.punto(x, Math.log(p[1]), { r: 2.6, color: c1, alfa: 0.45 });
      else if (p[1] <= TOPE) g.punto(x, p[1], { r: 2.6, color: c1, alfa: 0.45 });
      else g.punto(x, TOPE, { r: 3, color: c2, hueco: true });
    });
    if (recta) {
      if (log) g.funcion(x => R.b0 + R.b1 * x, { color: css('--g-serie3'), ancho: 3 });
      else g.funcion(x => Math.exp(R.b0 + R.b1 * x), { color: css('--g-serie3'), ancho: 3 });
    }
    let texto = log
      ? 'En logaritmo, la nube se vuelve más simétrica: duplicar el ingreso sube siempre ' + m('\\ln 2 \\approx 0{,}69') + ', ganes S/ 500 o S/ 5 000.'
      : 'La mediana del ingreso es <b>S/ ' + num(D.resumen.medianaIngreso, 0) + '</b> al mes, y la de las horas, ' + num(D.resumen.medianaHoras, 0) +
        ' al mes (unas ' + num(D.resumen.medianaHoras / 4, 0) + ' a la semana). ' + sobreTope + ' de los 600 trabajadores ganan más de S/&nbsp;8&nbsp;000: aparecen como círculos huecos en el borde superior.';
    if (recta) texto += '<br>Recta de MCO con los ' + num(R.n, 0) + ' trabajadores: ' + m('\\widehat{\\ln(\\text{ingreso})} = ' + teX(R.b0, 3) + ' + ' + teX(R.b1, 5) + '\\times\\text{horas}') +
      (log ? '.' : '. En soles, esa recta se vuelve una curva: ' + m('e^{' + teX(R.b0, 3) + ' + ' + teX(R.b1, 5) + '\\,\\text{horas}}') + '.');
    lectura.innerHTML = texto;
  }
  botonesGrupo('#demo-nube [data-escala]', b => { escala = b.dataset.escala; dibujar(); });
  bRecta.addEventListener('click', () => { recta = !recta; bRecta.setAttribute('aria-pressed', String(recta)); dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 2: Laboratorio 2 · Traza la recta de 12 trabajadores
   Insumo:    12 trabajadores reales (horas, logaritmo del ingreso)
   Resultado: tu recta, sus residuos y sus cuadrados, comparados con la recta de MCO
   ============================================================ */
function labMCO() {
  const lienzo = porId('mco-lienzo'); if (!lienzo || !D.doce) return;
  const lectura = porId('mco-lectura');
  const ca = porId('mco-a'), cb = porId('mco-b'), oa = porId('mco-a-out'), ob = porId('mco-b-out');
  const bCuad = porId('mco-cuadrados'), bMejor = porId('mco-mejor');
  const P = D.doce.puntos, n = P.length, XA = 40, XB = 260;
  // La recta de MCO, calculada aquí con las mismas fórmulas de la caja «La fórmula».
  const xm = P.reduce((s, p) => s + p[0], 0) / n, ym = P.reduce((s, p) => s + p[1], 0) / n;
  const sxy = P.reduce((s, p) => s + (p[0] - xm) * (p[1] - ym), 0), sxx = P.reduce((s, p) => s + (p[0] - xm) * (p[0] - xm), 0);
  const B1 = sxy / sxx, B0 = ym - B1 * xm;
  const scrDe = (a, b) => P.reduce((s, p) => s + Math.pow(p[1] - a - b * p[0], 2), 0);
  const SCR_MCO = scrDe(B0, B1), SCT = scrDe(ym, 0);
  let cuadrados = false, mejor = false, g = null, mano = 'a';

  function dibujar() {
    const ya = Number(ca.value), yb = Number(cb.value);
    oa.textContent = num(ya, 2); ob.textContent = num(yb, 2);
    const b = (yb - ya) / (XB - XA), a = ya - b * XA;
    g = new Grafico(lienzo, { prop: 0.55, min: 300, max: 460, x: [20, 280], y: [5.2, 8], m: { i: 46, d: 14, s: 16, b: 46 } });
    g.ejes({ xt: [40, 80, 120, 160, 200, 240, 280], yt: [5.5, 6, 6.5, 7, 7.5, 8], fy: v => num(v, 1), ex: 'horas trabajadas al mes', ey: 'ln(ingreso mensual)' });
    const rojo = css('--g-serie4'), nar = css('--g-serie2'), pet = css('--g-serie1'), ctx = g.ctx;
    // Residuos (y, si se piden, sus cuadrados): el lado del cuadrado mide lo mismo que el residuo, en píxeles.
    P.forEach(p => {
      const yh = a + b * p[0], px = g.X(p[0]), py = g.Y(p[1]), ph = g.Y(yh), lado = Math.abs(py - ph);
      if (cuadrados && lado > 0.5) {
        const izq = px + lado > g.x1 ? px - lado : px;
        ctx.save(); ctx.fillStyle = rojo; ctx.globalAlpha = 0.13; ctx.fillRect(izq, Math.min(py, ph), lado, lado);
        ctx.globalAlpha = 0.55; ctx.strokeStyle = rojo; ctx.lineWidth = 1; ctx.strokeRect(izq, Math.min(py, ph), lado, lado); ctx.restore();
      }
      g.linea([[p[0], p[1]], [p[0], yh]], { color: rojo, ancho: 2 });
    });
    if (mejor) {
      g.funcion(x => B0 + B1 * x, { color: pet, ancho: 3 });
      g.punto(xm, ym, { r: 6, color: pet, hueco: true });
      g.textoPx('promedio', g.X(xm) + 9, g.Y(ym) - 12, { color: pet, tam: 11.5, peso: 700, fondo: true });
    }
    g.recortar(); g.linea([[20, a + b * 20], [280, a + b * 280]], { color: nar, ancho: 3 }); g.soltar();
    P.forEach(p => g.punto(p[0], p[1], { r: 5, color: css('--tinta'), borde: css('--papel-2') }));
    [[XA, ya], [XB, yb]].forEach(q => g.punto(q[0], q[1], { r: 9, color: nar, borde: css('--papel-2') }));

    const scr = scrDe(a, b), suma = P.reduce((s, p) => s + (p[1] - a - b * p[0]), 0);
    const exceso = scr / SCR_MCO - 1;
    lectura.innerHTML =
      'Tu recta: ' + m('\\hat y = ' + teX(a, 3) + (b < 0 ? ' - ' : ' + ') + teX(Math.abs(b), 5) + '\\,x') +
      ' · Suma de residuos: ' + m(teX(suma, 2)) + ' · <b>Suma de residuos al cuadrado: ' + m(teX(scr, 3)) + '</b><br>' +
      'La mejor recta posible deja ' + m(teX(SCR_MCO, 3)) + '. ' +
      (exceso < 0.005 ? '<b>Llegaste al mínimo:</b> ninguna otra recta deja menos.' : 'A tu recta le sobran ' + num(100 * exceso, 0) + ' % de cuadrados. ¿Puedes bajar más?') +
      (mejor ? '<br>Recta de MCO: ' + m('\\hat y = ' + teX(B0, 3) + ' + ' + teX(B1, 5) + '\\,x') + '; ' + m('R^2 = ' + teX(1 - SCR_MCO / SCT, 2)) +
        '. Pasa por el promedio: ' + num(xm, 0) + ' horas y ' + num(ym, 2) + ' de logaritmo, y sus residuos suman 0.' : '');
  }
  // Arrastrar: el clic elige el círculo más cercano (izquierdo o derecho); después lo mueve en vertical.
  ML.arrastrar(lienzo, (px, py, tipo) => {
    if (!g) return;
    if (tipo === 'pointerdown') mano = Math.abs(px - g.X(XA)) < Math.abs(px - g.X(XB)) ? 'a' : 'b';
    const v = Math.max(5.2, Math.min(8, g.invY(py)));
    (mano === 'a' ? ca : cb).value = v.toFixed(2); dibujar();
  });
  [ca, cb].forEach(c => c.addEventListener('input', dibujar));
  bCuad.addEventListener('click', () => { cuadrados = !cuadrados; bCuad.setAttribute('aria-pressed', String(cuadrados)); dibujar(); });
  porId('mco-media').addEventListener('click', () => { ca.value = ym.toFixed(2); cb.value = ym.toFixed(2); dibujar(); });
  bMejor.addEventListener('click', () => { mejor = !mejor; bMejor.textContent = mejor ? 'Ocultar la recta de mínimos cuadrados' : 'Mostrar la recta de mínimos cuadrados'; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 3: Laboratorio 3 · ¿Cuánto es un coeficiente en porcentaje?
   Insumo:    un coeficiente b (control o botones con los de la regresión 2)
   Resultado: la lectura rápida 100·b frente a la exacta 100·(e^b − 1)
   ============================================================ */
function labPct() {
  const lienzo = porId('pct-lienzo'); if (!lienzo || !D.lectura) return;
  const control = porId('pct-b'), salida = porId('pct-b-out'), lectura = porId('pct-lectura');
  const L = D.lectura;
  const COEF = { horas40: [40 * L.horas, '40 horas más al mes'], mujer: [L.mujer, 'Mujer (frente a hombre)'], rural: [L.rural, 'Rural (frente a urbano)'],
    sec_comp: [L.sec_comp, 'Secundaria completa (frente a sin nivel)'], su_comp: [L.su_comp, 'Universitaria completa (frente a sin nivel)'],
    posgrado: [L.posgrado, 'Maestría o doctorado (frente a sin nivel)'] };
  let nombre = '', exactoB = null;   // exactoB: el coeficiente exacto del botón (el control redondea a 0,01)
  function dibujar() {
    const b = exactoB !== null ? exactoB : Number(control.value); salida.textContent = num(b, 3);
    const g = new Grafico(lienzo, { prop: 0.48, min: 270, max: 420, x: [-1, 2.2], y: [-100, 820], m: { i: 52, d: 16, s: 16, b: 46 } });
    g.ejes({ xt: [-1, -0.5, 0, 0.5, 1, 1.5, 2], yt: [-100, 0, 200, 400, 600, 800], fx: v => num(v, 1), fy: v => num(v, 0) + ' %', ex: 'coeficiente b', ey: 'cambio en el ingreso' });
    const tinta = css('--g-serie3'), pet = css('--g-serie1'), nar = css('--g-serie2');
    g.funcion(x => 100 * x, { color: tinta, ancho: 2, guion: [6, 5] });
    g.funcion(x => exacto(x), { color: pet, ancho: 3 });
    g.linea([[b, -100], [b, Math.max(100 * b, exacto(b))]], { color: nar, ancho: 1.5, guion: [3, 4] });
    g.punto(b, 100 * b, { r: 6, color: tinta, borde: css('--papel-2') });
    g.punto(b, exacto(b), { r: 7, color: pet, borde: css('--papel-2') });
    const rap = 100 * b, exa = exacto(b), dif = exa - rap;
    lectura.innerHTML = (nombre ? '<b>' + nombre + '</b>: ' : '') + m('b = ' + teX(b, 3)) + '. Lectura rápida: <b>' + conSigno(rap, 1) + ' %</b>. Lectura exacta: <b>' + conSigno(exa, 1) + ' %</b>' +
      ' (el ingreso se multiplica por ' + m(teX(Math.exp(b), 3)) + '). ' +
      (Math.abs(dif) < 1 ? 'Las dos lecturas casi coinciden.' : 'La lectura rápida se equivoca en ' + num(Math.abs(dif), 1) + ' puntos porcentuales.');
  }
  control.addEventListener('input', () => { nombre = ''; exactoB = null; document.querySelectorAll('#demo-pct [data-coef]').forEach(x => x.setAttribute('aria-pressed', 'false')); dibujar(); });
  botonesGrupo('#demo-pct [data-coef]', bt => { const c = COEF[bt.dataset.coef]; control.value = c[0].toFixed(2); exactoB = c[0]; nombre = c[1]; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 4: Laboratorio 4 · Ajuste frente a precisión
   Insumo:    ruido y tamaño de muestra elegidos por ti (datos simulados con semilla)
   Resultado: R², pendiente estimada y su intervalo al 95 %
   ============================================================ */
function labR2() {
  const lienzo = porId('r2-lienzo'); if (!lienzo) return;
  const cr = porId('r2-ruido'), cn = porId('r2-n'), or = porId('r2-ruido-out'), on = porId('r2-n-out'), lectura = porId('r2-lectura');
  const MAX = 20000;
  let semilla = 2026, U = [], Z = [];
  // Se generan 20 000 pares una sola vez por muestra: así, mover los controles no cambia los datos de base.
  function generar() {
    const azar = ML.azarConSemilla(semilla);
    U = new Array(MAX); Z = new Array(MAX);
    for (let i = 0; i < MAX; i++) { U[i] = 10 * azar(); Z[i] = ML.normalAzar(azar); }
  }
  function dibujar() {
    const sigma = Number(cr.value), n = Math.round(Math.pow(10, Number(cn.value)));
    or.textContent = num(sigma, 1); on.textContent = num(n, 0);
    let sx = 0, sy = 0;
    const ys = new Array(n);
    for (let i = 0; i < n; i++) { ys[i] = 1 + 0.5 * U[i] + sigma * Z[i]; sx += U[i]; sy += ys[i]; }
    const xm = sx / n, ym = sy / n;
    let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { const dx = U[i] - xm, dy = ys[i] - ym; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const b1 = sxy / sxx, b0 = ym - b1 * xm, scr = syy - b1 * sxy, r2 = 1 - scr / syy;
    const ee = Math.sqrt(scr / (n - 2) / sxx), lo = b1 - 1.96 * ee, hi = b1 + 1.96 * ee;
    const g = new Grafico(lienzo, { prop: 0.5, min: 280, max: 420, x: [0, 10], y: [-22, 28], m: { i: 44, d: 14, s: 16, b: 40 } });
    g.ejes({ xt: [0, 2, 4, 6, 8, 10], yt: [-20, -10, 0, 10, 20], ex: 'x', ey: 'y' });
    const pet = css('--g-serie1');
    for (let i = 0; i < Math.min(n, 600); i++) g.punto(U[i], ys[i], { r: 2.3, color: css('--g-eje'), alfa: 0.55 });
    g.funcion(x => 1 + 0.5 * x, { color: css('--g-serie3'), ancho: 2, guion: [6, 5] });
    g.funcion(x => b0 + b1 * x, { color: pet, ancho: 3 });
    lectura.innerHTML = m('R^2 = ' + teX(r2, 3)) + ': la recta explica el ' + num(100 * r2, 1) + ' % de la variación de cada persona.<br>' +
      'Pendiente estimada: <b>' + num(b1, 3) + '</b> (la verdadera es 0,5). Intervalo al 95 %: <b>' + num(lo, 3) + ' a ' + num(hi, 3) + '</b>, de ancho ' + num(hi - lo, 3) + '. ' +
      (r2 < 0.15 && hi - lo < 0.1 ? '<b>Ajuste bajo, pendiente precisa.</b> Es el caso de la ENAHO.' :
       r2 > 0.5 && hi - lo > 0.3 ? 'Ajuste alto, pero con pocos datos la pendiente aún es incierta.' :
       'Sube el ruido para bajar el ' + m('R^2') + '; sube la muestra para estrechar el intervalo.');
  }
  [cr, cn].forEach(c => c.addEventListener('input', dibujar));
  porId('r2-otra').addEventListener('click', () => { semilla += 1; generar(); dibujar(); });
  generar();
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 5: Laboratorio 5 · Los residuos según las horas
   Insumo:    600 residuos de la recta simple y la dispersión por tramo de 20 horas (24 868 personas)
   Resultado: el abanico de la heterocedasticidad y tres intervalos para la pendiente
   ============================================================ */
function labAbanico() {
  const lienzo = porId('abanico-lienzo'), lienzoIC = porId('abanico-ic'); if (!lienzo || !D.diagnostico) return;
  const lectura = porId('abanico-lectura'), R = D.recta, Dg = D.diagnostico;
  const residuos = D.nube.map(p => [p[0], Math.log(p[1]) - (R.b0 + R.b1 * p[0])]);
  const TIPOS = {
    clasico: ['Clásico', 'supone que la dispersión es igual para todos y que los errores son independientes.', 'regress'],
    robusto: ['Robusto (White)', 'permite que la dispersión cambie con las horas.', 'regress …, robust'],
    conglomerado: ['Por conglomerado', 'permite que la dispersión cambie y, además, que se parezcan los errores de quienes viven en el mismo conglomerado (' + num(Dg.conglomerados, 0) + ' en la muestra).', 'regress …, vce(cluster conglome)']
  };
  let tipo = 'clasico';
  function dibujar() {
    const g = new Grafico(lienzo, { prop: 0.75, min: 260, max: 380, x: [0, 400], y: [-4.5, 4.5], m: { i: 40, d: 10, s: 18, b: 44 } });
    g.ejes({ xt: [0, 100, 200, 300, 400], yt: [-4, -2, 0, 2, 4], ex: 'horas al mes', ey: 'residuo' });
    const pet = css('--g-serie1'), ctx = g.ctx, banda = D.perfilHoras;
    // Franja: ± una desviación estándar del residuo en cada tramo de 20 horas.
    ctx.save(); ctx.beginPath();
    banda.forEach((t, i) => { const x = g.X(t[0]), y = g.Y(t[3]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    banda.slice().reverse().forEach(t => ctx.lineTo(g.X(t[0]), g.Y(-t[3])));
    ctx.closePath(); ctx.fillStyle = css('--g-relleno'); ctx.fill(); ctx.restore();
    g.linea(banda.map(t => [t[0], t[3]]), { color: pet, ancho: 2 });
    g.linea(banda.map(t => [t[0], -t[3]]), { color: pet, ancho: 2 });
    g.linea([[0, 0], [400, 0]], { color: css('--g-serie3'), ancho: 1 });
    residuos.forEach(r => g.punto(r[0], r[1], { r: 2.2, color: css('--g-eje'), alfa: 0.6 }));

    // Intervalos al 95 % de la pendiente con los tres errores estándar.
    const gi = new Grafico(lienzoIC, { prop: 0.75, min: 260, max: 380, x: [0.0040, 0.0047], y: [0, 4], m: { i: 16, d: 16, s: 18, b: 44 } });
    gi.ejes({ xt: [0.0041, 0.0043, 0.0045], yt: [], fx: v => num(v, 4), ex: 'pendiente de las horas', rejillaY: false });
    gi.linea([[R.b1, 0.2], [R.b1, 3.8]], { color: css('--g-serie3'), ancho: 1, guion: [4, 4] });
    ['clasico', 'robusto', 'conglomerado'].forEach((k, i) => {
      const y = 3 - i, ee = Dg.ee[k], activo = k === tipo, color = activo ? css('--g-serie2') : css('--g-eje');
      gi.linea([[R.b1 - 1.96 * ee, y], [R.b1 + 1.96 * ee, y]], { color: color, ancho: activo ? 6 : 4 });
      gi.punto(R.b1, y, { r: 5, color: css('--tinta'), borde: css('--papel-2') });
      gi.textoPx(TIPOS[k][0], gi.X(0.00404), gi.Y(y) - 16, { color: activo ? css('--tinta') : css('--tinta-suave'), tam: 11.5, peso: activo ? 700 : 500 });
    });
    const ee = Dg.ee[tipo], t = TIPOS[tipo];
    lectura.innerHTML = '<b>Error estándar ' + t[0].toLowerCase() + ': ' + num(ee, 7) + '</b>' +
      (tipo === 'clasico' ? '' : ', ' + num(100 * (ee / Dg.ee.clasico - 1), 0) + ' % más que el clásico') + '. Este cálculo ' + t[1] +
      ' Intervalo al 95 %: ' + num(R.b1 - 1.96 * ee, 5) + ' a ' + num(R.b1 + 1.96 * ee, 5) + '. En Stata: <code>' + t[2] + '</code>.<br>' +
      'Prueba de White: ' + m('\\text{LM} = n\\,R^2_{\\text{aux}} = ' + teX(Dg.white.lm, 1)) + ' con ' + Dg.white.q + ' grados de libertad, ' + valorP(Dg.white.p) + ': se rechaza la homocedasticidad. ' +
      'La dispersión del residuo va de ' + num(D.perfilHoras[0][3], 2) + ' (0 a 19 horas) a ' + num(Math.min.apply(null, D.perfilHoras.map(r => r[3])), 2) + ' en el tramo más parejo.';
  }
  botonesGrupo('#demo-abanico [data-ee]', b => { tipo = b.dataset.ee; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 6: Laboratorio 6 · El mismo modelo, cinco órdenes de filas
   Insumo:    500 pares de residuos (fila anterior, fila actual) para cada orden
   Resultado: la nube de pares, el Durbin–Watson y la correlación entre vecinos
   ============================================================ */
function labOrden() {
  const lienzo = porId('orden-lienzo'); if (!lienzo || !D.diagnostico) return;
  const lectura = porId('orden-lectura'), Dg = D.diagnostico, O = Dg.ordenes;
  const EXPLICA = {
    archivo: 'El archivo viene ordenado por conglomerado, vivienda y hogar. El ' + num(100 * Dg.paresMismoHogar, 0) + ' % de los pares vecinos son del mismo hogar (correlación ' + num(Dg.corrMismo, 2) +
      '); los demás suelen ser vecinos del mismo conglomerado (' + num(Dg.corrOtro, 2) + '). Esto sí es real: la ENAHO agrupa a las personas.',
    barajado: 'Barajadas al azar, las filas vecinas no tienen nada en común: ' + m('d \\approx 2') + '. Es el valor «sin autocorrelación», pero el modelo es el mismo.',
    hogar: 'Ordenar por hogar junta a todos los miembros de cada hogar. Comparten barrio, contactos y precios: sus residuos se parecen.',
    horas: 'Ordenadas por horas, quedan juntas las personas con las mismas horas. La recta no sigue bien a quienes trabajan pocas horas (laboratorio 10), y sus residuos se parecen entre sí.',
    ingreso: 'Ordenadas por ingreso, cada fila queda junto a alguien con un ingreso casi igual. Los residuos vecinos casi coinciden. El modelo no cambió: solo cambió el orden.'
  };
  const NOMBRE = { archivo: 'Como viene el archivo', barajado: 'Barajado al azar', hogar: 'Por hogar', horas: 'Por horas', ingreso: 'Por ingreso' };
  let orden = 'archivo';
  function dibujar() {
    const o = O[orden];
    const g = new Grafico(lienzo, { prop: 0.55, min: 300, max: 440, x: [-4, 4], y: [-4, 4], m: { i: 46, d: 14, s: 18, b: 46 } });
    g.ejes({ xt: [-4, -2, 0, 2, 4], yt: [-4, -2, 0, 2, 4], ex: 'residuo de la fila anterior', ey: 'residuo de la fila' });
    o.pares.forEach(p => g.punto(p[0], p[1], { r: 2.4, color: css('--g-serie1'), alfa: 0.45 }));
    g.funcion(x => o.rho * x, { color: css('--g-serie2'), ancho: 3 });
    lectura.innerHTML = '<b>' + NOMBRE[orden] + '.</b> Durbin–Watson: ' + m('d = ' + teX(o.dw, 3)) + '. Correlación entre residuos vecinos: ' + m('\\hat\\rho = ' + teX(o.rho, 3)) +
      ' (la línea naranja), y ' + m('2(1 - \\hat\\rho) = ' + teX(2 * (1 - o.rho), 2)) + '.<br>' + EXPLICA[orden];
  }
  botonesGrupo('#demo-orden [data-orden]', b => { orden = b.dataset.orden; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 7: Laboratorio 7 · Arma tu modelo
   Insumo:    512 modelos (todas las combinaciones de 9 bloques), calculados con los 24 868 trabajadores
   Resultado: coeficientes, pruebas F por bloque, R², R² ajustado, AIC, BIC y la tabla de ganadores
   ============================================================ */
function labModelo() {
  const caja = porId('modelo-bloques'); if (!caja || !D.modelos) return;
  const cifras = porId('modelo-cifras'), cuerpo = document.querySelector('#modelo-tabla tbody');
  const lectura = porId('modelo-lectura'), ganadores = document.querySelector('#modelo-ganadores tbody');
  const B = D.bloques, M = D.modelos;
  const ETIQ = { horas: 'Horas', horas2: 'Horas²', mujer: 'Mujer', rural: 'Rural', mujer_rural: 'Mujer × rural', edad: 'Edad', edad2: 'Edad²', educ: 'Educación (11)', ruido: 'Ruido' };
  const FILA = { _cons: 'Intercepto', horas: 'Horas al mes', horas2: 'Horas²', mujer: 'Mujer', rural: 'Rural', mujer_rural: 'Mujer × rural', edad: 'Edad', edad2: 'Edad²',
    sec_comp: 'Secundaria completa', su_comp: 'Universitaria completa', posgrado: 'Maestría o doctorado', ruido: 'Ruido' };
  const decimales = v => Math.abs(v) < 0.0001 ? 7 : Math.abs(v) < 0.01 ? 5 : 4;
  const ORDEN = ['_cons', 'horas', 'horas2', 'mujer', 'rural', 'mujer_rural', 'edad', 'edad2', 'sec_comp', 'su_comp', 'posgrado', 'ruido'];
  const casillas = B.map((b, j) => {
    const et = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.dataset.j = j; et.append(c, ' ' + ETIQ[b]); caja.appendChild(et); return c;
  });
  const mascara = () => casillas.reduce((s, c, j) => s + (c.checked ? 1 << j : 0), 0);
  const ponerMascara = k => casillas.forEach((c, j) => { c.checked = Boolean(k >> j & 1); });
  const nombreModelo = k => k === 0 ? 'Solo el intercepto' : B.filter((_, j) => k >> j & 1).map(b => ETIQ[b]).join(' + ');
  // Ganadores de cada criterio entre los 512 modelos, y puesto de cualquier modelo.
  const claves = Object.keys(M).map(Number);
  const CRIT = [['r2', 1, 'R²'], ['r2a', 1, 'R² ajustado'], ['aic', -1, 'AIC'], ['bic', -1, 'BIC']];
  const mejorDe = (c, s) => claves.reduce((a, k) => (s * M[k][c] > s * M[a][c] ? k : a), claves[0]);
  const puesto = (k, c, s) => 1 + claves.filter(x => s * M[x][c] > s * M[k][c]).length;
  let anterior = null;

  function lecturaFila(cl, b, mo) {
    const tiene = x => x in mo.c;
    if (cl === '_cons') return 'Predicción del logaritmo cuando todas las variables valen 0';
    if (cl === 'horas') return tiene('horas2') ? 'Con horas², el efecto cambia según las horas (laboratorio 10)' : conSigno(100 * b, 2) + ' % por hora más al mes';
    if (cl === 'edad') return tiene('edad2') ? 'Con edad², el máximo está a los ' + num(-b / (2 * mo.c.edad2[0]), 1) + ' años' : conSigno(100 * b, 2) + ' % por año más';
    if (cl === 'horas2' || cl === 'edad2') return b < 0 ? 'Curvatura: el efecto se reduce al subir la variable' : 'Curvatura: el efecto crece al subir la variable';
    if (cl === 'mujer') return conSigno(exacto(b), 1) + ' % frente a los hombres' + (tiene('mujer_rural') ? ', en la ciudad' : '');
    if (cl === 'rural') return conSigno(exacto(b), 1) + ' % frente a lo urbano' + (tiene('mujer_rural') ? ', entre los hombres' : '');
    if (cl === 'mujer_rural') return tiene('mujer') ? 'Brecha de las mujeres en el campo: ' + conSigno(exacto(mo.c.mujer[0] + b), 1) + ' %' : 'Diferencia extra de las mujeres rurales';
    if (cl === 'ruido') return 'Números al azar: no debería importar';
    return conSigno(exacto(b), 1) + ' % frente a «sin nivel»';
  }
  function delta(v, ant, d, menorEsMejor) {
    if (ant === null || ant === undefined || v === null) return '';
    const dv = v - ant; if (Math.abs(dv) < Math.pow(10, -d) / 2) return '<small>sin cambio</small>';
    const mejora = menorEsMejor ? dv < 0 : dv > 0;
    return '<small style="color:var(' + (mejora ? '--bien' : '--mal') + ')">' + (dv > 0 ? '▲ ' : '▼ ') + num(Math.abs(dv), d) + '</small>';
  }
  function dibujar() {
    const k = mascara(), mo = M[k], a = anterior === null ? null : M[anterior];
    const celda = (t, v, d, menor, campo) => '<div><small>' + t + '</small><strong>' + (v === null ? '—' : num(v, d)) + '</strong> ' + (a ? delta(v, a[campo], d, menor) : '') + '</div>';
    cifras.innerHTML = '<div><small>Variables</small><strong>' + mo.k + '</strong></div>' +
      celda('R²', mo.r2, 5, false, 'r2') + celda('R² ajustado', mo.r2a, 5, false, 'r2a') +
      celda('AIC', mo.aic, 1, true, 'aic') + celda('BIC', mo.bic, 1, true, 'bic') + celda('F global', mo.F, 1, false, 'F');
    cuerpo.innerHTML = ORDEN.filter(cl => cl in mo.c).map(cl => {
      const v = mo.c[cl], t = v[0] / v[1], debil = Math.abs(t) < 2 && cl !== '_cons';
      return '<tr><td>' + FILA[cl] + '</td><td class="num">' + num(v[0], decimales(v[0])) + '</td><td class="num">' + num(v[1], decimales(v[1])) +
        '</td><td class="num"' + (debil ? ' style="color:var(--mal)"' : '') + '>' + num(t, 2) + '</td><td>' + lecturaFila(cl, v[0], mo) + '</td></tr>';
    }).join('');
    const fb = Object.keys(mo.fb).map(b => ETIQ[b] + ': F = ' + num(mo.fb[b][0], mo.fb[b][0] < 10 ? 2 : 0) + ' (' + valorP(mo.fb[b][1]) + (mo.fb[b][2] > 1 ? ', ' + mo.fb[b][2] + ' restricciones' : '') + ')');
    lectura.innerHTML = '<b>' + nombreModelo(k) + '.</b> ' + (fb.length ? 'Prueba F de cada bloque (¿aporta algo, con lo demás constante?): ' + fb.join(' · ') + '.' : 'Sin variables, la predicción es el promedio para todos: ' + m('R^2 = 0') + '.') +
      (k >> 7 & 1 ? ' La tabla muestra 3 de las 11 variables de educación.' : '') +
      (a ? '<br>Las flechas comparan con el modelo anterior: verde si mejora, rojo si empeora (en AIC y BIC, menos es mejor).' : '');
    ganadores.innerHTML = CRIT.map(cr => {
      const g = mejorDe(cr[0], cr[1]), d = cr[0] === 'aic' || cr[0] === 'bic' ? 1 : 5;
      return '<tr' + (g === k ? ' class="gana"' : '') + '><td>' + cr[2] + '</td><td>' + nombreModelo(g) + '</td><td class="num">' + num(M[g][cr[0]], d) +
        '</td><td class="num">' + num(mo[cr[0]], d) + '</td><td class="num">' + puesto(k, cr[0], cr[1]) + ' de 512</td></tr>';
    }).join('');
    anterior = k;
  }
  casillas.forEach(c => c.addEventListener('change', dibujar));
  document.querySelectorAll('#demo-modelo [data-preset]').forEach(b => b.addEventListener('click', () => { ponerMascara(Number(b.dataset.preset)); dibujar(); }));
  ponerMascara(45);
  dibujar();
}


/* ============================================================
   PROCESO 8: Laboratorio 8 · El nivel educativo como número o como categorías
   Insumo:    promedio del logaritmo del ingreso en cada uno de los 12 códigos de p301a
   Resultado: la recta del código frente a las 12 predicciones de las variables 0/1
   ============================================================ */
function labCodigo() {
  const lienzo = porId('codigo-lienzo'); if (!lienzo || !D.codigo) return;
  const lectura = porId('codigo-lectura'), C = D.codigo;
  let vista = 'numero';
  const maxN = Math.max.apply(null, C.medias.map(x => x[2]));
  const CORTO = { 1: 'Sin nivel', 6: 'Sec. completa', 10: 'Univ. completa', 11: 'Posgrado', 12: 'Básica especial' };
  function dibujar() {
    const g = new Grafico(lienzo, { prop: 0.5, min: 290, max: 430, x: [0.4, 12.6], y: [5.5, 8.6], m: { i: 46, d: 14, s: 18, b: 46 } });
    g.ejes({ xt: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], yt: [6, 7, 8], fy: v => num(v, 0), ex: 'código de p301a (nivel educativo)', ey: 'ln(ingreso mensual)', rejillaX: false });
    const pet = css('--g-serie1'), nar = css('--g-serie2');
    if (vista === 'numero') {
      g.funcion(x => C.b0 + C.b1 * x, { color: nar, ancho: 3, desde: 0.6, hasta: 12.4 });
      C.medias.forEach(x => { const p = C.b0 + C.b1 * x[0]; g.linea([[x[0], x[1]], [x[0], p]], { color: css('--g-serie4'), ancho: 1.5, alfa: 0.7 }); });
    } else {
      C.medias.forEach(x => g.linea([[x[0] - 0.32, x[1]], [x[0] + 0.32, x[1]]], { color: pet, ancho: 4 }));
    }
    C.medias.forEach(x => g.punto(x[0], x[1], { r: 3 + 10 * Math.sqrt(x[2] / maxN), color: css('--g-eje'), alfa: 0.75, borde: css('--papel-2') }));
    C.medias.forEach(x => { if (CORTO[x[0]]) g.textoPx(CORTO[x[0]], g.X(x[0]), g.Y(x[1]) + (x[0] === 12 ? 22 : -20), { al: 'center', tam: 11, color: css('--tinta-suave'), fondo: true }); });
    const p12 = C.b0 + 12 * C.b1, real12 = C.medias.find(x => x[0] === 12);
    lectura.innerHTML = vista === 'numero'
      ? 'Recta del código: ' + m('\\widehat{\\ln(\\text{ingreso})} = ' + teX(C.b0, 3) + ' + ' + teX(C.b1, 3) + '\\times\\text{código}') + ', con ' + m('R^2 = ' + teX(C.r2, 3)) +
        '. Supone que cada paso de código vale lo mismo. Para «básica especial» (12) predice ' + num(p12, 2) + ', el valor más alto, pero su promedio real es ' + num(real12[1], 2) + ' (' + real12[2] + ' personas).'
      : 'Con 11 variables 0/1 y la constante, cada nivel recibe <b>su propio promedio</b>: ' + m('R^2 = ' + teX(C.r2Dummies, 3)) + '. «Sin nivel» es la base (' +
        num(C.medias[0][1], 2) + '); el coeficiente de cada nivel es su distancia a ese valor. Por ejemplo, universitaria completa: ' + num(C.medias[9][1] - C.medias[0][1], 2) + '.';
  }
  botonesGrupo('#demo-codigo [data-vista]', b => { vista = b.dataset.vista; dibujar(); });
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 9: Laboratorio 9 · Cambia la categoría base
   Insumo:    la regresión 2 estimada con cada una de las 12 bases posibles
   Resultado: el VIF de cada nivel, sus coeficientes frente a la base y la predicción (que no cambia)
   ============================================================ */
function labBase() {
  const lienzo = porId('base-lienzo'), elegir = porId('base-elegir'); if (!lienzo || !D.bases) return;
  const lectura = porId('base-lectura'), cuerpo = document.querySelector('#base-tabla tbody');
  const N = D.conteos;
  for (let k = 1; k <= 12; k++) {
    const op = document.createElement('option'); op.value = k; op.textContent = NIVELES[k] + ' (' + num(N[CLAVE_NIVEL[k]], 0) + ')'; elegir.appendChild(op);
  }
  function dibujar() {
    const kb = Number(elegir.value), Bk = D.bases[kb];
    const otros = []; for (let k = 1; k <= 12; k++) if (k !== kb) otros.push(k);
    const angosto = (lienzo.clientWidth || 600) < 560;
    const g = new Grafico(lienzo, { prop: 0.42, min: 300, max: 340, x: [0, 3.1], y: [0, otros.length + 0.4], m: { i: angosto ? 84 : 190, d: 34, s: 10, b: 40 } });
    g.ejes({ xt: [0, 1, 2, 3], yt: [], fx: v => num(Math.pow(10, v), 0), ex: 'VIF (escala logarítmica)', rejillaY: false });
    g.linea([[1, 0], [1, otros.length + 0.2]], { color: css('--g-serie4'), ancho: 2, guion: [5, 4] });
    g.textoPx('VIF = 10', g.X(1) + 6, g.y1 + 8, { color: css('--g-serie4'), tam: 11, peso: 700 });
    otros.forEach((k, i) => {
      const y = otros.length - i - 0.5, v = Bk.vif[CLAVE_NIVEL[k]], alto = v > 10;
      g.rect(0, y - 0.32, Math.log10(Math.max(v, 1)), y + 0.32, alto ? css('--g-serie4') : css('--g-serie1'), 0.85);
      g.textoPx(angosto ? CORTO_NIVEL[k] : NIVELES[k], g.x0 - 8, g.Y(y), { al: 'right', tam: 11, color: css('--tinta') });
      g.textoPx(num(v, v < 10 ? 2 : 1), g.X(Math.log10(Math.max(v, 1))) + 5, g.Y(y), { tam: 11, color: css('--tinta-suave') });
    });
    const vmax = Math.max.apply(null, otros.map(k => Bk.vif[CLAVE_NIVEL[k]]));
    cuerpo.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(k => {
      const cl = CLAVE_NIVEL[k];
      if (k === kb) return '<tr class="destacada"><td>' + NIVELES[k] + ' (base)</td><td class="num">' + num(N[cl], 0) + '</td><td class="num">0</td><td class="num">—</td><td class="num">—</td></tr>';
      const c = Bk.c[cl], v = Bk.vif[cl];
      return '<tr><td>' + NIVELES[k] + '</td><td class="num">' + num(N[cl], 0) + '</td><td class="num">' + num(c[0], 3) + '</td><td class="num">' + num(c[1], 3) +
        '</td><td class="num"' + (v > 10 ? ' style="color:var(--mal);font-weight:700"' : '') + '>' + num(v, v < 10 ? 2 : 1) + '</td></tr>';
    }).join('');
    const nb = N[CLAVE_NIVEL[kb]];
    lectura.innerHTML = 'Base: <b>' + NIVELES[kb] + '</b> (' + num(nb, 0) + ' personas, ' + num(100 * nb / D.resumen.n, 1) + ' % de la muestra). Constante: ' + num(Bk.cons, 3) + '. VIF máximo de la educación: <b>' + num(vmax, vmax < 10 ? 2 : 1) + '</b>.<br>' +
      'Predicción para la mujer de ejemplo: ' + m('\\widehat{\\ln(\\text{ingreso})} = ' + teX(Bk.pred, 4)) + ', unos S/ ' + num(Math.exp(Bk.pred), 0) + ' al mes. ' +
      (nb < 300 ? 'Con una base tan pequeña, las demás variables 0/1 casi suman 1, y el VIF se dispara. Las predicciones no cambian.' : 'Con una base grande, los VIF quedan cerca de 1. Las predicciones son las mismas.');
  }
  elegir.addEventListener('change', dibujar);
  alRedibujar(dibujar);
}


/* ============================================================
   PROCESO 10: Laboratorio 10 · ¿Recta o curva?
   Insumo:    promedios por edad y por tramo de horas, y los modelos con y sin término al cuadrado
   Resultado: los dos perfiles con la recta y la curva, y la edad del máximo
   ============================================================ */
function labCurvas() {
  const lienzoE = porId('curvas-edad'), lienzoH = porId('curvas-horas'); if (!lienzoE || !D.perfilEdad) return;
  const lectura = porId('curvas-lectura'), M = D.modelos;
  // Máscaras de los modelos simples: bit 0 horas, 1 horas², 5 edad, 6 edad².
  const E1 = M[32].c, E2 = M[96].c, H1 = M[1].c, H2 = M[3].c;
  let ver = 'ambas';
  function panel(lienzo, datos, rx, ry, xt, ex, recta, curva) {
    const g = new Grafico(lienzo, { prop: 0.72, min: 250, max: 360, x: rx, y: ry, m: { i: 40, d: 12, s: 18, b: 44 } });
    g.ejes({ xt: xt, yt: [5, 5.5, 6, 6.5, 7, 7.5], fy: v => num(v, 1), ex: ex, ey: 'ln(ingreso)' });
    const maxN = Math.max.apply(null, datos.map(x => x[2]));
    datos.forEach(x => g.punto(x[0], x[1], { r: 2 + 6 * Math.sqrt(x[2] / maxN), color: css('--g-eje'), alfa: 0.7 }));
    if (ver !== 'curva') g.funcion(recta, { color: css('--g-serie3'), ancho: 2.5 });
    if (ver !== 'recta') g.funcion(curva, { color: css('--g-serie1'), ancho: 3 });
  }
  function dibujar() {
    panel(lienzoE, D.perfilEdad, [14, 76], [4.9, 7.7], [20, 30, 40, 50, 60, 70], 'edad', x => E1._cons[0] + E1.edad[0] * x, x => E2._cons[0] + E2.edad[0] * x + E2.edad2[0] * x * x);
    panel(lienzoH, D.perfilHoras, [0, 400], [4.9, 7.7], [0, 100, 200, 300, 400], 'horas al mes', x => H1._cons[0] + H1.horas[0] * x, x => H2._cons[0] + H2.horas[0] * x + H2.horas2[0] * x * x);
    const picoE = -E2.edad[0] / (2 * E2.edad2[0]), picoH = -H2.horas[0] / (2 * H2.horas2[0]);
    lectura.innerHTML = '<b>Edad:</b> la recta tiene ' + m('R^2 = ' + teX(M[32].r2, 3)) + '; la curva, ' + m('R^2 = ' + teX(M[96].r2, 3)) + '. La curva llega a su máximo a los <b>' + num(picoE, 1) + ' años</b> ' +
      '(con las demás variables de la clase, a los 48,6). <b>Horas:</b> recta, ' + m('R^2 = ' + teX(M[1].r2, 3)) + '; curva, ' + m('R^2 = ' + teX(M[3].r2, 3)) +
      ', con máximo en ' + num(picoH, 0) + ' horas al mes (unas ' + num(picoH / 4, 0) + ' a la semana). Fíjate en el primer tramo de horas (0 a 19): ' + num(D.perfilHoras[0][2], 0) +
      ' personas con un ingreso alto para sus pocas horas. Ninguna de las dos líneas las sigue: el modelo no sabe por qué no trabajaron esa semana.';
  }
  botonesGrupo('#demo-curvas [data-curva]', b => { ver = b.dataset.curva; dibujar(); });
  alRedibujar(dibujar);
}

ML.arrancar([labNube, labMCO, labPct, labR2, labAbanico, labOrden, labModelo, labCodigo, labBase, labCurvas]);
})();
