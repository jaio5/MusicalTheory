# ADR 0274 — El cuatrillo se lee en compás compuesto

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0265](./0265-el-dosillo-se-lee-en-compas-compuesto.md)

## Contexto

De los grupos artificiales que explica 4.º del Elemental
(`e4-grupos-artificiales`), el ritmo que se lee pulsando llevaba el tresillo y el
dosillo. El adr/0265 dejó fuera el cuatrillo porque cuatro golpes de tres octavos
de negra no tenían figura en el dibujo.

## Decisión

**Desde 4.º del Elemental, las lecturas en compás compuesto llevan también el
cuatrillo** (`Celda` `cuatrillo`, `COMPUESTAS_CON_GRUPOS`).

- **Llena un pulso**: cuatro golpes iguales de tres octavos de negra en una negra
  con puntillo. Es una celda más del compuesto y no cruza ninguna barra.
- **Se escribe como cuatro corcheas barradas con su 4** (`esDeCuatrillo`, en
  `ui/Pentagrama`): cuatro corcheas donde caben tres.
- **No va más deprisa que una semicorchea a 72**: el compuesto se lee como mucho
  a 72 la negra con puntillo, y ahí cada golpe del cuatrillo dura 208 ms, lo
  mismo que el tope de las semicorcheas (adr/0225). No hace falta frenar la toma.
- **En la amalgama no**, como el dosillo: su pulso es la corchea.

## Consecuencias

- 4.º del Elemental y los dos cursos del Profesional leen cuatrillos en 6/8, 9/8
  y 12/8, y en los compases compuestos de un cambio con equivalencia (adr/0267).
- Mirado en Chromium, en 390 y 1280, con una cuenta de prueba local con plan: la
  segunda lectura de Practica de `e4-leer-ritmo` lleva dos dosillos y un cuatrillo
  con su 4, el dibujo cabe, la toma se completa y no hay errores en la consola.
  No está probado con dedos ajenos.
- Siguen sin leerse el quintillo y el seisillo.

## Alternativas descartadas

- **Escribirlo como cuatro semicorcheas con puntillo.** Duran lo mismo, pero no
  es lo que la unidad explica: el cuatrillo se enseña como cuatro en el sitio de
  tres.
- **Darlo solo en el Profesional.** La unidad que lo explica está en 4.º, y a los
  60 del compuesto de 4.º cada golpe dura 250 ms, más holgado que las
  semicorcheas que ese curso ya lee.
- **Quintillo y seisillo a la vez.** En compás simple van al tempo de la negra:
  aun frenados a 72 son seis y más de siete toques por segundo. Siguen fuera por
  lo que dijo el adr/0265.
