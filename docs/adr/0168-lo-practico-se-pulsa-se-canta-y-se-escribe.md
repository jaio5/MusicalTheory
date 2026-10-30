# ADR 0168 — Lo práctico se pulsa, se canta y se escribe

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md) (cuatro tipos
de paso más),
[ADR 0166](./0166-un-paso-se-pinta-de-una-sola-manera-y-el-micro-sale-en-el-paso.md)
(cantar una melodía saca el micro) y
[ADR 0135](./0135-el-pentagrama-se-dibuja-en-las-preguntas.md) (las claves de do) ·
Lo usa: [ADR 0167](./0167-un-simulacro-de-la-prueba-de-acceso-puntua-y-no-coloca.md)

## Contexto

La mitad práctica del Lenguaje Musical —leer un ritmo, entonar, escribir un dictado,
leer en las claves de do— es la que examina la prueba de acceso al Profesional, y
aquí todo se **reconocía** entre opciones: el ritmo se elegía, el dictado melódico
eran cuatro escritos, y solo se cantaba un intervalo suelto. Las claves de do (3.º
y 4.º del Elemental, y la prueba) no existían.

## Decisión

- **Cuatro tipos de paso nuevos** (`core/music/ejercicios/tipos.ts`), que se
  corrigen en `comprobar` y se pintan desde `PasoDeLeccion`:
  - **`leer-ritmo`**: el ritmo dibujado, un compás de metrónomo de entrada y se
    pulsa cada golpe —la tecla grande al bajar el dedo, o la barra espaciadora—
    con el clic debajo. La respuesta son los instantes en ms desde el primer
    pulso del ritmo; la rejilla sale del instante del primer clic que da el
    metrónomo, que ya trae la latencia del altavoz. Se comprueba con
    «Comprobar», y corregido cada golpe dice si entró a tiempo, pronto, tarde o
    no entró, con forma y texto. Pide sonido.
  - **`cantar-melodia`**: de tres a ocho notas escritas, con el I–IV–V–I y la
    primera nota delante (`onOir`), validadas nota a nota con el detector de tono
    **sin la octava** y con la tolerancia de cantar, como `CantarLaNota`. El micro
    no cuenta mientras suena la referencia. Lo juzga el micro, sin «Comprobar»,
    y saca el micro en la barra (`usePasoQueEscucha`).
  - **`dictado-melodico`**: suena la melodía y se escribe en
    `ui/ejercicios/PentagramaEditable`, una casilla por nota que es un
    `spinbutton`: flechas arriba y abajo mueven la nota, izquierda y derecha
    cambian de casilla, una letra de la A a la G la pone cerca de la anterior,
    `+`, `-` y `0` la alteran, y Borrar la quita; con el dedo, se pulsa a su
    altura y los botones afinan. Una letra se escribe con la armadura. La primera
    nota viene dada y el ritmo también (todas iguales): se escribe la altura. Se
    acierta nota a nota por letra, alteración y octava.
  - **`lectura-rapida`**: ocho notas una tras otra en una clave, nombradas entre
    las siete (o del 1 al 7), con un objetivo de tres segundos por nota y una mal
    como mucho. Sin vidas: al acabar se da la marca —cuántas bien y en cuánto— y
    se ven todas con su marca.
- **La tolerancia de un golpe es el 11 % del pulso, entre 60 y 120 ms**, y nunca más
  del 45 % del hueco más corto entre dos golpes: ±82 ms con la negra a 80, ±110 a
  60, ±60 a 120. Quien sigue un metrónomo con el dedo se adelanta de 20 a 50 ms y
  se dispersa otros 20 a 40, y una pantalla táctil con su altavoz suma de 10 a 50
  que aquí no se miden: por debajo de 60 ms se suspendería el aparato. Sigue al
  tempo porque «a destiempo» es una parte del pulso, no unos ms fijos. Lo pulsado
  en la cuenta (más de medio pulso antes del primero) no cuenta. **El ritmo vale
  con todos los golpes, ninguno de más y como mucho uno de cada cuatro fuera de la
  tolerancia**: saltarse uno o meter otro es leer otro ritmo; un golpe un poco
  tarde, no.
- **Las claves de do en 3.ª y 4.ª**, en el dominio (`pentagrama.ts`: la primera
  línea es F3 y D3, el Do central en su línea) y en `ui/Pentagrama` (dos barras y
  dos lóbulos). La armadura en do en tercera es la de sol un paso más abajo; en do
  en cuarta los bemoles suben un paso y los sostenidos empiezan en la segunda línea,
  como en la imprenta, porque el Fa sostenido de arriba se saldría.
- **El pentagrama aprende tres cosas** para cantar y escribir: marcas debajo de cada
  nota (bien, mal, la de ahora), huecos punteados y la casilla elegida; y no
  repite lo que ya dice la armadura (pone becuadro a lo que la deshace).
- **Los ejemplos van al final de Úsalo**, sin origen (`practicosDeLaUnidad`):
  dos ritmos en `e1-ritmo`, el dictado y la melodía en `e2-oido-melodia`, y dos
  notas en do en 3.ª y 4.ª con una lectura rápida en `e1-claves`. Salen de lo que
  ya hay —los dictados de `ear.ts`— y no mueven ninguna posición del repaso. El
  simulacro (0167) los usa en sus partes de ritmo, entonación y dictado.

## Alternativas descartadas

- **Palmas por el micro.** No hay detector de ataques: el motor de tono busca un
  periodo y una palmada no tiene, y el croma tampoco sirve. Un detector de
  energía con umbral es posible, pero sin medirlo con palmas de verdad y con el
  clic del metrónomo sonando (que el micro oye) no sería fiable. Queda pulsando.
- **Juzgar cada golpe al pulsarlo, a la vista.** Distrae mientras se lee, y una
  región que habla encima del metrónomo estorba; se juzga al comprobar.
- **Una tolerancia fija** (±80 ms). A 60 es muy estrecha para quien empieza y a
  160 se come la corchea de al lado.
- **Cantar con «Comprobar».** El micro ya decide, nota a nota, como al cantar una
  nota o tocar un tramo.
- **Un editor con paleta de figuras** para escribir también el ritmo. Duplica la
  pieza del dictado rítmico y pide decidir las plicas; el ritmo se da y queda para
  después.
- **Comparar el dictado por lo que suena** (MIDI). Mi sostenido y Fa suenan igual
  y en el conservatorio se escriben distinto; se compara la letra.

## Consecuencias

- La barra solo enseña el micro al cantar la melodía; leer un ritmo no lo usa.
- «Ahora sin sonido» quita los ritmos y los dictados; «Ahora no puedo cantar», las
  melodías.
- Las notas con letra al escribir son A–G aunque se lea en Do-Re-Mi; con el dedo
  y los botones no hace falta saberlas.
- El dictado es de alturas con el ritmo dado, y las notas se dibujan como
  redondas: el dictado rítmico-melódico de la prueba pide escribir las dos cosas.
