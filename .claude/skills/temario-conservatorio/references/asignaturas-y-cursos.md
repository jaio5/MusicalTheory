# Asignaturas y contenidos curso a curso

Comprobado el **17-11-2026**. Las URLs de las normas están en `normativa.md`.

**De dónde sale cada columna:**

- **Reparto de asignaturas por curso**: norma (decretos y órdenes de cada comunidad).
- **Contenidos de Lenguaje Musical curso a curso**: **programación** del CPM Ana
  María Sánchez de Elda, 2024-25 (EE y EP), que concreta los decretos valencianos.
  Es la referencia que sigue la aplicación (`ejercicios/practica-del-curso.ts`). Otro
  conservatorio puede mover un contenido un curso arriba o abajo: la norma
  autonómica casi nunca reparte contenidos por curso, solo por ciclo o por grado.
- **Armonía, Análisis y Fundamentos de composición**: anexo I del RD 1577/2006 (por
  grado, no por curso) y oficio. Lo de oficio va marcado.

## El reparto de asignaturas

### Enseñanzas Elementales (cuatro cursos)

| Ámbito               | Asignaturas                                                                                                            | Fuente                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Estatal              | Ninguna: la LOE (art. 48.1) deja las EE a cada comunidad.                                                              | LOE consolidada                                             |
| Comunitat Valenciana | Instrumento, **Lenguaje Musical 1.º–4.º (2 h)**, Coro 1.º–4.º, Conjunto 3.º–4.º                                        | Plan del Conservatorio José Iturbi (centro, no norma)       |
| Madrid               | Instrumento (individual y colectiva), **Lenguaje Musical**, Coro                                                       | Decreto 7/2014, art. 5 (horas por curso: anexo I, sin leer) |
| Andalucía            | «Enseñanzas básicas», dos ciclos de dos cursos: Instrumento, **Lenguaje musical**, Educación vocal, Coro, Agrupaciones | Decreto 17/2009, arts. 8 y 9                                |
| Cataluña             | **Sin comprobar** (no se encontró un decreto de EE equivalente)                                                        | —                                                           |

### Enseñanzas Profesionales (seis cursos)

| Curso | Estatal (mínimo)          | Comunitat Valenciana (la de la aplicación)                                  | Madrid                                                                                                                                    | Andalucía                                                                                                                  | Cataluña                          |
| ----- | ------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1.º   | LM (2 cursos, 120 h)      | **Lenguaje Musical**                                                        | Lenguaje musical                                                                                                                          | Lenguaje musical (2 h)                                                                                                     | Llenguatge musical (2 h)          |
| 2.º   |                           | **Lenguaje Musical**                                                        | Lenguaje musical                                                                                                                          | Lenguaje musical (3 h)                                                                                                     | Llenguatge musical (2 h)          |
| 3.º   | Armonía (2 cursos, 120 h) | **Armonía**                                                                 | Armonía                                                                                                                                   | Armonía (2 h)                                                                                                              | Llenguatge musical (2 h)          |
| 4.º   |                           | **Armonía**                                                                 | Armonía                                                                                                                                   | Armonía (2 h); Historia de la música (1 h)*                                                                                | Llenguatge musical (2 h)          |
| 5.º   | —                         | **Análisis**, Historia de la Música; optativas (Fundamentos de composición) | Historia; según perfil: **Análisis** (Instrumento, Jazz, Antigua) o **Fundamentos de composición** (Composición); Jazz: Cifrado americano | Historia de la música (1 h)*; modalidad A o B con itinerarios (Análisis musical, Composición, Fundamentos de composición…) | Harmonia (2 h), clásica o moderna |
| 6.º   | —                         | **Análisis**, Historia de la Música; optativas                              | Historia; Análisis o Fundamentos de composición; Jazz: Composición del jazz                                                               | Historia del pensamiento musical (1 h); modalidad A o B                                                                    | Harmonia (2 h)                    |

\* Andalucía: la tabla de la especialidad de Guitarra (Orden 25-10-2007, anexo III)
pone Historia de la música en 4.º y 5.º; otras especialidades pueden variar.

**Comunitat Valenciana**: el reparto por curso de los anexos del Decreto 158/2007 no
se pudo leer (están en imagen); se deduce de la Orden 8/2026, anexo VI (qué
asignaturas se examinan para entrar en cada curso) y del plan del José Iturbi.
Análisis e Historia se examinan juntas para entrar en 6.º, así que las dos están en
5.º; que sigan en 6.º lo dice el plan del José Iturbi.

**Lo que esto significa para la aplicación**

- El modelo de la aplicación (LM 1.º–2.º, Armonía 3.º–4.º, Análisis 5.º–6.º) es el
  valenciano y vale también para Madrid y Andalucía en LM y Armonía. **Para alguien
  de Cataluña no vale**: allí 3.º y 4.º de EP siguen siendo Lenguaje Musical.
- Historia de la Música no tiene unidades en la aplicación. Es común en Valencia,
  Madrid y Andalucía; no es de las que pide el RD 1577/2006.
- Madrid tiene un **perfil Jazz** en 5.º–6.º con Cifrado americano y Composición del
  jazz: es lo más cercano en la norma a lo que la aplicación llama Guitarra.

## Lenguaje Musical, Elemental (programación de Elda 2024-25)

Cada curso trabaja cuatro frentes: **ritmo**, **entonación**, **audición y dictado**
y **teoría**. Son las cuatro destrezas de `curriculum.ts`.

| Curso | Ritmo y compás                                                                                                                                            | Claves y lectura                          | Entonación y tonalidad                                                     | Teoría                                                                                                                                                                                    | Dictado                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1.º   | 2/4, 3/4, 4/4; figuras de redonda a semicorchea, silencios hasta corchea; anacrusa, síncopa y contratiempo                                                | Sol en 2.ª (Mi2–Do5), Fa en 4.ª (Do2–Do3) | Do mayor; intervalos simples en la octava                                  | Pentagrama, figuras, compás (numerador y denominador, tiempo fuerte y débil), escala de Do, tono y semitono, intervalo y su número, alteraciones                                          | Rítmico; melódico-rítmico en Do M (Do3–Do4)   |
| 2.º   | 6/8, 9/8, 12/8; compás simple y compuesto; tresillo de corcheas en un pulso                                                                               | Sol en 2.ª y Fa en 4.ª                    | Do M–la m, Sol M–mi m, Fa M–re m; modo mayor y menor de oído               | Dobles alteraciones; propias, accidentales y de precaución; semitono diatónico y cromático; intervalos mayores, menores y justos; enarmonía; tonalidad y modalidad; nombres de los grados | Melódico-rítmico con lo del curso             |
| 3.º   | 3/8 y 2/8; cambios de compás pulso = pulso; tresillo irregular, seisillo, tresillo de semicorcheas                                                        | Do en 3.ª (lectura rítmica)               | Hasta dos alteraciones; iniciación a grados, funciones y cadencias de oído | Intervalos aumentados y disminuidos; inversión; escala menor **natural, armónica, melódica, mixta y dórica**; armaduras; relativas, vecinas y homónimas; grados tonales y modales         | Melódico-rítmico; intervalos M, m y J de oído |
| 4.º   | 2/2, 3/2, 4/8, 6/4; **amalgama** (5/4, 5/8) e introducción a los asimétricos; grupos artificiales hasta 12 notas y con equivalencia distinta de un tiempo | Do en 4.ª; todas las claves del ciclo     | Hasta **cuatro alteraciones**, mayor y menor; también entornos no tonales  | Intervalos con enarmonía y semitonos; tipos de escala mayor (mixta principal y secundaria); tonalidad por análisis                                                                        | Una voz, hasta cuatro alteraciones            |

La programación numera las octavas a la franco-belga: Do3 es el Do central (clave de
sol de Mi2 a Do5, clave de fa de Do2 a Do3).

**Contraste con la aplicación** (revisado el 17-11-2026, adr/0176):

- El compás compuesto y el tresillo (`e3-compuesto`) están ya en 2.º, como en Elda,
  y desde la adr/0176 el compás de 1.º (`e1-ritmo`) solo pregunta los simples.
- Las menores están en 3.º, como en Elda, con la **dórica** al final de su lección,
  explicada como modo. La **mixta** no está: Elda no la define y no hay fuente
  comprobada.
- Los ornamentos están en 1.º de EP, como en Elda (apoyatura, mordente de una y
  dos notas, grupeto de tres y cuatro notas, trino), y 2.º estudia las claves de
  do en 1.ª y 2.ª y fa en 3.ª con el transporte escrito (adr/0176).

## Lo que pide la prueba de acceso a 1.º EP (el final del Elemental)

Según el CPM de Elche, marzo de 2026 (detalle en `pruebas-de-acceso.md`): lectura
rítmica en sol 2.ª, fa 4.ª, do 3.ª y do 4.ª, con amalgamas, grupos del dosillo al
seisillo y cambios de unidad; entonación hasta cuatro alteraciones; test de teoría
con intervalos (inversión, ampliación, reducción, enarmonía), escalas menores, grados
tonales y modales, acordes tonales, agógica, dinámica y articulación; dictado de ocho
compases hasta dos alteraciones. Es el techo del Elemental en la práctica.

## Lenguaje Musical, Profesional 1.º y 2.º

**Por norma** (RD 1577/2006, anexo I, para los dos cursos juntos): metros
irregulares, polirritmia y polimetría; intervalos fuera de la tonalidad y música
atonal; todas las claves y grafías contemporáneas; **dictado a una y dos voces**;
reconocer cadencias y forma; improvisar sobre esquemas armónicos; ornamentación.
Es un resumen, no una cita: el anexo I dice «Conocimiento del ámbito sonoro de las
claves» y «Conocimiento y aplicación de ornamentos adecuándolos a la época de la
obra interpretada», y no nombra el transporte (releído el 17-11-2026).

**Por programación** (Elda EP 2024-25): 1.º EP: grupos de valoración especial en
posiciones variadas, ritmos que contradicen el compás, cambios de compás con unidades
distintas, claves de do en 1.ª, 3.ª y 4.ª, dictados a una y dos voces con distintos
instrumentos, tríadas de oído, **notas de adorno**, ampliar y reducir intervalos,
escalas hispano-árabe, oriental y pentáfona y **modos griegos**. 2.º EP (págs.
22–26 del PDF): lectura en **do en 2.ª y fa en 3.ª**, dictados a una y dos voces,
tríadas y séptima de dominante de oído, profundizar en mordentes, apoyaturas y
grupetos, notación (evolución, sistemas inglés y alemán), acústica y **serie
armónica**, y **transposición**: transporte escrito, con cambio de clave (mental),
instrumentos transpositores y «uso de las diferencias».

## Armonía, Profesional 3.º y 4.º

**Por norma** (RD 1577/2006, anexo I, para los dos cursos): el acorde y su
consonancia; tríadas y cuatríadas en todos sus estados; novena de dominante;
enlace; funciones tonales; cadencias perfecta, imperfecta, plagal y rota;
modulación diatónica y cromática; elementos modales; ritmo armónico; progresiones.
Ejercicios típicos: bajo cifrado, tiple dado, bajo sin cifrar, componer sobre un
esquema, análisis.

**Orden habitual por cursos (oficio, sin norma que lo fije)**:

- 3.º: tríadas en estado fundamental y enlace a cuatro voces; primera y segunda
  inversión (el 6/4 cadencial); cadencias; notas extrañas (paso, floreo, apoyatura,
  retardo, anticipación); séptima de dominante y sus inversiones; modo menor.
- 4.º: séptimas diatónicas (especies de séptima); dominantes secundarias;
  modulación a tonos vecinos; séptima disminuida; novena de dominante; sexta
  napolitana y sextas aumentadas; progresiones; armonizar melodías.

## Análisis y Fundamentos de composición, Profesional 5.º y 6.º

No están en el RD 1577/2006: los pone cada comunidad. Por los currículos de Madrid y
Andalucía (leídos por encima) y oficio:

- **Análisis**: pensado para quien va a interpretar; elementos del lenguaje (armonía,
  melodía, ritmo, textura, timbre) y formas (binaria, ternaria, rondó, variación,
  sonata, fuga, formas libres), del Renacimiento al siglo XX.
- **Fundamentos de composición**: para quien va a componer; contrapunto y armonía
  escritos, pequeñas formas, coral a cuatro voces.
- **Historia de la Música**: por épocas y estilos. La aplicación no la tiene.

## Guitarra (de la aplicación, no del conservatorio)

Pentatónicas, blues, cifrado americano, CAGED, tensiones, sustituciones, jazz. En la
norma solo se parecen el perfil Jazz de Madrid (Cifrado americano, Composición del
jazz) y la Harmonia moderna de Cataluña. El currículo de Guitarra eléctrica de la
Comunitat Valenciana (Decreto 109/2011) **no se ha leído**: podría servir de fuente.
