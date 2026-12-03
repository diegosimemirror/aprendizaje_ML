/* ============================================================
   leccion-04.js: laboratorios de la lección 4 (práctica dirigida 2).
   Usa las herramientas de comun.js (objeto ML) y los datos de
   datos-leccion-04.js (objeto DATOS_L4), que calcula
   fuente/datos_leccion_04.py con los mismos cuadernos y semillas.
   ============================================================ */
(function () {
'use strict';
const { css, num, rango, marcas, m, teX, Grafico, alRedibujar, arrastrar, marcarResuelto, azarConSemilla } = ML;
const D = window.DATOS_L4 || {};

// mediana([3, 1, 2]) → 2
function mediana(a) { const s = a.slice().sort((x, y) => x - y), k = s.length; return k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2; }
// alfaTexto(0.011852) → '0,01185'; alfaTexto(22209.4) → '22 209'. Cuatro cifras significativas, con coma decimal.
function alfaTexto(v) { return v >= 10000 ? num(v, 0) : String(Number(v.toPrecision(4))).replace('.', ','); }
// alfaTeX: lo mismo, para escribir dentro de una fórmula
function alfaTeX(v) { return alfaTexto(v).replace(',', '{,}').replace(/ /g, '\\,'); }

/* ============================================================
   PROCESO 1: Laboratorio 1 · La simulación del cuaderno 1
   Insumo:    la muestra de ejemplo (25 puntos), los ajustes por df y los errores de 150 simulaciones
   Resultado: el spline elegido, las curvas de error (o sus piezas) y la lectura con los números del cuaderno
   ============================================================ */
function labSimulacion() {
  const lienzoA = document.getElementById('sim-ajuste'); if (!lienzoA || !D.c1) return;
  const lienzoE = document.getElementById('sim-error'), lectura = document.getElementById('sim-lectura'), leyenda = document.getElementById('sim-leyenda');
  const cd = document.getElementById('sim-df'), od = document.getElementById('sim-df-out');
  const botones = Array.from(document.querySelectorAll('#demo-sim [data-vista]'));
  const C = D.c1, DFS = C.df, IRR = C.ruido * C.ruido, TOPE = 1.25;
  const optimo = DFS[C.media_pru.indexOf(Math.min.apply(null, C.media_pru))];
  let vista = 'errores';
  function dibujar() {
    const df = Number(cd.value), k = DFS.indexOf(df);
    od.textContent = df;
    // Izquierda: la muestra de ejemplo, la onda verdadera y el spline con ese df
    const ga = new Grafico(lienzoA, { prop: 0.8, min: 250, max: 400, x: [0, 1], y: [-3, 3], m: { i: 40, d: 12, s: 14, b: 46 } });
    ga.ejes({ xt: rango(0, 1, 0.2), yt: rango(-3, 3, 1), fx: v => num(v, 1), ex: 'x', ey: 'y' });
    ga.funcion(x => Math.sin(2 * Math.PI * x), { color: css('--tinta'), ancho: 1.6, guion: [5, 4] });
    ga.recortar(); ga.linea(C.grilla.map((x, i) => [x, C.ej_pred[df][i]]), { color: css('--g-serie4'), ancho: 2.6 }); ga.soltar();
    C.ej_x.forEach((x, i) => ga.punto(x, C.ej_y[i], { r: 4, color: css('--g-serie1'), borde: css('--papel-2') }));
    // Derecha: errores de las 150 simulaciones, o sus tres piezas
    const ge = new Grafico(lienzoE, { prop: 0.8, min: 250, max: 400, x: [0, 25], y: [0, TOPE], m: { i: 44, d: 12, s: 14, b: 46 } });
    ge.ejes({ xt: rango(0, 25, 5), yt: rango(0, TOPE, 0.25), fy: v => num(v, 2), ex: 'complejidad (df)', ey: vista === 'errores' ? 'MSE' : 'error de prueba y sus piezas' });
    ge.rect(df - 0.5, 0, df + 0.5, TOPE, css('--g-relleno'));
    ge.linea([[0, IRR], [25, IRR]], { color: css('--g-eje'), ancho: 1.4, guion: [3, 4] });
    ge.recortar();
    if (vista === 'errores') {
      C.sim_ent.forEach(f => ge.linea(f.map((v, j) => [DFS[j], v]), { color: css('--g-serie1'), ancho: 0.8, alfa: 0.13 }));
      C.sim_pru.forEach(f => ge.linea(f.map((v, j) => [DFS[j], v]), { color: css('--g-serie4'), ancho: 0.8, alfa: 0.13 }));
      ge.linea(C.media_ent.map((v, j) => [DFS[j], v]), { color: css('--g-serie1'), ancho: 3 });
      ge.linea(C.media_pru.map((v, j) => [DFS[j], v]), { color: css('--g-serie4'), ancho: 3 });
      leyenda.innerHTML = '<span style="--c:var(--g-serie1)">Error de entrenamiento</span><span style="--c:var(--g-serie4)">Error de prueba</span><span style="--c:var(--g-eje)">Error irreducible: 0,4225</span><span style="--c:var(--tinta)">Onda verdadera</span>';
    } else {
      const suma = C.sesgo2.map((v, j) => v + C.varianza[j] + IRR);
      ge.linea(C.sesgo2.map((v, j) => [DFS[j], v]), { color: css('--g-serie1'), ancho: 2.6 });
      ge.linea(C.varianza.map((v, j) => [DFS[j], v]), { color: css('--g-serie2'), ancho: 2.6 });
      ge.linea(suma.map((v, j) => [DFS[j], v]), { color: css('--tinta'), ancho: 2.2, guion: [6, 4] });
      C.media_pru.forEach((v, j) => ge.punto(DFS[j], v, { r: 3.5, color: css('--g-serie4') }));
      leyenda.innerHTML = '<span style="--c:var(--g-serie1)">Sesgo²</span><span style="--c:var(--g-serie2)">Varianza</span><span style="--c:var(--g-eje)">Error irreducible</span><span style="--c:var(--tinta)">Suma de las tres piezas</span><span style="--c:var(--g-serie4)">Error de prueba simulado</span>';
    }
    ge.soltar();
    if (C.media_pru[k] > TOPE) ge.textoPx('promedio de prueba: ' + num(C.media_pru[k], 2) + ' ↑', ge.X(df) + (df > 18 ? -6 : 6), ge.y1 + 10, { al: df > 18 ? 'right' : 'left', color: css('--g-serie4'), tam: 11.5, peso: 700, fondo: true });
    // Lectura
    const e = C.ej_ent[df], p = C.ej_pru[df], s2 = C.sesgo2[k], va = C.varianza[k];
    let t = 'Con ' + m('\\text{df} = ' + df) + ', en la muestra de ejemplo: error de entrenamiento ' + m(teX(e, 3)) + ' y error de prueba ' + m(teX(p, 3)) + '. ';
    t += 'En las 150 simulaciones, el promedio de prueba es ' + m(teX(C.media_pru[k], 4)) + ' (mediana: ' + m(teX(C.mediana_pru[k], 4)) + ').<br>';
    if (vista === 'piezas') t += m('\\underbrace{' + teX(s2, 4) + '}_{\\text{sesgo}^2} + \\underbrace{' + teX(va, 4) + '}_{\\text{varianza}} + \\underbrace{0{,}4225}_{\\sigma^2} = ' + teX(s2 + va + IRR, 4)) + '<br>';
    t += df < optimo ? 'La curva es demasiado rígida para la onda: falla con la muestra y con los casos nuevos (<b>subajuste</b>).' :
         df === optimo ? '<b>Es el df con el menor error de prueba promedio: el óptimo del cuaderno.</b>' :
         'La curva persigue sus 25 puntos: el error de entrenamiento baja y el de prueba sube (<b>sobreajuste</b>).';
    lectura.innerHTML = t;
  }
  botones.forEach(b => b.addEventListener('click', () => { vista = b.dataset.vista; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b))); dibujar(); }));
  cd.addEventListener('input', dibujar);
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 2: Laboratorio 2 · Detective de Hitters
   Insumo:    seis filas reales de Hitters.csv
   Resultado: tabla con celdas y columnas que se pueden revisar; siete hallazgos con su decisión
   ============================================================ */
function labDetective() {
  const tabla = document.getElementById('detective-tabla'); if (!tabla || !D.detective) return;
  const lectura = document.getElementById('detective-lectura'), lista = document.getElementById('detective-hallazgos');
  const COLS = D.detective.cols, FILAS = D.detective.filas;
  // Primero los problemas de una celda; después los de una columna entera.
  const PROBLEMAS = [
    { clave: 'faltante', fila: 0, col: 'Salary', titulo: 'Salario vacío',
      texto: 'Es un faltante real: 59 de los 322 jugadores (18,3 %) no tienen salario. Decisión de los cuadernos: eliminar esas filas (322 → 263). Sin el resultado, la fila no sirve para entrenar ni para medir el error.' },
    { clave: 'extremo', fila: 3, col: 'Salary', titulo: 'Salario extremo: 2 460',
      texto: 'Eddie Murray ganaba US$ 2 460 000, casi seis veces la mediana (US$ 425 000). No es un error: es real. El cuaderno lo conserva. Ojo: el error cuadrático pesa mucho estos casos.' },
    { clave: 'nombre', cols: ['Unnamed: 0'], titulo: 'Una columna con nombres',
      texto: '«Unnamed: 0» guarda el nombre de cada jugador. El cuaderno 3 dice que es «el índice anterior», pero son nombres. La decisión es correcta igual: eliminarla. Un nombre no predice el salario.' },
    { clave: 'unidades', cols: ['Salary'], titulo: 'Salario en miles de dólares',
      texto: '475,0 quiere decir US$ 475 000 de 1987. Por eso los errores del cuaderno son tan grandes: un MSE de 130 797 está en «miles de dólares al cuadrado».' },
    { clave: 'texto', cols: ['League', 'Division', 'NewLeague'], titulo: 'Categorías escritas con letras',
      texto: 'A o N, E o W. Decisión del cuaderno 3: get_dummies y quitar una categoría por variable. Quedan League_N, Division_W y NewLeague_N, con 0 o 1 (lección 2, parte 3).' },
    { clave: 'escalas', cols: ['CAtBat'], titulo: 'Escalas muy distintas',
      texto: 'CAtBat suma los turnos al bate de toda la carrera: Pete Rose llega a 14 053, mientras que Errors no pasa de 32. Decisión del cuaderno 3: estandarizar cada columna antes de Ridge y Lasso.' },
    { clave: 'copias', cols: ['CHits'], titulo: 'Una columna casi copiada',
      texto: 'Los hits de carrera (CHits) y los turnos al bate de carrera (CAtBat) tienen una correlación de 0,995. Decisión: conservarlas. Ridge reparte el peso entre las copias y Lasso se queda con algunas.' }
  ];
  const TOTAL = PROBLEMAS.length, hallados = new Set();
  const fmt = (c, v) => v === null ? '<span class="vacio">vacío</span>' : typeof v === 'number' ? num(v, c === 'Salary' ? 1 : 0) : (c === 'Unnamed: 0' ? v.replace(/^-/, '') : v);
  tabla.innerHTML = '<thead><tr>' + COLS.map(c => '<th data-col="' + c + '" title="Revisar la columna">' + c + '</th>').join('') + '</tr></thead><tbody>' +
    FILAS.map((f, i) => '<tr>' + COLS.map(c => '<td data-fila="' + i + '" data-col="' + c + '"' + (typeof f[c] === 'number' ? ' class="num"' : '') + '>' + fmt(c, f[c]) + '</td>').join('') + '</tr>').join('') + '</tbody>';

  function revisar(el) {
    const col = el.dataset.col, fila = el.dataset.fila === undefined ? null : Number(el.dataset.fila);
    const valor = fila === null ? undefined : FILAS[fila][col];
    let p = PROBLEMAS.find(q => q.fila !== undefined && q.fila === fila && q.col === col);
    if (!p && valor === 0) {
      lectura.innerHTML = '<b>Este 0 es posible.</b> Pete Rose no hizo jonrones en 1986. En Hitters hay ceros en diez columnas (por ejemplo, 18 jugadores sin jonrones) y todos son plausibles. Un faltante disfrazado sería un código imposible, como −99 o 999.';
      return;
    }
    if (!p) p = PROBLEMAS.find(q => q.cols && q.cols.includes(col));
    if (!p) {
      lectura.innerHTML = el.tagName === 'TH' ? 'Revisa sus celdas: esta columna no tiene un problema que corregir.' : 'Este dato se ve razonable. Sigue buscando.';
      return;
    }
    if (!hallados.has(p.clave)) {
      hallados.add(p.clave);
      const li = document.createElement('li'); li.innerHTML = '<b>' + p.titulo + '.</b> ' + p.texto; lista.appendChild(li);
    }
    tabla.querySelectorAll('[data-col]').forEach(c => {
      const enCelda = p.fila !== undefined && c.dataset.col === p.col && Number(c.dataset.fila) === p.fila;
      const enColumna = p.cols && p.cols.includes(c.dataset.col) && !(c.dataset.col === 'Salary' && (c.dataset.fila === '0' || c.dataset.fila === '3'));
      if (enCelda || enColumna) c.classList.add('hallado');
    });
    lectura.innerHTML = '<b>' + p.titulo + '.</b> ' + p.texto + '<br>Encontrados: ' + hallados.size + ' de ' + TOTAL + '.';
    const estado = document.getElementById('detective-estado'), ok = document.getElementById('detective-ok'), caja = document.getElementById('reto-detective');
    if (estado) estado.textContent = 'Encontrados: ' + hallados.size + ' de ' + TOTAL + '.';
    if (hallados.size === TOTAL && caja && !caja.classList.contains('resuelto')) {
      if (estado) estado.classList.remove('visible');
      if (ok) ok.classList.add('visible');
      marcarResuelto(caja);
    }
  }
  tabla.addEventListener('click', ev => { const el = ev.target.closest('[data-col]'); if (el) revisar(el); });
  lectura.textContent = 'Haz clic en una celda o en el nombre de una columna.';
}

/* ============================================================
   PROCESO 3: Laboratorio 3 · Elegir el grado del polinomio
   Insumo:    263 jugadores (Hits y Salary); errores de validación por grado calculados en Python
   Resultado: la curva del grado elegido y los tres métodos de validación, con otras semillas si se pide
   ============================================================ */
function labGrado() {
  const lienzoD = document.getElementById('grado-datos'); if (!lienzoD || !D.c2) return;
  const lienzoE = document.getElementById('grado-error'), lectura = document.getElementById('grado-lectura');
  const cd = document.getElementById('grado-d'), od = document.getElementById('grado-d-out'), bOtras = document.getElementById('grado-otras');
  const C = D.c2, Y0 = 140000, Y1 = 260000;
  const mejor = a => a.indexOf(Math.min.apply(null, a)) + 1;
  let otras = false;
  function dibujar() {
    const d = Number(cd.value);
    od.textContent = d;
    const gd = new Grafico(lienzoD, { prop: 0.8, min: 250, max: 400, x: [0, 240], y: [-200, 2600], m: { i: 46, d: 12, s: 14, b: 46 } });
    gd.ejes({ xt: rango(0, 240, 40), yt: rango(0, 2500, 500), fy: v => num(v, 0), ex: 'Hits (1986)', ey: 'Salary (miles de US$)' });
    C.hits.forEach((h, i) => gd.punto(h, C.salario[i], { r: 2.6, color: css('--g-eje'), alfa: 0.75 }));
    gd.recortar(); gd.linea(C.grilla.map((h, i) => [h, C.ajustes[d][i]]), { color: css('--g-serie1'), ancho: 2.8 }); gd.soltar();
    const ge = new Grafico(lienzoE, { prop: 0.8, min: 250, max: 400, x: [0.5, 10.5], y: [Y0, Y1], m: { i: 62, d: 12, s: 14, b: 46 } });
    ge.ejes({ xt: rango(1, 10, 1), yt: rango(Y0, Y1, 20000), fy: v => num(v, 0), ex: 'grado del polinomio', ey: 'MSE estimado', rejillaX: false });
    ge.rect(d - 0.5, Y0, d + 0.5, Y1, css('--g-relleno'));
    ge.recortar();
    if (otras) C.val_otras.forEach(c => ge.linea(c.map((v, i) => [i + 1, v]), { color: css('--g-serie2'), ancho: 1, alfa: 0.35 }));
    const serie = (vals, color, guion) => {
      ge.linea(vals.map((v, i) => [i + 1, v]), { color: color, ancho: 2.4, guion: guion });
      vals.forEach((v, i) => { if (v <= Y1) ge.punto(i + 1, v, { r: i + 1 === mejor(vals) ? 6 : 3.4, color: color, borde: i + 1 === mejor(vals) ? css('--papel-2') : null }); });
    };
    serie(C.val, css('--g-serie2'), [6, 4]); serie(C.k10, css('--tinta')); serie(C.loocv, css('--g-serie1'));
    ge.soltar();
    const v = [C.val[d - 1], C.loocv[d - 1], C.k10[d - 1]];
    let t = 'Grado ' + d + '. Error estimado: conjunto de validación ' + num(v[0], 0) + '; dejar uno fuera ' + num(v[1], 0) + '; 10 grupos ' + num(v[2], 0) + '.' +
      (Math.max.apply(null, v) > Y1 ? ' Algún valor se sale del gráfico.' : '') +
      '<br>Menor error: grado ' + mejor(C.val) + ' con el conjunto de validación, ' + mejor(C.loocv) + ' con dejar uno fuera y ' + mejor(C.k10) + ' con 10 grupos.' +
      ' La raíz del error de dejar uno fuera es ' + m('\\sqrt{' + teX(v[1], 0) + '} \\approx ' + teX(Math.sqrt(v[1]), 0)) + ': un error típico de unos US$ ' + num(Math.round(Math.sqrt(v[1])) * 1000, 0) + '.';
    if (otras) t += '<br><b>Con las semillas 0 a 19</b>, el conjunto de validación elige los grados: ' + C.val_otras.map(c => mejor(c)).join(', ') + '.';
    lectura.innerHTML = t;
  }
  cd.addEventListener('input', dibujar);
  bOtras.addEventListener('click', () => { otras = !otras; bOtras.setAttribute('aria-pressed', String(otras)); dibujar(); });
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 4: Laboratorio 4 · Los caminos de Hitters
   Insumo:    coeficientes de Ridge (263 jugadores) o de Lasso (210) para 100 valores de λ, y su error de validación cruzada
   Resultado: el camino de cada coeficiente, la curva de validación con sus barras de error y los 19 coeficientes del λ elegido
   ============================================================ */
function labCaminos() {
  const lienzoC = document.getElementById('cam-caminos'); if (!lienzoC || !D.c3_ridge) return;
  const lienzoV = document.getElementById('cam-cv'), lienzoB = document.getElementById('cam-barras'), lectura = document.getElementById('cam-lectura');
  const cl = document.getElementById('cam-lambda'), ol = document.getElementById('cam-lambda-out');
  const botones = Array.from(document.querySelectorAll('#demo-caminos [data-modelo]'));
  const VARS = D.c3_ridge.vars;
  const DESTACADAS = { Hits: '--g-serie1', CRuns: '--g-serie2', CAtBat: '--g-serie3', CHits: '--g-serie4' };
  let modelo = 'ridge';
  const datos = () => modelo === 'ridge' ? D.c3_ridge : D.c3_lasso;
  // indice: posición del deslizador → índice en la lista de λ (que va de mayor a menor). A la derecha, λ más grande.
  const indice = () => datos().log_lambda.length - 1 - Number(cl.value);
  const indiceMejor = () => { const M = datos(), lm = Math.log(M.mejor); let k = 0; M.log_lambda.forEach((v, i) => { if (Math.abs(v - lm) < Math.abs(M.log_lambda[k] - lm)) k = i; }); return k; };
  const ponerMejor = () => { cl.value = datos().log_lambda.length - 1 - indiceMejor(); };
  function dibujar() {
    const M = datos(), i = indice(), LL = M.log_lambda, xr = [Math.min.apply(null, LL), Math.max.apply(null, LL)];
    const km = indiceMejor();
    // En el λ elegido se usa el valor exacto del cuaderno; en los demás, el de la rejilla (guardada con 4 decimales en el logaritmo).
    const coef = M.camino.map(fila => fila[i]), alfa = i === km ? M.mejor : Math.exp(LL[i]);
    ol.textContent = alfaTexto(alfa);
    // Caminos
    let lo = 0, hi = 0; M.camino.forEach(f => f.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    const gc = new Grafico(lienzoC, { prop: 0.8, min: 260, max: 400, x: xr, y: [lo * 1.08, hi * 1.08], m: { i: 46, d: 12, s: 14, b: 46 } });
    gc.ejes({ xt: rango(Math.ceil(xr[0]), Math.floor(xr[1]), modelo === 'ridge' ? 4 : 1), yt: marcas(lo, hi, 5), fx: v => num(v, 0), ex: 'log λ', ey: 'coeficiente estandarizado' });
    gc.recortar();
    VARS.forEach((v, j) => { if (!DESTACADAS[v]) gc.linea(LL.map((x, q) => [x, M.camino[j][q]]), { color: css('--g-eje'), ancho: 1.1, alfa: 0.7 }); });
    VARS.forEach((v, j) => { if (DESTACADAS[v]) gc.linea(LL.map((x, q) => [x, M.camino[j][q]]), { color: css(DESTACADAS[v]), ancho: 2.6 }); });
    gc.linea([[LL[i], lo * 1.08], [LL[i], hi * 1.08]], { color: css('--tinta'), ancho: 1.6 });
    gc.soltar();
    // Validación cruzada
    const cvMax = Math.max.apply(null, M.cv_media.map((v, q) => v + M.cv_ee[q])), cvMin = Math.min.apply(null, M.cv_media.map((v, q) => v - M.cv_ee[q]));
    const gv = new Grafico(lienzoV, { prop: 0.8, min: 260, max: 400, x: xr, y: [cvMin * 0.97, cvMax * 1.02], m: { i: 62, d: 12, s: 14, b: 46 } });
    gv.ejes({ xt: rango(Math.ceil(xr[0]), Math.floor(xr[1]), modelo === 'ridge' ? 4 : 1), yt: marcas(cvMin * 0.97, cvMax, 4), fx: v => num(v, 0), fy: v => num(v, 0), ex: 'log λ', ey: 'MSE de validación cruzada' });
    gv.recortar();
    M.cv_media.forEach((v, q) => { if (q % 2 === 0) gv.linea([[LL[q], v - M.cv_ee[q]], [LL[q], v + M.cv_ee[q]]], { color: css('--g-serie1'), ancho: 1, alfa: 0.45 }); });
    gv.linea(LL.map((x, q) => [x, M.cv_media[q]]), { color: css('--g-serie1'), ancho: 2.4 });
    gv.linea([[LL[km], cvMin * 0.97], [LL[km], cvMax * 1.02]], { color: css('--g-eje'), ancho: 1.6, guion: [5, 4] });
    gv.linea([[LL[i], cvMin * 0.97], [LL[i], cvMax * 1.02]], { color: css('--tinta'), ancho: 1.6 });
    gv.soltar();
    gv.punto(LL[i], M.cv_media[i], { r: 5.5, color: css('--tinta'), borde: css('--papel-2') });
    // Barras de los 19 coeficientes, con la marca de mínimos cuadrados
    let blo = 0, bhi = 0; M.mco.concat(coef).forEach(v => { blo = Math.min(blo, v); bhi = Math.max(bhi, v); });
    const gb = new Grafico(lienzoB, { prop: 0.42, min: 380, max: 460, x: [blo * 1.08, bhi * 1.08], y: [-0.7, VARS.length - 0.3], m: { i: 96, d: 14, s: 10, b: 40 } });
    gb.ejes({ xt: marcas(blo, bhi, 6), yt: [], fx: v => num(v, 0), ex: 'coeficiente estandarizado (miles de US$ por una desviación estándar)', rejillaY: false });
    gb.linea([[0, -0.7], [0, VARS.length - 0.3]], { color: css('--g-eje'), ancho: 1.2 });
    VARS.forEach((v, j) => {
      const y = VARS.length - 1 - j, c = coef[j];
      gb.rect(0, y - 0.32, c, y + 0.32, css(DESTACADAS[v] || '--g-eje'), DESTACADAS[v] ? 0.9 : 0.6);
      gb.linea([[M.mco[j], y - 0.42], [M.mco[j], y + 0.42]], { color: css('--tinta'), ancho: 2 });
      gb.textoPx(v, gb.x0 - 8, gb.Y(y), { al: 'right', tam: 11.5, color: c === 0 ? css('--tinta-suave') : css('--tinta'), peso: DESTACADAS[v] ? 700 : 500 });
    });
    // Lectura
    const vivos = coef.filter(v => v !== 0).length, n = M.n, lam3 = modelo === 'ridge' ? n * alfa : 2 * n * alfa;
    let t = (modelo === 'ridge' ? 'Ridge con los 263 jugadores (cuaderno 3, secciones 3.1 a 3.3)' : 'Lasso con los 210 jugadores de entrenamiento (cuaderno 3, secciones 4.2 y 4.3)') +
      ', con ' + m('\\alpha = ' + alfaTeX(alfa)) + ': <b>' + vivos + ' de 19</b> coeficientes distintos de cero. Error de validación cruzada: ' + num(M.cv_media[i], 0) + ' (± ' + num(M.cv_ee[i], 0) + ').';
    t += '<br>En la notación de la lección 3: ' + m('\\lambda = ' + (modelo === 'ridge' ? 'n\\,\\alpha = ' + n : '2n\\,\\alpha = ' + 2 * n) + ' \\times ' + alfaTeX(alfa) + ' \\approx ' + alfaTeX(lam3)) + '.';
    if (i === km) t += '<br><b>Es el λ que elige la validación cruzada</b> (cuaderno: ' + m('\\alpha = ' + alfaTeX(M.mejor)) + ').';
    const ceros = VARS.filter((v, j) => coef[j] === 0);
    if (modelo === 'lasso' && ceros.length && ceros.length < 19) t += ' Variables fuera del modelo: ' + ceros.join(', ') + '.';
    lectura.innerHTML = t;
  }
  botones.forEach(b => b.addEventListener('click', () => {
    modelo = b.dataset.modelo; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    cl.max = datos().log_lambda.length - 1; ponerMejor(); dibujar();
  }));
  cl.addEventListener('input', dibujar);
  document.getElementById('cam-elegido').addEventListener('click', () => { ponerMejor(); dibujar(); });
  cl.max = datos().log_lambda.length - 1; ponerMejor();
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 5: Laboratorio 5 · La misma cancha
   Insumo:    error de prueba de cuatro modelos en 200 particiones 80/20 (semillas 0 a 199)
   Resultado: los 800 errores por modelo, la diferencia Lasso − Ridge en cada partición y la lectura de una partición
   ============================================================ */
function labCancha() {
  const lienzoP = document.getElementById('cancha-puntos'); if (!lienzoP || !D.c4) return;
  const lienzoH = document.getElementById('cancha-dif'), lectura = document.getElementById('cancha-lectura');
  const P = D.c4.particiones, NOM = ['Promedio', 'Mínimos cuadrados', 'Ridge', 'Lasso'], CORTOS = ['Promedio', 'MCO', 'Ridge', 'Lasso'];
  const COL = ['--g-eje', '--g-serie3', '--g-serie2', '--g-serie1'];
  const azar = azarConSemilla(4), jit = P.map(() => (azar() - 0.5) * 0.46);
  const med = NOM.map((_, k) => mediana(P.map(f => f[k]))), dif = P.map(f => f[3] - f[2]);
  let elegida = 42, gp = null;
  function dibujar() {
    gp = new Grafico(lienzoP, { prop: 0.8, min: 270, max: 400, x: [-0.6, 3.6], y: [0, 420000], m: { i: 62, d: 12, s: 14, b: 46 } });
    gp.ejes({ xt: [], yt: rango(0, 400000, 100000), fy: v => num(v, 0), ey: 'MSE de prueba', rejillaX: false });
    NOM.forEach((nombre, k) => {
      P.forEach((f, s) => gp.punto(k + jit[s], f[k], { r: 2.4, color: css(COL[k]), alfa: 0.45 }));
      gp.linea([[k - 0.3, med[k]], [k + 0.3, med[k]]], { color: css('--tinta'), ancho: 2.4 });
      gp.textoPx(gp.w < 520 ? CORTOS[k] : nombre, gp.X(k), gp.y0 + 14, { al: 'center', tam: gp.w < 520 ? 10.5 : 11.5, color: css('--tinta-suave') });
    });
    const f = P[elegida];
    gp.linea(f.slice(0, 4).map((v, k) => [k + jit[elegida], v]), { color: css('--g-serie4'), ancho: 1.8 });
    f.slice(0, 4).forEach((v, k) => gp.punto(k + jit[elegida], v, { r: 6, color: css('--g-serie4'), borde: css('--papel-2') }));
    // Diferencias Lasso − Ridge
    const ANCHO = 4000, LIM = 40000, conteo = {};
    dif.forEach(d => { const b = Math.max(-LIM, Math.min(LIM - ANCHO, Math.floor(d / ANCHO) * ANCHO)); conteo[b] = (conteo[b] || 0) + 1; });
    const maxC = Math.max.apply(null, Object.values(conteo));
    const gh = new Grafico(lienzoH, { prop: 0.8, min: 270, max: 400, x: [-LIM, LIM], y: [0, maxC * 1.18], m: { i: 40, d: 28, s: 14, b: 46 } });
    gh.ejes({ xt: rango(-40000, 40000, 20000), yt: marcas(0, maxC * 1.1, 4), fx: v => num(v / 1000, 0) + ' mil', ex: 'error de Lasso − error de Ridge', ey: 'particiones' });
    Object.keys(conteo).forEach(b => gh.rect(Number(b) + 300, 0, Number(b) + ANCHO - 300, conteo[b], css(Number(b) < 0 ? '--g-serie1' : '--g-serie2'), 0.8));
    gh.linea([[0, 0], [0, maxC * 1.18]], { color: css('--tinta'), ancho: 1.4 });
    const de = Math.max(-LIM, Math.min(LIM, dif[elegida]));
    gh.linea([[de, 0], [de, maxC * 1.18]], { color: css('--g-serie4'), ancho: 2 });
    gh.texto('← gana Lasso', -LIM * 0.55, maxC * 0.75, { al: 'center', tam: 11.5, peso: 700, color: css('--g-serie1'), fondo: true });
    gh.texto('gana Ridge →', LIM * 0.55, maxC * 0.75, { al: 'center', tam: 11.5, peso: 700, color: css('--g-serie2'), fondo: true });
    // Lectura
    const ganaL = dif.filter(d => d < 0).length, cerca = dif.filter(d => Math.abs(d) < 5000).length;
    const rangoL = [Math.min.apply(null, P.map(g => g[3])), Math.max.apply(null, P.map(g => g[3]))];
    let t = '<b>Partición con semilla ' + elegida + '</b>' + (elegida === 42 ? ' (la del cuaderno para Lasso: los mismos 53 jugadores de prueba)' : '') +
      ': promedio ' + num(f[0], 0) + '; mínimos cuadrados ' + num(f[1], 0) + '; Ridge ' + num(f[2], 0) + '; Lasso ' + num(f[3], 0) + '. Lasso conserva ' + f[4] + ' de 19 variables. ' +
      (f[2] < f[3] ? 'Aquí gana Ridge, por ' + num(f[3] - f[2], 0) + '.' : 'Aquí gana Lasso, por ' + num(f[2] - f[3], 0) + '.');
    t += '<br>En las 200 particiones, la mediana del error de prueba es: promedio ' + num(med[0], 0) + '; mínimos cuadrados ' + num(med[1], 0) + '; Ridge ' + num(med[2], 0) + '; Lasso ' + num(med[3], 0) + '.';
    t += ' Lasso gana a Ridge en ' + ganaL + ' de 200, y en ' + cerca + ' la diferencia es menor que 5 000. El error de Lasso va de ' + num(rangoL[0], 0) + ' a ' + num(rangoL[1], 0) + ' según qué jugadores tocaron en la prueba.';
    lectura.innerHTML = t;
  }
  // Clic en un punto: elige esa partición
  arrastrar(lienzoP, (px, py, tipo) => {
    if (tipo !== 'pointerdown' || !gp) return;
    let mejor = null, dist = 196;
    P.forEach((f, s) => f.slice(0, 4).forEach((v, k) => { const d = Math.pow(gp.X(k + jit[s]) - px, 2) + Math.pow(gp.Y(v) - py, 2); if (d < dist) { dist = d; mejor = s; } }));
    if (mejor !== null) { elegida = mejor; dibujar(); }
  });
  document.getElementById('cancha-cuaderno').addEventListener('click', () => { elegida = 42; dibujar(); });
  document.getElementById('cancha-azar').addEventListener('click', () => { let s; do { s = Math.floor(Math.random() * P.length); } while (s === elegida); elegida = s; dibujar(); });
  alRedibujar(dibujar);
}

ML.arrancar([labSimulacion, labDetective, labGrado, labCaminos, labCancha]);
})();
