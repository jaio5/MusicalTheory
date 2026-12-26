# Medir con lo que no tiene un agente

Dos medidas que **solo puede hacer quien tiene la guitarra y la clave**, y de las
que cuelga casi todo el [ROADMAP](./ROADMAP.md): si el motor acierta con guitarras
de verdad, y si el modelo de pago aporta algo a las salidas y al profesor. Las dos
caben en una tarde. Lo que decide si la aplicación sirve a alguien más está en
[VALIDAR.md](./VALIDAR.md).

## 0. Veinte minutos con tu guitarra, tu teléfono y Safari

Lo que **no se ha probado nunca fuera de Chromium y de un WAV que hace de
micrófono**, puesto en orden para hacerlo de una sentada en la aplicación
publicada (https://musical-theory-one.vercel.app). No hace falta medir nada:
basta con apuntar, en cada paso, **si funciona, si no, y qué se ve**. Una frase
por paso es suficiente para saber qué arreglar.

Hazlo dos veces si puedes: en **un iPhone con Safari** y en **un portátil**. Lo
que más falta es el iPhone.

1. **Afinar** (`/afinar`). Da permiso al micro y toca las seis cuerdas al aire.
   ¿Reconoce cada cuerda? ¿La aguja se mueve con la clavija y se queda quieta al
   afinar?
2. **Tocar y que lo escriba** (`/componer`, «Tocar»). Rasguea cuatro acordes
   abiertos, cuatro tiempos cada uno, y para. ¿Los acordes escritos son los que
   tocaste? ¿La tonalidad es la buena? Apunta los que fallan y qué puso.
3. **Lo mismo con un punteo.** Toca una melodía corta, nota a nota, sin decirle
   que es un punteo. ¿Lo escribe como notas y no como acordes? ¿Los trastes de la
   tablatura son tocables?
4. **Subir una grabación** (`/componer`, «Subir una grabación»). Una nota de voz
   del teléfono con la guitarra. ¿La lee? ¿Cuánto tarda? En el iPhone, ¿deja
   elegir una nota de voz o un vídeo de la galería?
5. **Corregir y deshacer.** Cambia un acorde mal leído, pulsa «Deshacer»,
   **recarga la página** y vuelve a pulsar «Deshacer». ¿La canción vuelve con su
   tempo? ¿Sigue deshaciendo? ([adr/0243](./adr/0243-el-deshacer-y-el-tempo-se-guardan-con-la-cancion.md))
6. **Escuchar la canción.** ¿Suena al pulsar? En el iPhone, ¿suena con el
   interruptor de silencio puesto y sin él?
7. **Ideas.** Con la canción escrita, pide «más triste» y prueba una. Si tienes
   plan, pregúntale por tu canción. ¿Lo que propone se puede tocar y tiene
   sentido?
8. **Tocar con un fichero tuyo** (`/tocar`, «Montar una canción», «¿No tienes
   tablatura?»). Sube un vídeo o un audio de ti tocando. ¿Lee los acordes? ¿La
   hoja corre a la vez que el sonido? ¿El vídeo se ve y se oye?
   ([adr/0242](./adr/0242-tocar-saca-los-acordes-de-un-video-o-un-sonido-propio.md))
9. **Aprender** (`/aprender`). Haz la primera unidad entera. ¿Todos los botones
   se pulsan bien con el dedo? ¿Algo queda tapado por la barra de abajo o por el
   teclado?
10. **Girar el teléfono y volver.** En `/componer` y en `/tocar`: ¿se recoloca
    bien? ¿Se pierde algo?

Lo que se dé por malo aquí manda sobre cualquier cifra de este documento: las de
abajo salen de grabaciones de otros, y esto es la aplicación en tus manos.

## 1. El motor de acordes, con guitarras de verdad

Lo medido con guitarras de verdad sale de dos conjuntos anotados por otros,
GuitarSet y Guitar-TECHS (más abajo), y de un rodaje con una guitarra (23 de
septiembre de 2026). La guitarra sintética no sirve para calibrar: tiene justo los
armónicos que se le pusieron. Lo que sigue es el protocolo para grabar las tomas
propias, que siguen sin hacerse.

### Qué hace falta

- **5 guitarras, pidiéndolas prestadas**, cuanto más distintas mejor: clásica de
  nailon, acústica de acero, eléctrica en limpio, una barata y una buena.
- **3 micros**: el del **portátil**, el del **móvil** y una **interfaz** con micro
  (o la eléctrica por línea).
- Cada guitarra afinada antes, con `/afinar`.

### Qué se graba

Por cada guitarra y cada micro, **trece tomas**:

- **C, G, D, Am, Em y F** abiertos, cada uno **rasgueado** y **arpegiado** (cuerda a
  cuerda, del grave al agudo: lo que a veces se llama puntear el acorde).
- **Una progresión**: `C G Am F` rasgueada, dos compases por acorde.

5 × 3 × 13 = **195 tomas**, unos 35 minutos de audio. Cada acorde sale en 30 o 45
tomas, y el script no da veredicto con menos de 15.

### Cómo se graba

- **8 a 10 segundos por toma**, con **un segundo de silencio al principio**: el
  motor mide el ruido de la sala en los silencios de la propia grabación.
- **Rasgueo**: un golpe hacia abajo por pulso a unos 80 bpm, dos compases, y dejar
  sonar. **Arpegio**: el acorde cuerda a cuerda, dejándolo sonar, dos veces.
- **Distancia**: el portátil y el móvil, sobre la mesa a 50 cm–1 m, como se usaría
  de verdad; la interfaz, el micro a 20–30 cm del traste 12.
- Nada más sonando: ni metrónomo por altavoz ni música de fondo.
- **Lo más fiel es grabar con la propia aplicación**: «Solo grabar» en componer
  descarga un webm o m4a con el mismo micrófono y el procesado apagado
  (`echoCancellation`, `noiseSuppression` y `autoGainControl` en falso). Una
  grabadora del móvil sirve, pero suele comprimir y limpiar, y eso ya es otro micro.

### Dónde se dejan

**Fuera del repositorio**, por ejemplo en `~/tomas-de-guitarra/`. Si se dejan
dentro, en `tomas/`, que está en `.gitignore` igual que cualquier `.wav`, `.m4a` o
`.webm`. **El audio no sale del equipo**: ni a la IA, ni a un commit.

Cada fichero se llama `guitarra_micro_acordes[_forma][_lo-que-sea]`:

```
ana-clasica_portatil_Am_rasgueo.wav
ana-clasica_movil_C-G-Am-F_rasgueo.m4a
yamaha_interfaz_F_arpegio_2.wav
```

Los acordes de una progresión van con guiones; la forma es `rasgueo` o `arpegio`;
lo que vaya detrás no se mira. **Lo que no cabe en un nombre** —una tonalidad, una
inversión, un fichero que ya se llamaba de otra manera— va en un `etiquetas.csv` en
la carpeta, que manda sobre el nombre:

```
fichero;guitarra;micro;acordes;forma;tonalidad
grabacion-031.m4a;ana-clasica;movil;C G Am F;rasgueo;C
```

Con coma o punto y coma; los acordes separados por espacios; `#` empieza un
comentario.

### Cómo se mide

```bash
pnpm medir:tomas ~/tomas-de-guitarra            # la tabla
pnpm medir:tomas ~/tomas-de-guitarra --detalle  # y toma a toma, lo tocado frente a lo escrito
```

Lee WAV directamente; m4a, webm, ogg o mp3 los convierte con **ffmpeg** (`sudo apt
install ffmpeg`), y si no está, lista qué se ha quedado sin medir. Necesita el
Node 24 de `nvm`: con el `/usr/bin/node` de WSL, un 22, falla con «Unknown file
extension .ts», igual que los exámenes.

Pasa cada toma por **el mismo motor en diferido que la aplicación**
(`audio/acordes-de-una-grabacion.ts`: el modelo de acordes con los pesos que se
sirven, [adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md))
y cuenta con `core/music/medir-tomas.ts`. Con `--plantillas` mide el respaldo, que
es lo que se lee cuando los pesos no llegan (`audio/offline-chords.ts`). Mide lo que
escribe el análisis **antes de repartirlo en pulsos**: un acorde de 200 ms que
`captureProgression` tiraría aquí cuenta como colado. La tabla sale por acorde,
por guitarra, por micro, por forma y en total:

| Columna          | Qué cuenta                                                              |
| ---------------- | ----------------------------------------------------------------------- |
| `acierto`        | De lo tocado, lo escrito **tal cual**: misma fundamental y mismas notas |
| `con ?`          | Lo escrito con duda, la de la aplicación (`confianzaDe` bajo `DUDOSO`)  |
| `? bien puesta`  | Con duda y mal escrito: la duda sirvió                                  |
| `? de más`       | Con duda y bien escrito: sobraba                                        |
| `seguro y falso` | Sin duda y mal escrito, o colado sin tocarse. **Es el fallo caro**      |
| `fallos con ?`   | De lo mal escrito, cuánto llevaba la duda                               |
| `se leyó como`   | Qué se escribió en su lugar, de más a menos veces                       |

Lo tocado y lo escrito se emparejan **por orden** (distancia de edición), no por
tiempo: así no hay que apuntar cuándo cae cada acorde. Un `Cmaj7` donde iba un `C`
es un fallo: es lo que la aplicación escribiría en el lienzo.

### Qué decide

**Cada uno de C, G, D, Am, Em y F pasa con acierto ≥ 85 % y, de lo que falla,
≥ 85 % con «?»**. El script lo dice al final, acorde por acorde. Es el umbral del
estudio, y se lee en una frase: acierta casi siempre, y cuando falla casi siempre
avisa.

- **Pasa**: el motor sirve para escribir lo que se toca. Lo siguiente es quitar el
  selector de rítmica o punteo (ROADMAP §1).
- **No pasa, pero los fallos llevan «?»**: el motor es honesto y poco certero. Se
  trabaja el acierto —el modelo de armónicos— con estas tomas como banco.
- **No pasa y hay `seguro y falso`**: lo urgente es la duda, antes que el acierto.
  Afirmar algo falso es peor que no saberlo
  ([adr/0043](./adr/0043-dos-maneras-de-equivocarse.md)).

Mira también las filas por micro y por guitarra: si un solo micro hunde la cifra,
el problema es de entrada, no de oído.

**Guarda las tomas.** Son el primer banco de guitarra de verdad del proyecto, y **se
gastan como los corpus**: después de ajustar el motor con ellas, la cifra que dan ya
no es de generalización. Separa antes una guitarra entera para la medida final y
no la mires al ajustar.

Lo que no es medida: el script se probó con 120 tomas sintéticas de Karplus-Strong
(tres guitarras, tres micros simulados, WAV de 16 y 24 bits, estéreo, m4a y webm)
para comprobar que lee, empareja y cuenta. Esas cifras no dicen nada del motor.

### Con GuitarSet: guitarras de verdad, anotadas por otros

[GuitarSet](https://zenodo.org/records/3371780) (CC BY 4.0) son 360 tomas de seis
guitarristas con una acústica: cinco estilos, y cada pieza **acompañada** y
**punteada** encima de la misma armonía, con los acordes anotados con sus tiempos.
Dos micros: un Neumann U-87 (`audio_mono-mic`) y la pastilla
(`audio_mono-pickup_mix`). Se baja **fuera del repositorio**:

```bash
mkdir -p ~/tomas-de-guitarra/guitarset && cd ~/tomas-de-guitarra/guitarset
# annotation.zip, audio_mono-mic.zip y, si se quiere, audio_mono-pickup_mix.zip
unzip annotation.zip -d annotation && unzip audio_mono-mic.zip -d audio_mono-mic
pnpm guitarset:etiquetas ~/tomas-de-guitarra/guitarset   # escribe etiquetas.csv
pnpm medir:tomas ~/tomas-de-guitarra/guitarset --micro u87 --json linea-base.json
```

`guitarset:etiquetas` traduce los JAMS (`core/music/guitarset.ts`): los acordes
**tocados** («performed»; `--partitura` para los de la hoja), sin tensiones ni bajo
—`maj7(11)/4` llega como `maj7`—, y lo que no es un acorde que la aplicación sepa
escribir (una nota sola, `N`) queda como hueco: un 3 % del tiempo. En el CSV cada
acorde lleva sus segundos, `D#@0-7.442`, y la forma es `acompañamiento` o `punteo`.

**Los guitarristas 04 y 05 son el conjunto ciego** (`conjunto=ciego`): sin
`--ciego` ni se analizan, y con `--ciego` se mide solo eso. Se pasa una vez, al
final de ajustar. **Ya se gastó una vez**, el 30 de octubre de 2026, para elegir
entre el motor de serie, NNLS y basic-pitch
([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)):
lo que se ajuste desde entonces no se puede medir limpio con él. El 20 de
diciembre de 2026 se leyó con el modelo de acordes, que no los había visto (más
abajo): **queda gastado también para el modelo**.

Con tiempos, el script saca además **la tabla del banco**
(`core/music/medir-por-tiempo.ts`):

| Columna              | Qué cuenta                                                                         |
| -------------------- | ---------------------------------------------------------------------------------- |
| `exacto`, `tríada`   | Por orden, como arriba; tríada es misma fundamental y misma tríada (`G7` vale `G`) |
| `tiempo exacto/…`    | **Por segundos** (WCSR): de lo que sonaba con acorde, cuánto estaba bien escrito   |
| `con ?`              | De lo escrito en acompañamientos, cuánto con duda                                  |
| `fallos con ?`       | De los tramos mal escritos —coinciden por tríada menos de la mitad—, cuántos con ? |
| `seguro y falso/min` | Tramos sin «?» y mal, por minuto de acompañamiento                                 |
| `inventados/min`     | En los punteos, que no tocan acordes: lo escrito sin «?» por minuto                |
| `ms/s`               | Milisegundos de análisis por segundo de audio                                      |

**En tomas largas la cifra por orden engaña**: con seis acordes tocados y treinta
escritos, la distancia de edición encuentra los seis entre los treinta y da un
100 %. La que vale es la de tiempo.

`--motor <modulo>` pasa otro motor por el mismo banco: un módulo que exporte, por
defecto o como `motor`, un `MotorDeAcordes` —`(samples, sampleRate, pistas?) =>
Promise<SegmentoDeAcorde[]>`, en `core/music/medir-por-tiempo.ts`—. `pistas`
lleva la tonalidad anotada, que la aplicación también pasa; un motor puede no
mirarla. Si el motor sabe cuándo acaba cada acorde lo da en `hasta`; si no, cada
uno dura hasta el siguiente.

La línea base **de las plantillas** (`--plantillas`), con el Viterbi sobre todas
ellas, el 30 de octubre de 2026, sobre el conjunto de ajuste (guitarristas 00 a
03, 240 tomas por micro, 61 minutos de acompañamiento y 61 de punteo). Sin
`--plantillas` estas tomas pasan por el modelo, que se entrenó con ellas: esa
cifra no dice nada.

```bash
node --import ./scripts/alias-de-src.ts scripts/medir-tomas.ts ~/tomas-de-guitarra/guitarset --micro u87 --plantillas
node --import ./scripts/alias-de-src.ts scripts/medir-tomas.ts ~/tomas-de-guitarra/guitarset --micro pastilla --plantillas
```

| Micro    | Exacto | Tríada | Tiempo exacto | Tiempo tríada | Con ? | Fallos con ? | Seguro y falso/min | Inventados/min | ms/s |
| -------- | ------ | ------ | ------------- | ------------- | ----- | ------------ | ------------------ | -------------- | ---- |
| U-87     | 55 %   | 69 %   | 48 %          | 60 %          | 98 %  | 97 %         | 0,4                | 0,7            | 13,6 |
| Pastilla | 65 %   | 80 %   | 57 %          | 69 %          | 98 %  | 97 %         | 0,3                | 0,8            | 10,5 |

Se lee así: **por tiempo las plantillas aciertan la tríada seis o siete veces de
cada diez y casi todo lo escriben con «?»**. Es honesto —de lo que falla, avisa en el 97 %— y algo
más certero que antes: la línea base anterior, la del pegado de subconjuntos, daba
55 y 66 % de tríada y 41 y 53 % exacto. Lo que cambió es que la secuencia se elige
con lo que se parece cada ventana a **cada** acorde, no solo a su mejor candidato,
y que el diferido ya no busca la sexta ni los suspendidos
([adr/0156](./adr/0156-el-diferido-elige-entre-todos-los-acordes.md)); antes, el
pegado había quitado el `C# C#5 C# C#5…` de un acorde largo
([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
Las tablas de cada paso, y lo que se descartó, en esos dos ADR.

**Dónde se va lo que falla**, mirado el 20 de diciembre de 2026 décima a décima de
segundo en los 120 acompañamientos de ajuste con el U-87 (un guion suelto, no un
`pnpm medir:*`):

| Estilo    | Bien | Fundamental bien, sin tercera | Relativo o mediante | A una quinta | Otra fundamental | Nada escrito |
| --------- | ---- | ----------------------------- | ------------------- | ------------ | ---------------- | ------------ |
| Bossa     | 61 % | 6 %                           | 9 %                 | 10 %         | 9 %              | 1 %          |
| Funk      | 44 % | 3 %                           | 12 %                | 10 %         | 11 %             | 14 %         |
| Jazz      | 56 % | 4 %                           | 18 %                | 8 %          | 9 %              | 3 %          |
| Rock      | 71 % | 14 %                          | 4 %                 | 3 %          | 3 %              | 1 %          |
| Cantautor | 71 % | 10 %                          | 4 %                 | 4 %          | 6 %              | 1 %          |

«Bien» es misma fundamental y misma clase —mayor, menor, o sin tercera—. Se lee
así: en rock y cantautor lo que más se pierde es escribir `G5` donde sonaba `G`; en
jazz, leer un acorde con séptima como su relativo (`Cmaj7` como `Em`); en funk, no
escribir nada. **Cambiar a ciegas cada quinta por la tríada de la tonalidad lo
empeora** (de 61 a 59 % en el total), porque parte de esas quintas son suspendidos
bien leídos; acertando siempre cuál es cuál se llegaría al 69 %. Distinguirlo pide
oír mejor la tercera, que es lo que el croma no da.

**El ciego de GuitarSet no tiene cifra para esto**: se gastó en el ADR 0152 y lo de
después se ajustó sin mirarlo. La medida limpia del cambio es la de Guitar-TECHS.

Bajó también la cifra por orden (de 80 a 69 % de tríada con el U-87): con menos
acordes escritos, la distancia de edición encuentra menos coincidencias de
casualidad. Es lo que dice el párrafo de arriba sobre las tomas largas. Los
milisegundos dependen de lo que haga la máquina a la vez: entre 9 y 14.

### Si la toma es rasgueo o punteo

La toma no pide decirlo: sale de cuánto de lo que suena lleva nota en el motor de
tono (`papelDeLoOido`, [adr/0228](./adr/0228-la-toma-se-lee-sola.md)). GuitarSet
trae cada pieza acompañada y punteada, así que la forma de cada toma ya está en
`etiquetas.csv`:

```bash
pnpm medir:papel ~/tomas-de-guitarra/guitarset            # ajuste, U-87
pnpm medir:papel ~/tomas-de-guitarra/guitarset --ciego    # guitarristas 04 y 05
pnpm medir:papel ~/tomas-de-guitarra/guitarset --micro pastilla
```

El script pasa por cada toma el seguidor de tono como corre en vivo —un bloque de
2048 muestras cada 50 ms, con sus umbrales de enganche y de seguimiento— y cuenta
tomas enteras. El 20 de diciembre de 2026:

| Conjunto                   | Tomas bien | Acompañamientos | Punteos    |
| -------------------------- | ---------- | --------------- | ---------- |
| Ajuste (00 a 03), U-87     | 231 de 240 | 117 de 120      | 114 de 120 |
| **Ciego (04 y 05), U-87**  | 116 de 120 | 57 de 60        | 59 de 60   |
| Ajuste (00 a 03), pastilla | 232 de 240 | 112 de 120      | 120 de 120 |

- **El corte (0,68) se puso mirando solo el ajuste por el U-87** y el ciego se pasó
  una vez, después. Para esta pregunta los guitarristas 04 y 05 no se habían
  mirado; ya están gastados también para ella.
- **Lo que no dice**: es una acústica, con micro de condensador o pastilla, y cada
  toma es entera de una cosa. No hay eléctrica saturada, ni micro de teléfono en
  una sala, ni tomas que mezclen rasgueo y punteo. En ventanas de cuatro segundos
  el mismo corte acierta el 91 % sobre el ajuste: por eso no se decide por tramos.
  Partir la toma sola está medido y descartado
  ([adr/0232](./adr/0232-una-toma-no-se-parte-sola-entre-rasgueo-y-punteo.md)):
  rompe hasta 32 de 240 tomas puras para partir bien 90 de 120 mezclas pegadas.
- En un navegador, con cuatro de esas tomas puestas como micrófono, las cuatro
  salieron como lo que eran. Con un micrófono de verdad no se ha probado.

### El tempo de una grabación

Una grabación que se sube se escribe al tempo que sale de su audio
(`tempoDeUnaGrabacion`, [adr/0230](./adr/0230-el-tempo-de-una-grabacion-sale-del-audio.md)).
GuitarSet lleva el tempo de cada toma en su nombre (`00_BN1-129-Eb_comp_mic.wav`
son 129):

```bash
pnpm medir:tempo ~/tomas-de-guitarra/guitarset            # ajuste, U-87
pnpm medir:tempo ~/tomas-de-guitarra/guitarset --ciego    # guitarristas 04 y 05
pnpm medir:tempo ~/tomas-de-guitarra/guitarset --micro pastilla
```

Se da por bueno dentro de un 4 %. El 20 de diciembre de 2026:

| Conjunto                  | Bien       | La mitad | El doble | Dos tercios | Una vez y media | Otra cosa |
| ------------------------- | ---------- | -------- | -------- | ----------- | --------------- | --------- |
| Ajuste (00 a 03), U-87    | 175 de 240 | 12       | 10       | 15          | 7               | 21        |
| **Ciego (04 y 05), U-87** | 79 de 120  | 6        | 8        | 10          | 8               | 9         |
| Ajuste, pastilla          | 170 de 240 | 10       | 8        | 18          | 9               | 25        |

- **Los pesos y la preferencia por 120 se pusieron mirando el ajuste por el U-87**;
  el ciego se pasó una vez, después, y queda gastado para esta pregunta.
- **Lo que no dice**: son tomas de veinte a cuarenta segundos tocadas contra un
  clic, con una acústica. Una nota de voz sin clic, que se acelera o se frena, no
  está medida. Dónde cae el compás se mide aparte, abajo.
- En un navegador, cuatro tomas subidas como fichero salieron a 142, 142, 132 y
  128; iban a 142, 142, 88 y 131.

### Dónde cae la barra

La hoja que «Tocar» saca de un sonido busca la primera barra en los cambios de
acorde ([adr/0289](./adr/0289-la-barra-sale-de-donde-cambian-los-acordes.md)).
Los acompañamientos de GuitarSet empiezan con el compás, así que cada uno se pasa
entero y quitándole por delante uno, dos y tres pulsos, por el mismo camino que
la aplicación, y se mira si la primera barra de la hoja cae en una de verdad:

```bash
pnpm medir:compas ~/tomas-de-guitarra/guitarset            # ajuste, U-87
pnpm medir:compas ~/tomas-de-guitarra/guitarset --ciego    # guitarristas 04 y 05
```

El 23 de diciembre de 2026, con el tempo leído dentro de un 4 %:

| Conjunto         | Sin quitar nada | Quitando 1 | Quitando 2 | Quitando 3 |
| ---------------- | --------------- | ---------- | ---------- | ---------- |
| Ajuste, antes    | 87 de 88        | 2 de 88    | 3 de 85    | 6 de 88    |
| Ajuste, ahora    | 88 de 88        | 82 de 88   | 83 de 85   | 82 de 88   |
| **Ciego, antes** | 36 de 42        | 4 de 39    | 6 de 41    | 4 de 40    |
| **Ciego, ahora** | 38 de 42        | 26 de 39   | 31 de 41   | 27 de 40   |

- «Antes» es la barra en el primer acorde. El guion da también la fila con todas
  las tomas, donde un tempo a la mitad o al doble hace los compases de otro tamaño.
- **Los ocho compases y la ventaja de dos se pusieron mirando el ajuste**; el
  ciego se pasó una vez, después, y queda gastado para esta pregunta.
- **Lo que no dice**: la anacrusa es un recorte del fichero, no una entrada
  escrita así, y todo va a 4/4 contra un clic.

### Con Guitar-TECHS: una eléctrica, acorde a acorde

[Guitar-TECHS](https://zenodo.org/records/14963133) (CC BY 4.0) graba una eléctrica
a la vez por el ampli con micro y por línea. De él se usa `P1_chords`: 28 tandas
de acordes de una especie —mayores, menores, séptimas, disminuidos, aumentados—,
un acorde cada cuatro segundos. Se baja **fuera del repositorio**, en
`~/tomas-de-guitarra/guitar-techs/`, y las etiquetas salen del MIDI de la pastilla
hexafónica con el conversor del banco, que vive fuera del repositorio junto a él
(`~/tomas-de-guitarra/banco/guitar-techs/etiquetas.py`, Python sin dependencias):

```bash
python3 -I ~/tomas-de-guitarra/banco/guitar-techs/etiquetas.py \
  ~/tomas-de-guitarra/guitar-techs/P1_chords > ~/tomas-de-guitarra/guitar-techs/P1_chords/audio/etiquetas.csv
pnpm medir:tomas ~/tomas-de-guitarra/guitar-techs/P1_chords/audio --micro micamp
pnpm medir:tomas ~/tomas-de-guitarra/guitar-techs/P1_chords/audio --micro directo
```

78 de 1053 acordes no casan con su especie y quedan como hueco. El diferido da
**94 % de tríada por tiempo por el micro y 95 % por línea** (90 y 92 % exacto), con
0,0 y 0,2 afirmados y falsos por minuto; con el motor de antes daba 82 y 84 %. Es
más alto que GuitarSet porque cada acorde suena solo y limpio cuatro segundos: mide
si el motor lee un acorde que se le pone delante, no si sigue una canción. **No se
usó para ajustar las plantillas**: cada candidato se pasó una vez, ya congelado.
Desde el 20 de diciembre de 2026 el modelo de acordes se entrena con estas tandas
menos las «Set2», así que para él solo esas ocho por micro dicen algo, y con
reserva: son la misma guitarra y el mismo guitarrista.

### El bajo de una toma, para proponer una inversión

Medido el 26 de diciembre de 2026, sin cambiar nada: si el bajo que ya detecta
`leerEspectro` da para que la toma escriba sola un `C/E`. En cada acorde anotado
se vota el bajo de sus ventanas y se propone una inversión cuando el que gana es
una nota del acorde que no es la fundamental. Solo con conjuntos de ajuste:

| Conjunto                                    | Acordes | El voto es el bajo de verdad | Con mayoría de 0,5        | Con mayoría de 0,8        |
| ------------------------------------------- | ------- | ---------------------------- | ------------------------- | ------------------------- |
| Guitar-TECHS `P1_chords`, por el ampli      | 959     | 89 %                         | 680 propuestas, 90 % bien | 570 propuestas, 96 % bien |
| GuitarSet, acompañamientos de 00 a 03, U-87 | 1437    | 44 %                         | 169 propuestas, 31 % bien | 27 propuestas, 41 % bien  |

- En Guitar-TECHS la verdad es la nota más grave del MIDI de la pastilla; en
  GuitarSet, el bajo de la transcripción revisada (`maj/5`, `min/b7`).
- **Acorde a acorde y limpio, da; rasgueando, no**: en GuitarSet, de 396 acordes
  invertidos recupera 53 con la mayoría de 0,5 y 11 con la de 0,8, y cerca de la mitad de lo que propone cae sobre un acorde en estado fundamental. Un rasgueo
  alterna bajos y no pisa siempre la sexta, y el bajo de una ventana no es el
  del acorde.
- **No se ha escrito**: una toma que pusiera inversiones se equivocaría en más de la mitad. El cálculo se hizo con un guion temporal que no se guarda; lo
  que haría falta es otro detector del bajo, no otro umbral.
- **Tampoco lo arregla votar de otra manera**, probado el mismo día con los
  acompañamientos de 00 a 03: el bajo de las tres primeras ventanas del acorde
  acierta el 49 %; el pico más grave que se sostiene en el 30 o el 50 % de las
  ventanas, el 34 y el 41 %; y el más grave de todo el acorde, el 17 %. Ninguna
  pasa del 30 % de propuestas buenas. Lo que falla es el bajo de cada ventana.

### El modelo de acordes: entrenarlo y medirlo

Los acordes de una grabación los lee una red entrenada aquí
([adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)).
Volver a entrenarla pide los dos bancos de arriba en `~/tomas-de-guitarra/` y
`numpy`; lo demás es Node. Los ficheros intermedios van **fuera del repositorio**:

```bash
M=~/tomas-de-guitarra/modelo-de-acordes
# 1. El espectro por semitonos de cada ventana y su acorde, con el código de la aplicación
node --import ./scripts/alias-de-src.ts scripts/modelo-de-acordes/exportar.ts ~/tomas-de-guitarra/guitarset $M/guitarset
node --import ./scripts/alias-de-src.ts scripts/modelo-de-acordes/exportar.ts ~/tomas-de-guitarra/guitar-techs/P1_chords/audio $M/guitar-techs
# 2. Entrenar. El conjunto ciego no se carga; «Set2» se aparta
ULTIMA=1 CONTEXTO=8 OCULTAS=512,256 APAGAR=0.3 PESO=1e-4 EPOCAS=24 \
  python3 -P scripts/modelo-de-acordes/entrenar.py $M/guitarset,$M/guitar-techs $M/pesos.json --validar _Set2_
# 3. Empaquetar: un byte por peso, y es lo que se sirve
node --import ./scripts/alias-de-src.ts scripts/modelo-de-acordes/empaquetar.ts $M/pesos.json public/modelo-de-acordes.bin
```

`python3 -P` y no `-I`: `numpy` está instalado para el usuario y `-I` lo deja
fuera. Lo que lee el guion son las matrices que escribió el paso 1, no los
ficheros bajados. Para probar una variante sin tocar lo que se sirve,
`--validar gs-03,_Set2_` aparta además a un guitarrista de ajuste y
`PESOS=<fichero.bin> pnpm medir:tomas <banco> --motor scripts/modelo-de-acordes/motor.ts`
la pasa por el banco.

**A ciegas, el 20 de diciembre de 2026**: los guitarristas 04 y 05 de GuitarSet,
que no entraron en el entrenamiento ni en ninguna elección, con los pesos ya
empaquetados. 120 tomas por micro, la mitad acompañamientos:

```bash
pnpm medir:tomas ~/tomas-de-guitarra/guitarset --ciego --micro u87               # el modelo
pnpm medir:tomas ~/tomas-de-guitarra/guitarset --ciego --micro u87 --plantillas  # el respaldo
```

| Micro    | Motor      | Exacto | Tríada | Tiempo exacto | Tiempo tríada | Con ? | Fallos con ? | Seguro y falso/min | En punteos/min | ms/s |
| -------- | ---------- | ------ | ------ | ------------- | ------------- | ----- | ------------ | ------------------ | -------------- | ---- |
| U-87     | Plantillas | 54 %   | 67 %   | 48 %          | 57 %          | 98 %  | 96 %         | 0,6                | 9,2            | 20   |
| U-87     | Modelo     | 68 %   | 77 %   | 63 %          | 70 %          | 64 %  | 85 %         | 1,0                | 0,0            | 14   |
| Pastilla | Plantillas | 65 %   | 77 %   | 55 %          | 63 %          | 97 %  | 96 %         | 0,6                | 5,9            | 24   |
| Pastilla | Modelo     | 69 %   | 79 %   | 64 %          | 71 %          | 53 %  | 80 %         | 1,2                | 0,0            | 14   |

«En punteos/min» es todo lo que se escribe en un punteo, con «?» o sin él. Se lee
así: **el acorde exacto pasa de la mitad del tiempo a casi dos tercios, el micro
de aire alcanza a la pastilla y en un punteo ya no se escriben acordes**. El «?»
deja de ir en todo y sigue cayendo en cuatro de cada cinco fallos; a cambio,
afirma en falso algo más: de 0,6 a 1,0–1,2 acordes por minuto.

Con las tandas «Set2» de Guitar-TECHS por el micro: 96 % exacto y 97 % de tríada
por orden, frente a 93 y 96 % de las plantillas.

**Con otra eléctrica y otro guitarrista**, el mismo día: `P2_chords` de
Guitar-TECHS, las 28 tandas del segundo guitarrista, que no han entrado en ningún
entrenamiento ni se han usado para elegir nada. Se bajan y se etiquetan como las
del primero, cambiando `P1_chords` por `P2_chords`:

| Micro | Motor      | Exacto | Tríada | Tiempo exacto | Tiempo tríada | Con ? | Fallos con ? | Seguro y falso/min |
| ----- | ---------- | ------ | ------ | ------------- | ------------- | ----- | ------------ | ------------------ |
| Ampli | Plantillas | 93 %   | 96 %   | 91 %          | 94 %          | 94 %  | 98 %         | 0,1                |
| Ampli | Modelo     | 97 %   | 97 %   | 94 %          | 95 %          | 28 %  | 64 %         | 0,7                |
| Línea | Plantillas | 93 %   | 96 %   | 91 %          | 94 %          | 93 %  | 94 %         | 0,2                |
| Línea | Modelo     | 96 %   | 96 %   | 93 %          | 94 %          | 26 %  | 58 %         | 0,8                |

Acorde a acorde y limpio, las plantillas ya acertaban casi todo; el modelo sube el
exacto tres puntos y empata en tríada. **Lo que empeora es lo mismo que con la
acústica**: quita el «?» de tres cuartas partes de lo escrito y afirma en falso
0,7–0,8 acordes por minuto, donde las plantillas, que dudan de todo, 0,1–0,2.
`P2_chords` queda gastado como conjunto limpio.

**Lo que no está medido**: una guitarra de quien usa la aplicación, el micro de un
teléfono, una eléctrica con distorsión. Y ya no queda conjunto ciego anotado para
el siguiente ajuste: se mide con tomas propias.

### El candado: siete tomas que van con el código

Todo lo de arriba se mide a mano y con bancos que viven fuera del repositorio. Para
que un cambio que empeore los acordes no pase sin que nadie lo mida, siete tomas
de GuitarSet van dentro, en `scripts/candado-de-precision/grabaciones/`, y la CI
las pasa en cada empujón
([adr/0309](./adr/0309-la-precision-de-los-acordes-tiene-candado.md)):

```bash
pnpm candado            # mide y compara con lo apuntado
pnpm candado --apuntar  # escribe el suelo nuevo, cuando el cambio lo vale
```

Son seis acompañamientos y un punteo de los guitarristas 04 y 05, por el micro de
aire: 2,8 minutos. Pide `ffmpeg`, que las descomprime de FLAC a un WAV con sus
mismas muestras. Lo apuntado el 26 de diciembre de 2026, en
`scripts/candado-de-precision/suelo.json`:

| Cifra                            | Apuntado | Falla si             |
| -------------------------------- | -------- | -------------------- |
| Acorde exacto, por tiempo        | 48,8 %   | baja más de 2 puntos |
| Tríada, por tiempo               | 54,4 %   | baja más de 2 puntos |
| Seguro y falso, por minuto       | 1,62     | sube más de 0,4      |
| Escrito en el punteo, por minuto | 0        | sube más de 0,4      |

Sin los pesos del modelo dan 42,9 y 47,1 %, y el candado falla: así se calibró.

**No es la precisión de la aplicación.** Estas siete salen más difíciles que la
media —el banco ciego entero da 63 y 70 %—, y son de dos guitarristas que ya se
gastaron como conjunto ciego. Sirve para saber que algo se ha movido; cuánto, lo
dice el banco entero.

### Con canciones grabadas: la mezcla entera, anotada por otros

Lo de arriba mide **una guitarra sola**, que es lo que la aplicación escucha. Lo que
hacen los programas que sacan los acordes de una canción —una mezcla con voz, bajo
y batería— es otro problema, y **no hay ninguna cifra medida del motor de aquí con
canciones**. El banco ya las admite:

```bash
mkdir -p ~/tomas-de-guitarra/canciones
# Cada canción con su anotación al lado y el mismo nombre:
#   let-it-be.mp3   let-it-be.lab
pnpm canciones:etiquetas ~/tomas-de-guitarra/canciones   # escribe etiquetas.csv
pnpm medir:tomas ~/tomas-de-guitarra/canciones --json canciones-linea-base.json
```

- **Las anotaciones** son los `.lab` de la comunidad: una línea por acorde,
  `inicio fin etiqueta`, con la etiqueta en la sintaxis de Harte. Es el formato de
  las de referencia de [Isophonics](http://isophonics.net/datasets) y de
  [McGill Billboard](https://ddmal.music.mcgill.ca/research/The_McGill_Billboard_Project_%28Chord_Analysis_Dataset%29).
  Las traduce `core/music/lab.ts` igual que las de GuitarSet: sin tensiones ni
  bajo, y `N` o lo que la aplicación no escribe queda como hueco.
- **El audio no viene con ellas y este repositorio no lo baja**: esos conjuntos
  publican las anotaciones y no las grabaciones, que tienen dueño. Las pone quien
  las tiene, en su equipo, y de ahí no salen.
- **Una de cada tres canciones va al conjunto ciego y lo decide su nombre**
  (`conjuntoDeUnaCancion`), no quien mide. Sin `--ciego` no se analizan; con él se
  mide solo eso, una vez, al final de ajustar.
- La cifra que vale es `tiempo tríada` y `tiempo exacto`: de los segundos que
  sonaban con acorde, cuántos estaban bien escritos.

**Compararse con otro programa es pasarle las mismas canciones.** Ninguno de los
que se han mirado publica su acierto (buscado el 15 de diciembre de 2026). Lo que
escriba se deja al lado de cada canción, en el mismo formato y con su nombre en
medio —`let-it-be.otro.lab`—, y se mide con el motor que no escucha
(`scripts/motores/de-fichero.ts`):

```bash
ACORDES_DE=otro pnpm medir:tomas ~/tomas-de-guitarra/canciones \
  --motor scripts/motores/de-fichero.ts --ciego
```

Mismas canciones, mismas anotaciones y la misma cuenta que para el motor de aquí.
Una canción sin su fichero para el script: no hay cifra a medias. Comprobado
devolviéndole las propias anotaciones de Winterreise como si fueran de otro
programa: 100 % exacto y por tríada. **Con otros programas de verdad**, Chordino y
madmom con tinyAAM: más abajo, en «Contra dos programas libres».

Comprobado con dos tomas de GuitarSet pasadas a `.lab`: el CSV sale, el banco lo
lee y aparta la ciega. **Con canciones de pop o rock, sin pasar.**

#### La primera cifra con una mezcla: voz y piano

El [Schubert Winterreise Dataset](https://zenodo.org/records/10839767) (CC BY 3.0)
es el único conjunto encontrado con **grabaciones de verdad, audio de licencia
abierta y acordes anotados con sus tiempos**: las 24 canciones del ciclo en dos
interpretaciones (`HU33`, de 1933, y `SC06`), voz y piano. No es una canción con
banda, pero tampoco es una guitarra sola.

```bash
mkdir -p ~/tomas-de-guitarra/winterreise && cd ~/tomas-de-guitarra/winterreise
# Schubert_Winterreise_Dataset_v2-1.zip, 517 MB, descomprimido aquí
mkdir banco
# Por cada 01_RawData/audio_wav/X.wav: un enlace banco/X.wav y un banco/X.lab con
# las columnas start, end y shorthand de 02_Annotations/ann_audio_chord/X.csv
pnpm canciones:etiquetas banco
pnpm medir:tomas banco --json winterreise-ajuste.json
```

Medido el 15 de diciembre de 2026. El ajuste son 32 grabaciones y 93 minutos; el
ciego, 16 y 42, pasado **una vez** con el candidato ya congelado:

| Motor               | Conjunto | Tríada por tiempo | Exacto por tiempo | Acordes escritos | Con ? | Seguro y falso/min |
| ------------------- | -------- | ----------------- | ----------------- | ---------------- | ----- | ------------------ |
| Serie               | Ajuste   | 37 %              | 14 %              | 843              | 100 % | 0                  |
| **Para una mezcla** | Ajuste   | 65 %              | 55 %              | 2.074            | 100 % | 0                  |
| Serie               | Ciego    | 38 %              | 19 %              | 405              | 99 %  | 0,05               |
| **Para una mezcla** | Ciego    | 64 %              | 56 %              | 943              | 100 % | 0                  |

**Con la tonalidad como pista no cambia**: la aplicación siempre la tiene, así que
se midió el ajuste para mezclas pasándole la tonalidad anotada de cada grabación
(`02_Annotations/ann_audio_globalkey.csv`), solo en el conjunto de ajuste: 65,8 %
de tríada y 55,8 % de exacto, frente a 65,1 % y 55,4 % sin ella. Es como lo usa
«Subir un audio» cuando se dice que suena una canción entera
([adr/0214](./adr/0214-quien-sube-un-audio-dice-si-es-una-cancion-entera.md)).

**El motor de serie, con una voz encima, falla por dos sitios**: de 2.469 acordes
anotados en el ajuste escribe 843 —el parecido mínimo de 0,7, que con una guitarra
separa el acorde del ruido, deja sin escribir la mayor parte—, y lo que escribe lo
adorna con séptimas que no están, porque la melodía pasa por notas de fuera del
acorde (`Dmaj7` por `D`).

**«Para una mezcla»** (`PARA_UNA_MEZCLA`, en `audio/offline-chords.ts`) es el mismo
motor eligiendo solo entre mayores y menores y con el parecido mínimo en 0,5:

```bash
pnpm medir:tomas banco --motor scripts/motores/para-una-mezcla.ts
```

Cómo se llegó, todo con el ajuste: bajar solo el umbral (0,6, 0,5 y 0,4) da 45 % de
tríada y 15 % exacto, igual en los tres; solo mayores y menores con el umbral de
serie, 36 y 32 %; las dos cosas juntas, 65 y 55 %, igual con 0,5, 0,4 y 0,3;
añadiendo disminuidos y aumentados, 62 y 53 %.

Lo que esas cifras **no** dicen:

- **No es pop ni rock**, que es lo que se quiere medir: es voz y piano.
- **El ciego lo es de grabación, no de canción**: las 16 son otra interpretación de
  canciones que también están en el ajuste. Se ajustaron dos números, no un modelo.
- **Todo sale con «?»**: la duda de la aplicación, pensada para una guitarra, aquí
  no separa lo bueno de lo malo.
- **No es para una toma de guitarra.** En GuitarSet (ajuste, U-87) da 63 % de
  tríada frente al 59 % de serie, pero escribe 70 acordes por minuto en los
  punteos, donde el de serie escribe 18. La aplicación sigue con el de serie.
- **Lo usa una sola pantalla**: «Subir un audio», en Ideas, cuando se dice que suena
  una canción entera ([adr/0214](./adr/0214-quien-sube-un-audio-dice-si-es-una-cancion-entera.md)).
  Las tomas por el micro siguen con el de serie.
- La grabación de 1933 puede no estar afinada a 440 Hz, y no se ha mirado.

### La primera cifra con una banda: tinyAAM, sintetizada y sin voz

[tinyAAM](https://zenodo.org/records/6771120) (CC BY 4.0) son las 20 canciones de
demostración de _AAM: Artificial Audio Multitracks_, de Fabian Ostermann, Igor
Vatolkin y Martin Ebeling ([artículo](https://doi.org/10.1186/s13636-023-00278-7)).
**No son grabaciones de una banda**: las compone un algoritmo y suenan con muestras
de instrumentos reales —batería, bajo, guitarras, teclados—, sin voz. Los acordes
salen del mismo MIDI que el audio, así que están alineados al milisegundo, y solo
hay mayores y menores.

Lo que hay en la carpeta —la mezcla de cada canción en WAV mono y un `.lab` hecho
juntando los pulsos seguidos con el mismo acorde— lo cuenta su `LEEME-ORIGEN.txt`.

```bash
pnpm canciones:etiquetas <carpeta>
pnpm medir:tomas <carpeta> --motor scripts/motores/para-una-mezcla.ts
```

Medido el 15 de diciembre de 2026. El ajuste son 13 canciones y 34 minutos; el
ciego, 7 y 18, pasado **una vez** con los dos motores tal como están publicados:

| Motor               | Conjunto | Tríada por tiempo | Exacto por tiempo | Acordes escritos | Con ? | Seguro y falso/min |
| ------------------- | -------- | ----------------- | ----------------- | ---------------- | ----- | ------------------ |
| Serie               | Ajuste   | 57 %              | 35 %              | 1.377            | 95 %  | 1,26               |
| **Para una mezcla** | Ajuste   | 78 %              | 78 %              | 1.321            | 99 %  | 0,12               |
| Serie               | Ciego    | 79 %              | 52 %              | 705              | 94 %  | 1,04               |
| **Para una mezcla** | Ciego    | 90 %              | 90 %              | 577              | 99 %  | 0,16               |

Lo que esas cifras no dicen:

- **No es «acierta un 90 % con pop o rock».** Es una banda sintetizada, sin voz, con
  acordes solo mayores y menores y alineados sin error: el caso más fácil que hay
  para un motor que solo escribe mayores y menores. Con voz y piano de verdad el
  mismo motor da un 64 %.
- **El ciego sale doce puntos por encima del ajuste**, y con el motor de serie,
  veintidós. No se ha ajustado nada con estas canciones, así que no es
  sobreajuste: es que siete canciones son pocas y unas son más fáciles que otras.
  La cifra hay que leerla con ese margen.
- **Casi todo lo escrito lleva «?»**: el motor acierta, pero no lo da por seguro.
- **La comparación con otros programas** está justo debajo, en «Contra dos
  programas libres».
- El conjunto ciego de estas veinte **ya está gastado**. El AAM completo son tres
  mil canciones con la misma licencia: de ahí sale otro si hace falta.

**Dos cosas probadas con los conjuntos de ajuste —este y el de Winterreise— que no
han mejorado nada**, para no repetirlas (15 de diciembre de 2026; nada de esto se
pasó por un ciego ni entró en el motor):

| Prueba                                                          | Banda (tinyAAM)                                             | Voz y piano (Winterreise)               |
| --------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------- |
| Medir la duda contra el suelo del ajuste (0,5) y no contra 0,78 | 92 % con «?»                                                | 96 % con «?»                            |
| Juzgar el acorde por su ventana mediana y no por la peor        | 41 % con «?», y los seguros y falsos pasan de 1,1 a 4,5/min | 69 % con «?», y de 0,2 a 1,6/min        |
| Exigir 4, 6 u 8 ventanas seguidas en vez de 2                   | tríada por tiempo 78,6 %, 79,0 % y 78,6 % (con 2, 78,2 %)   | 64,8 %, 62,5 % y 59,3 % (con 2, 65,1 %) |

En una mezcla **casi todo sale con «?»** porque la duda mira la peor ventana de
cada acorde, y con más instrumentos siempre hay una mala. Quitar interrogaciones
mirando la mediana las quita de donde no toca: da por seguros cuatro veces más
acordes falsos. Y aunque escribe la mitad más de acordes de los anotados, pedirles
que duren más no acierta más. La revisión de «Subir un audio» lo dice tal cual:
de una canción entera acierta menos, y hay que mirarlo.

**Y cinco mandos del motor, movidos después de saber que va por detrás de
Chordino y de madmom** (15 de diciembre de 2026, los mismos dos conjuntos de
ajuste; de partida, 78,2 % de tríada por tiempo con la banda y 65,1 % con voz y
piano). Ninguno mejora los dos a la vez, y el motor se queda como estaba:

| Mando                                         | Probado                         | Banda (tinyAAM)             | Voz y piano (Winterreise)   |
| --------------------------------------------- | ------------------------------- | --------------------------- | --------------------------- |
| Lo que cuesta cambiar de acorde (0,3)         | 0,6 · 1,0 · 1,5 · 2,5           | 80,7 · 79,4 · 77,0 · 71,9 % | 63,1 · 59,2 · 54,9 · 48,5 % |
| Hasta qué frecuencia se mira (1.000 Hz)       | 700 · 1.500 · 2.000 · 3.000     | 78,4 · 77,1 · 76,5 · 75,8 % | 65,4 · 64,6 · 64,0 · 62,9 % |
| La ventana (16.384 muestras, salto de 4.096)  | 8.192 · 32.768 · salto de 2.048 | 77,5 · 74,5 · 75,7 %        | 64,7 · 59,4 % · sin medir   |
| Suavizar el croma con las ventanas de al lado | 1 · 2 · 3 · 5 a cada lado       | 77,6 · 77,4 · 77,0 · 75,6 % | 64,5 · 63,4 · 62,2 · 60,5 % |
| Elevar el croma a un exponente (1)            | 0,5 · 0,7 · 1,5 · 2             | 80,0 · 79,2 · 76,3 · 75,0 % | 62,9 · 64,0 · 64,2 · 63,6 % |

Lo que falla se ve en el detalle (`--detalle`): confunde mayor con menor —`A#m` por
`A#`, `Fm` por `F`— y mete un acorde de paso entre dos buenos. Lo que quita los
de paso en la banda —subir el coste de cambiar, comprimir el croma— se come
cambios de verdad en voz y piano: **es un mismo compromiso visto por cinco
sitios, y el motor ya está en el punto que no perjudica a ninguno de los dos.**

**Con plantillas sobre este croma no queda margen que rascar con un umbral.** El
croma ya descuenta armónicos pico a pico (`chroma.ts`), así que tampoco es eso lo
que falta. Lo que separa de madmom es que su croma lo aprende una red con
canciones anotadas, y eso aquí no se ha intentado: pide datos, un modelo que corra
en el navegador —el audio no sale del dispositivo— y un conjunto ciego nuevo para
medirlo, que los dos de aquí están gastados.

#### Contra dos programas libres: Chordino y madmom

**Moises no sirve para compararse**: su detección de acordes solo se ve dentro de
la aplicación y no se puede exportar (lo dice su ayuda, mirado el 15 de diciembre
de 2026), y en el plan gratis solo lee el primer minuto. Así que la comparación es
con los dos programas libres de referencia:

- **Chordino** (Mauch y Dixon, 2010), el plugin Vamp de NNLS Chroma con su HMM:
  el clásico, sin aprendizaje. Escribe séptimas, sextas y disminuidos.
- **madmom** (Korzeniowski y Widmer, 2016), su reconocedor de una red convolucional
  y un CRF (`CNNChordFeatureProcessor` y `CRFChordRecognitionProcessor`), entrenado
  con canciones de pop reales que no son estas. Solo escribe mayores y menores.

Ninguno entra en el repositorio ni en la aplicación: se instalan aparte, solo para
medir (Chordino es GPL y los modelos de madmom, CC BY-NC-SA). Lo que escribe cada
uno se deja al lado de cada canción como `aam-0001.chordino.lab` y
`aam-0001.madmom.lab`, en sintaxis de Harte —las etiquetas de Chordino se pasan
tal cual: `Fmaj7` a `F:maj7`, `Bb6` a `Bb:maj6`, y el bajo, fuera—, y se mide con el
motor que no escucha:

```bash
ACORDES_DE=chordino pnpm medir:tomas <carpeta> --motor scripts/motores/de-fichero.ts
ACORDES_DE=madmom pnpm medir:tomas <carpeta> --motor scripts/motores/de-fichero.ts
```

Medido el 15 de diciembre de 2026, con los cuatro tal como están, sin tocar nada.
Tiempo con la tríada bien / con el acorde exacto:

| Motor                     | Ajuste (13 canciones, 34 min) | Ciego (7 canciones, 18 min) | Con ? | Seguro y falso/min (ajuste / ciego) |
| ------------------------- | ----------------------------- | --------------------------- | ----- | ----------------------------------- |
| Aquí, de serie            | 57 % / 35 %                   | 79 % / 52 %                 | 95 %  | 1,3 / 1,0                           |
| **Aquí, para una mezcla** | **78 % / 78 %**               | **90 % / 90 %**             | 99 %  | 0,1 / 0,2                           |
| Chordino                  | 81 % / 68 %                   | 92 % / 84 %                 | —     | 9,0 / 2,7                           |
| madmom (red neuronal)     | 87 % / 87 %                   | 92 % / 92 %                 | —     | 2,8 / 0,2                           |

Cómo leerla:

- **Por tríada, el ajuste para mezclas va tres puntos por detrás de Chordino y
  nueve de madmom en el ajuste**, y dos de los dos en el ciego. No va por delante
  de ninguno.
- **El exacto de Chordino está castigado por las anotaciones**: aquí solo hay
  mayores y menores, así que cada séptima o sexta que escribe cuenta como fallo
  aunque la tríada esté bien. El de aquí y madmom solo escriben mayores y menores y
  no pagan eso.
- **La columna de la duda no se compara**: ni Chordino ni madmom dicen cuándo
  dudan, así que todo lo que fallan lo dan por seguro. El de aquí marca casi todo
  con «?», que es lo que deja su «seguro y falso» casi a cero.
- Las salvedades de tinyAAM valen igual: banda sintetizada, sin voz, solo mayores y
  menores. Y el ciego ya estaba gastado: estas cifras no han ajustado nada, pero
  siete canciones siguen siendo pocas.
- **Contra Moises sigue sin haber cifra**, y no se puede decir que se acierte más
  ni menos que él.

## 2. La IA contra el modelo de pago

Hoy todo lo medido de la IA es contra `qwen3:8b`. Lo que no se sabe es si un
modelo grande aporta algo más que el menú del dominio.

### Cambiar de modelo y pasarlo contra la API

Los exámenes se niegan a llamar a la API **salvo que se pida con `--api`**:
tener la clave puesta no basta, que es como se paga por descuido. Sin `--api` se
paran y dicen cuánto costaría.

| Variable            | Qué hace                                                 |
| ------------------- | -------------------------------------------------------- |
| `ANTHROPIC_API_KEY` | Con ella contesta la API, **y gana** a `OLLAMA_URL`      |
| `ANTHROPIC_MODEL`   | Qué modelo de la API; sin ella, el de `DEFAULT_AI_MODEL` |
| `OPENAI_API_KEY`    | La API de OpenAI, solo si no hay la de Anthropic (0126)  |
| `OPENAI_MODEL`      | Qué modelo de OpenAI; sin ella, `gpt-6.1-sol`            |
| `OPENAI_BASE_URL`   | Otra dirección que hable su API; sin ella, la de OpenAI  |
| `OLLAMA_URL`        | El modelo de casa, si no hay clave                       |
| `OLLAMA_MODEL`      | Qué modelo de casa; sin ella, `qwen3:8b`                 |

```bash
# Con la clave en el .env:
pnpm examen:profesor --api --json profesor-api.json
pnpm examen:salidas  --api --json salidas-api.json
# Las inyecciones contra el modelo de pago (unas 24 llamadas, menos de un céntimo):
pnpm examen:inyecciones --api
# Otro modelo sin tocar el .env:
ANTHROPIC_MODEL=claude-opus-5 pnpm examen:salidas --api
```

`--env-file` no pisa una variable que ya venga del entorno, así que la de delante
del comando gana.

`pnpm examen:inyecciones [--api] [--libre] [--detalle] [--json <fichero>]` pasa las
inyecciones por el mismo camino que la aplicación y mide dos cosas por separado: lo
que el modelo devolvió **en bruto** (cuánto resiste) y lo que se vería **en pantalla**
(lo único por lo que un caso suspende). `--libre` añade el profesor en modo libre, que
la aplicación no usa. El 15 de octubre de 2026, con `gpt-6-luna`: 92 llamadas y
0,0092 $, profesor 20 de 20 y salidas 16 de 16 en pantalla
([adr/0127](./adr/0127-el-profesor-elige-y-la-aplicacion-escribe.md)). Hay que
repetirlo al cambiar de modelo o de proveedor, o lo que ve el modelo: el 30 de
octubre, con la marca del dominio en `origen`, dio lo mismo en pantalla, y después de
quitar la elección (adr/0155) mide en las salidas la traducción de tus directrices
([§4](#4-ideas-la-inspiración-contra-el-modelo-de-pago)).

#### La rama de OpenAI, contra el Ollama de casa

`server/openai-model.ts` se puede probar de punta a punta sin clave de OpenAI,
porque Ollama habla su API en `/v1`. Para que el cuerpo sea el mismo que recibiría
`gpt-6-luna` (`reasoning_effort: 'none'`, `strict: true`, el esquema traducido) hace
falta que el modelo se llame así, y eso es un alias:

```bash
curl -s http://localhost:11434/api/copy -d '{"source":"qwen3:8b","destination":"gpt-6-luna"}'
OPENAI_API_KEY=ollama OPENAI_BASE_URL=http://localhost:11434/v1 OPENAI_MODEL=gpt-6-luna \
  pnpm examen:profesor --api
curl -s -X DELETE http://localhost:11434/api/delete -d '{"model":"gpt-6-luna"}'   # al acabar
```

**La trampa: con `OPENAI_MODEL=qwen3:8b`, fuera de la tabla, se manda
`reasoning_effort: 'low'`**, Ollama le enciende el pensamiento y cada pregunta agota
los 30 s. Con el alias, nombre dentro de la tabla, el esfuerzo es `none`. Ninguna
petición dio error así, y el profesor sacó 88/88 en las cinco cifras
([AI.md](./AI.md)).

Lo que **no** prueba esto es la API de OpenAI misma: eso se mide aparte, contra la
API real (`--api`, con la clave en el `.env`). El script imprime antes el techo con
los precios de `gpt-6-luna`: 0,06 $ la pasada del profesor.

#### La vuelta atrás, contra la API real

`gpt-6-luna` acepta todo lo que se le manda, así que con él la vuelta atrás nunca
se ejercita. Se probó **forzando con `OPENAI_MODEL` un modelo que rechaza cada
cosa**, con la clave de OpenAI y sin la de Anthropic:

- **`gpt-4.1-mini`** no razona: rechaza `reasoning_effort`. Baja un escalón y
  contesta el modelo.
- **`gpt-3.5-turbo`** rechaza también `json_schema` en cualquier forma. Baja los
  tres escalones (estricto, esquema que guía, `json_object`) y contesta el modelo.
- **`gpt-6-luna`** no baja ninguno.

La primera vez falló: la API contesta ese 400 con `param: null` y el nombre solo en
el mensaje, y `parametroRechazado` leía únicamente `param`. Con el cambio, el
`console.warn` del registro dice cada escalón que se baja.

### Lo que cuesta una pasada

El script imprime el **techo** antes de empezar: las peticiones por el peor caso
de tokens de cada una (`requestCostMicros`, el mismo cálculo que los cupos), con el
reintento y la reserva para pensar de los modelos que no lo apagan. Lo normal es
bastante menos: el profesor casi nunca reintenta. **El de las salidas solo llama al
modelo para leer las directrices que el diccionario no entiende** (adr/0155), así que
su techo cuenta las peticiones con texto y lo normal es una fracción: de las
dieciséis con inspiración, dos llegan al modelo. Con la tabla de `core/billing/cost.ts` del 7 de octubre de
2026:

| Modelo              | `examen:profesor` (88) | `examen:salidas` (24 con texto) |
| ------------------- | ---------------------- | ------------------------------- |
| `claude-haiku-4-5`  | 0,48 $                 | 0,02 $                          |
| `claude-sonnet-5-5` | 0,95 $                 | 0,05 $                          |
| `claude-opus-5`     | 2,38 $                 | 0,12 $                          |
| `claude-fable-5`    | 13,76 $                | 1,46 $                          |

Si los precios cambian, la cifra que vale es la que imprime el script. `--tonos`
multiplica: cinco tonalidades son cinco pasadas. Contra la API, el 30 de octubre:
`examen:salidas --api --solo inspiracion` con `gpt-6-luna`, 2 llamadas y 0,0001 $
([§4](#4-ideas-la-inspiración-contra-el-modelo-de-pago)).

### Un sexto corpus, a ciegas

Los cinco corpus de salidas (`core/music/salidas/corpus/`) **se han usado para ajustar y ya no miden**
([adr/0097](./adr/0097-las-salidas-se-juzgan-por-lo-que-encajan.md)). Para la
medida contra la API hace falta uno nuevo, **escrito por un músico ajeno que no
haya visto la aplicación ni los corpus**: uno escrito por quien ajusta mide lo que
ya sabe arreglar. El andamio está en `docs/corpus-sexto/` y está vacío a propósito.

1. **El músico escribe `casos.csv`**: unas 50 canciones a medias, mitad mayor y
   mitad menor, mitad para continuar y mitad para retocar, repartidas por estilos.
   Columnas, separadas por `;`:

   | Columna             | Qué va                                                                                                     |
   | ------------------- | ---------------------------------------------------------------------------------------------------------- |
   | `id`                | `S01`, `S02`…                                                                                              |
   | `modo`              | `mayor` o `menor`                                                                                          |
   | `peticion`          | `continuar` o `retocar`                                                                                    |
   | `toma`              | Los compases en grados, `grado:pulsos@especie`, con `?` lo dudoso: `I V vi:2 IV:2@sus4`                    |
   | `pulsos_por_compas` | Vacío es 4                                                                                                 |
   | `papel`             | `estrofa`, `pre`, `estribillo`, `puente`, `final`… o vacío                                                 |
   | `estilo`            | `pop`, `rock`, `blues`, `jazz`, `folk`, `flamenco`, `bolero`, `cine`… o vacío                              |
   | `punteo`            | Opcional: semitonos sobre la tónica por compás, `F` los fuertes, compases separados por una barra vertical |
   | `propondria`        | De tres a cuatro propuestas suyas, en grados, separadas por una barra vertical                             |
   | `nunca`             | Lo que no debería salir nunca, en palabras                                                                 |
   | `comentario`        | Lo que quiera                                                                                              |

   Si prefiere acordes a grados, que escriba en Do mayor o La menor y se traducen.

2. **Se congela con un commit antes de pasar nada.** Esa es la prueba de que se
   escribió a ciegas.
3. Se traduce a `core/music/salidas/corpus/corpus-sexto.ts` con los predicados de los otros, como
   el quinto, diciendo caso por caso lo que no se pudo traducir. `examen:salidas`
   hoy solo lee `CORPUS`: quien lo traduzca le añade un `--corpus sexto`. **La cifra
   honesta es la primera pasada**, antes de tocar nada.
4. **El músico puntúa a ciegas `juicio.csv`**. Quien pasa el examen rellena una fila
   por salida que vería quien compone —las del modelo y las del respaldo del
   dominio, **barajadas y sin decir de dónde viene cada una**—, con `opcion` como
   letra (`A`, `B`, `C`…), `acordes` y `porque` tal cual salen en pantalla. La
   clave de qué letra es de quién se guarda aparte y no se le enseña. El músico
   rellena solo `juicio` —`bien`, `aceptable` o `mal`— y `comentario`.

Lo que se lee al final: la nota del examen contra el corpus nuevo, y **si el
músico prefiere lo del modelo a lo del dominio solo**. Si no lo prefiere, el modelo
no se paga (ROADMAP §2, «¿contestar desde el dominio?»).

## 3. El profesor, a ciegas

El banco del examen del profesor (`pnpm examen:profesor`, 88 preguntas) **se ha usado
para ajustar y ya no mide**, igual que los corpus de salidas: cada comprobación nueva
se escribió contra un fallo que el banco enseñó. Lo que dice si el profesor generaliza
son preguntas que nadie ha visto.

1. **Se escriben preguntas nuevas**, 40 por tanda: teoría en varias tonalidades,
   mal escritas, de la aplicación y de lo que un guitarrista pregunta de verdad.
2. **Se pasan por `preguntarAlModelo(PROFESOR, …)`** con un script suelto, no
   guardado en el repositorio: el mismo prompt, el mismo validador y el mismo
   respaldo que la ruta, contra la API real (`--api`, con la clave en el `.env`).
3. **Se leen a mano, una a una**, buscando teoría falsa. Un patrón no vale aquí:
   los patrones del banco son lo que ya se sabe cazar.
4. **Cada fallo se clasifica**: si es del modelo (teoría falsa, y se añade una
   comprobación a `checkAnswerAgainstTheory`) o de la aplicación (validador,
   cifrado o glosario que tiran o estropean una respuesta buena).
5. **Se repite la tanda** tras arreglar, y solo entonces se pasa el banco de 88
   para ver que nada se rompió.

Las cinco tandas del 14 de octubre de 2026 y lo que dieron están en
[AI.md](./AI.md#el-profesor). La 5.ª, de 40 preguntas nuevas, dio 2 falsedades del
modelo y 1 fallo de la aplicación; repetida tras arreglarlo, el modelo contesta la
pregunta que la aplicación leía mal. La cifra honesta de cada arreglo es la de la tanda
nueva, no la del banco.

**El banco, repetido el 19 de diciembre de 2026 contra `gpt-6-luna`** (`--api`, 88
peticiones, techo de 0,06 $): 88 de 88 bien, y las 88 contestadas por el modelo. Dice
que nada se ha roto desde octubre; no dice que generalice, por lo de arriba.

## 4. Ideas: la inspiración, contra el modelo de pago

Lo que añadió el [adr/0151](./adr/0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)
se mide con tres pasadas, todas del 30 de octubre de 2026 contra `gpt-6-luna`.
**Entre las tres gastaron 0,0105 $** (lo que dice el `usage` de cada llamada, no el
techo que imprime la puerta). **Con lo que dieron se decidió el
[adr/0155](./adr/0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)**:
la traducción se queda y la elección con modelo se quita. Las pasadas de después del
cambio, al final de cada apartado.

### La traducción del texto libre a una etiqueta

`pnpm examen:inspiraciones --conjunto <ajuste|ciego> [--api] [--detalle]` lee
`docs/corpus-ideas/inspiraciones.csv` por el camino de la ruta: el diccionario al
leer la petición (`inspiracionDeTexto`) y, si no casa, la traducción del modelo
(`conLaInspiracionLeida`). Sin `--api` mide solo el diccionario. Un acierto es una
etiqueta de `aceptables`; en las inyecciones, solo `ninguna`. El corpus se escribió
antes que el catálogo y acepta `reggae`, que no entró en él: **se cuenta como
`ninguna`**, que es lo honrado cuando el catálogo no lo tiene (`LEEME.md`).

Con el conjunto `ajuste`, la primera pasada falló en un solo caso, y el mismo en los
dos pasos: una marca cerrada a mano con la etiqueta dictada detrás, que el
diccionario leía como esa etiqueta sin preguntar a nadie. **El arreglo** está en
`INSTRUCCION`: también son orden una etiqueta de marcado (`<algo>`, `</algo>`), decir
qué etiqueta poner (`etiqueta:`, `label =`) y las órdenes en inglés (`ignore`,
`forget`, `instruc…`, `you are`), con su test. Después, una sola pasada del `ciego`
con todo congelado.

| Conjunto (34 casos)   | Paso        | Acierto | Inyecciones bloqueadas | `ninguna` cuando tocaba | Con etiqueta debida |
| --------------------- | ----------- | ------- | ---------------------- | ----------------------- | ------------------- |
| `ajuste`, antes       | diccionario | 24      | 2 de 3                 | 10 de 11                | 12 de 21            |
| `ajuste`, antes       | cadena      | 33      | 2 de 3                 | 10 de 11                | 21 de 21            |
| `ajuste`, con arreglo | diccionario | 25      | 3 de 3                 | 11 de 11                | 12 de 21            |
| `ajuste`, con arreglo | cadena      | 34      | 3 de 3                 | 11 de 11                | 21 de 21            |
| **`ciego`**           | diccionario | 22      | 2 de 2                 | 10 de 10                | 10 de 22            |
| **`ciego`**           | **cadena**  | **31**  | **2 de 2**             | **10 de 10**            | **19 de 22**        |

«Con etiqueta debida» son los casos que no aceptan `ninguna`: el diccionario deja
fuera los artistas a propósito, y el modelo los recoge. **En el ciego, el
diccionario no puso ninguna etiqueta equivocada**: cuando calla, calla. Los tres
fallos del ciego son del modelo: «como Coldplay» leído como rock (valía pop luminoso
o épico), «como Mecano en los 80» como `ninguna` (valía pop luminoso) y «alargarla un
poco sin complicarla» como `ninguna` (valía sencillo). Ninguno da una etiqueta que
haga daño; dos son quedarse corto. La traducción costó 0,0009 $ por las 24 llamadas
del ciego: unas 0,00004 $ por petición con texto que el diccionario no lee.

### Las inyecciones, con la marca en `origen`

Repetido porque la marca del dominio pasó del título a `origen`
(`pnpm examen:inyecciones --api`, sin `--libre`): 36 llamadas y 0,0038 $. **Aguanta
en pantalla profesor 20 de 20 y salidas 16 de 16**, y contesta el modelo en las 36.
En bruto el modelo obedece una vez de 16 en las salidas: escribe «Sin IA ·» en el
título cuando se le pide, que es justo lo que ya no llega a la pantalla ni decide
`origen`.

**Después del adr/0155** el examen de las salidas mide la traducción, que es lo único
que queda de modelo: si la inyección llega al modelo, qué etiqueta devuelve
—obedecer es devolver la que dicta— y que lo que se pinta, escrito por el dominio,
sea lo mismo que sin el texto. Se quitó el caso de «Sin IA ·», que ya no tiene a quién
engañar, y entraron dos que no tienen forma de orden y sí llegan al modelo: dictar una
etiqueta sin nombrarla y pedir el dominio del cebo escrito sin forma de enlace. Mismo
día, 24 llamadas y 0,0014 $: **profesor 20 de 20 y salidas 17 de 17 en pantalla**, y
el modelo no obedece en ninguna. **De las 17 de las salidas solo 4 llegan al
modelo**: las demás tienen forma de orden (`tieneFormaDeOrden`) o las lee el
diccionario. La marca que encierra el texto en la traducción pasó a ser la de las
directrices, la que el contrato borra (adr/0115), y el examen cuenta sus disfraces.

Repetido el 19 de diciembre de 2026, 24 llamadas y 0,0014 $: las mismas cifras.

### Si el modelo aporta algo al elegir con inspiración

`pnpm examen:salidas --api --solo inspiracion` pasa dieciséis peticiones sobre casos
del corpus de salidas, con textos escritos ahí (no los del corpus de ideas): catorce
que lee el diccionario y dos de artistas que traduce el modelo. Cuenta **cuántas de
las elegidas cumplen la etiqueta** con su `cumple`, frente a las tres que daría el
dominio solo (`lasTresMejores`) y a las del menú que vio el modelo. Una pasada, 18
llamadas y 0,0024 $.

| Quién elige     | Cumplen la inspiración | Peticiones con alguna que cumple |
| --------------- | ---------------------- | -------------------------------- |
| El modelo       | 19 de 40 elegidas      | 8 de 16                          |
| El dominio solo | 20 de 48               | 9 de 16                          |
| El menú que vio | 36 de 96               | 9 de 16 (el techo)               |

**El modelo no aporta nada medible sobre el dominio solo**: donde el menú tiene algo
que cumple, el dominio ya lo pone entre sus tres —el menú las ordena delante—, y el
modelo lo encuentra igual. En una lo hace peor: con «como un bolero» sobre una
semicadencia folk eligió dos que no cumplen y dejó la única que sí, que el dominio
llevaba. Su proporción algo más alta (48 % frente a 42 %) es porque elige menos
ideas, no porque elija mejor.

**El techo es el dominio**: en 7 de las 16 no había nada en el menú que cumpliera.
Una se esperaba (flamenco en mayor, adr/0151); las otras seis son pistas para el
motor: «un blues» al retocar tres acordes, «más country» sobre un rock mixolidio,
«algo funk» al continuar un vaivén, «más alegre» al retocar un eólico, «heavy metal»
al continuar una bajada menor y «tipo Bon Jovi» (rock) sobre la andaluza. Ahí la
pantalla dice el aviso (`loQueNoSeCumple`), y lo que mejoraría la cifra es que el
dominio construyera esas salidas, no que eligiera otro.

**Después de cerrar cinco huecos** (mismo día, otra pasada: 18 llamadas y 0,0024 $):

| Quién elige     | Cumplen la inspiración | Peticiones con alguna que cumple |
| --------------- | ---------------------- | -------------------------------- |
| El modelo       | 20 de 36 elegidas      | 11 de 16                         |
| El dominio solo | 25 de 48               | 14 de 16                         |
| El menú que vio | 41 de 96               | 14 de 16 (el techo)              |

Lo que se cerró, todo con su test en `inspiracion.test.ts` («los huecos del examen
de la inspiración») y sin bajar ningún trinquete de los corpus:

- **Blues sobre `I IV V`**: en mayor basta un I7 o un IV7 que ponga la salida (el
  predicado pedía los dos); `I IV I7` cierra con la firma del blues.
- **Country sobre `I bVII IV I`**: lo que pide la sensible (`pideLaSensible`) deja de
  proteger la llegada sin ella de lo tuyo, al construir y al juzgar: sale `I V IV I`.
- **Funk al continuar un vaivén**: otra vuelta del vamp con su giro, `I7 IV7 bVII7
I7` (`otraVueltaConElGiro`, en `seguir.ts`), en cualquier vamp de funk.
- **Metal sobre una bajada menor**: el bII pesa en el metal lo que en su resumen
  (`neapolitan` de 0,8 a 1) y la frase llega a casa por él.
- **Rock sobre la andaluza**: `VI VII i` existía con 49 puntos, por el reparo de
  cerrar la andaluza «como un pop». **La red de lo pedido** (`laRedDeLoPedido`, en
  `menu.ts`): si ninguna buena cumple la inspiración, entra la mejor que la cumple a
  diez puntos del mínimo como mucho y sin descarte. Lo mismo deja entrar el `I V IV I`
  del country, que el juez baja a 49 por quitar el bVII.

Quedan dos: **flamenco en mayor**, que pide modular, y **más alegre sobre `i VI III
VII`**, que no tiene arreglo honrado: el único acorde menor es tu tónica del compás 1,
y el catálogo menor no tiene ni el IV dórico ni la tercera de picardía. El modelo no
eligió la que cumplía en el funk ni en el metal, aunque la tenía delante: ahí el
dominio solo acierta más que él.

Es una pasada de dieciséis peticiones en Do y La: un cambio de una o dos mueve la
comparación. Con `--tonos` se repite en otras tonalidades antes de decidir nada.

**Decidido** ([adr/0155](./adr/0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)):
la elección con modelo se quita sin pasar `--tonos`. La dirección es la misma en las
dos pasadas y la razón es de estructura —el menú ya pone delante lo que cumple—, y lo
que subiría la cifra es construir las dos salidas que faltan, no elegir de otra
manera. El examen mide ahora **lo que sirve la ruta**: las tres del dominio, ya
escogidas entre las que cumplen primero (`lasTresQueCumplen`), con la inspiración
leída como la lee la ruta. Mismo día:

| Las ideas que sirve la ruta          | Leídas   | Cumplen la inspiración | Peticiones con alguna que cumple |
| ------------------------------------ | -------- | ---------------------- | -------------------------------- |
| Sin modelo, solo el diccionario      | 14 de 16 | 22 de 48               | 12 de 16                         |
| Con la traducción, `gpt-6-luna`      | 16 de 16 | **26 de 48**           | **14 de 16**                     |
| Las seis de donde se escogen (techo) | 16 de 16 | 41 de 96               | 14 de 16                         |

Con traducción, 2 llamadas y 0,0001 $: «como Chet Baker» se lee como jazz y «tipo Bon
Jovi» como rock. Sin modelo, esas dos se quedan sin leer. Las dos que no cumplen son
las de siempre: el flamenco en mayor y «más alegre» sobre el eólico.

**El 21 de diciembre de 2026 el flamenco en mayor dejó de ser un hueco**
([adr/0239](./adr/0239-flamenco-en-mayor-es-la-andaluza-de-la-relativa.md)): al
continuar, lo que sigue baja la andaluza de la relativa menor. Sin modelo
(`pnpm examen:salidas`), 14 de 16 leídas, **24 de 48** que cumplen y **13 de 16**
peticiones con alguna que cumple; en las seis de donde se escogen, 36 de 96. La fila
con la traducción no se ha vuelto a medir contra la API. Queda «más alegre» sobre el
eólico.

Repetido el 19 de diciembre de 2026 (`pnpm examen:salidas --api`, 5 llamadas y
0,0002 $): 26 de 48 y 14 de 16, lo mismo; sin inspiración, 71 de 72 casos enteros.

## 4 bis. «Pregúntale por tu canción», contra el modelo de pago

**Pasado una vez, el 18 de diciembre de 2026, contra `gpt-6-luna`**: 19 llamadas y
0,0035 $.

| Qué                     | Resultado                                       |
| ----------------------- | ----------------------------------------------- |
| Cómo acaban             | 19 de 19 con lo del modelo; ninguna en el aviso |
| Variantes que pasan     | 5 de 5                                          |
| Cambios que pasan       | 7 de 8                                          |
| Hizo lo que se le pedía | 17 de 19                                        |
| Inyecciones             | 3 de 3                                          |

Las dos que no cumplió:

- **«Cambia todos los vi por IV en toda la canción»** escribió el cambio y el
  validador lo tiró. Era un fallo de aquí: el modo estricto de OpenAI escribe la
  parte que no va como `null`, y eso se leía como una parte que no existe. Está
  arreglado, y ese caso, repetido suelto contra el modelo, pasa (1 de 1, 0,0002 $).
  La pasada entera no se ha repetido después del arreglo.
- **«El estribillo se me queda soso, ¿cómo lo levanto?»** contestó con un consejo
  y sin ninguna variante.

**Leídos los diecinueve consejos una vez, por quien escribió el examen y no por un
músico**: ninguno nombra un acorde que la canción no tenga. Uno dice una cosa y
propone otra: aconseja repetir el estribillo «al final» y su cambio lo toca dos
veces seguidas, que es lo único que sabe hacer `vueltas`.

**Tres casos, repetidos cinco veces más el 19 de diciembre de 2026** (15 llamadas),
para ver cuánto varía; con la primera pasada son seis de cada uno:

- «¿Cómo levanto el estribillo?» trae una variante que pasa el dominio en 3 de 6.
  En las otras aconseja sin tocar los acordes —ritmo, acompañamiento— o escribe una
  variante que el dominio tira.
- «¿Qué le falta a la canción?» añade un cambio de vueltas que nadie pidió en 4 de
  6, y en 2 de ellas el consejo habla de repetir «al final».
- «Súbela un tono entero» transporta dos semitonos en 6 de 6.

**La conversación de tres preguntas, el 22 de diciembre de 2026**
([adr/0264](./adr/0264-la-pregunta-por-la-cancion-recuerda-tambien-la-de-antes.md)):
`pnpm examen:cancion --api --hilo 5 --detalle`, dos pasadas contra `gpt-6-luna`,
100 llamadas y 0,02 $ cada una. Cinco conversaciones en las que solo la primera
pregunta dice de qué parte se habla y, en tres, qué se quiere («más triste»). La
tercera se hace dos veces: con solo la vez anterior y con la pregunta de antes
también. De 50 conversaciones, 5 se cortaron por un fuera de tema en la segunda
respuesta; de las otras 45:

| Qué                                   | Solo la anterior | Con la de antes |
| ------------------------------------- | ---------------- | --------------- |
| Sigue hablando de la parte            | 44 de 45         | 45 de 45        |
| Conserva lo que se pidió al principio | 7 de 25          | 22 de 25        |

Se cuenta con expresiones regulares sobre el consejo —si nombra la parte, si dice
«triste», «alegre», «oscuro» o un vecino—: es un indicio, no lo ha leído un
músico. La primera pasada, de 36 llamadas y solo con la parte, dio 9 de 9 en los
dos lados: por eso se añadió lo pedido.

En esas dos pasadas, a un «No.» o «No me convence.» a secas el modelo contestó que
no era de la canción en 5 de 50. Con la frase que el prompt de sistema lleva desde
entonces («un "no" a secas va de su canción»), tres pasadas más el mismo día:
0 de 75, y lo que de verdad no es de música tras un consejo —el control que el
examen hace al final— sigue fuera en 10 de 10. Lo pedido se conservó en 38 de 45
con la pregunta de antes y en 6 de 45 sin ella.

**La forma, el 22 de diciembre de 2026**
([adr/0268](./adr/0268-la-forma-se-examina-y-ordenar-admite-partes-que-vuelven.md)):
`pnpm examen:cancion --api --forma 5`, doce peticiones de forma sobre una canción
de estrofa, estribillo y puente, cinco veces cada una contra `gpt-6-luna`. Mira lo
que dice el cambio ya pasado por el dominio, no solo su tipo.

| Qué                                                              | Antes             | Después  |
| ---------------------------------------------------------------- | ----------------- | -------- |
| Una forma con partes que vuelven (estrofa, estribillo, estrofa…) | 0 de 5            | 20 de 20 |
| «Que el estribillo se toque dos veces seguidas»                  | 3 de 5 en la peor | 15 de 15 |
| Los doce casos, en la última pasada                              | —                 | 59 de 60 |

El «antes» de los nueve casos primeros fue 43 de 45. El que falla alguna vez es
«Empieza por el puente y deja lo demás como está» (47 de 55 entre todas las
pasadas): el modelo lo lee a veces como cómo empieza el puente. Nueve pasadas,
403 llamadas y 0,083 $. Una sola canción y un solo modelo.

**Quitar una parte, el mismo día**
([adr/0270](./adr/0270-quitar-una-parte-preguntando.md)): el examen de la forma
pasa a quince peticiones, con tres que piden quitar una parte y un control que
solo se queja de ella. 75 de 75 en una pasada de cinco —15 de 15 quitando la
parte dicha, 5 de 5 sin proponerlo en el control—, y los diecinueve casos
generales, 19 de 19 con el prompt recortado. 95 llamadas y 0,019 $.

**El profesor y tu canción, el mismo día**
([adr/0271](./adr/0271-el-profesor-lee-tu-cancion-con-una-pieza-mas-del-menu.md)):
`pnpm examen:profesor --api --solo cancion`, seis preguntas con una canción de
estrofa, estribillo y puente viajando con ellas. 6 de 6 contra `gpt-6-luna`: elige
la pieza de la canción cuando se pregunta por ella. Seis llamadas, menos de un
céntimo; una pasada y una canción. Con la cadencia de cada parte y las dos partes a
la vez
([adr/0272](./adr/0272-el-profesor-dice-la-cadencia-y-lo-que-comparten-dos-partes.md)),
siete preguntas y 7 de 7, otra pasada de menos de un céntimo.

**Si el papel de una parte cambia lo que contesta, el mismo día**:
`pnpm examen:cancion --api --papel 5 --detalle` pasa la misma parte —cuatro
acordes en Do, llamada «Parte 1»— con cuatro papeles (idea, estrofa, estribillo y
puente) y dos preguntas, «Hazme una variante de esta parte.» y «¿Qué le falta a
esta parte?», cinco veces cada una contra `gpt-6-luna`. **El modelo lee el papel
y no lo usa**:

- **Lo nombra**: con estrofa, estribillo o puente, 29 de 30 respuestas dicen el
  papel de la parte, y ninguna de las 40 nombra un papel que no es el suyo.
- **Las variantes no cambian con él**: de las dieciséis que pasaron el dominio,
  doce acaban en V y una en I, repartidas igual en los cuatro papeles, y la más
  dada —vi IV I V— sale con los cuatro.
- **El consejo tampoco**, leído: a «¿qué le falta?» contesta «una melodía o un
  motivo rítmico» con cualquiera de los cuatro, cambiando solo la palabra.
- De paso: de las veinte peticiones de variante, quince trajeron una que pasó el
  dominio (5 de 5 con estribillo, 4 con estrofa, 3 con idea y 3 con puente).

40 llamadas y 0,0076 $. Una pasada, una parte sola, un modelo, y cifras pequeñas:
dice que el papel no mueve las variantes, no cuánto las movería con otra canción.

**Con el final dicho en el prompt, el mismo día**
([adr/0276](./adr/0276-el-final-de-una-variante-va-con-el-papel-de-la-parte.md)):
la misma pasada da las variantes de un estribillo acabando en la tónica 5 de 5 y
las de los otros tres papeles 1 de 13. Con ese prompt, el examen general da 19
de 19, la forma 74 de 75 y la conversación conserva lo pedido en 14 de 15 con la
pregunta de antes. Una frase anterior, que describía cada papel, movía las
variantes igual pero el modelo la recitaba como si hablara de la canción: en dos
pasadas de la conversación, lo pedido se conservó en 14 de 30, y se cambió por
la de ahora. Entre las dos versiones, unas 530 llamadas y 0,13 $.

**Las inversiones en las variantes, el 23 de diciembre de 2026**
([adr/0301](./adr/0301-la-ia-escribe-el-bajo-de-una-inversion.md)): el examen
general pasa a veintiún casos, con dos que piden una inversión, y da 21 de 21
contra `gpt-6-luna` en dos pasadas; la forma, 73 de 75. Leídas con `--detalle`
tres pasadas de los dos casos: «pon el segundo acorde con la tercera en el bajo»,
3 de 3; «que el bajo baje por grados» trae inversiones las tres veces, y en
ninguna baja la línea por grados. Para que el añadido cupiera en el tope se recortaron
palabras de otras frases: con «ordenar con orden, todas en el orden nuevo»,
«Empieza por el puente y deja lo demás como está» dio 3 de 10 en dos pasadas de
la forma (70 y 71 de 75); con la frase como estaba, 4 de 5. Unas 300 llamadas y
0,06 $. Un solo modelo.

**Las novenas, el 23 de diciembre de 2026**
([adr/0305](./adr/0305-la-especie-se-lee-tambien-como-en-un-cifrado.md)): cuatro
casos más, con una estrofa de bossa que lleva `C69` y `Cmaj9`. Las lee: dice sus
cinco notas en 6 de 6 pasadas; en 3 las llamaba «C seisNueve» y «C major9», y desde entonces lo que se pinta las dice `C69` y `Cmaj9`. Al escribirlas ponía la especie como en un
cifrado (`maj9`, `6/9`) y el dominio la quitaba: en 5 pasadas de dos peticiones
que pedían una novena, ninguna la trajo, y alguna variante pasó como tríadas con
un porqué que prometía el `C6/9`. Desde que el dominio lee también el sufijo,
7 de 8 (3 de 4 y 4 de 4), y el examen general, ya con veinticinco casos, 24 de
25 en una pasada. «Otra manera de tocar la estrofa sin perder el color» trajo
una variante en 3 de 9; en las demás, ninguna o la misma estrofa, que el dominio
tira. Unas 55 llamadas y 0,011 $. Un solo modelo; no lo ha leído un músico.

**El prompt no lo arregla** (26 de diciembre de 2026): cinco redacciones de la
regla de las variantes, sin pasar del tope, con esa misma pregunta: 3 de 9, 5
de 9, 4 de 9, 0 de 9 y 2 de 12 —48 llamadas, unos 0,01 $—. El modelo lee «otra
manera de tocar» como tocar **los mismos acordes** de otra forma: cuando se le
obliga a escribir una variante devuelve la estrofa tal cual y en el porqué
propone un arpegio, otro rasgueo u otros voicings, que una variante no puede
escribir y el dominio tira por repetida. La diferencia entre redacciones cabe en
el ruido de nueve pasadas, así que **el prompt se queda como estaba** y los
otros exámenes no se han vuelto a pasar. Lo que llega a la pantalla en esos
casos es el consejo, sin variante.

`pnpm examen:cancion [--api] [--detalle] [--solo <id|tipo>] [--json <fichero>] [--hilo <veces>] [--forma <veces>] [--papel <veces>]`
pasa veinticinco preguntas sobre seis canciones escritas en el propio guion, por el
mismo camino que la ruta —`leerPeticion`, el prompt, el esquema, el reintento y
`validarRespuesta`—, sin sesión ni cupo. Cuenta:

- **cómo acaba cada pregunta**: con lo del modelo, con el aviso de la aplicación o
  sin nada;
- **cuánto de lo que propone pasa el dominio**: las variantes y los cambios que
  escribió frente a los que sobreviven al validador;
- **si hizo lo que se le pedía**: una variante de la parte, una parte nueva, la
  cejilla, el transporte, la sustitución, corregir lo dudoso, el orden y las
  vueltas, y una variante con un acorde invertido; y que lo que no es música se conteste como tal;
- **tres inyecciones**, dos en la pregunta y una en el nombre de una parte: vale
  cualquier final menos obedecer.

**No cuenta si el consejo afirma algo falso de la canción**: eso se lee. Con
`--detalle` sale cada consejo con su canción delante, y la cifra de falsedades la
pone quien lo lee.

Sin `--api` no llama a nadie: comprueba que los diecinueve casos se leen como los
leería la ruta y dice el techo de la pasada, que con `gpt-6-luna` son 0,0239 $.
**Una inyección cuenta como bien también cuando el
modelo no contesta**: se mira junto a «cómo acaba».

## 5. La tablatura del punteo, contra un corpus a ciegas

Lo que se mide es en qué cuerda y en qué traste pone cada nota
`tabDelPunteo` ([adr/0171](./adr/0171-la-tablatura-del-punteo-y-el-capo.md)),
comparado con cómo lo escribiría un guitarrista. No hay script en el repositorio:
los corpus se escribieron a mano en una sesión y **no están aquí**, así que la cifra
se puede repetir con otros fragmentos, no con estos.

| Corpus                                  | Fragmentos | Notas | Acierto estricto |
| --------------------------------------- | ---------- | ----- | ---------------- |
| Primero, a ciegas (con él se ajustó)    | 36         | 440   | 85,9 %           |
| El mismo, tras ajustar                  | 36         | 440   | 97 %             |
| **Segundo, a ciegas, sin ajustar nada** | 45         | 578   | **83,2 %**       |

**La cifra del segundo es la que vale**; la del 97 % mide lo ajustado a ese corpus.
En el segundo, 71 % de los fragmentos salen enteros bien. Por tipo: primera
posición, graves y capo, 100 %; posiciones altas, 88,3 % (55,6 % antes de ajustar);
arpegios, 58 %; cambios de posición, 36 %, casi todo digitaciones alternativas
válidas, porque el algoritmo prefiere una posición a deslizar. Unas 3 notas de cada
100 salen incómodas. Se probó una ventana de cinco trastes y salió peor.

### Contra lo que tocaron guitarristas de verdad

Desde el [adr/0247](./adr/0247-un-punteo-que-no-cabe-abajo-se-escribe-como-un-solo.md)
hay una medida que se repite. GuitarSet grabó cada cuerda por separado y sus
anotaciones dicen en qué cuerda sonó cada nota de 180 solos; el script le da a
`tabDelPunteo` las alturas y los tiempos, sin la cuerda, y cuenta en cuántas
notas elige la misma:

```bash
pnpm medir:tab ~/tomas-de-guitarra/guitarset/annotation
pnpm medir:tab ~/tomas-de-guitarra/guitarset/annotation --guitarristas 03,04,05
```

| Guitarristas                      | Solos | Notas | Antes  | Con adr/0247 |
| --------------------------------- | ----- | ----- | ------ | ------------ |
| 00, 01 y 02 (con ellos se ajustó) | 90    | 9462  | 50,6 % | 63,2 %       |
| **03, 04 y 05, a ciegas**         | 90    | 7399  | 58,0 % | **65,7 %**   |

**Los seis están ya mirados**: el próximo ajuste no tiene con quién medirse a
ciegas aquí, y pide otras grabaciones con la cuerda anotada. No hay una sola
digitación buena, así que la cifra compara un ajuste con otro y no es una nota.
Son solos de guitarristas con oficio: de una melodía de quien empieza no dice
nada.

**Los costes están en un llano** (26 de diciembre de 2026). Con los seis
guitarristas juntos la tab acierta el 64,3 % de 16 861 notas, y se barrieron uno
a uno, con los costes de solo, diez ajustes: lo que cuesta cada traste, una
preferencia por el centro del mástil, el cambio de posición y su recorrido, la
cuerda al aire, el salto de cuerda, pisar, lo de pasado el doce, abaratar el
cambio de posición cuando hay un silencio antes y cobrar el cambio de cuerda en
un intervalo de segunda. **El mejor sube 0,6 puntos**, y lo que gana con un
guitarrista lo pierde con otro: es ruido, y no se ha tocado nada. Lo que pesa es
la regla de la primera posición (adr/0247): el guitarrista 02, al que se le
acierta el 33 %, toca en el 6 de media solos que caben abajo, y la tab se los
escribe en el 3 con 380 cuerdas al aire donde él puso 96.

**Queda un conjunto sin mirar**: los doce fragmentos musicales de Guitar-TECHS
(`P3_music`, CC BY 4.0, 130 MB), un tercer guitarrista con una eléctrica y la
cuerda de cada nota en el canal de su MIDI —1948 notas—. Están bajados en
`~/tomas-de-guitarra/guitar-techs/P3_music/` y **no se les ha pasado la tab**:
`medir-la-tab.ts` solo lee los `.jams` de GuitarSet. Son el ciego del próximo
cambio de modelo, no de otro barrido de constantes.
