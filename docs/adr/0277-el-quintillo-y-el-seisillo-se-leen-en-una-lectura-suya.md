# ADR 0277 — El quintillo y el seisillo se leen en una lectura suya

Fecha: 2026-12-22 · Estado: aceptada · Amplía:
[ADR 0274](./0274-el-cuatrillo-se-lee-en-compas-compuesto.md) y
[ADR 0225](./0225-el-ritmo-que-se-lee-lleva-semicorcheas-y-va-mas-despacio.md)

## Contexto

De los grupos artificiales que explica 4.º del Elemental faltaban por leerse el
quintillo y el seisillo. Los adr/0265 y 0274 los dejaron fuera por la velocidad:
al tempo de los cursos altos son más de siete toques por segundo, y se
suspendería el dedo y no la lectura.

## Decisión

**Desde 4.º del Elemental, la última lectura de Aprende lleva un quintillo o un
seisillo** (`ritmoConGrupo`, `NivelPractico.ritmo.grupos`).

- **Uno por lectura, en compás simple**: el grupo llena un pulso y abre su
  compás; lo demás se llena con las celdas del curso.
- **La toma se frena a lo que deja el grupo** (`topeDelDedo`): ninguna nota dura
  menos que una semicorchea a 72 (adr/0225). Con un quintillo la negra va a 57
  como mucho; con un seisillo, a 48. La misma función frena ya las semicorcheas.
- **Se escriben como semicorcheas barradas con su 5 o su 6** (`ui/Pentagrama`).
- **El enunciado lo dice**: «que lleva un quintillo: cinco notas iguales en un
  pulso».

## Consecuencias

- 4.º del Elemental y los dos cursos del Profesional leen los cinco grupos
  artificiales que explica la teoría.
- Las demás lecturas no llevan quintillos ni seisillos y siguen a su tempo.
- Mirado en Chromium, en 390 y 1280, con una cuenta de prueba local con plan: la
  segunda lectura de Aprende de `e4-leer-ritmo` sale en 3/4 con un quintillo y su
  5 entre dos tresillos, el dibujo cabe, la toma se completa y no hay errores en
  la consola. No está probado con dedos ajenos.
- No vuelven en Practica ni en Úsalo, donde las lecturas ya tienen su cometido
  (cambios de compás, equivalencia y amalgama).

## Alternativas descartadas

- **Meterlos con las demás celdas del compás simple.** Fue lo primero que se
  escribió: con dos celdas más en la bolsa y diez celdas por lectura, casi todas
  las lecturas de los cursos altos llevaban alguno y quedaban frenadas a 48 o 57,
  también las que no los estaban practicando.
- **Leerlos al tempo del curso.** A 84 un seisillo son más de ocho toques por
  segundo.
- **El seisillo ya en 3.º**, que es donde la lección lo sitúa. La unidad que
  explica los grupos está en 4.º, y la lectura con ellos va con ella.
