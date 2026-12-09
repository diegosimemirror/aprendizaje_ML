# ============================================================
# Datos de la lección 6 (clase ML3 «Árboles de decisión» del curso de Machine Learning, PUCP 2026)
#
# Qué hace: repite con scikit-learn los árboles, el podado, el bagging, el bosque aleatorio
#           y el boosting de la clase, con las mismas bases (Hitters y Heart); comprueba las
#           cifras que muestran las diapositivas y guarda lo que necesitan los laboratorios
#           en recursos/datos-leccion-06.js.
# Uso:      python datos_leccion_06.py <Hitters.csv> <Heart.csv> <recursos/datos-leccion-04.js> <salida .js>
#           Hitters.csv viene en los materiales de la práctica dirigida 2.
#           Heart.csv es la base del libro ISLR: https://www.statlearning.com/s/Heart.csv
# Paquetes (instalar una sola vez por computadora; cargar en cada sesión):
#   numpy:        cálculo con vectores
#   pandas:       tablas (leer el CSV, limpiar, crear columnas 0/1)
#   scipy:        la distribución binomial (el teorema del jurado)
#   scikit-learn: árboles, bosques, boosting y validación cruzada
# ============================================================
import json
import re
import sys
import time

import numpy as np
import pandas as pd
from scipy.stats import binom
from sklearn.ensemble import GradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import mean_squared_error
from sklearn.model_selection import GridSearchCV, KFold, RepeatedStratifiedKFold, StratifiedKFold, train_test_split
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

sys.stdout.reconfigure(encoding="utf-8")
RUTA_HITTERS, RUTA_HEART, RUTA_L4, RUTA_SALIDA = sys.argv[1:5]
salida = {}
r = lambda v, d=4: [round(float(x), d) for x in v]


def comprobar(nombre, obtenido, esperado, tolerancia):
    """Compara un número calculado aquí con el de la clase o el de otra lección. Detiene todo si no coinciden."""
    ok = abs(obtenido - esperado) <= tolerancia
    print(f"  {'OK ' if ok else 'MAL'} {nombre}: {obtenido:.6g} (esperado: {esperado:.6g})")
    if not ok:
        sys.exit(1)


def arbol_a_lista(arbol, nombres):
    """Convierte un árbol de scikit-learn en una lista de nodos: [variable, umbral, izquierda, derecha, n, valor].
    Las hojas tienen variable = -1. En clasificación, valor = [n de «No», n de «Sí»]."""
    t = arbol.tree_
    nodos = []
    for i in range(t.node_count):
        n = int(t.n_node_samples[i])
        if t.children_left[i] == -1:
            var, umbral = -1, 0
        else:
            var, umbral = int(t.feature[i]), round(float(t.threshold[i]), 3)
        if isinstance(arbol, DecisionTreeClassifier):
            fr = t.value[i][0]                               # scikit-learn 1.9 guarda proporciones
            valor = [int(round(fr[0] * n)), int(round(fr[1] * n))]
        else:
            valor = round(float(t.value[i][0][0]), 4)
        nodos.append([var, umbral, int(t.children_left[i]), int(t.children_right[i]), n, valor])
    return {"nombres": nombres, "nodos": nodos}


# ============================================================
# PROCESO 1: Cargar y explorar las dos bases
# Insumo:    Hitters.csv (322 jugadores) y Heart.csv (303 pacientes)
# Resultado: hitters (263 con salario) y corazon (297 sin faltantes)
# ============================================================
print("PROCESO 1 · cargar y explorar")
hitters_crudo = pd.read_csv(RUTA_HITTERS)
heart_crudo = pd.read_csv(RUTA_HEART)
comprobar("filas de Hitters", len(hitters_crudo), 322, 0)
comprobar("jugadores sin salario", hitters_crudo["Salary"].isna().sum(), 59, 0)
hitters = hitters_crudo.dropna(subset=["Salary"]).copy()           # Antes: 322 filas | Después: 263
hitters["logS"] = np.log(hitters["Salary"])                         # salario en miles de US$ → su logaritmo
comprobar("filas de Heart", len(heart_crudo), 303, 0)
faltan = heart_crudo.isna().sum()
comprobar("pacientes sin Ca", faltan["Ca"], 4, 0)
comprobar("pacientes sin Thal", faltan["Thal"], 2, 0)
corazon = heart_crudo.dropna().copy()                               # Antes: 303 filas | Después: 297
comprobar("pacientes completos", len(corazon), 297, 0)
corazon["y"] = (corazon["AHD"] == "Yes").astype(int)
salida["exploracion"] = {
    "hitters": {"filas": 322, "sinSalario": 59, "quedan": len(hitters), "salarioMin": float(hitters["Salary"].min()),
                "salarioMed": float(hitters["Salary"].median()), "salarioMax": float(hitters["Salary"].max())},
    "heart": {"filas": 303, "sinCa": int(faltan["Ca"]), "sinThal": int(faltan["Thal"]), "quedan": len(corazon),
              "si": int(corazon["y"].sum()), "no": int((1 - corazon["y"]).sum()),
              "edadMin": int(corazon["Age"].min()), "edadMax": int(corazon["Age"].max()),
              "ca0": int((corazon["Ca"] == 0).sum())}}
print("  ", salida["exploracion"])

# ============================================================
# PROCESO 2: El árbol de 3 hojas de la diapositiva 2 (PDF p. 4)
# Insumo:    hitters; Years y Hits; logaritmo del salario
# Resultado: los cortes 4,5 y 117,5; las predicciones 5,11, 6,00 y 6,74; los puntos del laboratorio 1
# ============================================================
print("PROCESO 2 · árbol de 3 hojas")
X2, y2 = hitters[["Years", "Hits"]].to_numpy(float), hitters["logS"].to_numpy()
tres = DecisionTreeRegressor(max_leaf_nodes=3, random_state=0).fit(X2, y2)
t = tres.tree_
comprobar("primer corte en Years", t.threshold[0], 4.5, 1e-9)
hojas = sorted({round(v, 3) for v in t.value[t.children_left == -1][:, 0, 0]})
comprobar("hoja Years < 4,5 (clase: 5,11)", hojas[0], 5.11, 0.005)
comprobar("hoja Hits < 117,5 (clase: 6,00)", hojas[1], 6.00, 0.005)
comprobar("hoja Hits ≥ 117,5 (clase: 6,74)", hojas[2], 6.74, 0.005)
sct = float(((y2 - y2.mean()) ** 2).sum())
rss = lambda pred: float(((y2 - pred) ** 2).sum())
izq = X2[:, 0] < 4.5
rss1 = float(((y2[izq] - y2[izq].mean()) ** 2).sum() + ((y2[~izq] - y2[~izq].mean()) ** 2).sum())
rss3 = rss(tres.predict(X2))
print(f"  RSS: sin cortes {sct:.2f} · un corte {rss1:.2f} · tres hojas {rss3:.2f}")


def mejor_corte(x, y, minimo=1):
    """Recorre los puntos medios entre valores distintos de x y devuelve (corte, RSS) con el menor RSS."""
    orden = np.argsort(x, kind="stable"); xs, ys = x[orden], y[orden]
    n = len(ys); cs, cs2 = np.cumsum(ys), np.cumsum(ys ** 2)
    mejor = (None, np.inf)
    for i in range(minimo, n - minimo + 1):
        if i < n and xs[i] == xs[i - 1]:
            continue
        if i == n:
            break
        izq = cs2[i - 1] - cs[i - 1] ** 2 / i
        der = (cs2[-1] - cs2[i - 1]) - (cs[-1] - cs[i - 1]) ** 2 / (n - i)
        if izq + der < mejor[1]:
            mejor = ((xs[i] + xs[i - 1]) / 2, izq + der)
    return mejor


# El segundo corte: ¿por qué a la derecha y no a la izquierda?
ssr = lambda v: float(((v - v.mean()) ** 2).sum())
der_y, der_x = y2[~izq], X2[~izq]
izq_y, izq_x = y2[izq], X2[izq]
gan_der = ssr(der_y) - min(mejor_corte(der_x[:, j], der_y)[1] for j in range(2))
gan_izq = ssr(izq_y) - min(mejor_corte(izq_x[:, j], izq_y)[1] for j in range(2))
corte_der = mejor_corte(der_x[:, 1], der_y)
comprobar("segundo corte, Hits a la derecha", corte_der[0], 117.5, 1e-9)
print(f"  ganancia del mejor corte a la derecha {gan_der:.2f} y a la izquierda {gan_izq:.2f}")
salida["hitters2"] = {"puntos": [[int(a), int(b), round(float(c), 5)] for a, b, c in zip(X2[:, 0], X2[:, 1], y2)],
                      "sct": round(sct, 2), "rss1": round(rss1, 2), "rss3": round(rss3, 2),
                      "hojas": hojas, "ganDer": round(gan_der, 2), "ganIzq": round(gan_izq, 2)}

# ============================================================
# PROCESO 3: Crecer de a un corte (lo que hace el laboratorio 3 en JavaScript)
# Insumo:    los mismos 263 puntos; al menos 5 jugadores por hoja
# Resultado: el RSS de entrenamiento con 2 a 14 hojas; el JavaScript debe dar lo mismo
# ============================================================
print("PROCESO 3 · crecer de a un corte (mínimo 5 por hoja)")
rss_por_hojas = []
for k in range(2, 15):
    a = DecisionTreeRegressor(max_leaf_nodes=k, min_samples_leaf=5, random_state=0).fit(X2, y2)
    rss_por_hojas.append(round(rss(a.predict(X2)), 2))
print("  RSS con 2 a 14 hojas:", rss_por_hojas)
salida["crecer"] = {"rss": rss_por_hojas}

# ============================================================
# PROCESO 4: El tablero de ajedrez (por qué «codicioso» puede fallar)
# Insumo:    200 puntos al azar en el cuadrado [0, 1]²; y = +1 o −1 según el cuadrante, más ruido
# Resultado: lo poco que gana el mejor primer corte y lo mucho que ganan dos cortes juntos
# ============================================================
print("PROCESO 4 · tablero")
rng = np.random.default_rng(6)
xt = rng.uniform(0, 1, (200, 2))
yt = np.where((xt[:, 0] > 0.5) ^ (xt[:, 1] > 0.5), 1.0, -1.0) + rng.normal(0, 0.35, 200)
sct_t = ssr(yt)
mejor1 = min(mejor_corte(xt[:, j], yt) + (j,) for j in range(2))
dos = DecisionTreeRegressor(max_depth=2, random_state=0).fit(xt, yt)
dos_rss = float(((yt - dos.predict(xt)) ** 2).sum())
cuatro = np.where(xt[:, 0] > 0.5, 2, 0) + np.where(xt[:, 1] > 0.5, 1, 0)
ideal = float(sum(ssr(yt[cuatro == q]) for q in range(4)))
print(f"  sin cortes {sct_t:.1f} · mejor primer corte {mejor1[1]:.1f} ({100 * (1 - mejor1[1] / sct_t):.1f} %) en x{mejor1[2] + 1} = {mejor1[0]:.3f}")
print(f"  árbol codicioso de profundidad 2: {dos_rss:.1f} ({100 * (1 - dos_rss / sct_t):.1f} %) · cortes en 0,5 y 0,5: {ideal:.1f} ({100 * (1 - ideal / sct_t):.1f} %)")
salida["tablero"] = {"puntos": [[round(float(a), 3), round(float(b), 3), round(float(c), 3)] for (a, b), c in zip(xt, yt)]}

# ============================================================
# PROCESO 5: Podar (diapositivas 7 a 12; ISLP, algoritmo 8.1)
# Insumo:    hitters con las 19 variables; 131 filas para entrenar y 132 para probar
# Resultado: el árbol grande T0; para cada α del camino de poda: hojas, MSE de entrenamiento,
#            de validación cruzada (6 grupos) y de prueba; en qué paso del camino se poda cada nodo;
#            y el resumen de 60 particiones al azar
# ============================================================
print("PROCESO 5 · podar")
h19 = hitters.drop(columns=["Unnamed: 0", "logS"])
h19 = pd.get_dummies(h19, dtype="int").drop(columns=["League_A", "Division_E", "NewLeague_A"])
y19 = np.log(h19.pop("Salary").to_numpy())
VARS19 = list(h19.columns)
X19 = h19.to_numpy(float)


def camino_de_poda(Xa, ya, Xp, yp, guardar=False):
    """Crece T0 hasta el final (algoritmo 8.1, paso 1), recorre su camino de poda y elige α con 6 grupos."""
    grande = DecisionTreeRegressor(random_state=0).fit(Xa, ya)
    alfas = grande.cost_complexity_pruning_path(Xa, ya).ccp_alphas[:-1]     # el último α deja solo la raíz
    t0 = grande.tree_
    paso = np.full(t0.node_count, len(alfas))                                # paso del camino en que el nodo se vuelve hoja
    filas = []
    for k, a in enumerate(alfas):
        m = DecisionTreeRegressor(random_state=0, ccp_alpha=a).fit(Xa, ya)
        if guardar:                                                         # recorre T0 y el árbol podado a la vez
            pila = [(0, 0)]
            while pila:
                i0, i1 = pila.pop()
                if t0.children_left[i0] == -1:
                    continue
                if m.tree_.children_left[i1] == -1:
                    paso[i0] = min(paso[i0], k)
                    continue
                assert t0.feature[i0] == m.tree_.feature[i1] and abs(t0.threshold[i0] - m.tree_.threshold[i1]) < 1e-9
                pila += [(t0.children_left[i0], m.tree_.children_left[i1]), (t0.children_right[i0], m.tree_.children_right[i1])]
        cv = [mean_squared_error(ya[iv], DecisionTreeRegressor(random_state=0, ccp_alpha=a).fit(Xa[ia], ya[ia]).predict(Xa[iv]))
              for ia, iv in KFold(6, shuffle=True, random_state=0).split(Xa)]
        filas.append({"alfa": float(a) * len(ya), "hojas": int(m.get_n_leaves()), "ent": mean_squared_error(ya, m.predict(Xa)),
                      "cv": float(np.mean(cv)), "pru": mean_squared_error(yp, m.predict(Xp)), "modelo": m})
    elegido = min(range(len(filas)), key=lambda i: filas[i]["cv"])
    return grande, paso, filas, elegido


Xa, Xp, ya, yp = train_test_split(X19, y19, test_size=0.5, random_state=3)
comprobar("filas para entrenar", len(ya), 131, 0)
grande, paso, filas_poda, elegido = camino_de_poda(Xa, ya, Xp, yp, guardar=True)
t0 = arbol_a_lista(grande, VARS19)
for i, nd in enumerate(t0["nodos"]):
    nd.append(int(paso[i]))                                                 # nodo: [..., paso en que se poda]


def predecir_podado(X, k):
    """Predice con T0 podado en el paso k: un nodo interno sigue vivo si se poda en un paso posterior a k."""
    N, sal = t0["nodos"], []
    for fila in X:
        i = 0
        while N[i][0] >= 0 and N[i][6] > k:
            i = N[i][2] if fila[N[i][0]] <= N[i][1] + 5e-4 else N[i][3]
        sal.append(N[i][5])
    return np.array(sal)


for k in (0, elegido, len(filas_poda) - 1):                                 # el JavaScript reconstruye así cada subárbol
    comprobar(f"subárbol del paso {k} reconstruido desde T0 (diferencia máxima)",
              np.abs(predecir_podado(Xa, k) - filas_poda[k]["modelo"].predict(Xa)).max(), 0, 1e-3)
f0, fe = filas_poda[0], filas_poda[elegido]
print(f"  {len(filas_poda)} subárboles · sin podar {f0['hojas']} hojas (entrenamiento {f0['ent']:.3f}, prueba {f0['pru']:.3f})"
      f" · validación cruzada elige {fe['hojas']} hojas (α = {fe['alfa']:.2f}; CV {fe['cv']:.3f}; prueba {fe['pru']:.3f})")
res = []
for s in range(60):
    a_, p_, ya_, yp_ = train_test_split(X19, y19, test_size=0.5, random_state=s)
    _, _, F, e = camino_de_poda(a_, ya_, p_, yp_)
    res.append((F[0]["hojas"], F[0]["pru"], F[e]["hojas"], F[e]["pru"]))
R = np.array(res)
resumen = {"gana": round(float(np.mean(R[:, 3] < R[:, 1])), 3), "pru0": round(float(np.median(R[:, 1])), 3),
           "pruCv": round(float(np.median(R[:, 3])), 3), "hojas0": int(np.median(R[:, 0])), "hojasCv": float(np.median(R[:, 2]))}
print("  60 particiones:", resumen)
salida["poda"] = {"n": len(ya), "elegido": elegido, "t0": t0, "resumen": resumen,
                  "filas": [{"alfa": round(x["alfa"], 4), "hojas": x["hojas"], "ent": round(x["ent"], 4),
                             "cv": round(x["cv"], 4), "pru": round(x["pru"], 4)} for x in filas_poda]}

# ============================================================
# PROCESO 6: Árboles de clasificación con Heart (diapositivas 13 a 15)
# Insumo:    corazon (297 pacientes); ChestPain y Thal → columnas 0/1
# Resultado: la mejor primera pregunta de cada variable, con el descenso de error, Gini y entropía
# ============================================================
print("PROCESO 6 · primera pregunta en Heart")
NOMBRES_HEART = ["Age", "Sex", "ChestPain", "RestBP", "Chol", "Fbs", "RestECG", "MaxHR", "ExAng", "Oldpeak", "Slope", "Ca", "Thal"]
Xc = pd.get_dummies(corazon[NOMBRES_HEART], columns=["ChestPain", "Thal"], dtype="int")
VARS_C = list(Xc.columns)
yc = corazon["y"].to_numpy()
XC = Xc.to_numpy(float)


def impurezas(si, no):
    n = si + no
    p = si / n if n else 0
    err = min(p, 1 - p)
    gini = 2 * p * (1 - p)
    ent = 0 if p in (0, 1) else -(p * np.log(p) + (1 - p) * np.log(1 - p))
    return np.array([err, gini, ent])


raiz = impurezas(yc.sum(), len(yc) - yc.sum())
preguntas = []
for nombre in NOMBRES_HEART:
    cols = [j for j, v in enumerate(VARS_C) if v == nombre or v.startswith(nombre + "_")]
    mejor = None
    for j in cols:
        x = XC[:, j]
        valores = np.unique(x)
        for a, b in zip(valores[:-1], valores[1:]):
            s = (a + b) / 2
            iz = x < s
            sI, nI, sD, nD = int(yc[iz].sum()), int((1 - yc[iz]).sum()), int(yc[~iz].sum()), int((1 - yc[~iz]).sum())
            w = (iz.sum() * impurezas(sI, nI) + (~iz).sum() * impurezas(sD, nD)) / len(yc)
            baja = raiz - w
            if mejor is None or baja[1] > mejor["baja"][1]:
                mejor = {"var": nombre, "col": VARS_C[j], "corte": float(s), "cuentas": [sI, nI, sD, nD], "baja": baja}
    preguntas.append(mejor)
preguntas.sort(key=lambda q: -q["baja"][1])
for q in preguntas:
    print(f"  {q['col']:<24} < {q['corte']:<7.2f} {q['cuentas']}  baja error {q['baja'][0]:.4f} · Gini {q['baja'][1]:.4f} · entropía {q['baja'][2]:.4f}")
raiz_sk = DecisionTreeClassifier(max_depth=1, random_state=0).fit(XC, yc)
comprobar("la primera pregunta coincide con scikit-learn", float(VARS_C.index(preguntas[0]["col"])), float(raiz_sk.tree_.feature[0]), 0)
# El ejemplo del reto 4.2: dos cortes de 800 casos (400 y 400) con el mismo error y distinto Gini
pond = lambda partes: sum((a + b) * impurezas(a, b) for a, b in partes) / 800
A, B_ = pond([(300, 100), (100, 300)]), pond([(200, 400), (200, 0)])
comprobar("ejemplo: error del corte A", A[0], 0.25, 1e-12); comprobar("ejemplo: error del corte B", B_[0], 0.25, 1e-12)
print(f"  ejemplo de 800: Gini A {A[1]:.4f} · B {B_[1]:.4f} · entropía A {A[2]:.4f} · B {B_[2]:.4f}")
salida["preguntas"] = {"raiz": r(raiz, 4), "si": int(yc.sum()), "no": int(len(yc) - yc.sum()),
                       "lista": [{"var": q["var"], "col": q["col"], "corte": round(q["corte"], 2), "cuentas": q["cuentas"],
                                  "baja": r(q["baja"], 4)} for q in preguntas]}

# ============================================================
# PROCESO 7: Un árbol es inestable (diapositiva 16)
# Insumo:    corazon; 200 muestras bootstrap (con reemplazo, del mismo tamaño)
# Resultado: con qué frecuencia cambia la primera pregunta; 12 árboles de ejemplo de profundidad 2
# ============================================================
print("PROCESO 7 · árboles en muestras bootstrap")
rng = np.random.default_rng(2026)
raices, ejemplos, fuera = {}, [], []
for b in range(200):
    idx = rng.integers(0, len(yc), len(yc))
    fuera.append(1 - len(np.unique(idx)) / len(yc))
    a = DecisionTreeClassifier(max_depth=2, random_state=0).fit(XC[idx], yc[idx])
    v = VARS_C[a.tree_.feature[0]]
    raices[v] = raices.get(v, 0) + 1
    if b < 12:
        ejemplos.append(arbol_a_lista(a, VARS_C))
completo = arbol_a_lista(DecisionTreeClassifier(max_depth=2, random_state=0).fit(XC, yc), VARS_C)
print("  primera pregunta en 200 muestras:", dict(sorted(raices.items(), key=lambda kv: -kv[1])))
print(f"  filas fuera de cada muestra: {100 * np.mean(fuera):.1f} % (teoría: (1 − 1/297)^297 = {100 * (1 - 1 / 297) ** 297:.1f} %; 1/e = {100 / np.e:.1f} %)")
comprobar("filas fuera de la muestra bootstrap ≈ 36,8 %", np.mean(fuera), (1 - 1 / 297) ** 297, 0.01)
salida["inestable"] = {"raices": raices, "ejemplos": ejemplos, "completo": completo, "fuera": round(float(np.mean(fuera)), 4)}

# ============================================================
# PROCESO 8: Bagging y bosque aleatorio en Heart (diapositivas 17 a 22)
# Insumo:    corazon; mitad para entrenar (148) y mitad para probar (149), estratificada
# Resultado: error de prueba y error fuera de la bolsa (OOB) con 1 a 300 árboles; error de un árbol podado;
#            correlación entre los árboles de cada método
# ============================================================
print("PROCESO 8 · bagging y bosque aleatorio")
Ca_, Cp_, ca_, cp_ = train_test_split(XC, yc, test_size=0.5, random_state=0, stratify=yc)
comprobar("pacientes para entrenar", len(ca_), 148, 0)
B = 300


def curvas(max_features):
    bosque = RandomForestClassifier(n_estimators=B, max_features=max_features, random_state=1, n_jobs=-1).fit(Ca_, ca_)
    votos_p = np.zeros(len(cp_)); votos_o = np.zeros(len(ca_)); cuenta_o = np.zeros(len(ca_))
    err_p, err_o, probs = [], [], []
    for b, (arbol, muestra) in enumerate(zip(bosque.estimators_, bosque.estimators_samples_)):
        votos_p += arbol.predict(Cp_)
        fuera_b = np.setdiff1d(np.arange(len(ca_)), muestra)
        votos_o[fuera_b] += arbol.predict(Ca_[fuera_b]); cuenta_o[fuera_b] += 1
        err_p.append(np.mean((votos_p / (b + 1) > 0.5) != cp_))        # voto mayoritario (empate → «No»)
        con = cuenta_o > 0
        err_o.append(np.mean((votos_o[con] / cuenta_o[con] > 0.5) != ca_[con]))
        probs.append(arbol.predict_proba(Cp_)[:, 1])
    P = np.array(probs)
    P = P[P.std(axis=1) > 0]
    C = np.corrcoef(P)
    rho = float((C.sum() - len(C)) / (len(C) * (len(C) - 1)))
    suave = float(np.mean(bosque.predict(Cp_) != cp_))                  # scikit-learn promedia probabilidades
    oob_sk = 1 - RandomForestClassifier(n_estimators=B, max_features=max_features, random_state=1, n_jobs=-1, oob_score=True).fit(Ca_, ca_).oob_score_
    print(f"  OOB a mano {err_o[-1]:.4f} · OOB de scikit-learn (promedia probabilidades) {oob_sk:.4f}")
    return bosque, err_p, err_o, rho, suave


p_c = XC.shape[1]
bag, bag_p, bag_o, bag_rho, bag_suave = curvas(None)
rf, rf_p, rf_o, rf_rho, rf_suave = curvas("sqrt")
# Un solo árbol, podado con validación cruzada de 5 grupos
camino_c = DecisionTreeClassifier(random_state=0).cost_complexity_pruning_path(Ca_, ca_).ccp_alphas[:-1]
busca = GridSearchCV(DecisionTreeClassifier(random_state=0), {"ccp_alpha": camino_c},
                     cv=StratifiedKFold(5, shuffle=True, random_state=0)).fit(Ca_, ca_)
uno = busca.best_estimator_
err_uno = float(np.mean(uno.predict(Cp_) != cp_))
print(f"  {p_c} columnas; el bosque usa √p ≈ {int(np.sqrt(p_c))} por corte")
print(f"  un árbol podado: {uno.get_n_leaves()} hojas, error de prueba {100 * err_uno:.1f} %")
print(f"  bagging con {B} árboles: prueba {100 * bag_p[-1]:.1f} % · OOB {100 * bag_o[-1]:.1f} % · correlación entre árboles {bag_rho:.2f} · promedio de probabilidades {100 * bag_suave:.1f} %")
print(f"  bosque con {B} árboles: prueba {100 * rf_p[-1]:.1f} % · OOB {100 * rf_o[-1]:.1f} % · correlación entre árboles {rf_rho:.2f} · promedio de probabilidades {100 * rf_suave:.1f} %")
salida["bosque"] = {"B": B, "p": p_c, "m": int(np.sqrt(p_c)), "nEnt": len(ca_), "nPru": len(cp_),
                    "uno": round(err_uno, 4), "unoHojas": int(uno.get_n_leaves()),
                    "bagP": r(bag_p, 4), "bagO": r(bag_o, 4), "rfP": r(rf_p, 4), "rfO": r(rf_o, 4),
                    "rhoBag": round(bag_rho, 3), "rhoRf": round(rf_rho, 3)}

# ============================================================
# PROCESO 9: Importancia de las variables (diapositiva 20)
# Insumo:    los 297 pacientes; validación cruzada de 5 grupos repetida 4 veces (20 bosques de 300 árboles);
#            con y sin una columna de ruido puro
# Resultado: importancia por impureza (Gini) y por permutación (en el grupo que el bosque no vio), por variable
# ============================================================
print("PROCESO 9 · importancia (20 bosques)")


def importancias(X, grupos):
    gini = {g: [] for g in grupos}; perm = {g: [] for g in grupos}; exactitud = []
    rng_p = np.random.default_rng(0)
    for ia, iv in RepeatedStratifiedKFold(n_splits=5, n_repeats=4, random_state=0).split(X, yc):
        bosque = RandomForestClassifier(n_estimators=300, max_features="sqrt", random_state=1, n_jobs=-1).fit(X[ia], yc[ia])
        base = np.mean(bosque.predict(X[iv]) == yc[iv]); exactitud.append(base)
        for g, cols in grupos.items():
            gini[g].append(bosque.feature_importances_[cols].sum())        # las columnas 0/1 de una variable se suman
            caidas = []
            for _ in range(5):
                Xq = X[iv].copy()
                orden = rng_p.permutation(len(iv))
                Xq[:, cols] = Xq[orden][:, cols]                            # baraja juntas las columnas 0/1 de una variable
                caidas.append(base - np.mean(bosque.predict(Xq) == yc[iv]))
            perm[g].append(np.mean(caidas))
    return ({g: float(np.mean(v)) for g, v in gini.items()}, {g: float(np.mean(v)) for g, v in perm.items()}, float(np.mean(exactitud)))


grupos = {n: [j for j, v in enumerate(VARS_C) if v == n or v.startswith(n + "_")] for n in NOMBRES_HEART}
gini, perm, base = importancias(XC, grupos)
ruido = np.random.default_rng(11).normal(size=(len(yc), 1))
gini_r, perm_r, base_r = importancias(np.hstack([XC, ruido]), dict(grupos, Ruido=[XC.shape[1]]))
for nombre, g_, p_ in [("sin ruido", gini, perm), ("con ruido", gini_r, perm_r)]:
    og, op = sorted(g_, key=lambda k: -g_[k]), sorted(p_, key=lambda k: -p_[k])
    print(f"  {nombre} · impureza:", [(k, round(100 * g_[k] / max(g_.values()), 1)) for k in og])
    print(f"  {nombre} · permutación (puntos):", [(k, round(100 * p_[k], 2)) for k in op])
og, op = sorted(gini_r, key=lambda k: -gini_r[k]), sorted(perm_r, key=lambda k: -perm_r[k])
print(f"  ruido: puesto {og.index('Ruido') + 1} de {len(og)} por impureza y {op.index('Ruido') + 1} por permutación; exactitud {100 * base:.1f} %")
salida["importancia"] = {"sin": {"gini": {k: round(v, 4) for k, v in gini.items()}, "perm": {k: round(v, 4) for k, v in perm.items()}, "exactitud": round(base, 4)},
                         "con": {"gini": {k: round(v, 4) for k, v in gini_r.items()}, "perm": {k: round(v, 4) for k, v in perm_r.items()}, "exactitud": round(base_r, 4)}}

# ============================================================
# PROCESO 10: Boosting con tocones, como el laboratorio 12 (diapositivas 23 y 24)
# Insumo:    los 263 jugadores; solo Years; logaritmo del salario
# Resultado: la comprobación de que el algoritmo del laboratorio da lo mismo que scikit-learn
# ============================================================
print("PROCESO 10 · boosting con tocones")
xs1 = X2[:, 0]


def boosting_a_mano(lam, B):
    """El algoritmo 8.2 de ISLP con árboles de un corte (d = 1), empezando en el promedio como scikit-learn."""
    f = np.full(len(y2), y2.mean())
    for _ in range(B):
        res = y2 - f
        s, _ = mejor_corte(xs1, res)
        iz = xs1 < s
        f = f + lam * np.where(iz, res[iz].mean(), res[~iz].mean())
    return float(np.mean((y2 - f) ** 2))


for lam, B_ in [(0.1, 1), (0.1, 20), (0.5, 50), (1.0, 5)]:
    sk = GradientBoostingRegressor(n_estimators=B_, learning_rate=lam, max_depth=1, random_state=0).fit(xs1.reshape(-1, 1), y2)
    comprobar(f"MSE de entrenamiento λ = {lam}, B = {B_}", boosting_a_mano(lam, B_), mean_squared_error(y2, sk.predict(xs1.reshape(-1, 1))), 1e-9)

# ============================================================
# PROCESO 11: La misma cancha de la lección 4 (Hitters, salario en miles de US$, 200 particiones 80/20)
# Insumo:    las 263 filas y 19 variables de la lección 4; sus errores de prueba en recursos/datos-leccion-04.js
# Resultado: el error de prueba de un árbol podado, bagging, bosque aleatorio y boosting en cada partición
# ============================================================
print("PROCESO 11 · la misma cancha (tarda unos minutos)")
texto_l4 = open(RUTA_L4, encoding="utf-8").read()
L4 = json.loads(re.search(r"window\.DATOS_L4 = (\{.*\});", texto_l4, re.S).group(1))
Ys = np.exp(y19)                                                        # vuelve al salario en miles de US$
comprobar("el salario coincide con la lección 4", Ys.sum(), hitters["Salary"].sum(), 1e-6)


def cuatro_arboles(Xa, Xp, Ya, Yp):
    camino_r = DecisionTreeRegressor(random_state=0).cost_complexity_pruning_path(Xa, Ya).ccp_alphas[:-1]
    arbol = GridSearchCV(DecisionTreeRegressor(random_state=0), {"ccp_alpha": camino_r}, scoring="neg_mean_squared_error",
                         cv=KFold(5, shuffle=True, random_state=0)).fit(Xa, Ya)
    bag_r = RandomForestRegressor(n_estimators=200, max_features=None, random_state=0, n_jobs=-1).fit(Xa, Ya)
    rf_r = RandomForestRegressor(n_estimators=200, max_features=1 / 3, random_state=0, n_jobs=-1).fit(Xa, Ya)
    gb_r = GradientBoostingRegressor(n_estimators=500, learning_rate=0.01, max_depth=3, random_state=0).fit(Xa, Ya)
    return [mean_squared_error(Yp, m.predict(Xp)) for m in (arbol, bag_r, rf_r, gb_r)] + [int(arbol.best_estimator_.get_n_leaves())]


inicio = time.time()
cancha = []
for s in range(200):
    Xa_, Xp_, Ya_, Yp_ = train_test_split(X19, Ys, test_size=0.2, random_state=s)
    if s < 3:                                                           # la partición es la misma de la lección 4
        comprobar(f"MSE del promedio, partición {s}", mean_squared_error(Yp_, np.full(len(Yp_), Ya_.mean())), L4["c4"]["particiones"][s][0], 1)
    cancha.append(cuatro_arboles(Xa_, Xp_, Ya_, Yp_))
C4 = np.array(L4["c4"]["particiones"])[:, :4]
CA = np.array(cancha)
todo = np.hstack([C4, CA[:, :4]])
NOMBRES_M = ["Promedio", "MCO", "Ridge", "Lasso", "Árbol podado", "Bagging", "Bosque aleatorio", "Boosting"]
print(f"  {time.time() - inicio:.0f} s")
medianas = np.median(todo, axis=0)
for nm, md in zip(NOMBRES_M, medianas):
    print(f"  mediana {nm:<17} {md:,.0f}")
gana = np.argmin(todo, axis=1)
print("  gana en cuántas particiones:", {NOMBRES_M[k]: int((gana == k).sum()) for k in range(8)})
print(f"  bosque gana a Lasso en {100 * np.mean(CA[:, 2] < C4[:, 3]):.1f} % · árbol gana a MCO en {100 * np.mean(CA[:, 0] < C4[:, 1]):.1f} %"
      f" · boosting gana a Lasso en {100 * np.mean(CA[:, 3] < C4[:, 3]):.1f} %")
print("  hojas del árbol podado (mediana, mín, máx):", int(np.median(CA[:, 4])), int(CA[:, 4].min()), int(CA[:, 4].max()))
salida["cancha"] = {"nombres": NOMBRES_M, "errores": [[round(float(v)) for v in fila] for fila in todo],
                    "hojas": [int(v) for v in CA[:, 4]]}

# ============================================================
# PROCESO 12: El teorema del jurado de Condorcet (puente con la filosofía)
# Insumo:    jueces que aciertan con probabilidad p; n jueces; votan por mayoría
# Resultado: dos cifras del texto, calculadas con la binomial
# ============================================================
print("PROCESO 12 · jurado")
for p_, n_ in [(0.6, 11), (0.6, 101), (0.6, 301)]:
    print(f"  p = {p_}, n = {n_}: la mayoría acierta con probabilidad {binom.sf(n_ // 2, n_, p_):.4f}")

with open(RUTA_SALIDA, "w", encoding="utf-8") as archivo:
    archivo.write("/* Datos de la lección 6, calculados con fuente/datos_leccion_06.py a partir de Hitters y Heart. */\n")
    archivo.write("window.DATOS_L6 = " + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("listo:", RUTA_SALIDA)
