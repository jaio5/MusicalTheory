# ADR 0167 — Un simulacro de la prueba de acceso puntúa y no coloca

Fecha: 2026-10-30 · Estado: aceptada · Matiza:
[ADR 0007](./0007-elegir-por-donde-empezar.md) (no se examina para colocar) ·
Completa: [ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md) y
[ADR 0162](./0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md)

> Lo práctico fallado —leer el ritmo, cantar, el dictado melódico— lleva ahora a la
> unidad práctica de su parte (`e2-leer-ritmo`, `e3-cantar`, `e3-dictado`):
> [ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md).
>
> La nota ya no es proporcional ni sin eliminatorias: se puntúa como la prueba del
> CPM de Elche —el test resta 0,25 por error, la entonación pesa los acordes un 40
> % y la lectura un 60 %— y el final dice si la parte de Lenguaje Musical se
> aprobaría, con una media de 5 y ninguna parte por debajo de 4:
> [ADR 0175](./0175-el-simulacro-puntua-como-la-prueba-de-elche.md). Sigue sin
> colocar a nadie.

## Contexto

Quien estudia el Elemental se prepara para una prueba concreta: la de acceso a 1.º
de Profesional. En los conservatorios de Elche y Elda la parte de Lenguaje Musical
tiene cuatro ejercicios —lectura rítmica, lectura entonada, un test de teoría de
veinte preguntas y un dictado rítmico-melódico de ocho compases— y cada uno se
puntúa de 0 a 10. El usuario pidió un simulacro de esa prueba **como práctica**:
con nota, sin colocar de nivel ni bloquear nada.

La regla del proyecto es que **no se examina a nadie para colocarle de nivel**
(CLAUDE.md, ADR 0007): se elige dónde empezar. Un examen con nota parece chocar con
eso, y había que decir por qué no choca y qué no puede hacer nunca.

Además, la mitad práctica de la prueba —leer un ritmo pulsando, cantar una melodía,
escribir un dictado— se está construyendo a la vez, con tipos de paso nuevos. El
simulacro tenía que existir ya y mejorar solo cuando lleguen.

## Decisión

- **Lo que choca con la regla es colocar, no puntuar.** El simulacro no lee ni
  escribe el avance: no abre ni cierra unidades, no cambia por dónde empiezas, no
  suma XP ni racha, no apunta en la cola de repaso. Su nota no se guarda en ningún
  sitio; se ve al acabar y se va. Se puede repetir cuantas veces se quiera, y
  **siempre está abierto**, aunque no se haya hecho nada: quien se prepara la
  prueba lo quiere antes de acabar el temario.
- **Gratis y sin cuenta**, como la práctica del día: se construye con la teoría y
  el oído del Elemental, que ya es gratis (`core/music/simulacro.ts`).
- **Un registro de partes** (`PARTES_DEL_SIMULACRO`): una entrada por parte, con
  la destreza (las cuatro destrezas de Lenguaje Musical son las cuatro partes), lo
  que pide la prueba, lo que se hace aquí, **los tipos de paso que usa hoy**, el
  que la haría más parecida (`cuandoLlegue`) y cómo se construye. Hoy:
  - lectura rítmica: ocho preguntas de figuras, compás, síncopa y claves, de elegir
    y de leer en el pentagrama; cuando llegue, `leer-ritmo`;
  - lectura entonada: el I–IV–V–I desde el La, nota a nota, y tres intervalos
    cantados, con el micro; cuando llegue, `cantar-melodia`;
  - test de teoría: veinte preguntas de la teoría del Elemental, una de cada unidad
    por turno, sin reloj;
  - dictado: ocho compases, uno por paso: cuatro rítmicos escritos con fichas y
    cuatro melódicos de elegir; cuando llegue, `dictado-melodico`.

  Cambiar una parte a un tipo nuevo es cambiar su entrada: la portada, la nota y el
  final leen el registro, y su prueba vigila que cada paso sea de los tipos que la
  entrada dice.

- **La tonalidad la pone la prueba**: sale de la semilla entre las de hasta dos
  alteraciones, mayores y menores, que es lo que admite el dictado. La semilla es
  el día y cuántos se han hecho en la pestaña: «Otro simulacro» da otro.
- **En un examen no se repite**: el motor de la lección tiene la opción
  `sinVolver` (`empezarLeccion`), con la que lo fallado se apunta y sale de la cola
  en vez de volver al final. La hoja sigue diciendo la buena y el porqué: es una
  práctica.
- **La nota es proporcional y sin eliminatorias**: cada parte, aciertos sobre lo
  contestado por diez, con un decimal; la media pesa las cuatro igual. En la prueba
  de verdad la parte de Lenguaje se aprueba con un cinco, y eso se dice al lado; un
  ejercicio flojo no anula los demás, porque lo que interesa es ver dónde se
  flojea. Lo saltado («Ahora no puedo cantar») no es un fallo: se dice que quedó
  sin hacer, y una parte sin nada contestado no tiene nota ni entra en la media.
- **El final dice qué falló y adónde ir**: cada fallo con su buena, y las unidades
  que lo explican, la que más fallos explica primero. Lo que no sale de una
  pregunta guardada (cantar) lleva a la unidad de repuesto de su parte. Sin escena
  de celebración, sin XP ni medalla, y sin «aprobado» ni «suspenso».
- **Se llega desde el camino**, al final del Elemental, fuera del zigzag: no es un
  nodo que se abra terminando nada. La página es `/aprender/simulacro`, sin
  `loading` propio
  ([ADR 0120](./0120-la-primera-visita-no-se-mueve-y-cada-pantalla-trae-lo-suyo.md)).

## Consecuencias

- La ruta está en `KNOWN_ROUTES`, `RUTAS_PUBLICAS`, `scripts/humo.mjs` y la medida
  de peso, y no debe llevarse el temario escrito de las unidades.
- `FinDeLaSesion` lleva los ids de lo fallado y de lo saltado, que es con lo que se
  puntúa; el repaso y la práctica no los usan.
- Lo que la parte rítmica y la entonada hacen hoy está lejos de leer 12 a 24
  compases de corrido. La portada lo dice parte por parte («Aquí: …»), y su nota
  mide eso y no la prueba.
- El modo profesor podrá mandar el simulacro como tarea; esa nota sí la verá el
  profesor, y entonces habrá que decidir si se guarda. Hoy no se guarda.

## Alternativas descartadas

- **No hacerlo, por la regla.** Deja sin preparar lo que más preocupa al final del
  Elemental, y la regla protege de que una nota decida por ti dónde empiezas, que
  aquí no pasa.
- **Que la nota coloque o recomiende un curso.** Es justo lo que la regla prohíbe:
  un mal día te mandaría atrás.
- **Guardar las notas para ver la evolución.** Convierte la práctica en un
  historial de exámenes, y pide decidir dónde vive y quién la ve. Si hace falta, con
  el modo profesor.
- **Eliminatorias como en la prueba**, con un cero si una parte no llega a cinco.
  Esconde lo que sí salió bien, y aquí no hay nada que aprobar.
- **Repetir lo fallado al final, como en la lección.** Daría una nota de diez a
  cualquiera que insista; en un examen se contesta una vez.
- **Esperar a los tipos nuevos.** El registro deja el simulacro útil hoy y mejor
  cuando lleguen, sin rehacer la pantalla.
- **Con reloj, cuarenta minutos para el test.** Añade una presión que no enseña
  nada en una práctica que se hace en el sofá.
