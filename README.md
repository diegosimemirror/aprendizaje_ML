# Aprendizaje de Machine Learning y econometría

Lecciones interactivas de dos cursos de la Diplomatura en Ciencia de Datos para las Ciencias Sociales y la Gestión Pública (PUCP, 2026):

- **Machine Learning**: «Introducción a Machine Learning para Ciencias Sociales», prof. Pavel Coronado Castellanos (se trabaja en Python).
- **Econometría**: «Taller de Introducción a la Econometría Aplicada», prof. Alfonso Rodríguez, QLAB–PUCP (se trabaja en Stata).

Cada lección va **del problema a la fórmula** y **del código a la idea**: una pregunta concreta, laboratorios que se mueven con el mouse, retos con pistas, el código de la clase explicado proceso por proceso (con su equivalente en Excel), cajas «Recuerda» y, al final, la notación explicada símbolo por símbolo.

## Lecciones

| Curso | N.º | Tema | Archivo |
|---|---|---|---|
| Machine Learning | 1 | Cómo aprende una máquina: cálculo, optimización y probabilidad (clase ML1) | `leccion-01.html` |
| Machine Learning | 2 | Del cuaderno al modelo: práctica dirigida 1 (descenso de gradiente, limpieza, clasificación y regresión) | `leccion-02.html` |
| Machine Learning | 3 | Aprender sin memorizar: sobreajuste, sesgo y varianza, validación cruzada, bootstrap, Ridge y Lasso (clase ML2) | `leccion-03.html` |
| Machine Learning | 4 | Elegir el modelo con código: práctica dirigida 2 (simulación del sesgo y la varianza, validación cruzada, Ridge y Lasso con Hitters) | `leccion-04.html` |
| Machine Learning | 5 | Medir lo que importa: métricas de desempeño (matriz de confusión, prevalencia, costo de los errores, F1, ROC, AUC e IoU) | `leccion-05.html` |
| Machine Learning | 6 | Preguntas en cadena: árboles de decisión, podado, bagging, bosque aleatorio y boosting (clase ML3), con Hitters y Heart | `leccion-06.html` |
| Econometría | 1 | De una pregunta a una estimación con incertidumbre (clase 1) | `econometria-01.html` |
| Econometría | 2 | Comparar con lo demás constante: regresión lineal simple y múltiple (clase 2) | `econometria-02.html` |

Mapas conceptuales: `mapa-ml.html` (lecciones 1 a 6 de Machine Learning) y `mapa-econometria.html` (clases 1 y 2 de econometría). Cada concepto muestra un ejemplo sin fórmulas y enlaza a la sección de la lección donde se estudia.

## Estructura

```
index.html                       portada con los dos cursos
leccion-01.html                  lección 1 de ML (usa recursos/leccion-01.js)
leccion-02.html                  lección 2 de ML
leccion-03.html                  lección 3 de ML
leccion-04.html                  lección 4 de ML
leccion-05.html                  lección 5 de ML
leccion-06.html                  lección 6 de ML
econometria-01.html              clase 1 de econometría
econometria-02.html              clase 2 de econometría (tema visual propio: recursos/tema-tr.css)
mapa-ml.html                     mapa conceptual de las lecciones 1 a 6 de ML
mapa-econometria.html            mapa conceptual de las clases 1 y 2 de econometría
recursos/estilos.css             aspecto de todas las páginas
recursos/tema-tr.css             paleta y letras de la clase 2 (negro, blanco y menta), encima de estilos.css
recursos/comun.js                herramientas compartidas desde la lección 2: gráficos, 3D, retos, fórmulas
recursos/leccion-02.js           laboratorios de la lección 2
recursos/leccion-03.js           laboratorios de la lección 3 (simulan sus datos en el navegador, con semilla fija)
recursos/leccion-04.js           laboratorios de la lección 4
recursos/leccion-05.js           laboratorios de la lección 5
recursos/leccion-06.js           laboratorios de la lección 6 (árboles que crecen y se podan en el navegador)
recursos/econometria-01.js       laboratorios de la clase 1 de econometría
recursos/econometria-02.js       laboratorios de la clase 2 de econometría
recursos/mapa.js                 dibuja un mapa conceptual a partir de recursos/datos-mapa-*.js (conceptos, relaciones y ejemplos)
recursos/datos-*.js              datos de los laboratorios, calculados en Python con las bases de cada clase
fuente/datos_leccion_04.py       repite los cuadernos de la práctica dirigida 2, comprueba sus números y genera datos-leccion-04.js
fuente/datos_leccion_05.py       recalcula las métricas de la clase y de la práctica dirigida 1, las comprueba y genera datos-leccion-05.js
fuente/datos_leccion_06.py       reproduce el árbol de la clase ML3, poda, bagging, bosque y boosting con Hitters y Heart, y genera datos-leccion-06.js
fuente/datos_econometria_02.py   repite Modulo3.do y Modulo4.do con la ENAHO 2023, comprueba sus números y genera datos-econometria-02.js
```

No hay que instalar nada. Las fórmulas usan KaTeX desde un CDN; los gráficos usan JavaScript del navegador.

## Ver en la computadora

Ejecuta en esta carpeta `python -m http.server` y entra a <http://localhost:8000>.

## Publicación

GitHub Pages publica la rama `main` desde la raíz: <https://diegosimemirror.github.io/aprendizaje_ML/>.

## Autoría y créditos

**Machine Learning.** Material del prof. **Pavel Coronado Castellanos** (Facultad de Ciencias Sociales, PUCP, 2026; asistente: Anderson Águila): diapositivas *ML1*, *Intro ML* y *ML2 · Aprendizaje estadístico* (Departamento de Economía y QLAB, PUCP); cuadernos y bases de la práctica dirigida 1 (25-11-2026); cuadernos y base Hitters de la práctica dirigida 2 (02-12-2026); diapositivas *Métricas de desempeño* (05-12-2026) y *ML3 · Árboles de Decisión* (06-12-2026); y Coronado, P. (2026), *Machine Learning para las Ciencias Sociales: con aplicaciones en Python* (Material de Enseñanza n.º 16, Departamento de Economía, PUCP), capítulo 5 y apéndices A y B.

**Econometría.** Material del prof. **Alfonso Rodríguez** (QLAB–PUCP, 2026): diapositivas de la clase 1, módulos 1 y 2 y el archivo `Modulo2.do`; estudios de Amaya, Cozzubo, Cueto y Hernández (2021), Yamada (2007) y Bernal, Costa y Ritter (CIES); ENAHO 2023, módulo 500 (INEI).

**Autoría original de los ejemplos.** Deisenroth, Faisal y Ong (2020), ejemplo 7.1; Goldberger (1991), figura 5.1; Angrist y Pischke (2009), figura 3.1.1; Breiman (2001); Mitchell (1997); datos *Advertising* de James, Witten, Hastie y Tibshirani; James y otros (2023), figuras 2.9–2.12, 5.1–5.11 y 6.4–6.13; Murphy (2012); Hastie, Tibshirani y Friedman (2009); Nakkiran y otros (2019); Mullainathan y Spiess (2017), tabla 1; Derenoncourt (2019); James y otros (2023), laboratorios 5.3 y 6.5.2 (cuadernos de la práctica dirigida 2); Mill (1843); James y otros (2023), sección 4.4.2 (base *Default*) y capítulo 8 (árboles); Feng y otros (2024), mIoU; Breiman (1996 y 2001), bagging y bosque aleatorio; Friedman (2001), boosting; Strobl y otros (2007), sesgo de la importancia por impureza; Condorcet (1785) y Galton (1907). La lista completa está en la sección «Créditos y autorías» de cada lección.

**Lecturas.** James, Witten, Hastie, Tibshirani y Taylor (2023), *An Introduction to Statistical Learning with Applications in Python*; Deisenroth, Faisal y Ong (2020), *Mathematics for Machine Learning*; Breiman (2001); Athey e Imbens (2019).

**Datos.** SIS, Plataforma Nacional de Datos Abiertos (porcentajes preliminares propios); bases de práctica de los cursos (no son cifras oficiales); ENAHO 2023 del INEI (cálculos propios, sin factor de expansión); simulaciones propias con semilla fija (lección 3); base Hitters (StatLib, Universidad Carnegie Mellon; se distribuye con ISLP; salario de 1987 en miles de dólares); base Heart (Cleveland Clinic Foundation, Detrano y otros, 1989, versión del sitio de ISLR).

**Herramientas.** KaTeX (licencia MIT); tipografías Newsreader y Schibsted Grotesk (SIL Open Font License).

**Elaboración.** Texto, diseño, laboratorios y código: Diego Sime con Claude Code (Anthropic), noviembre y diciembre de 2026.

**Licencia.** La licencia MIT de este repositorio cubre solo el código y el texto propios. Las diapositivas, los cuadernos, los archivos de Stata, las lecturas y las demás obras citadas pertenecen a sus autores y no se reproducen aquí.
