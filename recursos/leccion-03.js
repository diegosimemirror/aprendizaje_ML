/* ============================================================
   leccion-03.js: laboratorios de la lección 3 (diapositivas ML2,
   «Aprendizaje estadístico»).
   Usa las herramientas de comun.js (objeto ML). Todos los datos se
   simulan en el navegador con una semilla fija: por eso los números
   del texto coinciden con lo que muestra cada laboratorio hasta que
   pulsas «Otra muestra».
   ============================================================ */
(function () {
'use strict';
const { css, num, pct, rango, marcas, m, teX, Grafico, superficie3D, girable, alRedibujar, arrastrar, marcarResuelto, azarConSemilla, normalAzar, barajar } = ML;

// ---- inicio del cálculo puro (no toca la página; se prueba aparte con Node) ----

/* ============================================================
   PROCESO 0: Cálculo
   Insumo:    números (muestras simuladas)
   Resultado: funciones que ajustan modelos y miden su error
   ============================================================ */
// Semillas del azar: fijan la primera muestra de cada laboratorio.
const SEMILLA = { grupos: 4, flex: 9, sv: 21, cv: 5, boot: 3, enc: 33 };

// Tres «mundos»: la relación verdadera f entre x e y. En la vida real nadie la conoce.
// tope y topeSV: hasta dónde llega el eje del error en los laboratorios 2 y 3.
const MUNDOS = {
  suave: { nombre: 'Curva suave', f: x => 5 + 4 * Math.sin(x / 18) + 0.03 * x, sigma: 1, y: [-2, 14], tope: 5, topeSV: 9 },
  recta: { nombre: 'Casi recta', f: x => 2.5 + 0.07 * x + 0.5 * Math.sin(x / 30), sigma: 1, y: [-1, 13], tope: 3, topeSV: 9 },
  ondas: { nombre: 'Muy ondulada', f: x => 8 + 6 * Math.sin(x / 9) + 0.04 * x, sigma: 1, y: [-3, 22], tope: 24, topeSV: 28 }
};

const promedio = a => a.reduce((p, q) => p + q, 0) / a.length;
// desviacion([1, 2, 3]) → 1: desviación estándar de una lista (divide entre n − 1).
function desviacion(a) { const mu = promedio(a); return Math.sqrt(a.reduce((s, v) => s + (v - mu) * (v - mu), 0) / (a.length - 1)); }

// legendre(t, 3) → [P0(t), P1(t), P2(t), P3(t)]: polinomios que no se «pisan» entre sí.
// Dan la misma curva que 1, t, t², t³, pero el cálculo no pierde precisión con grados altos.
function legendre(t, g) {
  const p = [1, t];
  for (let k = 1; k < g; k++) p.push(((2 * k + 1) * t * p[k] - k * p[k - 1]) / (k + 1));
  return p.slice(0, g + 1);
}
// resolver(A, b) → x tal que A·x = b (eliminación de Gauss con pivoteo).
function resolver(A, b) {
  const n = b.length, M = A.map((f, i) => f.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    const t = M[c]; M[c] = M[piv]; M[piv] = t;
    const d = M[c][c] || 1e-12;
    for (let r = c + 1; r < n; r++) {
      const k = M[r][c] / d; if (!k) continue;
      for (let q = c; q <= n; q++) M[r][q] -= k * M[c][q];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let q = r + 1; q < n; q++) s -= M[r][q] * x[q]; x[r] = s / (M[r][r] || 1e-12); }
  return x;
}
// ajustar(xs, ys, grado) → función que predice y para cualquier x.
// Es mínimos cuadrados con un polinomio: elige los (grado + 1) parámetros con el menor error en xs, ys.
function ajustar(xs, ys, grado) {
  const g = Math.max(0, Math.min(grado, xs.length - 1)), k = g + 1;
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
  for (let i = 0; i < xs.length; i++) {
    const p = legendre(xs[i] / 50 - 1, g);
    for (let r = 0; r < k; r++) { b[r] += p[r] * ys[i]; for (let c = 0; c < k; c++) A[r][c] += p[r] * p[c]; }
  }
  for (let r = 0; r < k; r++) A[r][r] += 1e-9;
  const coef = resolver(A, b);
  return x => { const p = legendre(x / 50 - 1, g); let s = 0; for (let r = 0; r < k; r++) s += coef[r] * p[r]; return s; };
}
// muestra(mundo, 30, 7) → { xs, ys }: 30 casos con x entre 0 y 100 e y = f(x) + ruido.
function muestra(M, n, semilla) {
  const azar = azarConSemilla(semilla), xs = [], ys = [];
  for (let i = 0; i < n; i++) xs.push(100 * azar());
  xs.sort((a, b) => a - b);
  xs.forEach(x => ys.push(M.f(x) + M.sigma * normalAzar(azar)));
  return { xs, ys };
}
// ecm(prediccion, xs, ys) → error cuadrático medio: promedio de (real − predicho)².
function ecm(pred, xs, ys) { let s = 0; for (let i = 0; i < xs.length; i++) { const e = ys[i] - pred(xs[i]); s += e * e; } return s / xs.length; }
// curvasError(datos, prueba, 12) → { ent: [...], pru: [...] }: el ECM de entrenamiento y de prueba para cada grado.
function curvasError(datos, prueba, gradoMax) {
  const ent = [], pru = [];
  for (let g = 1; g <= gradoMax; g++) { const pred = ajustar(datos.xs, datos.ys, g); ent.push(ecm(pred, datos.xs, datos.ys)); pru.push(ecm(pred, prueba.xs, prueba.ys)); }
  return { ent, pru };
}
const indiceMinimo = a => a.indexOf(Math.min.apply(null, a));

// sesgoVarianza: repite el estudio con muchas muestras de entrenamiento distintas.
// Entrada: mundo, tamaño de la muestra, grado máximo, repeticiones, curvas que se guardan para dibujar, semilla.
// Salida: para cada grado, la predicción media, su varianza y su sesgo² en cada x de 0 a 100.
function sesgoVarianza(M, n, gradoMax, rep, visibles, semilla) {
  const xsR = rango(0, 100, 1), verdad = xsR.map(M.f), grados = [], muestras = [];
  for (let s = 0; s < rep; s++) muestras.push(muestra(M, n, semilla * 1000 + s));
  for (let g = 1; g <= gradoMax; g++) {
    const suma = new Array(xsR.length).fill(0), suma2 = new Array(xsR.length).fill(0), curvas = [];
    muestras.forEach((d, s) => {
      const pred = ajustar(d.xs, d.ys, g), fila = xsR.map(pred);
      fila.forEach((v, i) => { suma[i] += v; suma2[i] += v * v; });
      if (s < visibles) curvas.push(fila);
    });
    const media = suma.map(v => v / rep), varianza = suma2.map((v, i) => Math.max(0, v / rep - media[i] * media[i]));
    const sesgo2 = media.map((v, i) => (v - verdad[i]) * (v - verdad[i]));
    grados.push({ grado: g, curvas, media, varianza, sesgo2, sesgo2Medio: promedio(sesgo2), varMedia: promedio(varianza) });
  }
  return { xs: xsR, verdad, grados };
}

// particion(40, 5, azar) → 5 grupos de índices, formados al azar y de tamaño casi igual.
function particion(n, K, azar) {
  const idx = barajar(Array.from({ length: n }, (_, i) => i), azar), grupos = Array.from({ length: K }, () => []);
  idx.forEach((v, i) => grupos[i % K].push(v));
  return grupos;
}
// validacionCruzada(datos, grado, grupos) → promedio del ECM de cada grupo, medido con un modelo que no vio a ese grupo.
function validacionCruzada(d, grado, grupos) {
  let suma = 0;
  grupos.forEach(g => {
    const fuera = new Set(g), xe = [], ye = [], xv = [], yv = [];
    d.xs.forEach((x, i) => { if (fuera.has(i)) { xv.push(x); yv.push(d.ys[i]); } else { xe.push(x); ye.push(d.ys[i]); } });
    suma += ecm(ajustar(xe, ye, grado), xv, yv);
  });
  return suma / grupos.length;
}

// retornos(100, azar) → 100 pares (X, Y) con Var(X) = 1, Var(Y) = 1,25 y Cov(X, Y) = 0,5 (ML2, diap. 33).
function retornos(n, azar) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = normalAzar(azar), b = normalAzar(azar); pts.push([a, 0.5 * a + b]); }
  return pts;
}
// alfa(pares) → fracción del dinero en X que da el menor riesgo, estimada con esos pares.
function alfa(pts) {
  const n = pts.length, mx = promedio(pts.map(p => p[0])), my = promedio(pts.map(p => p[1]));
  let sxx = 0, syy = 0, sxy = 0;
  pts.forEach(p => { sxx += (p[0] - mx) * (p[0] - mx); syy += (p[1] - my) * (p[1] - my); sxy += (p[0] - mx) * (p[1] - my); });
  sxx /= n - 1; syy /= n - 1; sxy /= n - 1;
  return (syy - sxy) / (sxx + syy - 2 * sxy);
}
// remuestra(pares, azar) → { indices, pts }: n sorteos con reemplazo entre las n filas originales.
function remuestra(pts, azar) {
  const indices = pts.map(() => Math.floor(azar() * pts.length));
  return { indices, pts: indices.map(i => pts[i]) };
}

// --- Regresión con muchas variables: mínimos cuadrados, Ridge y Lasso ---
// datosLineales('pocas', 40, 20, 11) → datos de entrenamiento y de prueba con 20 variables.
// 'pocas': solo las dos primeras influyen en y. 'todas': las 20 influyen un poco.
function datosLineales(tipo, n, p, semilla) {
  const azar = azarConSemilla(semilla), beta = new Array(p).fill(0), sigma = 3;
  if (tipo === 'pocas') { beta[0] = 3; beta[1] = -2; } else for (let j = 0; j < p; j++) beta[j] = (j % 2 ? -1 : 1) * 0.8;
  const generar = k => {
    const X = [], y = [];
    for (let i = 0; i < k; i++) {
      const f = []; let s = 0;
      for (let j = 0; j < p; j++) { const v = normalAzar(azar); f.push(v); s += beta[j] * v; }
      X.push(f); y.push(s + sigma * normalAzar(azar));
    }
    return { X, y };
  };
  return { beta, sigma, ent: generar(n), pru: generar(2000) };
}
// escala(X) → media y desviación de cada columna; aplicarEscala las usa para estandarizar (media 0, desviación 1).
function escala(X) {
  const p = X[0].length, n = X.length, media = new Array(p).fill(0), desv = new Array(p).fill(0);
  X.forEach(f => f.forEach((v, j) => { media[j] += v / n; }));
  X.forEach(f => f.forEach((v, j) => { desv[j] += (v - media[j]) * (v - media[j]) / n; }));
  return { media, desv: desv.map(v => Math.sqrt(v) || 1) };
}
const aplicarEscala = (X, e) => X.map(f => f.map((v, j) => (v - e.media[j]) / e.desv[j]));
// gram(X, y) → las sumas XᵀX y Xᵀy, que Ridge reutiliza para cada λ.
function gram(X, y) {
  const p = X[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  X.forEach((f, i) => { for (let r = 0; r < p; r++) { b[r] += f[r] * y[i]; for (let c = 0; c < p; c++) A[r][c] += f[r] * f[c]; } });
  return { A, b };
}
// ridgeDe(G, λ) → coeficientes que minimizan RSS + λ·Σβ². Tiene fórmula: (XᵀX + λI)⁻¹Xᵀy.
function ridgeDe(G, lambda) { return resolver(G.A.map((f, r) => f.map((v, c) => v + (r === c ? lambda : 0))), G.b); }
// lasso(X, y, λ, inicio) → coeficientes que minimizan RSS + λ·Σ|β|. No tiene fórmula: se ajusta un coeficiente a la vez
// (descenso por coordenadas) y se repite hasta que ninguno cambie.
function lasso(X, y, lambda, inicio) {
  const n = X.length, p = X[0].length, b = inicio ? inicio.slice() : new Array(p).fill(0), z = new Array(p).fill(0);
  const r = y.map((v, i) => { let s = v; for (let j = 0; j < p; j++) s -= X[i][j] * b[j]; return s; });
  for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) z[j] += X[i][j] * X[i][j];
  for (let vuelta = 0; vuelta < 1000; vuelta++) {
    let cambio = 0;
    for (let j = 0; j < p; j++) {
      let rho = 0; for (let i = 0; i < n; i++) rho += X[i][j] * (r[i] + X[i][j] * b[j]);
      const nuevo = Math.sign(rho) * Math.max(0, Math.abs(rho) - lambda / 2) / z[j];   // «umbral suave»: resta λ/2 y, si no alcanza, deja 0
      if (nuevo !== b[j]) { const d = nuevo - b[j]; for (let i = 0; i < n; i++) r[i] -= X[i][j] * d; cambio = Math.max(cambio, Math.abs(d)); b[j] = nuevo; }
    }
    if (cambio < 1e-8) break;
  }
  return b;
}
// caminosDe(X, y, logs) → los coeficientes de Ridge y de Lasso para cada λ de la lista (de mayor a menor λ).
function caminosDe(X, y, logs) {
  const G = gram(X, y), r = [], l = []; let previo = null;
  for (let i = logs.length - 1; i >= 0; i--) { const lam = Math.pow(10, logs[i]); r[i] = ridgeDe(G, lam); previo = lasso(X, y, lam, previo); l[i] = previo.slice(); }
  return { ridge: r, lasso: l };
}
// ecmLineal(X, y, β, ȳ) → ECM de la predicción ȳ + Σ βj·xj.
function ecmLineal(X, y, beta, y0) {
  let s = 0;
  for (let i = 0; i < X.length; i++) { let pr = y0; for (let j = 0; j < beta.length; j++) pr += X[i][j] * beta[j]; s += (y[i] - pr) * (y[i] - pr); }
  return s / X.length;
}
// estudioEncogimiento: todo lo que el laboratorio 6 necesita para un «mundo».
// Salida: coeficientes por λ, ECM de entrenamiento y de prueba, error de validación cruzada (10 grupos) y el λ que esta elige.
function estudioEncogimiento(tipo, n, p, logs, semilla) {
  const D = datosLineales(tipo, n, p, semilla), esc = escala(D.ent.X), Xe = aplicarEscala(D.ent.X, esc), Xp = aplicarEscala(D.pru.X, esc);
  const ybar = promedio(D.ent.y), caminos = caminosDe(Xe, D.ent.y.map(v => v - ybar), logs), ent = {}, pru = {};
  const cv = { ridge: logs.map(() => 0), lasso: logs.map(() => 0) }, grupos = particion(n, 10, azarConSemilla(semilla + 77));
  ['ridge', 'lasso'].forEach(k => { ent[k] = caminos[k].map(b => ecmLineal(Xe, D.ent.y, b, ybar)); pru[k] = caminos[k].map(b => ecmLineal(Xp, D.pru.y, b, ybar)); });
  grupos.forEach(g => {
    const fuera = new Set(g), Xa = [], ya = [], Xv = [], yv = [];
    D.ent.X.forEach((f, i) => { if (fuera.has(i)) { Xv.push(f); yv.push(D.ent.y[i]); } else { Xa.push(f); ya.push(D.ent.y[i]); } });
    const e = escala(Xa), yb = promedio(ya), c = caminosDe(aplicarEscala(Xa, e), ya.map(v => v - yb), logs), Xvs = aplicarEscala(Xv, e);
    ['ridge', 'lasso'].forEach(k => c[k].forEach((b, i) => { cv[k][i] += ecmLineal(Xvs, yv, b, yb) / grupos.length; }));
  });
  const mco = resolver(gram(Xe, D.ent.y.map(v => v - ybar)).A.map((f, r) => f.map((v, c) => v + (r === c ? 1e-9 : 0))), gram(Xe, D.ent.y.map(v => v - ybar)).b);
  return { beta: D.beta, sigma: D.sigma, caminos, ent, pru, cv, mco, mcoEnt: ecmLineal(Xe, D.ent.y, mco, ybar), mcoPru: ecmLineal(Xp, D.pru.y, mco, ybar),
    mejorCV: { ridge: indiceMinimo(cv.ridge), lasso: indiceMinimo(cv.lasso) }, mejorPrueba: { ridge: indiceMinimo(pru.ridge), lasso: indiceMinimo(pru.lasso) } };
}

// --- Geometría de Ridge y Lasso con dos coeficientes (ML2, diap. 39) ---
// rssElipse(β, β̂, A) → cuánto sube el error al alejarse de β̂ (una forma cuadrática: sus curvas de nivel son elipses).
function rssElipse(b, bh, A) { const u = b[0] - bh[0], v = b[1] - bh[1]; return A[0] * u * u + 2 * A[1] * u * v + A[2] * v * v; }
// minimoRestringido('lasso', 1.5, β̂, A) → el punto del rombo |β1| + |β2| ≤ 1,5 con el menor error.
// Con 'ridge', la región es el círculo β1² + β2² ≤ 1,5².
function minimoRestringido(forma, t, bh, A) {
  const dentro = forma === 'lasso' ? Math.abs(bh[0]) + Math.abs(bh[1]) <= t : Math.hypot(bh[0], bh[1]) <= t;
  if (dentro) return bh.slice();
  let mejor = null, valor = Infinity;
  const probar = b => { const v = rssElipse(b, bh, A); if (v < valor - 1e-12) { valor = v; mejor = b; } };
  if (forma === 'ridge') {                 // en el círculo: primero una búsqueda gruesa por ángulos y luego una fina alrededor del mejor
    const enAngulo = a => [t * Math.cos(a), t * Math.sin(a)], paso = 2 * Math.PI / 720;
    let ka = 0; for (let k = 0; k < 720; k++) { const v = rssElipse(enAngulo(k * paso), bh, A); if (v < valor) { valor = v; ka = k; } }
    let lo = (ka - 1) * paso, hi = (ka + 1) * paso;
    for (let i = 0; i < 60; i++) { const a1 = lo + (hi - lo) / 3, a2 = hi - (hi - lo) / 3; if (rssElipse(enAngulo(a1), bh, A) < rssElipse(enAngulo(a2), bh, A)) hi = a2; else lo = a1; }
    return enAngulo((lo + hi) / 2);
  }
  const esquinas = [[t, 0], [0, t], [-t, 0], [0, -t]];
  esquinas.forEach(probar);
  for (let e = 0; e < 4; e++) {            // en cada lado del rombo, el mínimo de una parábola tiene fórmula
    const p = esquinas[e], q = esquinas[(e + 1) % 4], d = [q[0] - p[0], q[1] - p[1]], w = [p[0] - bh[0], p[1] - bh[1]];
    const a2 = A[0] * d[0] * d[0] + 2 * A[1] * d[0] * d[1] + A[2] * d[1] * d[1];
    const a1 = A[0] * w[0] * d[0] + A[1] * (w[0] * d[1] + w[1] * d[0]) + A[2] * w[1] * d[1];
    const s = Math.max(0, Math.min(1, -a1 / a2));
    probar([p[0] + s * d[0], p[1] + s * d[1]]);
  }
  return mejor;
}

// --- Agrupar sin etiquetas: K-medias (ML2, diap. 8) ---
// personas(60, 4) → 120 personas simuladas: altura (cm), peso (kg) y grupo real (0 o 1), que el algoritmo no ve.
function personas(porGrupo, semilla) {
  const azar = azarConSemilla(semilla), lista = [];
  for (let i = 0; i < porGrupo; i++) { const a = 160 + 6.2 * normalAzar(azar); lista.push({ alt: a, peso: 58 + 0.75 * (a - 160) + 6.5 * normalAzar(azar), grupo: 0 }); }
  for (let i = 0; i < porGrupo; i++) { const a = 173 + 6.8 * normalAzar(azar); lista.push({ alt: a, peso: 76 + 0.85 * (a - 173) + 8 * normalAzar(azar), grupo: 1 }); }
  return lista;
}
const distancia2 = (p, q) => (p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]);
// asignar(puntos, centros) → para cada punto, el número del centro más cercano.
function asignar(pts, centros) { return pts.map(p => { let k = 0; centros.forEach((c, i) => { if (distancia2(p, c) < distancia2(p, centros[k])) k = i; }); return k; }); }
// moverCentros(puntos, asignación, centros) → cada centro pasa al promedio de sus puntos.
function moverCentros(pts, asig, centros) {
  return centros.map((c, k) => { const mios = pts.filter((_, i) => asig[i] === k); return mios.length ? [promedio(mios.map(p => p[0])), promedio(mios.map(p => p[1]))] : c; });
}
// inercia → suma de distancias al cuadrado de cada punto a su centro: lo que K-medias reduce en cada paso.
function inercia(pts, asig, centros) { return pts.reduce((s, p, i) => s + distancia2(p, centros[asig[i]]), 0); }

// ---- fin del cálculo puro ----


/* ============================================================
   PROCESO 1: Laboratorio 1 · Agrupar sin etiquetas o clasificar con etiquetas
   Insumo:    120 personas simuladas (altura y peso), con un grupo real oculto
   Resultado: K-medias paso a paso (sin etiquetas) o una frontera aprendida de las etiquetas
   ============================================================ */
function labGrupos() {
  const lienzo = document.getElementById('grupos-lienzo'); if (!lienzo) return;
  const lectura = document.getElementById('grupos-lectura'), leyenda = document.getElementById('grupos-leyenda');
  const bModo = Array.from(document.querySelectorAll('#demo-grupos [data-modo]')), bK = Array.from(document.querySelectorAll('#demo-grupos [data-k]'));
  const zonaK = document.getElementById('grupos-zona-k');
  const gente = personas(60, SEMILLA.grupos);
  const eA = { mu: promedio(gente.map(p => p.alt)), s: desviacion(gente.map(p => p.alt)) }, eP = { mu: promedio(gente.map(p => p.peso)), s: desviacion(gente.map(p => p.peso)) };
  const pts = gente.map(p => [(p.alt - eA.mu) / eA.s, (p.peso - eP.mu) / eP.s]);     // estandarizados: altura y peso pesan lo mismo en la distancia
  const COLORES = ['--g-serie1', '--g-serie2', '--g-serie3', '--g-serie4'];
  let modo = 'sin', K = 2, vuelta = 0, centros, asig = null, pasos = 0, quieto = false, nueva = null, g;
  const real = [0, 1].map(k => { const mios = pts.filter((_, i) => gente[i].grupo === k); return [promedio(mios.map(p => p[0])), promedio(mios.map(p => p[1]))]; });

  function reiniciar() {
    const azar = azarConSemilla(SEMILLA.grupos * 100 + K * 10 + vuelta);
    centros = barajar(pts, azar).slice(0, K).map(p => p.slice()); asig = null; pasos = 0; quieto = false;
  }
  // paso: asigna cada punto a su centro más cercano y luego mueve los centros
  function paso() {
    const antes = asig ? asig.join('') : '';
    asig = asignar(pts, centros); centros = moverCentros(pts, asig, centros); pasos++;
    const despues = asignar(pts, centros).join('');
    quieto = despues === asig.join('') && antes === asig.join('');
    asig = asignar(pts, centros);
  }
  // coincidencia: porcentaje de personas cuyo grupo de K-medias coincide con el grupo real (solo con K = 2)
  function coincidencia() {
    const igual = gente.filter((p, i) => asig[i] === p.grupo).length;
    return Math.max(igual, gente.length - igual) / gente.length;
  }
  function dibujar() {
    g = new Grafico(lienzo, { prop: 0.5, min: 280, max: 420, x: [140, 196], y: [32, 112], m: { i: 46, d: 14, s: 16, b: 46 } });
    g.ejes({ xt: rango(140, 190, 10), yt: rango(40, 110, 10), ex: 'altura (cm)', ey: 'peso (kg)' });
    const X = z => eA.mu + z * eA.s, Y = z => eP.mu + z * eP.s;
    if (modo === 'sin') {
      pts.forEach((p, i) => g.punto(X(p[0]), Y(p[1]), { r: 4, color: asig ? css(COLORES[asig[i]]) : css('--g-eje'), alfa: 0.85 }));
      centros.forEach((c, k) => { g.punto(X(c[0]), Y(c[1]), { r: 9, color: css(COLORES[k]), borde: css('--tinta') }); g.texto('centro ' + (k + 1), X(c[0]) + 1.2, Y(c[1]) + 3.5, { tam: 11, peso: 700, fondo: true }); });
      leyenda.innerHTML = '<span style="--c:var(--g-eje)">Persona sin etiqueta</span><span style="--c:var(--tinta)">Centro de un grupo (círculo grande)</span>';
      let t = pasos === 0 ? 'Los ' + K + ' centros empiezan en personas elegidas al azar. Nadie le dijo al algoritmo qué grupos existen.' :
        'Paso ' + pasos + '. Suma de distancias al cuadrado dentro de los grupos: ' + m(teX(inercia(pts, asig, centros), 1)) + ' (en unidades estandarizadas).';
      if (quieto) t += '<br><b>Ya nada cambia:</b> el algoritmo terminó.' + (K === 2 ? ' Sus dos grupos coinciden con el grupo real, que nunca vio, en ' + pct(coincidencia(), 0) + ' de las personas.' : ' Con ' + m('K = ' + K) + ' el algoritmo arma ' + K + ' grupos, aunque nada en los datos diga que existen ' + K + '.');
      lectura.innerHTML = t;
    } else {
      // Con etiquetas: se aprende el centro de cada grupo real; la frontera queda a la misma distancia de los dos.
      const pm = [(real[0][0] + real[1][0]) / 2, (real[0][1] + real[1][1]) / 2], d = [real[1][0] - real[0][0], real[1][1] - real[0][1]];
      const frontera = [-6, 6].map(s => [X(pm[0] - s * d[1]), Y(pm[1] + s * d[0])]);
      g.recortar(); g.linea(frontera, { color: css('--tinta'), ancho: 1.8, guion: [6, 4] }); g.soltar();
      pts.forEach((p, i) => g.punto(X(p[0]), Y(p[1]), { r: 4, color: css(COLORES[gente[i].grupo]), alfa: 0.85 }));
      const acierta = gente.filter((p, i) => asignar([pts[i]], real)[0] === p.grupo).length / gente.length;
      leyenda.innerHTML = '<span style="--c:var(--g-serie1)">Etiqueta: mujer</span><span style="--c:var(--g-serie2)">Etiqueta: hombre</span><span style="--c:var(--tinta)">Frontera aprendida</span>';
      let t = 'Ahora cada persona trae su etiqueta. El modelo aprende una frontera y acierta la etiqueta del ' + pct(acierta, 0) + ' de estas 120 personas.';
      if (nueva) {
        const z = [(nueva[0] - eA.mu) / eA.s, (nueva[1] - eP.mu) / eP.s], k = asignar([z], real)[0];
        g.punto(nueva[0], nueva[1], { r: 8, color: css(COLORES[k]), borde: css('--tinta') });
        t += '<br><b>Persona nueva</b> de ' + num(nueva[0], 0) + ' cm y ' + num(nueva[1], 0) + ' kg: el modelo predice «' + (k ? 'hombre' : 'mujer') + '».';
      } else t += '<br>Haz clic en el gráfico para poner una persona nueva.';
      lectura.innerHTML = t;
    }
  }
  bModo.forEach(b => b.addEventListener('click', () => {
    modo = b.dataset.modo; bModo.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    zonaK.style.display = modo === 'sin' ? '' : 'none'; dibujar();
  }));
  bK.forEach(b => b.addEventListener('click', () => { K = Number(b.dataset.k); bK.forEach(x => x.setAttribute('aria-pressed', String(x === b))); reiniciar(); dibujar(); }));
  document.getElementById('grupos-paso').addEventListener('click', () => { if (!quieto) paso(); dibujar(); });
  document.getElementById('grupos-todo').addEventListener('click', () => { let tope = 60; while (!quieto && tope--) paso(); dibujar(); });
  document.getElementById('grupos-reiniciar').addEventListener('click', () => { vuelta++; reiniciar(); dibujar(); });
  arrastrar(lienzo, (px, py) => { if (modo !== 'con' || !g) return; nueva = [Math.max(141, Math.min(195, g.invX(px))), Math.max(33, Math.min(111, g.invY(py)))]; dibujar(); });
  reiniciar();
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 2: Laboratorio 2 · El modelo que memoriza
   Insumo:    30 casos de entrenamiento y 1 000 casos de prueba de un «mundo» elegido
   Resultado: el polinomio ajustado y las curvas de error de entrenamiento y de prueba por grado
   ============================================================ */
function labFlexibilidad() {
  const lienzoD = document.getElementById('flex-datos'); if (!lienzoD) return;
  const lienzoE = document.getElementById('flex-error'), lectura = document.getElementById('flex-lectura');
  const cg = document.getElementById('flex-grado'), og = document.getElementById('flex-grado-out'), bVerdad = document.getElementById('flex-verdad');
  const botones = Array.from(document.querySelectorAll('#demo-flex [data-mundo]'));
  const N = 30, GMAX = 12;
  let clave = 'suave', semilla = SEMILLA.flex, verVerdad = false, datos, prueba, curvas;
  function preparar() {
    datos = muestra(MUNDOS[clave], N, semilla); prueba = muestra(MUNDOS[clave], 1000, 9000 + semilla);
    curvas = curvasError(datos, prueba, GMAX);
  }
  function dibujar() {
    const M = MUNDOS[clave], gr = Number(cg.value), pred = ajustar(datos.xs, datos.ys, gr), s2 = M.sigma * M.sigma;
    og.textContent = gr;
    const gd = new Grafico(lienzoD, { prop: 0.8, min: 250, max: 400, x: [0, 100], y: M.y, m: { i: 40, d: 12, s: 14, b: 46 } });
    gd.ejes({ xt: rango(0, 100, 20), yt: marcas(M.y[0], M.y[1], 5), ex: 'x', ey: 'y' });
    if (verVerdad) gd.funcion(M.f, { color: css('--tinta'), ancho: 1.6, guion: [5, 4] });
    gd.funcion(pred, { color: css('--g-serie1'), ancho: 2.6 });
    datos.xs.forEach((x, i) => gd.punto(x, datos.ys[i], { r: 3.8, color: css('--g-serie2'), borde: css('--papel-2') }));
    const ge = new Grafico(lienzoE, { prop: 0.8, min: 250, max: 400, x: [0.5, GMAX + 0.5], y: [0, M.tope], m: { i: 40, d: 12, s: 14, b: 46 } });
    ge.ejes({ xt: rango(1, GMAX, 1), yt: marcas(0, M.tope, 4), fy: v => num(v, M.tope < 10 ? 1 : 0), ex: 'grado (flexibilidad)', ey: 'error cuadrático medio', rejillaX: false });
    ge.rect(gr - 0.5, 0, gr + 0.5, M.tope, css('--g-relleno'));
    ge.linea([[0.5, s2], [GMAX + 0.5, s2]], { color: css('--g-eje'), ancho: 1.3, guion: [3, 4] });
    ge.textoPx('error irreducible', ge.x1 - 4, ge.Y(s2) + 10, { al: 'right', color: css('--tinta-suave'), tam: 11 });
    ge.recortar();
    ge.linea(curvas.ent.map((v, i) => [i + 1, v]), { color: css('--g-serie1'), ancho: 2.2 });
    ge.linea(curvas.pru.map((v, i) => [i + 1, v]), { color: css('--g-serie4'), ancho: 2.2 });
    ge.soltar();
    curvas.ent.forEach((v, i) => ge.punto(i + 1, v, { r: i + 1 === gr ? 5.5 : 2.6, color: css('--g-serie1') }));
    curvas.pru.forEach((v, i) => { if (v <= M.tope) ge.punto(i + 1, v, { r: i + 1 === gr ? 5.5 : 2.6, color: css('--g-serie4') }); });
    const mejor = indiceMinimo(curvas.pru) + 1, e = curvas.ent[gr - 1], p = curvas.pru[gr - 1];
    lectura.innerHTML = 'Grado ' + gr + ' (' + (gr + 1) + ' parámetros). Error de entrenamiento: ' + m(teX(e, 2)) + '. Error de prueba: ' + m(teX(p, p > 99 ? 0 : 2)) + '.' +
      (p > M.tope ? ' El error de prueba se sale del gráfico.' : '') +
      '<br>' + (gr === mejor ? '<b>Este es el grado con el menor error de prueba.</b>' :
        gr < mejor ? 'El modelo es demasiado rígido: falla en la muestra y en los casos nuevos (<b>subajuste</b>). El menor error de prueba está en el grado ' + mejor + '.' :
        'El modelo persigue el ruido de sus 30 casos: baja el error de entrenamiento, pero sube el de prueba (<b>sobreajuste</b>). El menor error de prueba está en el grado ' + mejor + '.');
  }
  botones.forEach(b => b.addEventListener('click', () => { clave = b.dataset.mundo; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b))); preparar(); dibujar(); }));
  cg.addEventListener('input', dibujar);
  bVerdad.addEventListener('click', () => { verVerdad = !verVerdad; bVerdad.setAttribute('aria-pressed', String(verVerdad)); dibujar(); });
  document.getElementById('flex-otra').addEventListener('click', () => { semilla++; preparar(); dibujar(); });
  preparar();
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 3: Laboratorio 3 · Sesgo y varianza
   Insumo:    200 muestras de entrenamiento distintas del mismo mundo
   Resultado: 40 curvas ajustadas, su promedio frente a la verdad y la descomposición del error por grado
   ============================================================ */
function labSesgoVarianza() {
  const lienzoC = document.getElementById('sv-curvas'); if (!lienzoC) return;
  const lienzoB = document.getElementById('sv-barras'), lectura = document.getElementById('sv-lectura');
  const cg = document.getElementById('sv-grado'), og = document.getElementById('sv-grado-out');
  const botones = Array.from(document.querySelectorAll('#demo-sv [data-mundo]'));
  const N = 30, GMAX = 8, REP = 200, VISIBLES = 40, memoria = {};
  let clave = 'suave', x0 = 30, gc = null;
  const estudio = () => memoria[clave] || (memoria[clave] = sesgoVarianza(MUNDOS[clave], N, GMAX, REP, VISIBLES, SEMILLA.sv));
  function dibujar() {
    const M = MUNDOS[clave], S = estudio(), gr = Number(cg.value), G = S.grados[gr - 1], s2 = M.sigma * M.sigma, i0 = Math.round(x0);
    og.textContent = gr;
    gc = new Grafico(lienzoC, { prop: 0.8, min: 250, max: 400, x: [0, 100], y: M.y, m: { i: 40, d: 12, s: 14, b: 46 } });
    gc.ejes({ xt: rango(0, 100, 20), yt: marcas(M.y[0], M.y[1], 5), ex: 'x', ey: 'y' });
    gc.recortar();
    G.curvas.forEach(c => gc.linea(c.map((v, i) => [S.xs[i], v]), { color: css('--g-serie2'), ancho: 1, alfa: 0.3 }));
    gc.linea(S.verdad.map((v, i) => [S.xs[i], v]), { color: css('--tinta'), ancho: 1.8, guion: [5, 4] });
    gc.linea(G.media.map((v, i) => [S.xs[i], v]), { color: css('--g-serie1'), ancho: 2.8 });
    gc.linea([[x0, M.y[0]], [x0, M.y[1]]], { color: css('--g-serie4'), ancho: 1.6 });
    gc.soltar();
    gc.textoPx('x₀ = ' + num(i0, 0), gc.X(x0) + (x0 > 80 ? -6 : 6), gc.y1 + 8, { al: x0 > 80 ? 'right' : 'left', color: css('--g-serie4'), peso: 700, fondo: true });
    const totales = S.grados.map(q => s2 + q.sesgo2Medio + q.varMedia), tope = M.topeSV;
    const gb = new Grafico(lienzoB, { prop: 0.8, min: 250, max: 400, x: [0.4, GMAX + 0.6], y: [0, tope], m: { i: 40, d: 12, s: 22, b: 46 } });
    gb.ejes({ xt: rango(1, GMAX, 1), yt: rango(0, tope, tope > 20 ? 5 : 2), fy: v => num(v, 0), ex: 'grado (flexibilidad)', ey: 'error de prueba esperado', rejillaX: false });
    gb.recortar();
    S.grados.forEach((q, i) => {
      const a = i + 1 === gr ? 1 : 0.5;
      gb.rect(i + 0.66, 0, i + 1.34, s2, css('--g-eje'), a);
      gb.rect(i + 0.66, s2, i + 1.34, s2 + q.sesgo2Medio, css('--g-serie1'), a);
      gb.rect(i + 0.66, s2 + q.sesgo2Medio, i + 1.34, s2 + q.sesgo2Medio + q.varMedia, css('--g-serie2'), a);
    });
    gb.soltar();
    // Las barras que no caben llevan su valor escrito arriba.
    totales.forEach((v, i) => { if (v > tope) gb.textoPx(num(v, 0) + ' ↑', gb.X(i + 1), gb.y1 - 9, { al: 'center', tam: 11, peso: 700, color: css('--g-serie2') }); });
    const sesgo = G.media[i0] - S.verdad[i0], mejor = indiceMinimo(totales) + 1;
    lectura.innerHTML = 'En ' + m('x_0 = ' + i0) + ', con grado ' + gr + ': la verdad es ' + m(teX(S.verdad[i0], 2)) + ' y el promedio de las 200 predicciones es ' + m(teX(G.media[i0], 2)) + '.<br>' +
      m('\\underbrace{' + teX(G.varianza[i0], 3) + '}_{\\text{varianza}} + \\underbrace{' + teX(sesgo * sesgo, 3) + '}_{\\text{sesgo}^2} + \\underbrace{' + teX(s2, 0) + '}_{\\operatorname{Var}(\\epsilon)} = ' + teX(sesgo * sesgo + G.varianza[i0] + s2, 3)) +
      '<br>En promedio sobre todo ' + m('x') + ': varianza ' + m(teX(G.varMedia, 3)) + ', ' + m('\\text{sesgo}^2') + ' ' + m(teX(G.sesgo2Medio, 3)) + ', total ' + m(teX(totales[gr - 1], 3)) + '. El menor total está en el grado ' + mejor + '.';
  }
  botones.forEach(b => b.addEventListener('click', () => { clave = b.dataset.mundo; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b))); dibujar(); }));
  cg.addEventListener('input', dibujar);
  arrastrar(lienzoC, px => { if (!gc) return; x0 = Math.max(0, Math.min(100, gc.invX(px))); dibujar(); });
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 4: Laboratorio 4 · Tres maneras de partir la muestra
   Insumo:    una sola muestra de 40 casos (mundo «curva suave»)
   Resultado: el dibujo de la partición y el error estimado por grado, frente al error de prueba verdadero
   ============================================================ */
function labValidacion() {
  const lienzoP = document.getElementById('cv-particion'); if (!lienzoP) return;
  const lienzoE = document.getElementById('cv-error'), lectura = document.getElementById('cv-lectura');
  const botones = Array.from(document.querySelectorAll('#demo-cv [data-metodo]')), bSortear = document.getElementById('cv-sortear');
  const N = 40, GMAX = 10, M = MUNDOS.suave, datos = muestra(M, N, SEMILLA.cv * 31), prueba = muestra(M, 2000, SEMILLA.cv * 31 + 9000);
  const verdadero = curvasError(datos, prueba, GMAX).pru;
  const METODOS = { mitad: { K: 2, nombre: 'conjunto de validación' }, k5: { K: 5, nombre: 'validación cruzada en 5 grupos' }, k10: { K: 10, nombre: 'validación cruzada en 10 grupos' }, loocv: { K: N, nombre: 'dejar uno fuera (LOOCV)' } };
  let metodo = 'mitad', sorteos = 0, intentos = [];
  // sortear: arma una partición nueva y calcula el error estimado para cada grado
  function sortear() {
    const azar = azarConSemilla(SEMILLA.cv * 1000 + sorteos * 17 + METODOS[metodo].K); sorteos++;
    let grupos = particion(N, METODOS[metodo].K, azar);
    if (metodo === 'mitad') grupos = [grupos[0]];          // solo una mitad valida; la otra entrena
    const curva = []; for (let g = 1; g <= GMAX; g++) curva.push(validacionCruzada(datos, g, grupos));
    intentos.push({ grupos, curva }); if (intentos.length > 10) intentos.shift();
  }
  function dibujar() {
    const actual = intentos[intentos.length - 1], filas = actual.grupos.length, ver = Math.min(filas, 8);
    const gp = new Grafico(lienzoP, { prop: 0.8, min: 250, max: 400, x: [0, N], y: [0, 9], m: { i: 70, d: 10, s: 30, b: 34 } });
    gp.textoPx('Cada casilla es un caso de la muestra (1 a ' + N + ')', gp.x0, 12, { tam: 11.5, color: css('--tinta-suave') });
    for (let f = 0; f < ver; f++) {
      const fila = filas > 8 && f === 7 ? filas - 1 : f, fuera = new Set(actual.grupos[fila]), y = 8.6 - f * 1.05;
      if (filas > 8 && f === 6) { gp.textoPx('⋮  y así hasta el ajuste ' + filas, gp.x0, gp.Y(y - 0.4), { tam: 12, color: css('--tinta-suave') }); continue; }
      gp.textoPx('Ajuste ' + (fila + 1), gp.x0 - 8, gp.Y(y - 0.4), { al: 'right', tam: 11.5, color: css('--tinta-suave') });
      for (let i = 0; i < N; i++) gp.rect(i + 0.08, y - 0.8, i + 0.92, y, css(fuera.has(i) ? '--g-serie2' : '--g-serie1'), fuera.has(i) ? 1 : 0.35);
    }
    const tope = 5, ge = new Grafico(lienzoE, { prop: 0.8, min: 250, max: 400, x: [0.5, GMAX + 0.5], y: [0, tope], m: { i: 40, d: 12, s: 14, b: 46 } });
    ge.ejes({ xt: rango(1, GMAX, 1), yt: rango(0, tope, 1), fy: v => num(v, 0), ex: 'grado (flexibilidad)', ey: 'error estimado', rejillaX: false });
    ge.recortar();
    intentos.slice(0, -1).forEach(t => ge.linea(t.curva.map((v, i) => [i + 1, v]), { color: css('--g-serie2'), ancho: 1.3, alfa: 0.45 }));
    ge.linea(verdadero.map((v, i) => [i + 1, v]), { color: css('--g-serie4'), ancho: 2, guion: [6, 4] });
    ge.linea(actual.curva.map((v, i) => [i + 1, v]), { color: css('--g-serie2'), ancho: 2.8 });
    ge.soltar();
    const elegido = indiceMinimo(actual.curva) + 1, ideal = indiceMinimo(verdadero) + 1;
    if (actual.curva[elegido - 1] <= tope) ge.punto(elegido, actual.curva[elegido - 1], { r: 6, color: css('--g-serie2'), borde: css('--tinta') });
    const elegidos = intentos.map(t => indiceMinimo(t.curva) + 1);
    let t = 'Método: ' + METODOS[metodo].nombre + '. Esta partición elige el <b>grado ' + elegido + '</b> (error estimado: ' + m(teX(actual.curva[elegido - 1], 2)) + '). ' +
      'El error de prueba verdadero, que aquí conocemos porque es una simulación, es menor en el grado ' + ideal + '.<br>' +
      'Costo: ' + filas + (filas === 1 ? ' ajuste' : ' ajustes') + ' por cada grado; ' + (filas * GMAX) + ' modelos para comparar 10 grados.';
    if (metodo === 'loocv') t += '<br>LOOCV no depende del azar: solo hay una manera de dejar fuera a cada caso. Por eso no hay nada que sortear.';
    else if (intentos.length > 1) t += '<br>Grados elegidos en ' + intentos.length + ' particiones: ' + elegidos.join(', ') + '.';
    lectura.innerHTML = t;
    bSortear.disabled = metodo === 'loocv';
  }
  botones.forEach(b => b.addEventListener('click', () => { metodo = b.dataset.metodo; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b))); intentos = []; sorteos = 0; sortear(); dibujar(); }));
  bSortear.addEventListener('click', () => { if (metodo !== 'loocv') { sortear(); dibujar(); } });
  sortear();
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 5: Laboratorio 5 · El bootstrap
   Insumo:    una muestra de 100 pares de retornos (X, Y); el valor verdadero es α = 0,6
   Resultado: remuestras con reemplazo, el histograma de sus α̂ y su desviación estándar
   ============================================================ */
function labBootstrap() {
  const lienzoN = document.getElementById('boot-nube'); if (!lienzoN) return;
  const lienzoH = document.getElementById('boot-hist'), lectura = document.getElementById('boot-lectura'), filas = document.getElementById('boot-filas');
  const N = 100, B = 1000;
  let semilla = SEMILLA.boot, original, azar, ultima = null, boot = [], poblacion = [];
  function nueva() { original = retornos(N, azarConSemilla(semilla * 13)); azar = azarConSemilla(semilla * 13 + 1); ultima = null; boot = []; poblacion = []; }
  function dibujar() {
    const gn = new Grafico(lienzoN, { prop: 0.8, min: 250, max: 400, x: [-3.4, 3.4], y: [-3.8, 3.8], m: { i: 40, d: 12, s: 14, b: 46 } });
    gn.ejes({ xt: rango(-3, 3, 1), yt: rango(-3, 3, 1), ex: 'retorno de X', ey: 'retorno de Y' });
    const veces = new Array(N).fill(ultima ? 0 : 1);
    if (ultima) ultima.indices.forEach(i => { veces[i]++; });
    original.forEach((p, i) => {
      if (veces[i] === 0) gn.punto(p[0], p[1], { r: 3.2, color: css('--g-eje'), hueco: true });
      else gn.punto(p[0], p[1], { r: 2.2 + 1.9 * veces[i], color: css('--g-serie1'), alfa: 0.75 });
    });
    // conteos: lista de valores → cuántos caen en cada uno de los 40 intervalos de ancho 0,02 entre 0,2 y 1
    const conteos = vals => { const c = new Array(40).fill(0); vals.forEach(v => { const k = Math.floor((v - 0.2) / 0.02); if (k >= 0 && k < 40) c[k]++; }); return c; };
    const cB = conteos(boot), cP = conteos(poblacion), alto = Math.max(10, 1.2 * Math.max.apply(null, cB.concat(cP)));
    const gh = new Grafico(lienzoH, { prop: 0.8, min: 250, max: 400, x: [0.2, 1], y: [0, alto], m: { i: 40, d: 12, s: 14, b: 46 } });
    gh.ejes({ xt: rango(0.2, 1, 0.1), yt: marcas(0, alto * 0.95, 4), fx: v => num(v, 1), ex: 'α estimado', ey: 'veces' });
    const barras = (c, color, alfaC) => c.forEach((v, k) => { if (v) gh.rect(0.2 + k * 0.02 + 0.002, 0, 0.2 + (k + 1) * 0.02 - 0.002, v, color, alfaC); });
    gh.recortar();
    barras(cP, css('--g-serie2'), 0.55); barras(cB, css('--g-serie1'), 0.6);
    gh.linea([[0.6, 0], [0.6, alto]], { color: css('--g-serie4'), ancho: 2 });
    const a0 = alfa(original);
    gh.linea([[a0, 0], [a0, alto]], { color: css('--tinta'), ancho: 1.6, guion: [5, 4] });
    gh.soltar();
    gh.textoPx('verdadero: 0,6', gh.X(0.6) - 5, gh.y1 + 8, { al: 'right', color: css('--g-serie4'), peso: 700, tam: 11.5, fondo: true });
    gh.textoPx('tu muestra: ' + num(a0, 3), gh.X(a0) + 5, gh.y1 + 24, { al: a0 > 0.8 ? 'right' : 'left', tam: 11.5, peso: 700, fondo: true });
    let t = 'Tu única muestra de 100 pares da ' + m('\\hat\\alpha = ' + teX(a0, 3)) + '. ¿Cuánto cambiaría con otra muestra? No tienes otra.';
    if (ultima) {
      const distintas = veces.filter(v => v > 0).length;
      t += '<br><b>Última remuestra:</b> ' + distintas + ' filas distintas de 100 (' + (100 - distintas) + ' no salieron; ' + veces.filter(v => v > 1).length + ' se repiten). Da ' + m('\\hat\\alpha^{*} = ' + teX(alfa(ultima.pts), 3)) + '.';
      filas.textContent = 'Primeras 12 filas sorteadas: ' + ultima.indices.slice(0, 12).map(i => i + 1).join(', ') + ', …';
    } else filas.textContent = 'Los puntos grandes salieron varias veces en la remuestra; los huecos no salieron.';
    if (boot.length > 1) t += '<br><b>Bootstrap</b> (' + num(boot.length, 0) + ' remuestras de tu muestra): desviación estándar de ' + m('\\hat\\alpha^{*}') + ' = ' + m(teX(desviacion(boot), 3)) + '.';
    if (poblacion.length) t += '<br><b>Muestras nuevas de la población</b> (' + num(poblacion.length, 0) + ', solo posible en una simulación): desviación estándar de ' + m('\\hat\\alpha') + ' = ' + m(teX(desviacion(poblacion), 3)) + '.';
    lectura.innerHTML = t;
  }
  document.getElementById('boot-una').addEventListener('click', () => { ultima = remuestra(original, azar); boot.push(alfa(ultima.pts)); dibujar(); });
  // Las 1 000 remuestras usan su propio azar con semilla fija: el resultado no depende de cuántas veces pulsaste «Una remuestra».
  document.getElementById('boot-mil').addEventListener('click', () => { const az = azarConSemilla(semilla * 13 + 1); boot = []; for (let b = 0; b < B; b++) { ultima = remuestra(original, az); boot.push(alfa(ultima.pts)); } dibujar(); });
  document.getElementById('boot-poblacion').addEventListener('click', () => { const az = azarConSemilla(semilla * 13 + 2); poblacion = []; for (let b = 0; b < B; b++) poblacion.push(alfa(retornos(N, az))); dibujar(); });
  document.getElementById('boot-otra').addEventListener('click', () => { semilla++; nueva(); dibujar(); });
  nueva();
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 6: Laboratorio 6 · Encoger los coeficientes
   Insumo:    40 casos y 20 variables; un «mundo» donde influyen 2 y otro donde influyen las 20
   Resultado: los coeficientes de Ridge o de Lasso para cada λ y sus errores de entrenamiento,
              de prueba y de validación cruzada
   ============================================================ */
function labEncoger() {
  const lienzoC = document.getElementById('enc-caminos'); if (!lienzoC) return;
  const lienzoE = document.getElementById('enc-error'), lectura = document.getElementById('enc-lectura');
  const cl = document.getElementById('enc-lambda'), ol = document.getElementById('enc-lambda-out');
  const bMetodo = Array.from(document.querySelectorAll('#demo-encoger [data-metodo]')), bMundo = Array.from(document.querySelectorAll('#demo-encoger [data-mundo]'));
  const N = 40, P = 20, LOGS = rango(-1, 3.2, 0.07), memoria = {};
  let metodo = 'lasso', mundo = 'pocas';
  cl.max = LOGS.length - 1;
  const estudio = () => memoria[mundo] || (memoria[mundo] = estudioEncogimiento(mundo, N, P, LOGS, SEMILLA.enc));
  const fLambda = v => { const l = Math.pow(10, v); return num(l, l < 1 ? 2 : l < 10 ? 1 : 0); };
  function dibujar() {
    const S = estudio(), k = Number(cl.value), camino = S.caminos[metodo], b = camino[k], xr = [LOGS[0], LOGS[LOGS.length - 1]];
    ol.textContent = fLambda(LOGS[k]);
    let lo = 0, hi = 0; S.caminos.ridge.concat(S.caminos.lasso).forEach(f => f.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    const gc = new Grafico(lienzoC, { prop: 0.8, min: 250, max: 400, x: xr, y: [lo * 1.08, hi * 1.08], m: { i: 40, d: 12, s: 14, b: 46 } });
    gc.ejes({ xt: [-1, 0, 1, 2, 3], yt: marcas(lo, hi, 5), fx: fLambda, fy: v => num(v, 0), ex: 'λ (escala logarítmica)', ey: 'coeficiente' });
    gc.recortar();
    for (let j = P - 1; j >= 0; j--) {
      const senal = S.beta[j] !== 0 && mundo === 'pocas';
      gc.linea(camino.map((f, i) => [LOGS[i], f[j]]), { color: css(senal ? (j === 0 ? '--g-serie1' : '--g-serie2') : '--g-eje'), ancho: senal ? 2.6 : 1.2, alfa: senal ? 1 : 0.75 });
    }
    gc.linea([[LOGS[k], lo * 1.08], [LOGS[k], hi * 1.08]], { color: css('--g-serie4'), ancho: 1.8 });
    gc.soltar();
    b.forEach((v, j) => gc.punto(LOGS[k], v, { r: v === 0 ? 2 : 3.4, color: css(S.beta[j] !== 0 && mundo === 'pocas' ? (j === 0 ? '--g-serie1' : '--g-serie2') : '--g-eje') }));
    const tope = Math.min(40, Math.max(S.mcoPru * 1.25, 14)), ge = new Grafico(lienzoE, { prop: 0.8, min: 250, max: 400, x: xr, y: [0, tope], m: { i: 40, d: 12, s: 14, b: 46 } });
    ge.ejes({ xt: [-1, 0, 1, 2, 3], yt: marcas(0, tope, 4), fx: fLambda, ex: 'λ (escala logarítmica)', ey: 'error cuadrático medio' });
    ge.recortar();
    ge.linea(S.ent[metodo].map((v, i) => [LOGS[i], v]), { color: css('--g-serie1'), ancho: 2.2 });
    ge.linea(S.cv[metodo].map((v, i) => [LOGS[i], v]), { color: css('--g-serie2'), ancho: 2.2, guion: [6, 4] });
    ge.linea(S.pru[metodo].map((v, i) => [LOGS[i], v]), { color: css('--g-serie4'), ancho: 2.2 });
    ge.linea([[LOGS[k], 0], [LOGS[k], tope]], { color: css('--g-serie4'), ancho: 1.8 });
    ge.soltar();
    const kc = S.mejorCV[metodo];
    if (S.cv[metodo][kc] <= tope) { ge.punto(LOGS[kc], S.cv[metodo][kc], { r: 6, color: css('--g-serie2'), borde: css('--tinta') }); ge.textoPx('λ elegido', ge.X(LOGS[kc]), ge.Y(S.cv[metodo][kc]) - 14, { al: 'center', tam: 11, peso: 700, fondo: true }); }
    const vivos = b.filter(v => v !== 0).length, nombre = metodo === 'lasso' ? 'Lasso' : 'Ridge';
    lectura.innerHTML = nombre + ' con ' + m('\\lambda = ' + teX(Math.pow(10, LOGS[k]), Math.pow(10, LOGS[k]) < 10 ? 2 : 0)) + ': <b>' + vivos + ' de 20</b> coeficientes distintos de cero.' +
      ' Error de entrenamiento: ' + m(teX(S.ent[metodo][k], 2)) + '. Error de prueba: ' + m(teX(S.pru[metodo][k], 2)) + '.<br>' +
      'Sin castigo (mínimos cuadrados): entrenamiento ' + m(teX(S.mcoEnt, 2)) + ', prueba ' + m(teX(S.mcoPru, 2)) + '. Error irreducible: ' + m(teX(S.sigma * S.sigma, 0)) + '.' +
      (k === kc ? '<br><b>Este es el ' + m('\\lambda') + ' que elige la validación cruzada.</b>' : '');
  }
  bMetodo.forEach(b => b.addEventListener('click', () => { metodo = b.dataset.metodo; bMetodo.forEach(x => x.setAttribute('aria-pressed', String(x === b))); dibujar(); }));
  bMundo.forEach(b => b.addEventListener('click', () => { mundo = b.dataset.mundo; bMundo.forEach(x => x.setAttribute('aria-pressed', String(x === b))); dibujar(); }));
  cl.addEventListener('input', dibujar);
  document.getElementById('enc-cv').addEventListener('click', () => { cl.value = estudio().mejorCV[metodo]; dibujar(); });
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 7: Laboratorio 7 · El rombo y el círculo
   Insumo:    dos coeficientes, el mínimo sin castigo β̂ (se puede arrastrar) y un presupuesto
   Resultado: tres vistas de la misma idea: el terreno del error en 3D con la «cerca» del presupuesto,
              el mapa desde arriba y un gráfico que cuantifica cuándo un coeficiente llega a cero
   ============================================================ */
function labRombo() {
  const lienzo = document.getElementById('rombo-lienzo'); if (!lienzo) return;
  const lienzo3d = document.getElementById('rombo-3d'), lienzoQ = document.getElementById('rombo-cuanto');
  const lectura = document.getElementById('rombo-lectura'), cs = document.getElementById('rombo-s'), os = document.getElementById('rombo-s-out');
  const botones = Array.from(document.querySelectorAll('#demo-rombo [data-forma]'));
  const A = [1, -0.62, 1];                       // forma de las elipses: alargadas en diagonal, como en la diapositiva
  const X = [-2, 3.6], Y = [-1.6, 3.4], TS = rango(0.05, 3.2, 0.05), estado = { vista: [-0.5, 0.85] };
  let forma = 'lasso', bh = [0.9, 2.1], g = null, movio = false, memoria = null;
  const error = (x, y) => rssElipse([x, y], bh, A);
  // elipse(nivel) → puntos de la curva donde el error añadido vale «nivel»
  const elipse = nivel => rango(0, 360, 3).map(a => { const u = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)], r = Math.sqrt(nivel / (A[0] * u[0] * u[0] + 2 * A[1] * u[0] * u[1] + A[2] * u[1] * u[1])); return [bh[0] + r * u[0], bh[1] + r * u[1]]; });
  // cerca(forma, t) → puntos del borde de la región permitida (rombo o círculo), sin salir del terreno dibujado
  function cerca(cual, t) {
    const pts = [];
    if (cual === 'ridge') rango(0, 360, 5).forEach(a => pts.push([t * Math.cos(a * Math.PI / 180), t * Math.sin(a * Math.PI / 180)]));
    else { const e = [[t, 0], [0, t], [-t, 0], [0, -t], [t, 0]]; for (let k = 0; k < 4; k++) for (let s = 0; s <= 1.0001; s += 0.05) pts.push([e[k][0] + s * (e[k + 1][0] - e[k][0]), e[k][1] + s * (e[k + 1][1] - e[k][1])]); }
    return pts.map(p => [Math.max(X[0], Math.min(X[1], p[0])), Math.max(Y[0], Math.min(Y[1], p[1]))]);
  }
  // caminos: para cada presupuesto de 0,05 a 3,2, el coeficiente más débil según Lasso y según Ridge
  function caminos(j) {
    const clave = bh.join('|') + j;
    if (!memoria || memoria.clave !== clave) memoria = { clave, lasso: TS.map(t => [t, minimoRestringido('lasso', t, bh, A)[j]]), ridge: TS.map(t => [t, minimoRestringido('ridge', t, bh, A)[j]]) };
    return memoria;
  }
  function terreno(sol, t) {
    // zMax cubre el error más alto del terreno dibujado (unos 33, en una esquina): así no se corta en una meseta.
    superficie3D(lienzo3d, { f: error, x: X, y: Y, zMin: 0, zMax: 34, vista: estado.vista, lineas: [{ pts: cerca(forma, t), color: css('--g-serie3'), ancho: 3.2 }],
      camino: [sol], estrella: bh, rotuloX: 'β₁ →', rotuloY: 'β₂ →', titulo: 'Altura = error · en verde, la cerca · arrastra para girar', nx: 34, ny: 30, altura: 3 });
  }
  function dibujar() {
    const t = Number(cs.value), sol = minimoRestringido(forma, t, bh, A), nivel = rssElipse(sol, bh, A), j = Math.abs(bh[0]) <= Math.abs(bh[1]) ? 0 : 1;
    os.textContent = num(t, 2);
    terreno(sol, t);
    // Mapa desde arriba
    g = new Grafico(lienzo, { prop: 0.86, min: 280, max: 440, x: X, y: Y, m: { i: 36, d: 10, s: 12, b: 44 } });
    // El eje horizontal se ajusta para que una unidad mida lo mismo en las dos direcciones: así el círculo se ve redondo.
    const medio = (X[0] + X[1]) / 2, ancho = (g.x1 - g.x0) * (Y[1] - Y[0]) / (g.y0 - g.y1); g.op.x = [medio - ancho / 2, medio + ancho / 2];
    g.ejes({ xt: rango(-4, 6, 1).filter(v => v > g.op.x[0] && v < g.op.x[1]), yt: rango(-1, 3, 1), ex: 'β₁', ey: 'β₂' });
    const c = g.ctx;
    c.save(); c.beginPath(); c.rect(g.x0, g.y1, g.x1 - g.x0, g.y0 - g.y1); c.clip();
    c.fillStyle = css('--g-serie3'); c.globalAlpha = 0.32; c.beginPath();
    if (forma === 'lasso') [[t, 0], [0, t], [-t, 0], [0, -t]].forEach((p, i) => i ? c.lineTo(g.X(p[0]), g.Y(p[1])) : c.moveTo(g.X(p[0]), g.Y(p[1])));
    else c.arc(g.X(0), g.Y(0), g.X(t) - g.X(0), 0, 2 * Math.PI);
    c.closePath(); c.fill(); c.restore();
    g.recortar();
    g.linea([[g.op.x[0], 0], [g.op.x[1], 0]], { color: css('--g-eje'), ancho: 1 }); g.linea([[0, Y[0]], [0, Y[1]]], { color: css('--g-eje'), ancho: 1 });
    [0.15, 0.6, 1.4, 2.6, 4.2].forEach(n => g.linea(elipse(n), { color: css('--g-serie4'), ancho: 1, alfa: 0.4 }));
    if (nivel > 1e-9) g.linea(elipse(nivel), { color: css('--g-serie4'), ancho: 2.4 });
    g.soltar();
    g.textoPx('★', g.X(bh[0]), g.Y(bh[1]), { al: 'center', color: css('--g-serie4'), tam: 18, peso: 700 });
    g.texto('β̂ sin castigo (arrástralo)', bh[0] + 0.16, bh[1] + 0.3, { tam: 11.5, peso: 700, fondo: true });
    g.punto(sol[0], sol[1], { r: 7, color: css('--g-serie1'), borde: css('--tinta') });
    // Gráfico que cuantifica: el coeficiente más débil según el presupuesto
    const C = caminos(j), tope = Math.max(0.6, Math.abs(bh[j]) * 1.25), signo = bh[j] < 0 ? -1 : 1;
    const gq = new Grafico(lienzoQ, { prop: 0.86, min: 280, max: 440, x: [0, 3.2], y: signo > 0 ? [-0.25 * tope, tope] : [-tope, 0.25 * tope], m: { i: 40, d: 12, s: 12, b: 44 } });
    gq.ejes({ xt: rango(0, 3, 0.5), yt: marcas(gq.op.y[0], gq.op.y[1], 5), fx: v => num(v, 1), fy: v => num(v, 1), ex: 'presupuesto', ey: 'β' + (j ? '₂' : '₁') + ', el coeficiente más débil' });
    gq.linea([[0, 0], [3.2, 0]], { color: css('--g-eje'), ancho: 1.2 });
    gq.recortar();
    gq.linea(C.ridge, { color: css('--g-serie2'), ancho: 2.4, guion: [6, 4] });
    gq.linea(C.lasso, { color: css('--g-serie1'), ancho: 2.8 });
    gq.linea([[t, gq.op.y[0]], [t, gq.op.y[1]]], { color: css('--g-serie4'), ancho: 1.6 });
    gq.soltar();
    const otra = minimoRestringido(forma === 'lasso' ? 'ridge' : 'lasso', t, bh, A);
    gq.punto(t, sol[j], { r: 6, color: css(forma === 'lasso' ? '--g-serie1' : '--g-serie2'), borde: css('--tinta') });
    const ceroDesde = C.lasso.filter(p => Math.abs(p[1]) < 1e-9).map(p => p[0]), tCero = ceroDesde.length ? Math.max.apply(null, ceroDesde) : null;
    if (tCero) gq.textoPx('Lasso: cero exacto hasta ' + num(tCero, 2), gq.X(Math.min(tCero, 1.2)) + 6, gq.Y(0) + (signo > 0 ? 14 : -14), { tam: 11, peso: 700, color: css('--g-serie1'), fondo: true });
    const cero = [Math.abs(sol[0]) < 1e-9, Math.abs(sol[1]) < 1e-9], dentro = nivel < 1e-9;
    let texto = (forma === 'lasso' ? 'Lasso (rombo ' + m('|\\beta_1| + |\\beta_2| \\le ' + teX(t, 2)) + ')' : 'Ridge (círculo ' + m('\\beta_1^2 + \\beta_2^2 \\le ' + teX(t, 2) + '^2') + ')') +
      ': la solución es ' + m('(\\beta_1;\\ \\beta_2) = (' + teX(sol[0], 2) + ';\\ ' + teX(sol[1], 2) + ')') + '. Error añadido: ' + m(teX(nivel, 2)) + '.<br>';
    if (dentro) texto += 'El presupuesto alcanza: ' + m('\\hat\\beta') + ' está dentro de la región y el castigo no cambia nada.';
    else if (cero[0] !== cero[1]) texto += '<b>El punto más bajo de la cerca está en una esquina del rombo:</b> ' + m(cero[0] ? '\\beta_1 = 0' : '\\beta_2 = 0') + ' exacto. Lasso sacó esa variable del modelo.';
    else texto += forma === 'lasso' ? 'El punto más bajo de la cerca está en un lado del rombo: los dos coeficientes siguen vivos. Reduce el presupuesto.' : 'El círculo no tiene esquinas: los dos coeficientes se encogen, pero ninguno llega a cero exacto.';
    if (!dentro) texto += '<br>Con el mismo presupuesto, ' + (forma === 'lasso' ? 'Ridge' : 'Lasso') + ' daría ' + m('(' + teX(otra[0], 2) + ';\\ ' + teX(otra[1], 2) + ')') + '.';
    lectura.innerHTML = texto;
    const caja = document.getElementById('reto-rombo'), ok = document.getElementById('rombo-ok'), pend = document.getElementById('rombo-estado');
    if (caja && movio && forma === 'lasso' && !dentro && cero[0] !== cero[1] && !caja.classList.contains('resuelto')) { if (pend) pend.classList.remove('visible'); if (ok) ok.classList.add('visible'); marcarResuelto(caja); }
  }
  botones.forEach(b => b.addEventListener('click', () => { forma = b.dataset.forma; botones.forEach(x => x.setAttribute('aria-pressed', String(x === b))); dibujar(); }));
  cs.addEventListener('input', () => { movio = true; dibujar(); });
  arrastrar(lienzo, (px, py) => { if (!g) return; bh = [Math.round(20 * Math.max(-1.6, Math.min(3.2, g.invX(px)))) / 20, Math.round(20 * Math.max(-1.2, Math.min(3, g.invY(py)))) / 20]; movio = true; dibujar(); });
  lienzo.style.cursor = 'grab';
  girable(lienzo3d, estado, () => { const t = Number(cs.value); terreno(minimoRestringido(forma, t, bh, A), t); });
  alRedibujar(dibujar);
}

/* ============================================================
   PROCESO 8: Laboratorio 8 · Cinco algoritmos y dos muestras
   Insumo:    tabla 1 de Mullainathan y Spiess (2017): R² en la muestra de entrenamiento y en la de prueba
   Resultado: barras que muestran cuánto pierde cada algoritmo al pasar a casos nuevos
   ============================================================ */
function labCasas() {
  const lienzo = document.getElementById('casas-lienzo'); if (!lienzo) return;
  const lectura = document.getElementById('casas-lectura'), boton = document.getElementById('casas-mostrar');
  const FILAS = [
    { n: 'Mínimos cuadrados', e: 47.3, p: 41.7 }, { n: 'Árbol de regresión', e: 39.6, p: 34.5 }, { n: 'Lasso', e: 46.0, p: 43.3 },
    { n: 'Bosque aleatorio', e: 85.1, p: 45.5 }, { n: 'Ensamble', e: 80.4, p: 45.9 }
  ];
  let verPrueba = false;
  function dibujar() {
    const g = new Grafico(lienzo, { prop: 0.44, min: 260, max: 360, x: [-0.6, 4.6], y: [0, 100], m: { i: 46, d: 12, s: 18, b: 46 } });
    g.ejes({ xt: [], yt: [0, 25, 50, 75, 100], fy: v => num(v, 0) + ' %', ey: 'R²: parte de la variación del precio que el modelo predice', rejillaX: false });
    FILAS.forEach((f, i) => {
      g.rect(i - 0.36, 0, i - 0.02, f.e, css('--g-serie1'), 0.85);
      g.textoPx(num(f.e, 1), g.X(i - 0.19), g.Y(f.e) - 9, { al: 'center', tam: 11.5, peso: 700 });
      if (verPrueba) { g.rect(i + 0.02, 0, i + 0.36, f.p, css('--g-serie4'), 0.85); g.textoPx(num(f.p, 1), g.X(i + 0.19), g.Y(f.p) - 9, { al: 'center', tam: 11.5, peso: 700 }); }
      g.textoPx(f.n, g.X(i), g.y0 + 14, { al: 'center', tam: g.w < 520 ? 9.5 : 11.5, color: css('--tinta-suave') });
    });
    lectura.innerHTML = verPrueba ?
      'En las 41 808 viviendas que ningún algoritmo vio, el bosque aleatorio cae de 85,1 % a 45,5 %: casi 40 puntos eran memoria, no aprendizaje. Aun así queda entre los mejores. Lasso apenas pierde 2,7 puntos y supera a mínimos cuadrados (43,3 % frente a 41,7 %).' :
      'Solo ves el R² en las 10 000 viviendas de entrenamiento. Responde el reto 7.1 y después pulsa el botón.';
  }
  boton.addEventListener('click', () => { verPrueba = !verPrueba; boton.setAttribute('aria-pressed', String(verPrueba)); boton.textContent = verPrueba ? 'Ocultar la muestra de prueba' : 'Mostrar la muestra de prueba'; dibujar(); });
  alRedibujar(dibujar);
}

ML.arrancar([labGrupos, labFlexibilidad, labSesgoVarianza, labValidacion, labBootstrap, labEncoger, labRombo, labCasas]);
})();
