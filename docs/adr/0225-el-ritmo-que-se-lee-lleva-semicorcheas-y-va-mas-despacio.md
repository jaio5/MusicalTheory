# ADR 0225 — El ritmo que se lee lleva semicorcheas, y va más despacio

Fecha: 2026-12-18 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)

## Contexto

La teoría explica las figuras hasta la semicorchea desde 1.º, pero el ritmo que
se pulsa en las unidades prácticas se quedaba en la corchea y el tresillo: `Celda`
no tenía semicorcheas. El ADR 0169 descartó inventar celdas nuevas porque tocaban
`ear.ts`, el dibujo y el dictado rítmico a la vez. El dibujo ya sabe pintarlas
—dos corchetes y segunda barra—, así que lo que quedaba era menos.

## Decisión

**Leer un ritmo lleva semicorcheas desde 3.º del Elemental.**

- **Cuatro celdas nuevas**, cada una de una parte: cuatro semicorcheas, corchea y
  dos semicorcheas, dos semicorcheas y corchea, y corchea con puntillo y
  semicorchea.
- **El puntillo de la corchea lo pone el dibujo del ritmo**, no `figuraDe`: tres
  cuartos de negra no es una duración que la hoja deje escribir.
- **Solo en leer un ritmo.** El dictado rítmico de oído y sus fichas no cambian.
- **Un ritmo con semicorcheas se lee como mucho a 72 la negra**, aunque el curso
  vaya más deprisa: a 72 son algo menos de cinco toques por segundo; a 100, casi
  siete, y eso examina el dedo.
- **Cuatro semicorcheas seguidas llevan la segunda barra entera.** Antes solo
  unía las dos primeras.

## Alternativas descartadas

- **Leerlas al tempo del curso.** En 2.º del Profesional la negra va a 100.
- **Enseñar a `figuraDe` la corchea con puntillo.** La usa también la hoja, que
  no escribe esa duración; el caso queda en el dibujo del ritmo.
- **Llevarlas también al dictado rítmico.** Cambia las fichas y las opciones de
  las unidades de oído, que tienen posiciones guardadas en el repaso.
- **Desde 2.º, o desde 4.º.** Que sea 3.º es una elección de aquí: no está
  contrastada con la programación.

## Lo que no arregla

- **El tope de 72 no está medido con dedos ajenos**, ni en un teléfono de verdad.
- Los ejercicios de leer un ritmo de 3.º en adelante cambian: salen de una semilla
  y la baraja tiene cuatro celdas más. No tenían posición guardada.
- Siguen sin leerse los grupos artificiales que no son el
  tresillo, las amalgamas y los cambios de compás.
- Sin mirar en un navegador más que el dibujo de sus pruebas.
