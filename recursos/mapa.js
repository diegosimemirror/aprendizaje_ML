/* ============================================================
   mapa.js: dibuja un mapa conceptual a partir de window.MAPA.
   Lo usan mapa-ml.html y mapa-econometria.html (con comun.js para el tema y la barra).

   MAPA = {
     ancho, alto,                       tamaño del lienzo en píxeles
     zonas:   [{ titulo, x, y, w, h, color }],
     nodos:   [{ id, titulo, x, y, donde, corto, ejemplo, enlaces: [{ texto, href }], inicio?, externo? }],
     aristas: [{ de, a, etq, frase, t?, lado?, dx?, dy?, curva? }]
   }
   Cada arista se lee como una oración: «concepto de» + etq + «concepto a». La frase completa
   aparece en la tarjeta y en la lista «El mapa en frases».
   ============================================================ */
(function () {
'use strict';
const D = window.MAPA;

/* ============================================================
   PROCESO 1: Geometría
   Insumo:    el centro y el tamaño de dos conceptos
   Resultado: el punto donde la flecha sale de un recuadro y el punto donde entra al otro
   ============================================================ */
// borde(centro x, centro y, ancho, alto, dirección x, dirección y, holgura) → [x, y] en el borde del recuadro
function borde(cx, cy, w, h, dx, dy, holgura) {
  const s = 1 / Math.max(Math.abs(dx) / (w / 2 + holgura), Math.abs(dy) / (h / 2 + holgura));
  return [cx + dx * s, cy + dy * s];
}
// punto en una recta o en una curva de Bézier cuadrática, en la fracción t del recorrido
function puntoEn(p0, c, p1, t, curva) {
  if (!curva) return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
}
const escapar = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ============================================================
   PROCESO 2: Construir el mapa
   Insumo:    MAPA
   Resultado: zonas, conceptos, flechas, frases de enlace, la tarjeta y las dos listas de abajo
   ============================================================ */
function iniciarMapa() {
  const lienzo = document.getElementById('mapa-lienzo'); if (!lienzo || !D) return;
  const svg = document.getElementById('mapa-aristas'), tarjeta = document.getElementById('mapa-tarjeta');
  lienzo.style.width = D.ancho + 'px'; lienzo.style.height = D.alto + 'px';
  svg.setAttribute('width', D.ancho); svg.setAttribute('height', D.alto); svg.setAttribute('viewBox', '0 0 ' + D.ancho + ' ' + D.alto);
  svg.innerHTML = '<defs>' +
    '<marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="flecha" d="M0,0 L10,5 L0,10 z"/></marker>' +
    '<marker id="flecha-activa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="flecha flecha--activa" d="M0,0 L10,5 L0,10 z"/></marker></defs>';
  const porId = {};
  D.nodos.forEach(n => { porId[n.id] = n; });
  const zonaDe = n => D.zonas.find(z => n.x >= z.x && n.x <= z.x + z.w && n.y >= z.y && n.y <= z.y + z.h);

  // Zonas: fondos de color con su título
  D.zonas.forEach(z => {
    const el = document.createElement('div');
    el.className = 'zona'; el.style.cssText = 'left:' + z.x + 'px;top:' + z.y + 'px;width:' + z.w + 'px;height:' + z.h + 'px;--zc:var(' + z.color + ')';
    el.innerHTML = '<span class="zona__titulo">' + escapar(z.titulo) + '</span>';
    lienzo.appendChild(el);
  });
  // Flechas (en el SVG) y frases de enlace (en HTML, para que el texto se ajuste)
  D.aristas.forEach(a => {
    a.el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); a.el.setAttribute('class', 'arista'); svg.appendChild(a.el);
    a.etqEl = document.createElement('span'); a.etqEl.className = 'etq'; a.etqEl.textContent = a.etq; lienzo.appendChild(a.etqEl);
  });
  // Conceptos: un botón por concepto
  D.nodos.forEach(n => {
    const z = zonaDe(n), b = document.createElement('button');
    b.type = 'button'; b.className = 'nodo' + (n.inicio ? ' nodo--inicio' : '') + (n.externo ? ' nodo--externo' : '');
    b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; b.style.setProperty('--zc', 'var(' + (z ? z.color : '--acento') + ')');
    b.innerHTML = (n.inicio ? '<span class="nodo__inicio">Empieza aquí</span>' : '') + '<span class="nodo__titulo">' + escapar(n.titulo) + '</span>' +
      (n.donde ? '<span class="nodo__donde">' + escapar(n.donde) + '</span>' : '');
    b.setAttribute('aria-label', n.titulo + '. ' + n.corto + ' Pulsa para ver un ejemplo y dónde se estudia.');
    lienzo.appendChild(b); n.el = b;
  });

  /* ------------------------------------------------------------
     Dibujar las flechas: se recalcula al cambiar el tamaño de la ventana o el tema
     ------------------------------------------------------------ */
  function dibujarAristas() {
    D.aristas.forEach(a => {
      const A = porId[a.de], B = porId[a.a];
      if (!A || !B) { console.error('[mapa] arista con un concepto que no existe:', a.de, a.a); return; }
      const wa = A.el.offsetWidth, ha = A.el.offsetHeight, wb = B.el.offsetWidth, hb = B.el.offsetHeight;
      let c = [(A.x + B.x) / 2, (A.y + B.y) / 2];
      if (a.curva) { const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy); c = [c[0] - dy / L * a.curva, c[1] + dx / L * a.curva]; }
      const p0 = borde(A.x, A.y, wa, ha, c[0] - A.x, c[1] - A.y, 3), p1 = borde(B.x, B.y, wb, hb, c[0] - B.x, c[1] - B.y, 6);
      a.el.setAttribute('d', 'M' + p0.join(',') + (a.curva ? ' Q' + c.join(',') + ' ' : ' L') + p1.join(','));
      // Frase de enlace: sobre la línea, encima, debajo o al costado
      const t = a.t === undefined ? 0.5 : a.t, p = puntoEn(p0, c, p1, t, a.curva);
      const e = a.etqEl, w = e.offsetWidth, h = e.offsetHeight;
      const dxl = Math.abs(p1[0] - p0[0]), dyl = Math.abs(p1[1] - p0[1]);
      const lado = a.lado || (dyl < 12 ? 'arriba' : dxl < 12 ? 'derecha' : 'centro');
      let x = p[0] - w / 2, y = p[1] - h / 2;
      if (lado === 'arriba') y = p[1] - h - 5;
      if (lado === 'abajo') y = p[1] + 5;
      // Flecha corta entre dos vecinos: la frase no cabe entre los recuadros, así que va encima (o debajo) de ellos.
      const hueco = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if ((lado === 'arriba' || lado === 'abajo') && hueco < w + 10) {
        x = (p0[0] + p1[0]) / 2 - w / 2;
        y = lado === 'arriba' ? Math.min(A.y - ha / 2, B.y - hb / 2) - h - 3 : Math.max(A.y + ha / 2, B.y + hb / 2) + 3;
      }
      if (lado === 'derecha') x = p[0] + 6;
      if (lado === 'izquierda') x = p[0] - w - 6;
      e.style.left = Math.round(x + (a.dx || 0)) + 'px'; e.style.top = Math.round(y + (a.dy || 0)) + 'px';
    });
  }

  /* ------------------------------------------------------------
     Enfocar un concepto: resalta sus vecinos y sus flechas, y muestra la tarjeta
     ------------------------------------------------------------ */
  let fijado = null, espera = null;
  const relacionesDe = id => D.aristas.filter(a => a.de === id || a.a === id);
  function enfocar(id) {
    const n = porId[id];
    lienzo.classList.add('enfoque');
    D.nodos.forEach(m => m.el.classList.remove('activo', 'vecino'));
    D.aristas.forEach(a => {
      const on = a.de === id || a.a === id;
      a.el.classList.toggle('activa', on); a.etqEl.classList.toggle('activa', on);
      if (on) porId[a.de === id ? a.a : a.de].el.classList.add('vecino');
    });
    n.el.classList.add('activo');
    llenarTarjeta(n);
  }
  function soltar() {
    if (fijado) return;
    lienzo.classList.remove('enfoque');
    D.nodos.forEach(m => m.el.classList.remove('activo', 'vecino'));
    D.aristas.forEach(a => { a.el.classList.remove('activa'); a.etqEl.classList.remove('activa'); });
    tarjeta.hidden = true; tarjeta.classList.remove('fijada');
  }
  function desfijar() { fijado = null; soltar(); }
  function llenarTarjeta(n) {
    const rel = relacionesDe(n.id);
    const vecinos = Array.from(new Set(rel.map(a => a.de === n.id ? a.a : a.de)));
    tarjeta.innerHTML =
      '<button type="button" class="tarjeta__cerrar" aria-label="Cerrar">×</button>' +
      '<p class="tarjeta__titulo">' + escapar(n.titulo) + '</p>' +
      '<p class="tarjeta__corto">' + escapar(n.corto) + '</p>' +
      '<p class="tarjeta__ejemplo"><b>Ejemplo.</b> ' + escapar(n.ejemplo) + '</p>' +
      (rel.length ? '<p class="tarjeta__sub">Cómo se relaciona</p><ul class="tarjeta__rel">' + rel.map(a => '<li>' + escapar(a.frase) + '</li>').join('') + '</ul>' : '') +
      (vecinos.length ? '<p class="tarjeta__vecinos">' + vecinos.map(v => '<button type="button" class="chip" data-ir="' + v + '">' + escapar(porId[v].titulo) + '</button>').join('') + '</p>' : '') +
      '<p class="tarjeta__sub">Dónde verlo</p><p class="tarjeta__ver">' + n.enlaces.map(l => '<a href="' + l.href + '">' + escapar(l.texto) + ' →</a>').join('') + '</p>';
    tarjeta.hidden = false;
    tarjeta.classList.toggle('fijada', fijado === n.id);
    const marco = lienzo.parentElement, angosto = marco.clientWidth < D.ancho;
    let x, y;
    if (angosto) {
      // Pantalla angosta: el mapa se desliza de lado. La tarjeta va debajo del concepto, dentro de la parte visible.
      const margen = parseFloat(getComputedStyle(marco).paddingLeft) || 0, visibleDesde = marco.scrollLeft - margen;
      tarjeta.style.width = Math.min(330, marco.clientWidth - 24) + 'px';
      const tw = tarjeta.offsetWidth, th = tarjeta.offsetHeight, nh = n.el.offsetHeight;
      x = Math.max(visibleDesde + 8, Math.min(visibleDesde + marco.clientWidth - tw - 8, n.x - tw / 2));
      y = n.y + nh / 2 + 10;
      if (y + th > D.alto - 6) y = Math.max(6, n.y - nh / 2 - 10 - th);
    } else {
      // Pantalla ancha: a la derecha del concepto si cabe; si no, a la izquierda. Nunca fuera del lienzo.
      tarjeta.style.width = '';
      const tw = tarjeta.offsetWidth, th = tarjeta.offsetHeight, nw = n.el.offsetWidth;
      x = n.x + nw / 2 + 14;
      if (x + tw > D.ancho - 6) x = n.x - nw / 2 - 14 - tw;
      x = Math.max(6, Math.min(D.ancho - tw - 6, x));
      y = Math.max(6, Math.min(D.alto - th - 6, n.y - 46));
    }
    tarjeta.style.left = x + 'px'; tarjeta.style.top = y + 'px';
  }

  // Eventos: pasar el mouse muestra; hacer clic (o tocar) fija la tarjeta; Escape o un clic fuera la cierra
  D.nodos.forEach(n => {
    n.el.addEventListener('mouseenter', () => { if (fijado) return; clearTimeout(espera); enfocar(n.id); });
    n.el.addEventListener('mouseleave', () => { if (fijado) return; espera = setTimeout(soltar, 260); });
    n.el.addEventListener('focus', () => { if (!fijado) { clearTimeout(espera); enfocar(n.id); } });
    n.el.addEventListener('click', ev => {
      ev.stopPropagation(); clearTimeout(espera);
      if (fijado === n.id) { desfijar(); return; }
      fijado = n.id; enfocar(n.id);
    });
  });
  tarjeta.addEventListener('mouseenter', () => clearTimeout(espera));
  tarjeta.addEventListener('mouseleave', () => { if (!fijado) espera = setTimeout(soltar, 260); });
  tarjeta.addEventListener('click', ev => {
    ev.stopPropagation();
    const ir = ev.target.closest('[data-ir]');
    if (ir) {
      // Saltar a un concepto vecino: primero se lleva a la vista (en el celular, el mapa se desliza), luego se enfoca.
      fijado = ir.dataset.ir;
      porId[fijado].el.scrollIntoView({ block: 'center', inline: 'center' });
      enfocar(fijado); porId[fijado].el.focus({ preventScroll: true });
      return;
    }
    if (ev.target.closest('.tarjeta__cerrar')) desfijar();
  });
  lienzo.addEventListener('click', ev => { if (!ev.target.closest('.nodo') && !ev.target.closest('.mapa-tarjeta')) desfijar(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') desfijar(); });

  /* ------------------------------------------------------------
     Las dos listas de abajo: el mapa en frases y los conceptos uno por uno
     ------------------------------------------------------------ */
  const frases = document.getElementById('mapa-frases');
  if (frases) {
    frases.innerHTML = D.zonas.map(z => {
      const deZona = D.aristas.filter(a => zonaDe(porId[a.de]) === z);
      return deZona.length ? '<h3>' + escapar(z.titulo) + '</h3><ol class="frases">' + deZona.map(a => '<li>' + escapar(a.frase) + '</li>').join('') + '</ol>' : '';
    }).join('');
  }
  const lista = document.getElementById('mapa-conceptos');
  if (lista) {
    lista.innerHTML = D.zonas.map(z => {
      const deZona = D.nodos.filter(n => zonaDe(n) === z);
      return '<h3>' + escapar(z.titulo) + '</h3>' + deZona.map(n =>
        '<div class="concepto" id="concepto-' + n.id + '"><p class="concepto__titulo">' + escapar(n.titulo) + '</p>' +
        '<p>' + escapar(n.corto) + '</p><p class="concepto__ejemplo"><b>Ejemplo.</b> ' + escapar(n.ejemplo) + '</p>' +
        '<p class="concepto__ver">' + n.enlaces.map(l => '<a href="' + l.href + '">' + escapar(l.texto) + '</a>').join(' · ') + '</p></div>').join('');
    }).join('') +
    (D.nodos.some(n => !zonaDe(n)) ? D.nodos.filter(n => !zonaDe(n)).map(n =>
      '<div class="concepto" id="concepto-' + n.id + '"><p class="concepto__titulo">' + escapar(n.titulo) + '</p><p>' + escapar(n.corto) + '</p><p class="concepto__ejemplo"><b>Ejemplo.</b> ' + escapar(n.ejemplo) + '</p><p class="concepto__ver">' +
      n.enlaces.map(l => '<a href="' + l.href + '">' + escapar(l.texto) + '</a>').join(' · ') + '</p></div>').join('') : '');
  }

  ML.alRedibujar(() => { dibujarAristas(); if (!tarjeta.hidden) { const id = fijado || (D.nodos.find(n => n.el.classList.contains('activo')) || {}).id; if (id) llenarTarjeta(porId[id]); } });
  // Las tipografías llegan después del primer dibujo y cambian el tamaño de los recuadros: se vuelve a dibujar.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(dibujarAristas);
}

ML.arrancar([iniciarMapa]);
})();
