# ADR 0169 — Cada curso de Lenguaje tiene sus cuatro destrezas, y lo práctico sube de curso en curso

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0160](./0160-cada-unidad-dice-su-asignatura-y-el-profesional-sigue-al-decreto.md)
(entonación ya la tienen unidades),
[ADR 0168](./0168-lo-practico-se-pulsa-se-canta-y-se-escribe.md) (los tipos de paso
prácticos tienen unidades propias) y
[ADR 0167](./0167-un-simulacro-de-la-prueba-de-acceso-puntua-y-no-coloca.md) (adónde
volver tras el simulacro) · Sigue la regla de orden de
[ADR 0128](./0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)

## Contexto

Tras el reparto por asignatura (0160), el temario tenía 86 unidades y ninguna de
**entonación**: en la vista «Por asignatura» cada curso decía «Sin temas aún de
entonación». Los cuatro tipos de paso prácticos (0168) existían, pero solo como
ejemplos al final de tres unidades. Lenguaje Musical de 2.º del Profesional no tenía
teoría propia, y Análisis de 6.º, ninguna unidad. Había además once lecciones de
teoría escritas y sin conectar: seis de Lenguaje Musical y cinco de Análisis.

La programación de Lenguaje Musical del CPM de Elda (2024-25), que concreta los
decretos valencianos 159/2007 y 158/2007, dice qué se lee, se canta y se dicta en
cada curso. La prueba de acceso a 1.º de Profesional (Elche y Elda) examina las
cuatro destrezas: lectura rítmica, lectura entonada, test de teoría y dictado.

## Decisión

- **Un cuarto tipo de unidad, `practica`** (`curriculum.ts`), con el campo
  `practica`: `leer-ritmo`, `cantar`, `dictado` o `leer-notas`. Siempre es de
  Lenguaje Musical, y la destreza sale de lo que se hace
  (`DESTREZA_DE_LA_PRACTICA`): ritmo, entonación, audición y **ritmo** para leer
  notas, porque en la prueba las claves se leen en la lectura rítmica y lo que se
  mide es la velocidad, no saber cómo se llama una clave. Vale 30 XP: hacer cuesta
  más que reconocer (25) y menos que además encontrarlo en el mástil (35).
- **La dificultad la pone el curso, no la unidad.** Una unidad práctica no dice su
  nivel: lo lee de su curso en `NIVELES_PRACTICOS`
  (`ejercicios/practica-del-curso.ts`). Mover una unidad de curso le cambia la
  dificultad; una práctica en un curso sin nivel es un fallo que revienta en la
  prueba, no una lección vacía.
- **Una unidad de cada práctica en cada curso de Lenguaje**: los cuatro del
  Elemental y 1.º y 2.º del Profesional, veinticuatro en total, con el prefijo de
  su curso (`e1-leer-ritmo` … `p2-dictado`). Van detrás de la teoría que usan,
  casi siempre al final del curso.
- **Lo que sube de un curso a otro**, según Elda:

  | Curso | Ritmo (negra / negra con puntillo, compases)                | Cantar y dictar                                    | Leer notas (claves, notas, s por nota, adicionales) |
  | ----- | ----------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------- |
  | EE 1  | Negra, corcheas, blanca, silencio, puntillo; 2/4–4/4; 60; 2 | Do mayor; terceras; hasta la octava; 3–7 notas     | Sol y fa; 8; 3 s; 1                                 |
  | EE 2  | + síncopa, contratiempo, tresillo y 6/8; 66 / 50; 2         | Do, Sol y Fa mayor; quintas; 4–8 notas             | Sol y fa; 10; 2,5 s; 2                              |
  | EE 3  | + 9/8 y 12/8, más síncopas; 76 / 56; 2                      | Hasta dos alteraciones, mayor y menor; sextas      | + do en 3.ª; 10; 2,5 s; 2                           |
  | EE 4  | 84 / 60; 3                                                  | Hasta cuatro (lo que pide la prueba); octavas      | + do en 4.ª; 12; 2 s; 2                             |
  | EP 1  | 92 / 66; 3                                                  | Hasta cinco; ámbito de una décima                  | Las cuatro; 14; 2 s; 3                              |
  | EP 2  | 100 / 72; 4                                                 | Las veinticuatro tonalidades; ámbito de una décima | Las cuatro; 16; 1,5 s; 3                            |

  Cada unidad son las tres lecciones de siempre (0161): **Aprende** con la
  presentación en tarjetas y lo más corto (un compás menos, dos notas menos, notas
  sueltas en la clave nueva); **Practica**, lo del curso; **Úsalo**, lo más largo.
  Las melodías empiezan y acaban en la tónica, no repiten nota, prefieren el grado
  conjunto y no saltan más de lo que el curso ha visto. Todo sale de una semilla
  que es la unidad y la lección.

- **La tonalidad la pone el curso.** En 1.º se canta en Do mayor aunque quien
  estudia tenga Mi bemol en su barra: es lo que se ha visto. Por eso una unidad
  práctica no enseña la barra de la tonalidad (`escribeEnTonalidad`) y sus
  lecciones son las mismas en cualquier tonalidad.
- **Sus pasos no tienen origen** (0161): no van a la cola del repaso ni a la
  práctica del día, y `posicionesDeLaUnidad` les da cero.
- **En el camino**, la forma es la de Lenguaje (el círculo) y el icono, lo que se
  hace: un metrónomo, el micro, un lápiz y una nota (`TipoDeUnidad.tsx`), con su
  nombre para el lector de pantalla («Pulsando», «Cantando», «Escribiendo lo que
  suena», «Leyendo deprisa»).
- **Las once lecciones nuevas, en su curso** y con la destreza que dice su
  cabecera: los intervalos aumentados y disminuidos y las siete claves en 3.º del
  Elemental (los primeros detrás de las menores, porque la menor armónica tiene su
  segunda aumentada; las claves, delante de leer en do en tercera); la amalgama,
  los grupos artificiales y las enarmonías en 4.º; los ornamentos en 2.º del
  Profesional, que así tiene teoría propia; las texturas, las variaciones con el
  rondó y la forma sonata en 5.º; el coral y los estilos en 6.º, que por fin tiene
  Análisis.
- **El simulacro** (0167) manda lo práctico fallado a la unidad práctica: leer el
  ritmo a `e2-leer-ritmo` (los ritmos son los del dictado de 1.º y 2.º, con 6/8),
  cantar a `e3-cantar` y escribir el dictado melódico a `e3-dictado` (sus
  tonalidades son las de hasta dos alteraciones, en los dos modos). Esos pasos
  pierden su origen para ir allí; el dictado rítmico de fichas y la teoría siguen
  llevando a la unidad de la que salen.

### El temario, por curso, asignatura y destreza

121 unidades: 59 de teoría, 19 de oído, 19 de tocar y 24 prácticas. 61 en el
Elemental y 60 en el Profesional.

| Curso | Lenguaje: ritmo                                                  | Lenguaje: entonación | Lenguaje: audición                                               | Lenguaje: teoría                                                                          | Armonía / Análisis                                                                                                                                                                    | Guitarra                                                                                                 |
| ----- | ---------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| EE 1  | e1-leer-notas, e1-ritmo, e1-leer-ritmo, e2-sincopa, e3-compuesto | e1-cantar            | e1-oido-ritmo, e1-dictado                                        | e1-notas, e2-escala-mayor, e1-claves, e1-expresion                                        | —                                                                                                                                                                                     | e1-escala                                                                                                |
| EE 2  | e2-leer-ritmo, e2-leer-notas                                     | e2-cantar            | e2-oido-intervalos, e2-oido-melodia, e2-oido-sincopa, e2-dictado | e2-intervalos, e2-motivo-y-frase, e3-periodo-y-forma, e3-rueda                            | —                                                                                                                                                                                     | —                                                                                                        |
| EE 3  | e3-leer-notas, e3-leer-ritmo                                     | e3-cantar            | e3-oido-escalas, e3-dictado                                      | e3-menores, e3-intervalos-alterados, e3-cromatica, e3-formas-clasicas, e3-siete-claves    | —                                                                                                                                                                                     | e2-menor, p6-armonica, e3-melodica, e4-escalas, e3-pentatonica, e4-pentatonica, e4-blues, e3-blues-mayor |
| EE 4  | e4-leer-ritmo, e4-leer-notas                                     | e4-cantar            | e2-repaso, e1-oido, e3-oido, e4-dictado                          | e2-calidades, e1-grados, e4-armonizar, e4-amalgama, e4-grupos-artificiales, e4-enarmonias | —                                                                                                                                                                                     | e4-arpegio-tonales, e4-cifrado, e4-esquemas-pop, e4-oido-esquemas, e4-transporte, e4-caged               |
| EP 1  | p1-leer-ritmo, p1-leer-notas                                     | p1-cantar            | p6-oido, p5-oido, p1-dictado                                     | p6-cadencias, p5-modos                                                                    | —                                                                                                                                                                                     | p5-dorico, p5-frigio                                                                                     |
| EP 2  | p2-leer-ritmo, p2-leer-notas                                     | p2-cantar            | p6-oido-modos, p2-dictado                                        | p2-ornamentos                                                                             | —                                                                                                                                                                                     | p3-mixolidio, p6-lidio, p6-locrio, p5-tonos                                                              |
| EP 3  | —                                                                | —                    | —                                                                | —                                                                                         | Armonía: p1-funciones, p1-oido, p1-menor-andaluza, p2-inversiones, p2-oido-inversiones, p2-enlaces, p2-notas-extranas, p2-pedal, p2-cuatriadas, p2-cifrado, p2-oido, p3-oido-especies | p2-arpegio-inversiones, p3-arpegio-septimas                                                              |
| EP 4  | —                                                                | —                    | —                                                                | —                                                                                         | Armonía: p3-cuatriadas-diatonicas, p3-quintas, p4-secundarias, p4-oido-secundarias, p4-modulacion, p3-prestados, p3-oido, p5-napolitana, p5-disminuidos, p5-modulacion-cromatica      | p3-arpegio-ii-v-i, p4-arpegio-secundaria, p1-plagal-rock                                                 |
| EP 5  | —                                                                | —                    | —                                                                | —                                                                                         | Análisis: p1-analisis, p5-texturas, p5-variacion-y-rondo, p5-forma-sonata                                                                                                             | e4-compuestos, p5-tensiones, p4-sustituciones, p4-oido                                                   |
| EP 6  | —                                                                | —                    | —                                                                | —                                                                                         | Análisis: p6-coral, p6-estilos                                                                                                                                                        | p4-rearmonizar, p6-acorde-escala, p6-jazz                                                                |

## Consecuencias

- **El avance guardado sigue valiendo**: ninguna unidad cambia de id, de curso ni
  de grado. Las nuevas entran en `LAS_QUE_HABIA`, y las del Profesional, en la lista
  de nuevas que comprueba que el reparto no movió ninguna de antes.
- **Lo abierto se desplaza**, porque el orden cambió: quien tenía hecho 1.º entero
  encuentra cuatro unidades nuevas sin hacer dentro de él, y la siguiente que se le
  abre es la primera de ellas. Es lo mismo que aceptó 0160.
- La vista «Por asignatura» ya no dice «Sin temas aún»: ningún curso de Lenguaje
  tiene una destreza sin unidad, y lo vigila `curriculum.test.ts`. El texto se quitó.
- Lo práctico de la teoría del Elemental es gratis, como el Elemental.
- **Lo que no encajó**, dicho donde se ve:
  - El ritmo que se lee no tiene semicorcheas, ni dosillo, cuatrillo, quintillo o
    seisillo, ni amalgamas, ni cambios de compás: `Celda` no los tiene y un
    `LeerRitmo` va en un solo compás. 4.º los explica en la teoría y no los lee.
  - Las claves de do en 1.ª y 2.ª y la de fa en 3.ª se explican (las siete claves,
    en 3.º del Elemental, con sus puntos) pero no se leen deprisa: `ui/Pentagrama`
    dibuja cuatro.
  - Las melodías no llevan alteraciones accidentales: un paso de oído es un grado
    de la escala de la armadura, así que el menor es el natural, sin sensible. «Más
    alteraciones» es más armadura. **Desde el
    [adr/0248](./0248-la-sensible-entra-en-las-melodias-en-menor.md) el menor lleva
    su sensible desde 3.º**, y desde el
    [adr/0249](./0249-la-menor-melodica-sube-en-cuarto.md) sube por la melódica
    desde 4.º, y desde el
    [adr/0251](./0251-el-cromatismo-entra-en-las-melodias-del-profesional.md) el mayor
    lleva una nota cromática en el Profesional.
  - El dictado sigue siendo de alturas, en clave de sol y con el ritmo dado (0168);
    ni rítmico-melódico, ni a dos voces, ni modal o atonal como pide el Profesional.
  - Las notas más agudas del Profesional (Si mayor hasta su décima) piden dos o tres
    líneas adicionales en clave de sol.
  - Historia de la Música y Fundamentos de composición no tienen unidades.

## Alternativas descartadas

- **Hacer las prácticas unidades de oído** con clases nuevas de `ear.ts`. El oído
  reconoce entre opciones y su posición va a la cola; lo práctico se hace y no
  tiene posición que guardar. Habría mentido en el icono, en el XP y en el repaso.
- **Un nivel escrito en cada unidad** (`nivel: 3`). Dos sitios que dicen lo mismo
  —el curso y el nivel— acaban diciendo cosas distintas cuando una unidad se mueve.
- **Cantar y dictar en la tonalidad de quien estudia.** En 1.º se pediría leer en
  Si mayor lo que el curso enseña en Do; y la dificultad por curso es justamente
  cuántas alteraciones.
- **Leer notas como `teoria`.** Llenaba una destreza que ya tienen todos los
  cursos y dejaba la lectura fuera de la parte de la prueba que la examina.
- **Mandar el simulacro a las prácticas de 4.º**, que es lo que se examina. Lo que
  el simulacro pregunta hoy es de 2.º y 3.º, y lo fallado lleva a lo que lo enseña.
- **Inventar celdas nuevas** (semicorcheas, seisillo) para leer lo de 4.º. Tocan
  `ear.ts`, el dibujo del ritmo y el dictado rítmico a la vez; es otro trabajo.
- **Dejar sin conectar las lecciones que piden algo del Profesional** (las siete
  claves pregunta la de do en 1.ª). Su propia lección lo explica antes de
  preguntarlo, que es lo que pide 0128.
