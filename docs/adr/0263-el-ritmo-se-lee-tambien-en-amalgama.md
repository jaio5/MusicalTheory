# ADR 0263 — El ritmo se lee también en compás de amalgama

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) y
[ADR 0225](./0225-el-ritmo-que-se-lee-lleva-semicorcheas-y-va-mas-despacio.md)

## Contexto

La amalgama se explica en 4.º del Elemental (`e4-amalgama`), pero el ritmo que se
lee pulsando solo iba en compases simples y compuestos. Estaba apuntado en
`docs/ROADMAP.md` entre lo que lo práctico no lee de la teoría.

## Decisión

**Desde 4.º del Elemental, la última lectura de Practica y de Úsalo va en 5/8 o
en 7/8** (`ritmoEnAmalgama`, `NivelPractico.ritmo.amalgamas`).

- **Cuatro compases**: 5/8 como 3+2 y como 2+3, y 7/8 como 2+2+3 y como 3+2+2.
- **Cada grupo lo llena una celda**: el de dos corcheas, una negra o dos
  corcheas; el de tres, las celdas del compuesto. Ninguna figura cruza de un
  grupo a otro.
- **El pulso es la corchea** (`LeerRitmo.amalgama`, `negrasPorPulso`): los grupos
  no duran lo mismo, así que el metrónomo marca lo único que no cambia. El
  enunciado lo dice, con el compás y su reparto: «en 5/8 (3+2)».
- **La corchea va al doble de la negra del curso, y no pasa de 144**
  (`BPM_DE_LA_CORCHEA_EN_AMALGAMA`), que es la negra a 72 de las lecturas con
  semicorcheas.

## Consecuencias

- La última lectura de Practica y de Úsalo de `e4-leer-ritmo`, `p1-leer-ritmo` y
  `p2-leer-ritmo` cambia; no tenían posición guardada.
- El metrónomo acentúa el primer pulso del compás y no el de cada grupo: el
  reparto se lee en el dibujo y en el enunciado, no se oye.
- El compás de entrada son cinco o siete corcheas.
- Comprobado en Chromium a 1280 y 390, en `e4-leer-ritmo`: la tercera lectura de
  Practica sale en 5/8 (3+2) con sus tres compases dibujados, se toma entera y
  no deja errores en la consola.
- **Sin medir con dedos ajenos**, ni el tempo ni la tolerancia.

## Lo que no hace

- **Los cambios de compás** dentro de una lectura, que la misma unidad de teoría
  explica: la lectura lleva un solo compás y un solo pulso.
- Las amalgamas de negras (5/4, 7/4) y las de más de siete corcheas.
- Los grupos artificiales más allá del tresillo.

## Alternativas descartadas

**Que el metrónomo marque los grupos**, con pulsos desiguales. El metrónomo de la
aplicación cuenta pulsos iguales; hacerlo desigual toca el audio por una lectura
de cada tres.

**Sortearla como el compuesto**, una de cada tantas. Por azar podría no salir en
toda una unidad, y movería las lecturas que ya hay (lo mismo que decidió el
adr/0249 con la menor melódica).

**Una unidad nueva de leer amalgamas.** Mueve el temario y el avance guardado por
algo que cabe en la lectura de ritmo de cada curso.
