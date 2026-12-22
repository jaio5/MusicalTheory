# ADR 0266 — El ritmo se lee también con cambios de compás

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) y
[ADR 0263](./0263-el-ritmo-se-lee-tambien-en-amalgama.md)

## Contexto

Los cambios de compás se explican en 4.º del Elemental, en la misma unidad que la
amalgama (`e4-amalgama`), pero el ritmo que se lee pulsando iba siempre en un solo
compás. El metrónomo, las luces del pulso y el dibujo daban por hecho que todos
los compases miden lo mismo, y el dibujo no escribía la cifra de compás: la decía
el enunciado.

## Decisión

**Desde 4.º del Elemental, la primera lectura de Practica y de Úsalo cambia de
compás** (`ritmoConCambios`, `LeerRitmo.cambios`, `NivelPractico.ritmo.cambios`).

- **Dos compases simples que se alternan**: 2/4 y 3/4, o 3/4 y 4/4, empezando por
  cualquiera de los dos. Tres compases en Practica son uno, otro y el primero.
- **La negra no cambia**, y el enunciado lo dice junto a los compases en orden.
  La entrada se cuenta en el primero.
- **El metrónomo acentúa el primero de cada compás** (`MetronomeOptions.compases`):
  recibe lo que mide cada uno, en orden, y acabada la lista sigue con el último.
- **Las luces son las del compás que suena**: pasan de dos a tres con él.
- **El dibujo escribe la cifra de compás** delante del primer compás y de cada uno
  que mide distinto del anterior (`PentagramaDeRitmo`, `cambios`), y pone las
  barras donde acaba cada uno. Su nombre accesible dice los compases.

## Consecuencias

- En esos cursos, Practica lee un cambio de compás, un ritmo del curso y una
  amalgama; Úsalo, un cambio de compás y una amalgama. Aprende no cambia.
- Las lecturas que no cambian de compás siguen sin cifra dibujada.
- Mirado en Chromium, en 390 y 1280: la primera lectura de Practica de
  `e4-leer-ritmo` sale en 2/4, 3/4 y 2/4 con sus tres cifras y sus dos barras, las
  luces pasan de dos a tres durante la toma, la toma se completa y no hay errores
  en la consola. No está probado con dedos ajenos.
- No hay cambios con otra unidad de pulso —de 2/4 a 6/8, con corchea igual a
  corchea o negra igual a negra con puntillo—, que es lo que el Profesional pide
  como equivalencias.

## Alternativas descartadas

- **Decir los compases solo en el enunciado**, como en las demás lecturas. Un
  cambio de compás se lee donde está escrito: sin la cifra en su sitio se estaría
  contando de memoria.
- **Dejar el metrónomo sin acentos.** Era lo más corto, pero el acento es lo que
  dice dónde empieza el compás nuevo, que es justo lo que se practica.
- **Empezar por las equivalencias.** Piden cambiar la velocidad del pulso a mitad
  de la toma y juzgarla en dos escalas; antes va lo que se explica en 4.º.
