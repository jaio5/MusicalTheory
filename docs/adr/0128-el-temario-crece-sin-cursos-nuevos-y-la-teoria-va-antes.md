# ADR 0128 — El temario crece a 82 unidades sin cursos nuevos, y la teoría va antes que su práctica

Fecha: 2026-10-15 · Estado: aceptada · Completa:
[ADR 0096](./0096-el-temario-sigue-al-conservatorio.md)

> El reparto del Profesional por cursos lo cambia
> [ADR 0160](./0160-cada-unidad-dice-su-asignatura-y-el-profesional-sigue-al-decreto.md):
> 1.º y 2.º Lenguaje Musical, 3.º y 4.º Armonía, 5.º y 6.º Análisis y Guitarra. La
> regla de orden de este ADR sigue mandando, y fue la que decidió dónde iba cada
> unidad cuando la propuesta del decreto chocaba con ella.

## Contexto

El temario de [ADR 0096](./0096-el-temario-sigue-al-conservatorio.md) eran 41
unidades en diez cursos, y le faltaba lo que un músico moderno da por sabido: el
cifrado americano, la síncopa y el compás compuesto, transportar y poner cejilla,
las notas extrañas, la cadencia andaluza, el ii–V–I, las tensiones, componer una
melodía y armonizarla, la modulación cromática, el jazz y el CAGED. Y el oído eran
diez clases de cinco ejercicios, poco para que se note el aprendizaje.

Al ampliarlo salió un problema de orden que ya existía en pequeño: la pentatónica
mayor se tocaba en 2.º del Elemental y su teoría llegaba en 4.º; el intercambio
modal venía después de los modos, cuando toma prestado del modo paralelo y no
necesita los modos; la plagal del rock usa un bVII que es un préstamo. Con 41
unidades se sufría; con el doble, una unidad podía pedir tres cursos de lo que aún
no se había explicado.

## Decisión

**Siguen los mismos diez cursos —cuatro del Elemental, seis del Profesional— y
el temario pasa a 82 unidades**: 48 de teoría, 15 de oído y 19 de tocar (14
escalas y 5 arpegios, [ADR 0130](./0130-tocar-arpegios-para-tocar-acordes-sin-croma.md)).
Por curso: 8, 6, 11 y 12 en el Elemental; 6, 6, 8, 7, 9 y 9 en el Profesional.

**La regla de orden: la teoría antes que su práctica, y cada concepto detrás de lo
que necesita.** Se aplica unidad a unidad (`core/music/curriculum.ts` comenta cada
colocación no obvia):

- Cada escala se toca detrás de su teoría: las tres menores detrás de
  `e3-menores`, las pentatónicas y el blues detrás de `e4-escalas`.
- La escala mayor se explica en 1.º del Elemental (`e2-escala-mayor`) y se toca allí
  mismo: solo pide tono y semitono, y así el primer curso tiene algo que tocar.
- Los préstamos van antes que los modos; la plagal del rock, detrás de los préstamos;
  rearmonizar, detrás de sustituciones, préstamos y secundarias.
- `e3-oido` (la relativa y la vecina) va detrás de las tríadas y los grados, que es
  de lo que habla, y no detrás de las armaduras.
- Los acordes se tocan arpegiados, cada uno detrás de la teoría y del oído de lo
  que arpegia.
- 2.º del Profesional se queda en seis unidades: lo que llenaría el hueco es de un
  curso posterior y llegaría antes de lo que necesita.

El oído pasa a quince unidades: cinco clases nuevas (inversiones, especies de
séptima, dominantes secundarias, esquemas de progresión y dictado melódico, de seis
ejercicios cada una) y las diez viejas reforzadas a cinco o seis, con los ejercicios
nuevos **añadidos al final** para que no cambie el sitio de ninguno que alguien
ya falló y espera en su cola de repaso.

## Consecuencias

- Lo que guarda el avance es el id de la unidad, no su sitio: ningún id desaparece,
  y `LAS_QUE_HABIA` en `curriculum.test.ts` —que se quedaba doce ids por detrás de
  lo que [ADR 0096](./0096-el-temario-sigue-al-conservatorio.md) retiró y movió— se
  completa y lo vigila.
- El peso en XP de cada unidad y el total cambian (`TOTAL_XP` sale del temario).
- Solo una unidad cambia de grado y, con él, de plan:
  [ADR 0129](./0129-la-escala-armonica-se-toca-en-el-elemental-y-es-gratis.md).
- Cada unidad nueva lleva resumen, contenidos y lección propia en
  `core/music/lecciones/`, como manda el ADR 0096.
- Las 82 se midieron a ciegas, con dos pasadas de evaluadores independientes: 924
  preguntas en seis tonalidades la primera, con cero errores de teoría en las
  respuestas, 18 discutibles y reparos de escritura y de orden, corregidos los 13
  que lo merecían; 750 la segunda, con cero errores de teoría, seis erratas de
  escritura y cuatro discutibles, corregidos los 13 puntos. **Los arpegios no pasaron
  por medida a ciegas**: los cubre su test y su ortografía, no un lector.
- Nadie ha probado el oído ampliado con personas: sigue en `docs/ROADMAP.md`.

## Alternativas descartadas

- **Añadir cursos.** Los diez cursos son los del conservatorio y el plan de pago
  cuelga del grado (Elemental gratis, Profesional de pago): un curso nuevo o rompe el
  paralelo con el conservatorio o mueve lo que cada plan incluye.
- **Colgar lo nuevo al final de cada curso.** Es lo que menos cambia y lo que peor
  enseña: la síncopa llegaría después de usarla, el CAGED antes de las tríadas, el
  jazz mezclado con los modos sin haberlos tocado.
- **Rellenar los cursos cortos con unidades de cursos posteriores.** 2.º del
  Profesional era el hueco, pero lo que cabía en él necesita lo que se explica
  después; llenarlo era enseñar antes de poder.
- **Pentatónicas y blues tocados donde estaban, antes de su teoría.** Se tocaban
  sin saber de dónde salen y su teoría llegaba dos cursos más tarde; pesa más la
  regla que la costumbre de que «la pentatónica es lo primero que se toca».
