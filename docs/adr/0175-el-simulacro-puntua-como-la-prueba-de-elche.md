# ADR 0175 — El simulacro puntúa como la prueba de Elche

Fecha: 2026-11-17 · Estado: aceptada · Matiza:
[ADR 0167](./0167-un-simulacro-de-la-prueba-de-acceso-puntua-y-no-coloca.md) (la
nota ya no es proporcional ni sin eliminatorias; sigue sin colocar a nadie)

## Contexto

El simulacro de la prueba de acceso a 1.º de Profesional puntuaba cada parte por
aciertos sobre lo contestado y hacía la media de las cuatro, «sin eliminatorias»
(ADR 0167). El comentario de `puntuarSimulacro` decía que en la prueba de verdad la
parte de Lenguaje Musical «se aprueba con un cinco», y no es exacto.

La programación de la prueba del **CPM de Elche** (actualizada en marzo de 2026,
apartado «Criterios de calificación»;
https://portal.edu.gva.es/cpmelx/wp-content/uploads/sites/1933/2026/05/CONTENIDOS-LENGUAJE-MUSICAL-PRUEBA-ACCESO.-1o-EP.-2026.pdf)
dice, leída el 17-11-2026:

- Cada ejercicio se puntúa de 0 a 10 con un decimal.
- **Lectura y entonación**: «Acordes tonales: 40 %. Lectura entonada: 60 %». Los
  acordes son el I–IV–V–I cantado a capela antes de la lección, desde el La3 y la
  tónica.
- **Test de teoría**, veinte preguntas: «Acertada: 0,5. Errónea restará 0,25. No
  contestada: 0».
- **Puntuación final**: la media aritmética de los cuatro, siempre que la media sea
  5 o más **y ninguna parte baje de 4**; con una por debajo de 4, «la prueba de
  Lenguaje Musical se considerará suspensa independientemente de que la media
  aritmética sea superior a 5».

Es una programación de centro, no una norma: la Orden 8/2026 (anexo VI, según la
leyó la referencia `pruebas-de-acceso.md` de la skill del temario) solo fija
que el apartado teórico-práctico pesa un 40 % de la prueba y que cada subapartado
pide al menos un 4. El usuario pidió que el simulacro puntúe así.

## Decisión

- **Cada parte dice cómo se puntúa** en su entrada de `PARTES_DEL_SIMULACRO`
  (`puntua`):
  - lectura rítmica y dictado, por aciertos sobre lo contestado: la prueba los deja
    al tribunal, de 0 a 10, sin fórmula;
  - test de teoría, `test`: cada acierto vale diez entre el número de preguntas
    (0,5 con veinte), cada error resta la mitad (0,25) y lo no contestado vale
    cero; la nota no baja de cero, porque la prueba puntúa «de 0 a 10»;
  - lectura entonada, por `apartados`: los acordes tonales, que aquí son los tres
    pasos que cantan la tónica y las fundamentales del IV y del V (`cantar`),
    pesan un 40 %, y las melodías leídas (`cantar-melodia`), un 60 %.
- **La media es la de las cuatro** y el final dice, con palabras, **lo que diría la
  prueba de la parte de Lenguaje Musical**: se aprobaría con una media de 5 o más y
  ninguna parte por debajo de 4; si no, qué parte baja de 4, con su nota, o que la
  media no llega. Lo devuelve `puntuarSimulacro` en `prueba` (`seAprobaria`,
  `porDebajo`, `sinNota`) y lo escribe `FinDelSimulacro`. La nota de una parte va en
  rojo si baja de 4, que es lo que la prueba no admite.
- **Se dice que es solo el 40 %**: el otro 60 % es el instrumento, que aquí no se
  mide. La pantalla no habla de aprobar «la prueba», sino la parte de Lenguaje.
- **Lo saltado sigue sin ser un fallo** (ADR 0167). En el test una pregunta saltada
  es una pregunta en blanco y vale cero, como en la prueba; hoy no se puede saltar
  una pregunta de elegir, así que no pasa. Una parte sin nada contestado no tiene
  nota; entonces lo que diría la prueba queda en el aire, salvo que otra parte ya
  baje de 4. Un apartado sin nada contestado no cuenta, y la parte se queda con el
  otro entero.
- **Lo demás del ADR 0167 sigue**: no lee ni escribe el avance, no coloca de nivel,
  no se guarda, se repite cuantas veces se quiera y no celebra.

## Consecuencias

- La nota de teoría baja respecto a la de antes: cinco errores de veinte daban un
  7,5 y ahora dan un 6,3.
- Los acordes del simulacro se parecen poco a los de la prueba: se cantan las
  fundamentales nota a nota, no los acordes arpegiados. Lo que se copia es el peso.
- Un simulacro mandado como tarea en el modo clase (ADR 0172) guarda las notas por
  destreza y la media; las que se guardaron antes de este cambio se calcularon por
  aciertos.

## Alternativas descartadas

- **Seguir sin eliminatorias** (ADR 0167). Era lo que se tenía, y daba por
  aprobada con un 5 de media una prueba que en Elche se suspende con una parte en
  3: preparaba mal justo lo que más preocupa al final del Elemental.
- **Cero de nota si una parte baja de 4.** Es lo que la ADR 0167 descartó y sigue
  descartado: esconde lo que salió bien. Se da la nota de cada parte y la media, y
  al lado, con palabras, lo que diría la prueba.
- **Restar también lo saltado en el test.** En la prueba lo no contestado vale
  cero, no resta; y saltar aquí es no tener micro, no dudar.
- **Pesar los acordes por número de pasos** (tres de seis, un 50 %). Es contar
  pasos, no la regla de la prueba.
