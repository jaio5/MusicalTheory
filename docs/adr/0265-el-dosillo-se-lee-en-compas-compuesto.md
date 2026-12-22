# ADR 0265 — El dosillo se lee en compás compuesto

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) y
[ADR 0263](./0263-el-ritmo-se-lee-tambien-en-amalgama.md)

## Contexto

Los grupos artificiales se explican en 4.º del Elemental
(`e4-grupos-artificiales`), pero el ritmo que se lee pulsando no tenía ninguno más
allá del tresillo. Estaba apuntado en `docs/ROADMAP.md` entre lo que lo práctico
no lee de la teoría.

## Decisión

**Desde 4.º del Elemental, las lecturas en compás compuesto llevan también el
dosillo** (`Celda` `dosillo`, `COMPUESTAS_CON_DOSILLO`).

- **Llena un pulso**: dos golpes iguales de tres cuartos de negra en una negra con
  puntillo. Es una celda más del compuesto, así que no cruza ninguna barra.
- **Se escribe como dos corcheas barradas con su 2** (`esUnDosillo`, en
  `ui/Pentagrama`), no como dos corcheas con puntillo, que duran lo mismo.
- **En la amalgama no**: allí el pulso es la corchea y un dosillo no tiene pulso
  que llenar.
- **El número cabe**: la línea del ritmo baja cuatro unidades, porque el número de
  un grupo —también el 3 del tresillo— se salía por arriba del dibujo.

## Consecuencias

- 4.º del Elemental y los dos cursos del Profesional leen dosillos en 6/8, 9/8 y
  12/8; los cursos anteriores, no.
- Dos golpes de tres cuartos de negra seguidos y solos se dibujan siempre como
  dosillo. En compás simple no hay celda que los dé: la corchea con puntillo va
  con su semicorchea.
- Mirado en Chromium, en 390 y 1280: la primera lectura de Practica de
  `e4-leer-ritmo` empieza con un dosillo con su 2, la toma se completa y no hay
  errores en la consola. No está probado con dedos ajenos.
- Siguen sin leerse el cuatrillo, el quintillo y el seisillo.

## Alternativas descartadas

- **Escribirlo como dos corcheas con puntillo.** Dura lo mismo y ya se dibujaba
  solo, pero no es lo que la unidad explica ni lo que pide leer la prueba.
- **Quintillo y seisillo a la vez.** A la negra de los cursos altos son más de
  siete toques por segundo: se suspendería el dedo y no la lectura, que es por lo
  que las semicorcheas van a 72 (adr/0225).
- **El cuatrillo.** Cuatro golpes de tres octavos de negra no tienen figura en el
  dibujo de hoy; queda para cuando se lean más grupos.
