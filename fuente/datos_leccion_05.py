# ============================================================
# Datos de la lección 5 (clase «Métricas de desempeño» del curso de Machine Learning, PUCP 2026)
#
# Qué hace: calcula y comprueba cada número que muestra la página leccion-05.html:
#           el ejemplo del cáncer de la diapositiva 5, la tabla 4.4 de ISLP, los dos modelos
#           de la práctica dirigida 1 (deserción y empleo), la curva ROC y su área (AUC),
#           la F1, el umbral según el costo de cada error y el IoU de dos cajas.
#           Si un número no coincide con su fuente, se detiene. Al final guarda lo que
#           necesitan los laboratorios en recursos/datos-leccion-05.js.
# Uso:      python -X utf8 datos_leccion_05.py <universidad_desercion_limpia.csv> <datos-leccion-02.js> <salida .js>
# Paquetes (instalar una sola vez por computadora; cargar en cada sesión):
#   numpy:        cálculo con vectores
#   pandas:       leer el CSV de deserción y crear las columnas 0/1
#   scikit-learn: regresión logística, matriz de confusión, métricas, curva ROC y AUC
# ============================================================
import json
import sys

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, log_loss, precision_score,
                             recall_score, roc_auc_score, roc_curve)
from sklearn.model_selection import train_test_split

RUTA_DESERCION, RUTA_L2, RUTA_SALIDA = sys.argv[1], sys.argv[2], sys.argv[3]
salida = {}


def comprobar(nombre, obtenido, esperado, tolerancia=5e-5):
    """Compara un número calculado aquí con el que muestra la página o su fuente. Detiene todo si no coinciden."""
    ok = abs(obtenido - esperado) <= tolerancia
    print(f"  {'OK ' if ok else 'MAL'} {nombre}: {obtenido:.6g} (esperado: {esperado:.6g})")
    if not ok:
        sys.exit(1)


def metricas(VP, FP, FN, VN):
    """Entrada: las cuatro casillas de la matriz. Salida: las métricas de la clase y dos más."""
    n = VP + FP + FN + VN
    prec = VP / (VP + FP) if VP + FP else float("nan")
    sens = VP / (VP + FN)
    f1 = 2 * prec * sens / (prec + sens) if VP else 0.0
    return {"n": n, "exactitud": (VP + VN) / n, "precision": prec, "sensibilidad": sens,
            "especificidad": VN / (VN + FP), "tfp": FP / (FP + VN), "f1": f1, "prevalencia": (VP + FN) / n}


def casillas(real, puntaje, umbral):
    """Regla de la página (la misma de la lección 2): se marca como positivo si puntaje ≥ umbral."""
    marca = puntaje >= umbral
    return (int(np.sum(marca & (real == 1))), int(np.sum(marca & (real == 0))),
            int(np.sum(~marca & (real == 1))), int(np.sum(~marca & (real == 0))))


def auc_por_pares(real, puntaje):
    """AUC como sorteo: P(puntaje de un positivo > puntaje de un negativo); un empate vale medio punto."""
    pos, neg = np.sort(puntaje[real == 1]), np.sort(puntaje[real == 0])
    menores = np.searchsorted(neg, pos, side="left")            # negativos con puntaje menor
    iguales = np.searchsorted(neg, pos, side="right") - menores  # negativos empatados
    return (menores.sum() + 0.5 * iguales.sum()) / (len(pos) * len(neg))


# ============================================================
# PROCESO 1: El ejemplo de la clase (diapositiva 5)
# Insumo:    VP = 25, FN = 5, FP = 5, VN = 65 (100 pacientes)
# Resultado: exactitud, precisión, sensibilidad, especificidad y F1; el «modelo» que dice «nadie»
# ============================================================
print("PROCESO 1 · ejemplo del cáncer (diapositiva 5)")
cancer = metricas(25, 5, 5, 65)
comprobar("exactitud", cancer["exactitud"], 0.90)
comprobar("precisión = 25/30", cancer["precision"], 25 / 30)
comprobar("sensibilidad = 25/30", cancer["sensibilidad"], 25 / 30)
comprobar("especificidad = 65/70", cancer["especificidad"], 65 / 70)
comprobar("F1", cancer["f1"], 25 / 30)
nadie = metricas(0, 0, 30, 70)
comprobar("exactitud de «nadie tiene cáncer»", nadie["exactitud"], 0.70)
# Exactitud según la prevalencia π, con la sensibilidad (s) y la especificidad (e) fijas:
#   exactitud(π) = π·s + (1 − π)·e;  la de «nadie» es 1 − π.  Se cruzan en π* = (1 − e) / (1 − e + s).
s, e = cancer["sensibilidad"], cancer["especificidad"]
pi_cruce = (1 - e) / (1 - e + s)
comprobar("prevalencia donde «nadie» empata al modelo", pi_cruce, 0.0789, 5e-5)
prec_1 = 0.01 * s / (0.01 * s + 0.99 * (1 - e))
comprobar("precisión del mismo modelo con 1 % de prevalencia", prec_1, 0.1054, 5e-5)
comprobar("exactitud del mismo modelo con 1 % de prevalencia", 0.01 * s + 0.99 * e, 0.9276, 5e-5)
salida["cancer"] = {"VP": 25, "FP": 5, "FN": 5, "VN": 65}

# ============================================================
# PROCESO 2: La tabla 4.4 de ISLP (James y otros, 2023, p. 152): LDA con la base Default
# Insumo:    VP = 81, FP = 23, FN = 252, VN = 9 644
# Resultado: exactitud del modelo y del clasificador nulo; sensibilidad y especificidad (p. 153)
# ============================================================
print("PROCESO 2 · ISLP, tabla 4.4")
islp = metricas(81, 23, 252, 9644)
comprobar("exactitud de LDA (error 2,75 %)", islp["exactitud"], 0.9725)
comprobar("exactitud del nulo (error 3,33 %)", 1 - islp["prevalencia"], 0.9667)
comprobar("sensibilidad (24,3 %)", islp["sensibilidad"], 0.243, 5e-4)
comprobar("especificidad (99,8 %)", islp["especificidad"], 0.998, 5e-4)
salida["islp"] = {"VP": 81, "FP": 23, "FN": 252, "VN": 9644}

# ============================================================
# PROCESO 3: Deserción (cuaderno 3 de la práctica dirigida 1, celdas 8 a 19)
# Insumo:    universidad_desercion_limpia.csv (18 354 filas)
# Resultado: las 3 671 probabilidades de prueba; se comparan con las que guardó la lección 2
# ============================================================
print("PROCESO 3 · deserción")
des = pd.read_csv(RUTA_DESERCION)
#   Antes: 18 354 filas con texto en region y nivel_ingles_agrupado | Después: X con 11 columnas numéricas
X = pd.concat([des[["edad", "promedio_acumulado", "cuota_mensual", "ingresos_familiares_log"]], des[["trabaja_bin"]],
               pd.get_dummies(des[["region", "nivel_ingles_agrupado"]], drop_first=True)], axis=1)
y = des["desercion"]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
modelo = LogisticRegression(max_iter=1000, random_state=42).fit(X_tr, y_tr)
p_des = modelo.predict_proba(X_te)[:, 1]
y_des = y_te.to_numpy()
comprobar("filas de prueba", len(y_des), 3671, 0)
comprobar("desertores en prueba", int(y_des.sum()), 555, 0)
comprobar("exactitud con predict (cuaderno, celda 19)", accuracy_score(y_des, modelo.predict(X_te)), 0.8488, 5e-5)

L2 = json.loads(open(RUTA_L2, encoding="utf-8").read().split("=", 1)[1].strip().rstrip(";"))
p_des_l2, y_des_l2 = np.array(L2["desercion"]["prob"]), np.array(L2["desercion"]["real"])
comprobar("misma clase real que la lección 2 (diferencias)", int(np.sum(y_des_l2 != y_des)), 0, 0)
# Con scikit-learn 1.9 el optimizador se detiene en otro punto que el de la lección 2 (las columnas no están
# escaladas): las probabilidades difieren a lo más en 0,0031 y la AUC de la lección 2 era 0,4905. Las dos dicen
# lo mismo (≈ 0,49, como una moneda). Esta página usa las recalculadas aquí, que cualquiera puede repetir.
comprobar("máxima diferencia con las probabilidades de la lección 2", float(np.max(np.abs(p_des_l2 - p_des))), 0, 0.0032)
comprobar("AUC con las probabilidades de la lección 2", roc_auc_score(y_des_l2, p_des_l2), 0.4905, 5e-5)
p_des = np.round(p_des, 4)                      # la página usa 4 decimales, como la lección 2
d = metricas(*casillas(y_des, p_des, 0.5))
comprobar("exactitud con umbral 0,5", d["exactitud"], 0.8488)
comprobar("probabilidad más alta", p_des.max(), 0.1716, 0)
comprobar("probabilidad más baja", p_des.min(), 0.1270, 0)
auc_des = roc_auc_score(y_des, p_des)
comprobar("AUC de deserción (scikit-learn)", auc_des, 0.4931, 5e-5)
comprobar("AUC por pares = scikit-learn", auc_por_pares(y_des, p_des), auc_des, 1e-12)
todos_des = metricas(555, 3116, 0, 0)
comprobar("F1 de «todos desertan»", todos_des["f1"], 0.2627, 5e-5)
comprobar("media aritmética de «todos desertan»", (todos_des["precision"] + 1) / 2, 0.5756, 5e-5)
salida["desercion"] = {"puntaje": p_des.tolist(), "real": y_des.astype(int).tolist()}

# ============================================================
# PROCESO 4: Empleo (base de empleo de la práctica dirigida 1; modelo de la lección 2)
# Insumo:    2 714 probabilidades de empleo formal guardadas por la lección 2
# Resultado: el puntaje de «informal» = 1 − P(formal), sus métricas, su AUC y el umbral según el costo
# ============================================================
print("PROCESO 4 · empleo: positivo = informal")
p_for, y_for = np.array(L2["formal"]["prob"]), np.array(L2["formal"]["real"])
comprobar("probabilidades exactamente iguales a 0,5", int(np.sum(p_for == 0.5)), 0, 0)
comprobar("VP formal con 0,5 (lección 2)", casillas(y_for, p_for, 0.5)[0], 545, 0)
comprobar("FP formal con 0,5 (lección 2)", casillas(y_for, p_for, 0.5)[1], 174, 0)
comprobar("FN formal con 0,5 (lección 2)", casillas(y_for, p_for, 0.5)[2], 298, 0)
comprobar("VN formal con 0,5 (lección 2)", casillas(y_for, p_for, 0.5)[3], 1697, 0)
#   Antes: P(formal) y formal = 1 | Después: puntaje = P(informal) y informal = 1
inf_p, inf_y = np.round(1 - p_for, 4), 1 - y_for
c05 = casillas(inf_y, inf_p, 0.5)
i = metricas(*c05)
print("  casillas con 0,5 (VP, FP, FN, VN):", c05)
comprobar("informales en prueba", int(inf_y.sum()), 1871, 0)
comprobar("prevalencia de informales", i["prevalencia"], 0.6894, 5e-5)
comprobar("exactitud", i["exactitud"], 0.8261, 5e-5)
comprobar("precisión (informal)", i["precision"], 0.8506, 5e-5)
comprobar("sensibilidad (informal)", i["sensibilidad"], 0.9070, 5e-5)
comprobar("especificidad (informal)", i["especificidad"], 0.6465, 5e-5)
comprobar("F1 (informal)", i["f1"], 0.8779, 5e-5)
pred05 = (inf_p >= 0.5).astype(int)
comprobar("precisión = scikit-learn", precision_score(inf_y, pred05), i["precision"], 1e-12)
comprobar("sensibilidad = scikit-learn", recall_score(inf_y, pred05), i["sensibilidad"], 1e-12)
comprobar("F1 = scikit-learn", f1_score(inf_y, pred05), i["f1"], 1e-12)
comprobar("matriz = confusion_matrix (VN)", int(confusion_matrix(inf_y, pred05)[0, 0]), c05[3], 0)
todos_inf = metricas(1871, 843, 0, 0)
comprobar("F1 de «todos son informales»", todos_inf["f1"], 0.8161, 5e-5)
auc_inf = roc_auc_score(inf_y, inf_p)
comprobar("AUC informal (scikit-learn)", auc_inf, 0.8720, 5e-5)
comprobar("AUC informal = AUC formal", auc_inf, roc_auc_score(y_for, p_for), 1e-12)
comprobar("AUC por pares = scikit-learn", auc_por_pares(inf_y, inf_p), auc_inf, 1e-12)
comprobar("AUC si se le pasan las decisiones 0/1 (reto 8.1)", roc_auc_score(inf_y, pred05), 0.7768, 5e-5)
comprobar("costo con 3 a 1 y umbral 0,5", 3 * c05[2] + c05[1], 820, 0)
comprobar("pérdida logarítmica en prueba", log_loss(inf_y, np.clip(inf_p, 1e-4, 1 - 1e-4)), 0.4037, 5e-5)
fpr, tpr, umb = roc_curve(inf_y, inf_p)
print(f"  la curva ROC de scikit-learn tiene {len(fpr)} puntos")
# Puntos ROC con la regla de la página en 0,30 · 0,50 · 0,70 (para el texto y los retos)
for u in (0.3, 0.5, 0.7):
    mm = metricas(*casillas(inf_y, inf_p, u))
    print(f"  umbral {u}: TVP = {mm['sensibilidad']:.4f}, TFP = {mm['tfp']:.4f}, precisión = {mm['precision']:.4f}")

# Umbral según el costo: costo total = c_FN·FN + c_FP·FP (en puntos; los pesos los elige quien decide)
#   La teoría de decisión dice: con probabilidades bien calibradas, el mejor umbral es c_FP / (c_FP + c_FN).
grilla = np.round(np.arange(0.01, 1.0, 0.01), 2)
for cFN, cFP, esperado in ((1, 1, 0.50), (3, 1, 0.25), (1, 3, 0.75)):
    costos = [cFN * casillas(inf_y, inf_p, u)[2] + cFP * casillas(inf_y, inf_p, u)[1] for u in grilla]
    mejor = grilla[int(np.argmin(costos))]
    mm = metricas(*casillas(inf_y, inf_p, mejor))
    print(f"  c_FN = {cFN}, c_FP = {cFP}: mejor umbral {mejor:.2f} (teoría {esperado:.2f}); costo {min(costos)}; "
          f"FN = {casillas(inf_y, inf_p, mejor)[2]}, FP = {casillas(inf_y, inf_p, mejor)[1]}; "
          f"precisión {mm['precision']:.3f}, sensibilidad {mm['sensibilidad']:.3f}")
    comprobar(f"mejor umbral cerca de la teoría (c_FN = {cFN}, c_FP = {cFP})", mejor, esperado, 0.08)
salida["informal"] = {"puntaje": inf_p.tolist(), "real": inf_y.astype(int).tolist()}

# ============================================================
# PROCESO 5: Media aritmética frente a media armónica (F1)
# Insumo:    pares (precisión, sensibilidad)
# Resultado: los ejemplos del laboratorio 5
# ============================================================
print("PROCESO 5 · F1")
f1 = lambda p, r: 2 * p * r / (p + r)
comprobar("F1 con P = 1 y S = 0,02", f1(1, 0.02), 0.0392, 5e-5)
comprobar("aritmética con P = 1 y S = 0,02", (1 + 0.02) / 2, 0.51, 1e-12)
comprobar("F1 con P = 0,9 y S = 0,1", f1(0.9, 0.1), 0.18, 1e-12)
comprobar("velocidad media: ida a 60 km/h, vuelta a 20 km/h", f1(60, 20), 30, 1e-12)
# Reto 2.1: un hospital marca a 60 pacientes y encuentra a los 30 con cáncer
otro = metricas(30, 30, 0, 40)
comprobar("otro modelo: sensibilidad", otro["sensibilidad"], 1.0, 0)
comprobar("otro modelo: precisión", otro["precision"], 0.5, 0)
comprobar("otro modelo: exactitud", otro["exactitud"], 0.70, 1e-12)
comprobar("otro modelo: F1", otro["f1"], 0.6667, 5e-5)
# Tabla A.1 del libro del profesor (Coronado, 2026, p. 201): 5 estudiantes, umbral 0,5
real_a1, prob_a1 = np.array([1, 0, 1, 0, 1]), np.array([0.85, 0.12, 0.45, 0.60, 0.78])
comprobar("tabla A.1: casillas (VP, FP, FN, VN) = (2, 1, 1, 1)", float(casillas(real_a1, prob_a1, 0.5) == (2, 1, 1, 1)), 1, 0)
comprobar("tabla A.1: AUC = 5/6", roc_auc_score(real_a1, prob_a1), 5 / 6, 1e-12)
comprobar("pérdida con p = 0,6", -np.log(0.6), 0.5108, 5e-5)
comprobar("pérdida con p = 0,9", -np.log(0.9), 0.1054, 5e-5)

# ============================================================
# PROCESO 6: IoU de dos cajas (diapositiva 13)
# Insumo:    cajas [x0, y0, x1, y1] en cuadros de la cuadrícula
# Resultado: los ejemplos del texto y de los retos
# ============================================================
print("PROCESO 6 · IoU")


def iou(a, b):
    """Entrada: dos cajas [x0, y0, x1, y1]. Salida: área común / área de la unión."""
    ancho = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    alto = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    comun = ancho * alto
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - comun
    return comun / union


verdad = [4, 3, 10, 9]                                   # 6 × 6 = 36 cuadros
comprobar("misma caja", iou(verdad, verdad), 1.0, 0)
comprobar("corrida medio ancho (3 cuadros)", iou(verdad, [7, 3, 13, 9]), 1 / 3, 1e-12)
comprobar("corrida un tercio (2 cuadros)", iou(verdad, [6, 3, 12, 9]), 0.5, 1e-12)
comprobar("el doble de grande y la contiene", iou(verdad, [4, 3, 16, 9]), 0.5, 1e-12)
comprobar("corrida 2 cuadros en x y en y", iou(verdad, [6, 5, 12, 11]), 16 / 56, 1e-12)
comprobar("ejemplo inicial del laboratorio", iou(verdad, [6, 4, 13, 10]), 20 / 58, 1e-12)
salida["iou"] = {"verdad": verdad, "inicial": [6, 4, 13, 10], "ancho": 18, "alto": 12}

# ============================================================
# PROCESO 7: mIoU de Feng y otros (2024), según la diapositiva 17
# Insumo:    las cuatro etiquetas de la figura (leídas a 220 ppp)
# Resultado: diferencias que la página comenta
# ============================================================
print("PROCESO 7 · mIoU")
feng = {"ResNet34": 0.6412, "ResNet18": 0.6106, "TMS": 0.6217, "TML": 0.6241}
comprobar("ResNet34 - ResNet18", feng["ResNet34"] - feng["ResNet18"], 0.0306, 1e-9)
comprobar("ResNet34 / ResNet18", feng["ResNet34"] / feng["ResNet18"], 1.050, 5e-4)
salida["feng"] = feng

salida["resumen"] = {"auc_des": round(auc_des, 4), "auc_inf": round(auc_inf, 4)}
with open(RUTA_SALIDA, "w", encoding="utf-8") as archivo:
    archivo.write("/* Datos de la lección 5, calculados con fuente/datos_leccion_05.py: modelos de la práctica dirigida 1"
                  " (deserción y empleo), ejemplo de la diapositiva 5 y tabla 4.4 de ISLP. */\n")
    archivo.write("window.DATOS_L5 = " + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("Guardado:", RUTA_SALIDA)
