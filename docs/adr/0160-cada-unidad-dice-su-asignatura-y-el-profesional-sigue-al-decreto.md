# ADR 0160 — Cada unidad dice su asignatura, y el Profesional se reparte como el decreto

Fecha: 2026-10-30 · Estado: aceptada · Matiza:
[ADR 0096](./0096-el-temario-sigue-al-conservatorio.md) (el Profesional ya no es
todo Armonía) y [ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)
(mismos cursos y misma regla de orden, con otro reparto)

> Entonación ya la tienen unidades, y cada curso de Lenguaje las cuatro destrezas:
> [ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md). Análisis
> tiene unidades en 6.º y Lenguaje de 2.º, teoría propia.

## Contexto

El temario decía en un comentario que el Elemental era Lenguaje Musical y el
Profesional, Armonía de 1.º a 6.º. Ni lo uno ni lo otro se podía preguntar al
código: una unidad sabía si era de teoría, de oído o de tocar, pero no de qué
asignatura. Y el Profesional no se parece al del conservatorio: el decreto
valenciano 158/2007 (anexo II) da **Lenguaje Musical en 1.º y 2.º, Armonía en 3.º y
4.º y Análisis en 5.º y 6.º**. Quien estudia en un conservatorio busca «lo que me
toca de Lenguaje», y una pantalla que quiera enseñárselo necesita el dato.

Además, lo que no es de conservatorio —pentatónicas, cifrado americano, CAGED,
sustituciones, jazz— estaba repartido entre los cursos sin marca, mezclado con la
Armonía que sí lo es.

## Decisión

- **Un campo explícito por unidad**, `asignatura`: `lenguaje`, `armonia`,
  `analisis` o `guitarra` (`core/music/curriculum.ts`). En Lenguaje Musical, además,
  la **destreza**: `ritmo`, `entonacion`, `audicion` o `teoria`, que son las cuatro
  partes de la prueba de acceso al Profesional. Va en un solo valor (`Materia`)
  para que no se pueda escribir una destreza en Armonía ni olvidarla en Lenguaje.
  No se deduce del tipo: `e4-caged` es teoría y es de Guitarra; `e1-oido-ritmo` es
  oído y es de Lenguaje.
- **Guitarra** es lo que se toca (todas las escalas y arpegios: el instrumento es
  la otra mitad de la carrera) y lo de música moderna. Un dictado es audición
  aunque dicte un ritmo; las tres unidades de teoría del ritmo son la destreza
  ritmo. **Entonación no la tiene hoy ninguna unidad**: aquí no se canta todavía, y
  la pantalla tiene que poder decir que falta.
- **El Profesional se reparte como el decreto**, moviendo unidades de curso sin
  cambiar su id ni su grado:
  - 1.º, Lenguaje Musical: las cadencias y su oído, los modos y su oído, el dórico
    y el frigio tocados.
  - 2.º, Lenguaje Musical: el mixolidio, el lidio y el locrio tocados, los modos
    enteros de oído y la escala de tonos.
  - 3.º, Armonía I: funciones, el modo menor y la andaluza, inversiones (oído y
    arpegio), enlace, notas extrañas, pedal, las especies de séptima, la séptima de
    dominante, su oído y el de las especies, y su arpegio.
  - 4.º, Armonía II: cuatríadas de la tonalidad y el ii–V–I, quintas, dominantes
    secundarias, modulación, intercambio modal, la plagal del rock (Guitarra), la
    napolitana, los disminuidos y la modulación cromática.
  - 5.º, Análisis: analizar una canción; y de Guitarra, los intervalos compuestos,
    las tensiones y las sustituciones.
  - 6.º, Guitarra: rearmonizar, la escala de cada acorde y el jazz.
- **Donde la investigación proponía otra cosa, manda la regla de orden de
  [ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)**:
  - `e4-compuestos` no va a 1.º aunque en la programación de Elda sea de Lenguaje
    Musical de 1.º: su lección cuenta la 9 sobre acordes de séptima (V9, add9 frente
    a sus2), que no se han visto. Se queda pegada a las tensiones y es de Guitarra;
    el intervalo compuesto de Lenguaje (ampliar y reducir) se escribe aparte.
  - `p2-oido` (la séptima de dominante de oído) no va a Lenguaje de 2.º: pide la
    teoría de las séptimas, que es de Armonía y se cifra por inversiones.
  - Las cadencias sí van a Lenguaje de 1.º, como en la programación de Elda: solo
    piden los grados del Elemental.
  - Los disminuidos ya no van detrás de las tensiones (que son de Guitarra y pasan
    a 5.º): su lección explica ella misma la novena menor del V7b9, con sus notas.
- **Ningún curso nuevo, y el Elemental no cambia de orden**: solo recibe su
  asignatura. Lenguaje Musical del Profesional y Análisis son hoy cortos (2.º tiene
  una unidad de Lenguaje; 6.º, ninguna de Análisis), y lo que les falta —claves de
  do, ornamentos, transporte escrito, serie armónica, entonar, formas— se escribe en
  su curso, no rellenando con lo de otro.
- `porAsignatura(course)` agrupa un curso por asignatura en el orden del camino: es
  otra forma de mirar el mismo camino, no otro.

## Consecuencias

- **El avance guardado sigue valiendo.** Lo hecho se guarda por id de unidad
  (`Progress.done`), la cola de repaso por `(unitId, index)` y el punto de partida
  por id de curso: ninguno de los tres cambia. Ninguna unidad cambia de grado, así
  que lo que abre cada plan es lo mismo (lo vigila `curriculum.test.ts` con la lista
  de las 46 que eran del Profesional).
- Lo que sí cambia es **el orden**, y con él lo abierto. Quien había hecho las
  funciones y las inversiones (antes 1.º y 2.º) las conserva hechas, pero su
  siguiente unidad pasa a ser la primera de 1.º sin hacer —las cadencias o los
  modos—, y lo de 3.º que ya tenía hecho sale hecho aunque esté detrás de algo sin
  hacer. Quien eligió empezar en «1.º del Profesional» para ir a las funciones
  empieza ahora en las cadencias. Se aceptó: el punto de partida es un curso, y el
  curso es el del conservatorio.
- `access.test.ts` deja de dar por hecho que la primera del Profesional es
  `p1-funciones` y la lee del temario.
- Las presentaciones y los resúmenes se reordenan con el temario
  (`presentaciones.test.ts` exige el mismo orden).

## Alternativas descartadas

- **Deducir la asignatura del tipo** (teoría y oído, Lenguaje o Armonía según el
  grado; tocar, Guitarra). Falla en las dos direcciones: el CAGED y el cifrado
  americano son teoría de Guitarra, y el oído de las séptimas es Armonía.
- **Oído como quinta asignatura.** En el conservatorio el oído es parte de Lenguaje
  Musical (la audición), y separarlo partía la destreza que se examina para entrar.
- **Un ramal de Guitarra fuera de los cursos.** Rompía el «se toca detrás de la
  teoría que lo explica»: las escalas y los arpegios perderían el sitio que les da
  sentido, y las tensiones no tendrían curso de pago claro.
- **Seguir la propuesta de la investigación al pie de la letra.** Ponía
  `e4-compuestos` y el oído de las séptimas antes de la teoría que necesitan.
- **Mover `e3-formas-clasicas` a Análisis.** Es del Elemental, que es gratis:
  llevársela al Profesional la cerraría a quien la tenía.
- **Rellenar 2.º y 6.º con unidades de otros cursos** para igualar tamaños. Era
  enseñar antes de poder, lo mismo que descartó el ADR 0128.
