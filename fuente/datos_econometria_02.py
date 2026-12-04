# ============================================================
# datos_econometria_02.py
# Genera recursos/datos-econometria-02.js para la lección de la clase 2 de econometría
# (regresión lineal simple y múltiple, prof. Alfonso Rodríguez, QLAB-PUCP, 2026).
#
# Uso:  python -I fuente/datos_econometria_02.py "<ruta>/Enaho01a-2023-500.csv"
#
# Qué hace, en orden:
#   1. Lee la ENAHO 2023 (módulo 500) y prepara las variables como Modulo3.do y Modulo4.do.
#   2. Repite las regresiones de la clase y compara con los números que comentan los do-files.
#      Si alguno no coincide, se detiene: así sabemos que leemos los datos igual que la clase.
#   3. Repite el trabajo sin las 364 filas con el código 999999 («no sabe / no responde»).
#      Esa versión alimenta los laboratorios de la página.
#   4. Escribe los resultados en recursos/datos-econometria-02.js.
#
# Paquetes:
#   numpy: álgebra de matrices (la regresión es una cuenta con matrices)
#   pandas: leer el CSV y trabajar con la tabla
#   scipy: probabilidades de las distribuciones F y chi cuadrado
#   statsmodels: errores estándar por conglomerado (para comparar)
# ============================================================
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "recursos" / "datos-econometria-02.js"


def sig(v, d=5):
    """Redondea a d cifras significativas, para que el archivo de datos pese poco."""
    if v is None or not np.isfinite(v):
        return None
    return float(f"{v:.{d}g}")


# ============================================================
# PROCESO 1: Cargar la base
# Insumo:    Enaho01a-2023-500.csv (86 654 personas, 1 414 columnas)
# Resultado: tabla con las columnas de los do-files, en el orden del archivo
# ============================================================
ruta = sys.argv[1]
columnas = ["CONGLOME", "VIVIENDA", "HOGAR", "CODPERSO", "ESTRATO", "P523", "P524A1", "P513T", "P207", "P208A", "P301A"]
crudo = pd.read_csv(ruta, encoding="latin1", usecols=lambda c: c in columnas, dtype=str, keep_default_na=False)
crudo.columns = [c.lower() for c in crudo.columns]
N_ARCHIVO = len(crudo)
#   Antes: celdas de texto; las vacías traen espacios | Después: números, y las vacías son NaN
for c in ["estrato", "p523", "p524a1", "p513t", "p207", "p208a", "p301a"]:
    crudo[c] = pd.to_numeric(crudo[c].str.strip().replace("", np.nan), errors="coerce")
crudo["hogar_id"] = crudo["conglome"].str.strip() + "-" + crudo["vivienda"].str.strip() + "-" + crudo["hogar"].str.strip()

# ============================================================
# PROCESO 2: Preparar las variables, como Modulo4.do
# Insumo:    tabla del proceso 1
# Resultado: 25 232 trabajadores con ingreso, horas, sexo, edad, educación y área
# ============================================================
#   Antes: 86 654 filas | Después: 25 232 (quien tiene las 7 variables)
d = crudo.dropna(subset=["p523", "p524a1", "p513t", "p207", "p301a", "estrato", "p208a"]).copy()
d["ingreso"] = d["p524a1"] * d["p523"].map({1: 30, 2: 4, 3: 2, 4: 1})   # diario ×30, semanal ×4, quincenal ×2
d["log_ing"] = np.log(d["ingreso"])
d["horas"] = d["p513t"] * 4                                            # horas de la semana × 4
d["horas2"] = d["horas"] ** 2
d["mujer"] = (d["p207"] == 2).astype(float)
d["rural"] = d["estrato"].between(6, 8).astype(float)                  # estratos 6 a 8 = rural
d["edad"] = d["p208a"]
d["edad2"] = d["edad"] ** 2
d["mujer_rural"] = d["mujer"] * d["rural"]
EDU = {1: "sin_nivel", 2: "inicial", 3: "prim_inc", 4: "prim_comp", 5: "sec_inc", 6: "sec_comp", 7: "snu_inc",
       8: "snu_comp", 9: "su_inc", 10: "su_comp", 11: "posgrado", 12: "bas_esp"}
for k, v in EDU.items():
    d[v] = (d["p301a"] == k).astype(float)
DUMMIES = [EDU[k] for k in range(2, 13)]                               # base: sin nivel, como en la clase


def mco(y, X):
    """Mínimos cuadrados ordinarios. Entrada: y (n) y X (n × p, con la columna de unos).
    Salida: coeficientes, errores estándar clásicos y robustos (HC1), residuos, SCR y R²."""
    n, p = X.shape
    XtX_inv = np.linalg.inv(X.T @ X)
    b = XtX_inv @ (X.T @ y)
    e = y - X @ b
    scr = float(e @ e)
    sct = float(((y - y.mean()) ** 2).sum())
    s2 = scr / (n - p)
    ee = np.sqrt(np.diag(XtX_inv) * s2)
    Xe = X * e[:, None]
    ee_r = np.sqrt(np.diag(XtX_inv @ (Xe.T @ Xe) @ XtX_inv) * n / (n - p))
    r2 = 1 - scr / sct
    k = p - 1
    llf = -n / 2 * (np.log(2 * np.pi) + np.log(scr / n) + 1)
    return {"b": b, "ee": ee, "eeR": ee_r, "e": e, "scr": scr, "sct": sct, "r2": r2, "n": n, "k": k,
            "r2a": 1 - (1 - r2) * (n - 1) / (n - k - 1) if k > 0 else 0.0,
            "F": (r2 / k) / ((1 - r2) / (n - k - 1)) if k > 0 else None,
            "aic": -2 * llf + 2 * p, "bic": -2 * llf + p * np.log(n), "llf": llf}


def reg(datos, xs):
    X = np.column_stack([np.ones(len(datos))] + [datos[c].to_numpy(float) for c in xs])
    r = mco(datos["log_ing"].to_numpy(float), X)
    r["nombres"] = ["_cons"] + list(xs)
    return r


def coef(r, nombre):
    i = r["nombres"].index(nombre)
    return r["b"][i], r["ee"][i], r["eeR"][i]


def durbin_watson(e):
    return float(((np.diff(e)) ** 2).sum() / (e @ e))


def white(r, X_aux_cols):
    """Prueba de White: regresión de los residuos al cuadrado sobre las X, sus cuadrados y productos. LM = n·R²."""
    u2 = r["e"] ** 2
    Xa = np.column_stack([np.ones(len(u2))] + X_aux_cols)
    # quitar columnas repetidas (por ejemplo, mujer² = mujer)
    _, idx = np.unique(np.round(Xa, 10), axis=1, return_index=True)
    Xa = Xa[:, sorted(idx)]
    ra = mco(u2, Xa)
    q = Xa.shape[1] - 1
    lm = len(u2) * ra["r2"]
    return lm, q, float(stats.chi2.sf(lm, q))


def white_cols(datos, xs):
    cols = [datos[c].to_numpy(float) for c in xs]
    aux = list(cols)
    for i in range(len(cols)):
        for j in range(i, len(cols)):
            aux.append(cols[i] * cols[j])
    return aux


# ============================================================
# PROCESO 3: Repetir la clase (con el código 999999) y comprobar
# Insumo:    los 25 232 trabajadores
# Resultado: los números de los comentarios de Modulo3.do y Modulo4.do, verificados
# ============================================================
problemas = []


def comprobar(nombre, obtenido, esperado, tol):
    ok = abs(obtenido - esperado) <= tol
    print(f"  {'ok ' if ok else 'NO '} {nombre}: obtenido {obtenido:.4f}, la clase dice {esperado}")
    if not ok:
        problemas.append(nombre)


print("Comprobación con los comentarios de los do-files (con el código 999999, como en la clase):")
clase = {}
m3 = reg(d, ["horas"])
comprobar("Modulo3: 100·b de horas (%)", 100 * coef(m3, "horas")[0], 0.46, 0.005)
comprobar("Modulo3: R² (%)", 100 * m3["r2"], 7.2, 0.06)   # la clase corta 7,25 a «7.2%»
comprobar("Modulo3: Durbin-Watson", durbin_watson(m3["e"]), 1.621, 0.0005)
r1c = reg(d, ["horas", "mujer", "rural", "edad"])
for nom, esp in [("horas", 0.41), ("edad", 1.35), ("mujer", -19.70), ("rural", -56.11)]:
    comprobar(f"Reg1: 100·b de {nom} (%)", 100 * coef(r1c, nom)[0], esp, 0.005)
comprobar("Reg1: R²", r1c["r2"], 0.14, 0.005)
comprobar("Reg1: AIC (a la decena)", round(r1c["aic"], -1), 78290, 0)
comprobar("Reg1: BIC (a la decena)", round(r1c["bic"], -1), 78330, 0)
r2c = reg(d, ["horas", "mujer", "rural", "edad"] + DUMMIES + ["mujer_rural"])
for nom, esp in [("horas", 0.43), ("edad", 1.33), ("mujer", -28.12), ("rural", -23.63)]:
    comprobar(f"Reg2: 100·b de {nom} (%)", 100 * coef(r2c, nom)[0], esp, 0.005)
comprobar("Reg2: 100·b de universitaria completa (%)", 100 * coef(r2c, "su_comp")[0], 175.5, 0.1)
comprobar("Reg2: b de mujer_rural", coef(r2c, "mujer_rural")[0], -0.0080, 0.00005)
comprobar("Reg2: R²", r2c["r2"], 0.286, 0.0005)
comprobar("Reg2: AIC (a la decena)", round(r2c["aic"], -1), 73620, 0)
comprobar("Reg2: BIC (a la decena)", round(r2c["bic"], -1), 73760, 0)
if problemas:
    sys.exit("Se detiene: no coinciden " + ", ".join(problemas))
N_CLASE = len(d)
N_CODIGO = int((d["p524a1"] == 999999).sum())


def resumen_modelo(r, claves):
    return {"n": r["n"], "r2": sig(r["r2"]), "r2a": sig(r["r2a"]), "aic": sig(r["aic"], 7), "bic": sig(r["bic"], 7),
            "F": sig(r["F"]), "c": {c: [sig(v) for v in coef(r, c)] for c in claves}}


def ri_modelo(datos, nombre):
    return reg(datos, ["horas", "horas2", "mujer", "rural", "mujer_rural", "edad", "edad2"])


comparacion = {}
for etiqueta, datos in [("clase", d), ("limpia", d[d["p524a1"] != 999999].copy())]:
    a = reg(datos, ["horas"])
    b1 = reg(datos, ["horas", "mujer", "rural", "edad"])
    b2 = reg(datos, ["horas", "mujer", "rural", "edad"] + DUMMIES + ["mujer_rural"])
    bi = reg(datos, ["horas", "horas2", "mujer", "rural", "mujer_rural", "edad", "edad2"])
    comparacion[etiqueta] = {
        "simple": resumen_modelo(a, ["horas", "_cons"]) | {"dw": sig(durbin_watson(a["e"]), 4),
                                                           "white": sig(white(a, white_cols(datos, ["horas"]))[0])},
        "reg1": resumen_modelo(b1, ["horas", "mujer", "rural", "edad"]) | {
            "white": sig(white(b1, white_cols(datos, ["horas", "mujer", "rural", "edad"]))[0])},
        "reg2": resumen_modelo(b2, ["horas", "mujer", "rural", "edad", "su_comp", "mujer_rural"]),
        "interaccion": resumen_modelo(bi, ["mujer", "rural", "mujer_rural"]),
        "ingresoMax": float(datos["ingreso"].max()),
    }

# ============================================================
# PROCESO 4: La versión sin el código 999999 (la de los laboratorios)
# Insumo:    los 25 232 trabajadores
# Resultado: 24 868 trabajadores y todo lo que dibujan los laboratorios
# ============================================================
#   Antes: 25 232 filas | Después: 24 868 (se quitan 364 filas con «no sabe / no responde»)
L = d[d["p524a1"] != 999999].copy()
n = len(L)
azar = np.random.default_rng(20261203)

# 4.1 Resumen y nube de puntos (laboratorio 1): 600 trabajadores al azar
resumen = {"n": n, "nClase": N_CLASE, "nCodigo": N_CODIGO, "nArchivo": N_ARCHIVO,
           "medianaIngreso": float(L["ingreso"].median()), "medianaHoras": float(L["horas"].median()),
           "horasCero": int((L["horas"] == 0).sum()), "diarios": int((L["p523"] == 1).sum())}
idx = azar.choice(n, 600, replace=False)
nube = L.iloc[np.sort(idx)][["horas", "ingreso"]].astype(int).to_numpy().tolist()
simple = reg(L, ["horas"])
recta = {"b0": sig(simple["b"][0], 7), "b1": sig(simple["b"][1], 7), "ee1": sig(simple["ee"][1], 5), "eeR1": sig(simple["eeR"][1], 5),
         "r2": sig(simple["r2"]), "sct": sig(simple["sct"], 7), "scr": sig(simple["scr"], 7), "n": n}

# 4.2 Doce trabajadores para trazar la recta a mano (laboratorio 2)
candidatos = L[(L["horas"] >= 40) & (L["horas"] <= 300)]
for semilla in range(1, 500):
    g = np.random.default_rng(semilla)
    m12 = candidatos.iloc[g.choice(len(candidatos), 12, replace=False)]
    r12 = reg(m12, ["horas"])
    if 0.7 * simple["b"][1] < r12["b"][1] < 1.4 * simple["b"][1] and 0.2 < r12["r2"] < 0.6 and m12["horas"].std() > 60 \
            and len(set(zip(m12["horas"], m12["log_ing"].round(3)))) == 12:   # doce puntos distintos
        break
doce = {"semilla": semilla, "puntos": [[int(h), round(float(y), 3)] for h, y in zip(m12["horas"], m12["log_ing"])],
        "b0": sig(r12["b"][0], 6), "b1": sig(r12["b"][1], 6), "r2": sig(r12["r2"], 4)}

# 4.3 Coeficientes para leer en porcentaje (laboratorio 3): modelo 2 de la clase, sin el código
r2l = reg(L, ["horas", "mujer", "rural", "edad"] + DUMMIES + ["mujer_rural"])
lectura = {c: sig(coef(r2l, c)[0]) for c in ["horas", "edad", "mujer", "rural", "sec_comp", "su_comp", "posgrado"]}

# 4.4 Diagnóstico: White, órdenes de filas y Durbin-Watson (laboratorio 6)
lm_s, q_s, p_s = white(simple, white_cols(L, ["horas"]))
e = simple["e"]
ordenes = {
    "archivo": np.arange(n),
    "barajado": azar.permutation(n),
    "hogar": np.lexsort((L["codperso"].to_numpy(), L["hogar_id"].to_numpy())),
    "horas": np.argsort(L["horas"].to_numpy(), kind="stable"),
    "ingreso": np.argsort(L["log_ing"].to_numpy(), kind="stable"),
}
pos = np.sort(azar.choice(np.arange(1, n), 500, replace=False))
orden_dw = {}
for nom, o in ordenes.items():
    eo = e[o]
    orden_dw[nom] = {"dw": sig(durbin_watson(eo), 4), "rho": sig(np.corrcoef(eo[:-1], eo[1:])[0, 1], 4),
                     "pares": [[round(float(eo[t - 1]), 2), round(float(eo[t]), 2)] for t in pos]}
hog = L["hogar_id"].to_numpy()
mismo = hog[1:] == hog[:-1]
corr_mismo = float(np.corrcoef(e[:-1][mismo], e[1:][mismo])[0, 1])
corr_otro = float(np.corrcoef(e[:-1][~mismo], e[1:][~mismo])[0, 1])
modelo_sm = sm.OLS(L["log_ing"].to_numpy(float), sm.add_constant(L[["horas"]].to_numpy(float))).fit()
ee_cl = float(modelo_sm.get_robustcov_results(cov_type="cluster", groups=L["conglome"].astype("category").cat.codes.to_numpy()).bse[1])
diagnostico = {"white": {"lm": sig(lm_s), "q": q_s, "p": p_s},
               "white1": sig(white(reg(L, ["horas", "mujer", "rural", "edad"]), white_cols(L, ["horas", "mujer", "rural", "edad"]))[0]),
               "ordenes": orden_dw, "paresMismoHogar": sig(mismo.mean(), 4), "corrMismo": sig(corr_mismo, 4), "corrOtro": sig(corr_otro, 4),
               "ee": {"clasico": sig(simple["ee"][1]), "robusto": sig(simple["eeR"][1]), "conglomerado": sig(ee_cl)},
               "conglomerados": int(L["conglome"].nunique()), "hogares": int(L["hogar_id"].nunique())}

# 4.5 «Arma tu modelo» (laboratorio 7): 2^9 = 512 modelos con los bloques de la clase y una columna de ruido
BLOQUES = [("horas", ["horas"]), ("horas2", ["horas2"]), ("mujer", ["mujer"]), ("rural", ["rural"]),
           ("mujer_rural", ["mujer_rural"]), ("edad", ["edad"]), ("edad2", ["edad2"]), ("educ", DUMMIES), ("ruido", ["ruido"])]
# Ruido: números al azar sin relación con el ingreso. Se elige la primera semilla con |t| < 1 en los dos modelos de la clase.
for semilla_ruido in range(1, 200):
    L["ruido"] = np.random.default_rng(semilla_ruido).normal(0, 1, n).round(3)
    t1 = coef(reg(L, ["horas", "mujer", "rural", "edad", "ruido"]), "ruido")
    t2 = coef(reg(L, ["horas", "mujer", "rural", "edad"] + DUMMIES + ["mujer_rural", "ruido"]), "ruido")
    if abs(t1[0] / t1[1]) < 1 and abs(t2[0] / t2[1]) < 1:
        break
MOSTRAR = ["_cons", "horas", "horas2", "mujer", "rural", "mujer_rural", "edad", "edad2", "sec_comp", "su_comp", "posgrado", "ruido"]
modelos, scr_de, k_de = {}, {}, {}
y = L["log_ing"].to_numpy(float)
for mascara in range(2 ** len(BLOQUES)):
    xs = [c for j, (_, cols) in enumerate(BLOQUES) if mascara >> j & 1 for c in cols]
    r = reg(L, xs) if xs else mco(y, np.ones((n, 1))) | {"nombres": ["_cons"]}
    scr_de[mascara], k_de[mascara] = r["scr"], r["k"]
    modelos[mascara] = {"k": r["k"], "r2": sig(r["r2"]), "r2a": sig(r["r2a"]), "aic": sig(r["aic"], 7), "bic": sig(r["bic"], 7),
                        "F": sig(r["F"]) if r["F"] is not None else None,
                        "c": {c: [sig(v) for v in coef(r, c)] for c in MOSTRAR if c in r["nombres"]}}
# Prueba F de cada bloque: compara el modelo con el bloque y sin él (modelos anidados)
for mascara in range(2 ** len(BLOQUES)):
    fb = {}
    for j, (nom, cols) in enumerate(BLOQUES):
        if not (mascara >> j & 1):
            continue
        sin = mascara & ~(1 << j)
        q = len(cols)
        gl = n - k_de[mascara] - 1
        F = ((scr_de[sin] - scr_de[mascara]) / q) / (scr_de[mascara] / gl)
        fb[nom] = [sig(F, 4), sig(float(stats.f.sf(F, q, gl)), 3), q]
    modelos[mascara]["fb"] = fb

# 4.6 Sesgo por variable omitida, con una sola variable omitida (educación superior completa)
L["superior"] = L["p301a"].isin([8, 10, 11]).astype(float)
corto = reg(L, ["rural"])
largo = reg(L, ["rural", "superior"])
aux = mco(L["superior"].to_numpy(float), np.column_stack([np.ones(n), L["rural"].to_numpy(float)]))
omitida = {"corto": sig(coef(corto, "rural")[0]), "largo": sig(coef(largo, "rural")[0]), "beta2": sig(coef(largo, "superior")[0]),
           "delta": sig(aux["b"][1]), "superiorUrbano": sig(L.loc[L["rural"] == 0, "superior"].mean(), 4),
           "superiorRural": sig(L.loc[L["rural"] == 1, "superior"].mean(), 4)}
assert abs(omitida["corto"] - (coef(largo, "rural")[0] + coef(largo, "superior")[0] * aux["b"][1])) < 1e-3

# 4.7 El código del nivel educativo como número (laboratorio 8)
lin = reg(L, ["p301a"])
codigo = {"b0": sig(lin["b"][0], 6), "b1": sig(lin["b"][1], 6), "r2": sig(lin["r2"], 4),
          "medias": [[int(k), sig(float(g["log_ing"].mean()), 5), int(len(g))] for k, g in L.groupby("p301a")]}
r2dum = reg(L, DUMMIES)
codigo["r2Dummies"] = sig(r2dum["r2"], 4)

# 4.8 Cambiar la categoría base (laboratorio 9): modelo 2 de la clase, con cada base posible
ejemplo = {"horas": 160, "mujer": 1, "rural": 0, "edad": 35, "p301a": 6}
bases = {}
otras = ["horas", "mujer", "rural", "edad", "mujer_rural"]
for kb in range(1, 13):
    dums = [EDU[k] for k in range(1, 13) if k != kb]
    xs = otras + dums
    r = reg(L, xs)
    X = np.column_stack([np.ones(n)] + [L[c].to_numpy(float) for c in xs])
    vif = {}
    for j, c in enumerate(xs, start=1):
        rj = mco(X[:, j], np.delete(X, j, axis=1))
        vif[c] = sig(1 / (1 - rj["r2"]), 4)
    fila = {"horas": ejemplo["horas"], "mujer": 1, "rural": 0, "edad": 35, "mujer_rural": 0}
    pred = r["b"][0] + sum(coef(r, c)[0] * fila[c] for c in otras) + (coef(r, EDU[6])[0] if kb != 6 else 0.0)
    bases[kb] = {"c": {EDU[k]: [sig(v) for v in coef(r, EDU[k])[:2]] for k in range(1, 13) if k != kb},
                 "vif": vif, "pred": sig(pred, 7), "cons": sig(r["b"][0], 6)}
conteos = {EDU[k]: int((L["p301a"] == k).sum()) for k in range(1, 13)}

# 4.9 Promedios por edad, por horas y por grupo (laboratorio 10 y la interacción)
#   Solo edades y tramos de horas con 30 personas o más, para que el promedio sea estable
perfil_edad = [[int(a), sig(float(g["log_ing"].mean()), 4), int(len(g))] for a, g in L.groupby("edad") if len(g) >= 30]
tramo = (L["horas"] // 20) * 20 + 10                                       # tramos de 20 horas al mes: 0-19 → 10, 20-39 → 30…
L["residuo"] = simple["e"]                                                 # residuo de la recta simple (horas)
#   Cada tramo: [centro, promedio del logaritmo, personas, desviación estándar del residuo]
perfil_horas = [[int(h), sig(float(g["log_ing"].mean()), 4), int(len(g)), sig(float(g["residuo"].std()), 4)]
                for h, g in L.groupby(tramo) if len(g) >= 30]
grupos = {f"{int(mu)}{int(ru)}": [sig(float(g["log_ing"].mean()), 5), int(len(g))] for (mu, ru), g in L.groupby(["mujer", "rural"])}

# ============================================================
# PROCESO 5: Escribir el archivo de datos de la página
# Insumo:    todos los resultados
# Resultado: recursos/datos-econometria-02.js (objeto global DATOS_ECO2)
# ============================================================
datos = {"resumen": resumen, "comparacion": comparacion, "nube": nube, "recta": recta, "doce": doce, "lectura": lectura,
         "diagnostico": diagnostico, "bloques": [b for b, _ in BLOQUES], "semillaRuido": semilla_ruido, "modelos": modelos,
         "omitida": omitida, "codigo": codigo, "bases": bases, "conteos": conteos, "ejemplo": ejemplo,
         "perfilEdad": perfil_edad, "perfilHoras": perfil_horas, "grupos": grupos}
cabecera = ("/* datos-econometria-02.js: lo genera fuente/datos_econometria_02.py a partir de la ENAHO 2023 (INEI), módulo 500.\n"
            "   No lo edites a mano. Los números de la clase se comprobaron con los comentarios de Modulo3.do y Modulo4.do\n"
            "   (con el código 999999); los laboratorios usan la versión sin ese código (24 868 trabajadores). */\n")
SALIDA.write_text(cabecera + "window.DATOS_ECO2 = " + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
print(f"\nEscrito {SALIDA} ({SALIDA.stat().st_size / 1024:.0f} KB)")

# Resumen para revisar a mano
print("n limpia:", n, "| semilla de los doce:", semilla, "| semilla del ruido:", semilla_ruido)
print("recta simple:", recta)
print("doce:", doce["b0"], doce["b1"], doce["r2"])
print("White simple:", diagnostico["white"], "| White Reg1:", diagnostico["white1"])
print("DW:", {k: v["dw"] for k, v in orden_dw.items()}, "| pares mismo hogar:", diagnostico["paresMismoHogar"],
      "| corr mismo hogar:", diagnostico["corrMismo"], "| corr otro:", diagnostico["corrOtro"])
print("EE de horas:", diagnostico["ee"], "| conglomerados:", diagnostico["conglomerados"], "| hogares:", diagnostico["hogares"])
print("omitida:", omitida)
print("código como número:", {k: codigo[k] for k in ["b0", "b1", "r2", "r2Dummies"]})
for kb in [1, 2, 6, 12]:
    v = bases[kb]["vif"]
    print(f"base {EDU[kb]}: VIF máx educación = {max(v[c] for c in v if c not in otras)} | pred = {bases[kb]['pred']} | cons = {bases[kb]['cons']}")
print("conteos:", conteos)
print("grupos (mujer, rural):", grupos, "| tramos de horas:", len(perfil_horas), "| edades:", perfil_edad[0][0], "a", perfil_edad[-1][0])
m_reg1 = sum(1 << j for j, (b, _) in enumerate(BLOQUES) if b in ("horas", "mujer", "rural", "edad"))
print("Reg1 limpia:", modelos[m_reg1])
m_ruido = m_reg1 | (1 << 8)
print("Reg1 + ruido:", modelos[m_ruido]["r2"], modelos[m_ruido]["r2a"], modelos[m_ruido]["aic"], modelos[m_ruido]["bic"], modelos[m_ruido]["c"]["ruido"], modelos[m_ruido]["fb"]["ruido"])
