# ADR 0267 — El ritmo cambia de compás con equivalencia

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0266](./0266-el-ritmo-se-lee-tambien-con-cambios-de-compas.md)

## Contexto

Los cambios de compás que se leen pulsando (adr/0266) alternaban dos compases
simples con la negra igual. La unidad que los explica enseña también la
equivalencia «negra = negra con puntillo», de 2/4 a 6/8, y el adr/0266 la dejó
apuntada como lo que faltaba.

## Decisión

**En el Profesional, la lectura de en medio de Practica cambia de simple a
compuesto con el pulso igual** (`ritmoConEquivalencia`, `LeerRitmo.equivalencia`,
`NivelPractico.ritmo.equivalencias`).

- **2/4 y 6/8, o 3/4 y 9/8**, alternados y empezando por cualquiera de los dos.
- **El pulso no se mueve**: el metrónomo sigue igual, con los mismos pulsos por
  compás, y las luces no cambian. Lo que cambia es en cuántas partes se divide.
- **La negra ya no dura siempre lo mismo**, así que los golpes se cuentan en
  pulsos, compás a compás (`golpesEsperados`): en un compás compuesto caben negra
  y media por pulso.
- **Va al tempo más lento de los dos**, el del compuesto del curso, y a 72 como
  mucho si hay semicorcheas.
- **El dibujo escribe la cifra sobre 8** en los compases compuestos
  (`PentagramaDeRitmo`, `compuestos`), y el enunciado dice la equivalencia con
  palabras: «Negra igual a negra con puntillo: el pulso no cambia».

## Consecuencias

- En el Profesional, Practica lee un cambio de compás con la negra igual, uno con
  equivalencia y una amalgama; ya no lee ahí un ritmo de un solo compás, que
  queda en Aprende.
- Mirado en Chromium, en 390 y 1280, con una cuenta de prueba local con plan: la
  segunda lectura de Practica de `p1-leer-ritmo` sale en 6/8, 2/4 y 6/8 con sus
  tres cifras, las luces son dos toda la toma, la toma se completa y no hay
  errores en la consola. No está probado con dedos ajenos.
- La equivalencia no se dibuja con figuras encima de la barra, como en una
  partitura: la dice el enunciado.
- No hay «corchea = corchea», donde lo que cambia es lo que dura el pulso.

## Alternativas descartadas

- **Corchea igual a corchea.** La negra duraría siempre lo mismo y se juzgaría sin
  tocar nada, pero el pulso cambia de duración a mitad de la toma y el metrónomo
  no sabe hacerlo; con la corchea de pulso, como en la amalgama, se leería
  contando corcheas y no el pulso, que es lo contrario de lo que se practica.
- **Dibujar la equivalencia con figuras sobre la barra.** Es como se escribe, pero
  pide un grabado nuevo, pequeño y encima del pentagrama; antes va que se lea.
- **Darla ya en 4.º del Elemental.** La unidad está en 4.º, pero la lectura con
  equivalencia es de la programación de 1.º del Profesional.
