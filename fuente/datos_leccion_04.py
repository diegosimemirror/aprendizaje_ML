# ============================================================
# Datos de la lección 4 (práctica dirigida 2 del curso de Machine Learning, PUCP 2026)
#
# Qué hace: repite los tres cuadernos de la práctica con el mismo código y las mismas
#           semillas, comprueba que salen los mismos números que imprimen, y guarda lo que
#           necesitan los laboratorios de la página en recursos/datos-leccion-04.js.
# Uso:      python datos_leccion_04.py <ruta de Hitters.csv> <ruta de salida .js>
# Paquetes (instalar una sola vez por computadora; cargar en cada sesión):
#   numpy:        cálculo con vectores y matrices
#   pandas:       tablas (leer el CSV, limpiar, agrupar)
#   scipy:        brentq (buscar el λ del spline) y CubicSpline (curva suave)
#   scikit-learn: polinomios, regresión, validación cruzada, Ridge y Lasso
# ============================================================
import json
import sys
import time
import warnings

import numpy as np
import pandas as pd
from scipy.interpolate import CubicSpline
from scipy.optimize import brentq
import sklearn.linear_model as skl
import sklearn.model_selection as skm
from sklearn.exceptions import ConvergenceWarning
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error
from sklearn.model_selection import KFold, LeaveOneOut, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

warnings.filterwarnings("ignore", category=ConvergenceWarning)   # igual que el cuaderno 3
warnings.filterwarnings("ignore", message="Coordinate descent without L1")
RUTA_CSV, RUTA_SALIDA = sys.argv[1], sys.argv[2]
salida = {}
r = lambda v, d=4: [round(float(x), d) for x in v]   # redondea una lista para que el archivo pese poco
# cifras: redondea a 4 cifras significativas. Así un coeficiente de Ridge muy pequeño no se vuelve 0 (Ridge nunca anula)
cifras = lambda v: [float(f"{float(x):.4g}") for x in v]


def comprobar(nombre, obtenido, esperado, tolerancia):
    """Compara un número calculado aquí con el que imprime el cuaderno. Detiene todo si no coinciden."""
    ok = abs(obtenido - esperado) <= tolerancia
    print(f"  {'OK ' if ok else 'MAL'} {nombre}: {obtenido:.6g} (cuaderno: {esperado:.6g})")
    if not ok:
        sys.exit(1)


# ============================================================
# PROCESO 1: Cuaderno 1 · Simulación del sesgo y la varianza
# Insumo:    y = sen(2πx) + ruido con desviación 0,65; semilla 42
# Resultado: errores de entrenamiento y de prueba de 150 simulaciones por cada df (2 a 24),
#            el ajuste de la muestra de ejemplo y la descomposición en sesgo² y varianza
# ============================================================
print("PROCESO 1 · cuaderno 1")
rng = np.random.default_rng(42)
N_SIM, N_ENT, N_PRU, DESV = 150, 25, 2000, 0.65
RANGO_DF = range(2, 25)
f_verdadera = lambda x: np.sin(x * 2 * np.pi)


def generar_datos(n):
    # Antes: nada | Después: n valores de x al azar entre 0 y 1, y su y con ruido
    x = rng.uniform(0, 1, n)
    return x, f_verdadera(x) + rng.normal(0, DESV, n)


def ajustar_spline(x, y, df):
    # Copia exacta de la celda 10 del cuaderno: spline de suavizado con df grados de libertad
    orden = np.argsort(x); x, y = x[orden], y[orden]; n = len(x)
    if df <= 2:
        pendiente, intercepto = np.polyfit(x, y, deg=1); y_aj = intercepto + pendiente * x
    else:
        h = np.diff(x); Q = np.zeros((n, n - 2)); M = np.zeros((n - 2, n - 2))
        for j in range(1, n - 1):
            Q[j - 1, j - 1] = 1 / h[j - 1]; Q[j, j - 1] = -1 / h[j - 1] - 1 / h[j]; Q[j + 1, j - 1] = 1 / h[j]
            M[j - 1, j - 1] = (h[j - 1] + h[j]) / 3
            if j < n - 2:
                M[j - 1, j] = M[j, j - 1] = h[j] / 6
        K = Q @ np.linalg.solve(M, Q.T); d, U = np.linalg.eigh(K); d = np.clip(d, 0, None)
        log_lam = brentq(lambda l: np.sum(1 / (1 + np.exp(l) * d)) - df, -40, 40)
        y_aj = U @ ((U.T @ y) / (1 + np.exp(log_lam) * d))
    spline = CubicSpline(x, y_aj, bc_type="natural")

    def predecir(xn):
        p = spline(xn); izq, der = xn < x[0], xn > x[-1]
        p[izq] = y_aj[0] + spline(x[0], 1) * (xn[izq] - x[0]); p[der] = y_aj[-1] + spline(x[-1], 1) * (xn[der] - x[-1])
        return p
    return predecir


mse = lambda a, b: float(np.mean((a - b) ** 2))
x_ej, y_ej = generar_datos(N_ENT)          # celda 5: la muestra de ejemplo (usa el azar antes que la prueba)
x_pru, y_pru = generar_datos(N_PRU)        # celda 8
grilla = np.linspace(0, 1, 500)            # la misma grilla del cuaderno, para sesgo² y varianza
grilla_web = np.linspace(0, 1, 101)        # una grilla más corta para dibujar en la página
ent, pru = np.zeros((N_SIM, len(RANGO_DF))), np.zeros((N_SIM, len(RANGO_DF)))
pred = {df: np.zeros((N_SIM, len(grilla))) for df in RANGO_DF}
for i in range(N_SIM):
    x_e, y_e = generar_datos(N_ENT)
    for k, df in enumerate(RANGO_DF):
        modelo = ajustar_spline(x_e, y_e, df)
        ent[i, k], pru[i, k] = mse(y_e, modelo(x_e)), mse(y_pru, modelo(x_pru)); pred[df][i] = modelo(grilla)
comprobar("sim. 1, df 2, error de entrenamiento", ent[0, 0], 0.357579, 5e-6)
comprobar("sim. 1, df 2, error de prueba", pru[0, 0], 0.705685, 5e-6)
comprobar("sim. 150, df 24, error de prueba", pru[-1, -1], 74.892710, 5e-5)
media_pru = pru.mean(axis=0); df_opt = list(RANGO_DF)[int(np.argmin(media_pru))]
comprobar("df óptimo", df_opt, 5, 0)
comprobar("error de prueba en el óptimo", media_pru.min(), 0.5256, 5e-5)
verdad = f_verdadera(grilla)
sesgo2 = [float(np.mean((pred[df].mean(axis=0) - verdad) ** 2)) for df in RANGO_DF]
varianza = [float(np.mean(pred[df].var(axis=0))) for df in RANGO_DF]
ejemplo = {df: ajustar_spline(x_ej, y_ej, df) for df in RANGO_DF}
salida["c1"] = {
    "df": list(RANGO_DF), "ruido": DESV,
    "ej_x": r(x_ej), "ej_y": r(y_ej), "grilla": r(grilla_web, 3),
    "ej_pred": {str(df): r(ejemplo[df](grilla_web), 3) for df in RANGO_DF},
    "ej_ent": {str(df): round(mse(y_ej, ejemplo[df](x_ej)), 4) for df in RANGO_DF},
    "ej_pru": {str(df): round(mse(y_pru, ejemplo[df](x_pru)), 4) for df in RANGO_DF},
    "sim_ent": [r(fila) for fila in ent], "sim_pru": [r(fila) for fila in pru],
    "media_ent": r(ent.mean(axis=0)), "media_pru": r(media_pru), "mediana_pru": r(np.median(pru, axis=0)),
    "sesgo2": r(sesgo2), "varianza": r(varianza),
}
print(f"  ejemplo df 2/6/22: ent {[salida['c1']['ej_ent'][k] for k in ('2', '6', '22')]} | pru {[salida['c1']['ej_pru'][k] for k in ('2', '6', '22')]}")
print(f"  df 5: sesgo² {sesgo2[3]:.4f} + varianza {varianza[3]:.4f} + {DESV**2:.4f} = {sesgo2[3] + varianza[3] + DESV**2:.4f}")
print(f"  df 24: media de prueba {media_pru[-1]:.3f}, mediana {np.median(pru[:, -1]):.3f}, máximo {pru[:, -1].max():.3f}")

# ============================================================
# PROCESO 2: Cuaderno 2 · Elegir el grado del polinomio con remuestreo
# Insumo:    Hitters.csv (322 filas); Salary según Hits
# Resultado: error de validación por grado (1 a 10) con tres métodos, y su variación con otras semillas
# ============================================================
print("PROCESO 2 · cuaderno 2")
hitters_crudo = pd.read_csv(RUTA_CSV)
h2 = hitters_crudo.dropna(subset=["Salary"])                 # Antes: 322 filas | Después: 263
X2, y2 = h2[["Hits"]], h2["Salary"]
grados = range(1, 11)
# Cuidado numérico: con Hits sin escalar, Hits¹⁰ llega a 10²³ y la matriz de potencias queda casi singular
# (número de condición ≈ 5 × 10²⁵). El resultado de los grados altos cambia según la versión de las librerías.
# Por eso aquí se escala Hits antes de elevarlo a potencias: es el mismo polinomio, bien calculado.
modelo_grado = lambda d: make_pipeline(StandardScaler(), PolynomialFeatures(d), LinearRegression())
modelo_crudo = lambda d: make_pipeline(PolynomialFeatures(d), LinearRegression())      # el código literal del cuaderno


def error_validacion(semilla, armar=modelo_grado):
    Xa, Xv, ya, yv = train_test_split(X2, y2, test_size=0.5, random_state=semilla)
    return [mean_squared_error(yv, armar(d).fit(Xa, ya).predict(Xv)) for d in grados]


loocv = lambda armar: [-np.mean(cross_val_score(armar(d), X2, y2, cv=LeaveOneOut(), scoring="neg_mean_squared_error")) for d in grados]
val, loo = error_validacion(5), loocv(modelo_grado)
kfold_err = lambda s: [-np.mean(cross_val_score(modelo_grado(d), X2, y2, cv=KFold(10, shuffle=True, random_state=s), scoring="neg_mean_squared_error")) for d in grados]
k10 = kfold_err(1)
loo_crudo = loocv(modelo_crudo)
comprobar("filas con salario", len(h2), 263, 0)
comprobar("mejor grado, conjunto de validación", int(np.argmin(val)) + 1, 3, 0)
comprobar("mejor grado, LOOCV", int(np.argmin(loo)) + 1, 4, 0)
comprobar("mejor grado, 10 grupos", int(np.argmin(k10)) + 1, 4, 0)
print("  LOOCV con el código literal (Hits sin escalar) en esta computadora:", [round(v) for v in loo_crudo], "→ elige el grado", int(np.argmin(loo_crudo)) + 1)
val_otras = [error_validacion(s) for s in range(20)]
k10_otras = [kfold_err(s) for s in range(10)]
# Ajuste con todos los datos, para dibujar la curva
grilla_hits = np.arange(0, 242, 2)
ajustes, mse_crudo, mse_escalado = {}, [], []
for d in grados:
    m_crudo, m_esc = modelo_crudo(d).fit(X2, y2), modelo_grado(d).fit(X2, y2)
    ajustes[str(d)] = r(m_esc.predict(pd.DataFrame({"Hits": grilla_hits})), 1)
    mse_crudo.append(mean_squared_error(y2, m_crudo.predict(X2))); mse_escalado.append(mean_squared_error(y2, m_esc.predict(X2)))
print("  MSE con todos los datos, Hits crudo:   ", [round(v) for v in mse_crudo])
print("  MSE con todos los datos, Hits escalado:", [round(v) for v in mse_escalado])
salida["c2"] = {
    "hits": [int(v) for v in X2["Hits"]], "salario": r(y2, 1), "grilla": [int(v) for v in grilla_hits], "ajustes": ajustes,
    "val": r(val, 0), "loocv": r(loo, 0), "k10": r(k10, 0), "loocv_crudo": r(loo_crudo, 0),
    "val_otras": [r(c, 0) for c in val_otras], "k10_otras": [r(c, 0) for c in k10_otras],
    "mse_crudo": r(mse_crudo, 0), "mse_escalado": r(mse_escalado, 0),
    "media_salario": round(float(y2.mean()), 1), "var_salario": round(float(y2.var(ddof=0)), 0),
}
print("  validación:", [round(v) for v in val]); print("  LOOCV:     ", [round(v) for v in loo]); print("  10 grupos: ", [round(v) for v in k10])
print("  grado elegido por el conjunto de validación con las semillas 0 a 19:", [int(np.argmin(c)) + 1 for c in val_otras])
print("  grado elegido con 10 grupos y las semillas 0 a 9:", [int(np.argmin(c)) + 1 for c in k10_otras])

# ============================================================
# PROCESO 3: Cuaderno 3 · Ridge y Lasso con las 19 variables
# Insumo:    Hitters.csv completo
# Resultado: caminos de los coeficientes, error de validación cruzada por λ, λ elegido y error de prueba
# ============================================================
print("PROCESO 3 · cuaderno 3")
h3 = hitters_crudo.dropna()                                   # Antes: 322 filas | Después: 263
h3 = h3.drop(columns=["Unnamed: 0"])                          # sale la columna con el nombre del jugador
h3 = pd.get_dummies(h3, dtype="int")                          # League, Division, NewLeague → columnas 0/1
h3 = h3.drop(columns=["League_A", "Division_E", "NewLeague_A"])
comprobar("columnas tras la limpieza", h3.shape[1], 20, 0)
Y = np.array(h3["Salary"]); X = h3.drop(columns=["Salary"]); VARS = list(X.columns)
lambdas = 10 ** np.linspace(8, -2, 100) / Y.std()

# 3.1 Ridge con todos los datos: camino de coeficientes y validación cruzada en 5 grupos
Xs = StandardScaler().fit_transform(X)
# El cuaderno usa skl.ElasticNet.path(Xs, Y, l1_ratio=0, alphas=lambdas). Con λ muy grande, scikit-learn 1.9
# da por resuelto el problema antes de moverse y devuelve ceros exactos; el cuaderno imprime valores pequeños
# (por ejemplo, 0,000800 para AtBat). Ridge tiene fórmula exacta, así que aquí se usa la fórmula:
#   ElasticNet con l1_ratio=0 minimiza (1/2n)·RSS + (α/2)·Σβ²  →  (XᵀX + nα·I)·β = Xᵀ(y − ȳ)
n_r = len(Y)
XtX, Xty = Xs.T @ Xs, Xs.T @ (Y - Y.mean())
camino_ridge = np.column_stack([np.linalg.solve(XtX + n_r * a * np.eye(Xs.shape[1]), Xty) for a in lambdas])
comprobar("camino de Ridge, AtBat con el λ más grande", camino_ridge[0, 0], 0.000800, 5e-7)
comprobar("camino de Ridge, Hits con el λ más grande", camino_ridge[1, 0], 0.000889, 5e-7)
# Con λ muy chico, el método iterativo del cuaderno no termina de converger (las variables casi se copian):
# difiere de la fórmula exacta en la tercera decimal (0,002 %).
comprobar("camino de Ridge, AtBat con el λ más chico", camino_ridge[0, -1], -290.986527, 0.05)
comprobar("camino de Ridge, Hits con el λ más chico", camino_ridge[1, -1], 337.470648, 0.05)
print("  ceros que da ElasticNet.path en esta versión:", int(np.sum(skl.ElasticNet.path(Xs, Y, l1_ratio=0, alphas=lambdas)[1] == 0)), "de", camino_ridge.size)
kfold = skm.KFold(5, random_state=0, shuffle=True)
grid = skm.GridSearchCV(Pipeline([("scaler", StandardScaler()), ("ridge", skl.ElasticNet(l1_ratio=0))]),
                        {"ridge__alpha": lambdas}, cv=kfold, scoring="neg_mean_squared_error").fit(X, Y)
mejor_ridge = grid.best_params_["ridge__alpha"]
comprobar("λ de Ridge (GridSearchCV)", mejor_ridge, 0.01185247763144249, 1e-9)
ridge_cv = Pipeline([("scaler", StandardScaler()), ("ridge", skl.ElasticNetCV(alphas=lambdas, l1_ratio=0, cv=kfold))]).fit(X, Y)
afinado_ridge = ridge_cv.named_steps["ridge"]
# Ridge con ElasticNet(l1_ratio=0) usa descenso por coordenadas sin castigo L1: converge despacio (el cuaderno
# silencia ese aviso). Por eso aquí la tolerancia es de 0,1 %: las últimas cifras cambian según la versión.
comprobar("MSE de validación cruzada de Ridge", afinado_ridge.mse_path_.mean(1).min(), 115526.70630989084, 120)
comprobar("coeficiente de Hits en Ridge", afinado_ridge.coef_[VARS.index("Hits")], 238.772466, 1.0)
print("  coeficientes de Ridge (aquí):", {v: round(float(c), 1) for v, c in zip(VARS, afinado_ridge.coef_)})
mco = LinearRegression().fit(Xs, Y)
# La curva de validación que se guarda es la de ElasticNetCV (celda 30): su mínimo es el que imprime el cuaderno (celda 34).
assert np.allclose(afinado_ridge.alphas_, lambdas), "ElasticNetCV ordenó los λ de otra manera"
salida["c3_ridge"] = {
    "vars": VARS, "log_lambda": r(np.log(lambdas), 4), "camino": [cifras(fila) for fila in camino_ridge],
    "cv_media": r(afinado_ridge.mse_path_.mean(1), 0), "cv_ee": r(afinado_ridge.mse_path_.std(1) / np.sqrt(5), 0),
    "mejor": float(afinado_ridge.alpha_), "coef": r(afinado_ridge.coef_, 3), "mco": r(mco.coef_, 3), "n": int(len(Y)),
}

# 3.2 Ridge con entrenamiento y prueba (75 % / 25 %, semilla 1)
Xa, Xp, Ya, Yp = train_test_split(X, Y, test_size=0.25, random_state=1)
p = Pipeline([("scaler", StandardScaler()), ("ridge", skl.ElasticNetCV(alphas=lambdas, l1_ratio=0, cv=skm.KFold(5, shuffle=True, random_state=2)))]).fit(Xa, Ya)
comprobar("λ de Ridge con entrenamiento", p.named_steps["ridge"].alpha_, 0.9840135155514798, 1e-9)
comprobar("MSE de prueba de Ridge", mean_squared_error(Yp, p.predict(Xp)), 132393.84, 150)

# 3.3 Lasso con entrenamiento y prueba (80 % / 20 %, semilla 42)
# El cuaderno escribe ElasticNetCV(n_alphas=100, ...). En scikit-learn 1.9 ese parámetro ya no existe: se escribe alphas=100.
Xa, Xp, Ya, Yp = train_test_split(X, Y, test_size=0.2, random_state=42)
lasso_cv = Pipeline([("scaler", StandardScaler()), ("lasso", skl.ElasticNetCV(alphas=100, l1_ratio=1, cv=skm.KFold(5, random_state=0, shuffle=True)))]).fit(Xa, Ya)
afinado_lasso = lasso_cv.named_steps["lasso"]
comprobar("λ de Lasso", afinado_lasso.alpha_, 2.208396726070183, 1e-9)
comprobar("MSE de validación cruzada de Lasso", afinado_lasso.mse_path_.mean(1).min(), 105442.68037565835, 0.01)
comprobar("MSE de prueba de Lasso", mean_squared_error(Yp, lasso_cv.predict(Xp)), 130797.29, 0.01)
comprobar("coeficientes de Lasso distintos de cero", int(np.sum(afinado_lasso.coef_ != 0)), 16, 0)
Xs_a = StandardScaler().fit(Xa).transform(Xa)
camino_lasso = skl.ElasticNet.path(Xs_a, Ya, l1_ratio=1, alphas=afinado_lasso.alphas_)[1]
salida["c3_lasso"] = {
    "log_lambda": r(np.log(afinado_lasso.alphas_), 4), "camino": [cifras(fila) for fila in camino_lasso],
    "cv_media": r(afinado_lasso.mse_path_.mean(1), 0), "cv_ee": r(afinado_lasso.mse_path_.std(1) / np.sqrt(5), 0),
    "mejor": float(afinado_lasso.alpha_), "coef": r(afinado_lasso.coef_, 3), "n": int(len(Ya)),
    "mco": r(LinearRegression().fit(Xs_a, Ya).coef_, 3),
}
print("  Lasso deja en cero:", [v for v, c in zip(VARS, afinado_lasso.coef_) if c == 0])

# ============================================================
# PROCESO 4: Comparar en la misma cancha (agregado de esta lección)
# Insumo:    las 263 filas; 200 particiones 80/20 distintas (semillas 0 a 199)
# Resultado: error de prueba del promedio, de mínimos cuadrados, de Ridge y de Lasso en cada partición
# ============================================================
print("PROCESO 4 · misma cancha (puede tardar unos minutos)")


def cuatro_modelos(Xa, Xp, Ya, Yp):
    cv = skm.KFold(5, random_state=0, shuffle=True)
    nulo = mean_squared_error(Yp, np.full(len(Yp), Ya.mean()))
    mco = mean_squared_error(Yp, make_pipeline(StandardScaler(), LinearRegression()).fit(Xa, Ya).predict(Xp))
    rid = Pipeline([("s", StandardScaler()), ("m", skl.ElasticNetCV(alphas=lambdas, l1_ratio=0, cv=cv))]).fit(Xa, Ya)
    las = Pipeline([("s", StandardScaler()), ("m", skl.ElasticNetCV(alphas=100, l1_ratio=1, cv=cv))]).fit(Xa, Ya)
    return [nulo, mco, mean_squared_error(Yp, rid.predict(Xp)), mean_squared_error(Yp, las.predict(Xp)), int(np.sum(las.named_steps["m"].coef_ != 0))]


inicio = time.time()
cuaderno = {"ridge_75_1": cuatro_modelos(*train_test_split(X, Y, test_size=0.25, random_state=1)),
            "lasso_80_42": cuatro_modelos(*train_test_split(X, Y, test_size=0.2, random_state=42))}
particiones = [cuatro_modelos(*train_test_split(X, Y, test_size=0.2, random_state=s)) for s in range(200)]
P = np.array(particiones)
print(f"  {time.time() - inicio:.0f} s")
for k, v in cuaderno.items():
    print(f"  partición del cuaderno {k}: promedio {v[0]:.0f}, MCO {v[1]:.0f}, Ridge {v[2]:.0f}, Lasso {v[3]:.0f}, Lasso conserva {v[4]}")
print(f"  200 particiones · medianas: promedio {np.median(P[:, 0]):.0f}, MCO {np.median(P[:, 1]):.0f}, Ridge {np.median(P[:, 2]):.0f}, Lasso {np.median(P[:, 3]):.0f}")
print(f"  Lasso gana a Ridge en {np.mean(P[:, 3] < P[:, 2]) * 100:.1f} % · Ridge gana a MCO en {np.mean(P[:, 2] < P[:, 1]) * 100:.1f} % · "
      f"MCO gana al promedio en {np.mean(P[:, 1] < P[:, 0]) * 100:.1f} %")
print(f"  rango del error de prueba de Lasso: {P[:, 3].min():.0f} a {P[:, 3].max():.0f}")
salida["c4"] = {"cuaderno": {k: r(v, 0) for k, v in cuaderno.items()}, "particiones": [r(f, 0) for f in particiones]}

# ============================================================
# PROCESO 5: Filas reales para el laboratorio «detective» y datos de la exploración
# ============================================================
nombres = ["-Andy Allanson", "-Alan Ashby", "-Pete Rose", "-Eddie Murray", "-BillyJo Robidoux", "-Wally Backman"]
cols = ["Unnamed: 0", "AtBat", "Hits", "HmRun", "Years", "CAtBat", "CHits", "Errors", "League", "Division", "Salary", "NewLeague"]
filas = hitters_crudo[hitters_crudo["Unnamed: 0"].isin(nombres)].set_index("Unnamed: 0").loc[nombres].reset_index()[cols]
salida["detective"] = {"cols": cols, "filas": json.loads(filas.to_json(orient="records"))}
print("PROCESO 5 · filas del detective\n", filas.to_string())

with open(RUTA_SALIDA, "w", encoding="utf-8") as archivo:
    archivo.write("/* Datos de la lección 4, calculados con fuente/datos_leccion_04.py a partir de los cuadernos de la práctica dirigida 2. */\n")
    archivo.write("window.DATOS_L4 = " + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("Guardado:", RUTA_SALIDA)
