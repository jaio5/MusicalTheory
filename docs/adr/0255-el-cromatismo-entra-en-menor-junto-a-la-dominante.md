# ADR 0255 — El cromatismo entra en menor, junto a la dominante

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0251](./0251-el-cromatismo-entra-en-las-melodias-del-profesional.md)

## Contexto

Desde el adr/0251 las melodías en mayor del Profesional llevan una nota cromática.
Las de menor se quedaron fuera: ya llevan su sensible (adr/0248) y la subida
melódica (adr/0249), y una tercera alteración suelta en siete notas sin barras de
compás no se sabría hasta dónde vale.

## Decisión

**En el Profesional, una de cada tres melodías en menor se pide con una nota
cromática, y esa melodía no lleva sensible.** La nota es una de dos, las dos junto
a la dominante (`conCromatismo` con el modo):

- **El cuarto alzado, que va al quinto**: como floreo (5–♯4–5) o como nota de paso
  que sube (4–♯4–5).
- **El quinto bajado, que baja al cuarto**, solo en 2.º: nota de paso (5–♭5–4).

Valen las tres reglas del adr/0251 —nunca antes de la tercera nota, el grado
alterado no vuelve natural, nunca una doble alteración— y una más: **los séptimos
de esa melodía, si los hay, bajan naturales** (8–7–6). Un séptimo que sube a la
tónica sería la sensible, y la melodía se descarta.

Si la clase que toca —floreo, paso que sube, paso que baja— no encuentra sitio en
doscientas melodías, se prueba con las otras del curso; si ninguna cabe, **va la
melodía con su sensible, la misma que salía antes**. En mayor no se prueban las
otras clases: cambiaría melodías ya publicadas.

**En las unidades de cantar y de dictado del Profesional, la melodía de en medio
de Practica va en menor y la lleva** (`'cromatismo-en-menor'`), entre la primera,
en mayor y con la suya, y la última, con la menor melódica. Pedida así, la
tonalidad se elige entre las menores cuyo cuarto no lleva ya sostenido: en Do♯ y
Sol♯ menor el cuarto alzado sería un doble sostenido.

El reparto sale de una sal propia (`|cromatismo en menor`) y de los bits altos de
la semilla, como en el adr/0251.

## Consecuencias

- Medido con seiscientas semillas por curso y siete notas: en 1.º, de 276 melodías
  en menor llevan nota cromática 60 (38 de paso que sube, 22 floreos); en 2.º, de
  318 la llevan 102 (77 de paso que baja, 18 de paso que sube, 7 floreos). El
  floreo sale poco: pide un giro 5–4–5 sin que el cuarto vuelva después.
- Pedida, sale siempre: 600 de 600.
- Las melodías en menor del Profesional que no la llevan salen como antes, y las
  del Elemental no cambian. La melodía de en medio de Practica de las cuatro
  unidades de cantar y de dictado del Profesional sí cambia.
- La explicación de después es la del adr/0251: dice qué nota es, entre cuáles va
  y que no es de la escala. No nombra la dominante.
- Sigue siendo oficio de aula: no está contrastado con una programación oficial ni
  probado con alumnos.

## Alternativas descartadas

**Partir cualquier tono de la escala menor, como en mayor.** El tercero alzado
(3–♯3–4) es la tercera mayor y borra el modo; el primero alzado altera la tónica;
el sexto y el séptimo alzados ya son la menor melódica. Queda el tono entre el
cuarto y el quinto, que es el que se oye como camino a la dominante.

**Dejar que conviva con la sensible.** Serían dos alteraciones distintas en siete
notas sin barras de compás, lo que el adr/0251 ya descartó.

**El segundo bajado (2–♭2–1).** Es el color del acorde napolitano, que el temario
explica en Armonía y no en estos dos cursos de Lenguaje.

**La mitad de las melodías, como en mayor.** En menor ya llevan sensible o
melódica dos de cada tres; con la mitad, la sensible se oiría menos que la nota
cromática.
