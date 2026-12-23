# Detección de tono

## Qué problema hay que resolver

Convertir el flujo del micro en «ahora suena un Sol, 7 cents alto», varias
veces por segundo, sin librerías de DSP y sin que se note el coste en el hilo
principal.

## El método: autocorrelación

De las tres familias posibles —cruces por cero, FFT y autocorrelación— se usa
la tercera.

- **Cruces por cero** es barata y falla con cualquier armónico fuerte. Una
  cuerda de guitarra tiene muchos.
- **FFT** da una resolución en frecuencia que depende del tamaño de la ventana.
  Con 2048 muestras a 48 kHz cada casilla mide 23,4 Hz: en la zona grave de la
  guitarra eso es medio tono de error. Habría que interpolar de todas formas.
- **Autocorrelación** compara la señal consigo misma desplazada. El
  desplazamiento donde mejor coincide es el periodo, y la frecuencia es su
  inversa. Trabaja en el dominio del tiempo, donde la resolución la marca la
  frecuencia de muestreo, no el tamaño de la ventana.

El razonamiento completo está en
[adr/0002](./adr/0002-deteccion-de-tono-propia.md).

## Los parámetros

| Parámetro                  | Valor         | Por qué                                                                                                                                                                                                      |
| -------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ventana                    | 2048 muestras | A 48 kHz son 42,7 ms: caben dos periodos completos del Mi grave (82,4 Hz, periodo 12,1 ms) con margen. Menos ventana no permitiría detectar la sexta cuerda; más añadiría retardo perceptible.               |
| Rango                      | 70 – 1400 Hz  | Por debajo de 70 Hz no hay guitarra: el Mi2 está en 82,4 Hz y 70 deja margen para una afinación baja. Por encima de 1400 Hz ya solo hay armónicos y ruido; el traste 15 de la primera cuerda está en 987 Hz. |
| Umbral de RMS al enganchar | 0,006         | Nivel mínimo para empezar a detectar una nota nueva. Alto a propósito: evita que el afinador arranque con el ruido de fondo del ampli.                                                                       |
| Umbral de RMS al seguir    | 0,0015        | Nivel mínimo para seguir una nota ya enganchada. Cuatro veces más bajo, porque una cuerda pulsada decae desde el primer instante.                                                                            |
| Confianza al enganchar     | 0,9           | El pico de autocorrelación normalizado. Por debajo, la lectura se descarta: preferible no decir nada a decir una nota inventada.                                                                             |
| Confianza al seguir        | 0,75          | Al decaer, la nota se ensucia respecto al ruido de fondo y el pico baja. Exigirle lo mismo que al principio cortaría la detección con la nota todavía sonando.                                               |
| Margen de silencio         | 600 ms        | Lo que se espera sin señal antes de dar la nota por terminada.                                                                                                                                               |
| Cadencia                   | cada 50 ms    | Veinte lecturas por segundo. Bastante para que el afinador se sienta continuo, poco para no saturar el hilo.                                                                                                 |

### Por qué hay dos umbrales y no uno

Una cuerda pulsada empieza fuerte y cae. Con un solo umbral pasa lo que se ve
en cuanto lo pruebas con una guitarra de verdad: la nota se detecta medio
segundo y desaparece, aunque siga oyéndose perfectamente.

La solución es la de cualquier compuerta de ruido: **cuesta más entrar que
quedarse**. Enganchar una nota nueva exige nivel y confianza altos, para no
disparar con el ruido; una vez enganchada, se sigue con umbrales bastante más
bajos hasta que la nota muere de verdad. Cuando muere, el siguiente ataque
vuelve a tener que superar el umbral alto.

Eso vive en el motor, no en la detección: `detectPitch` recibe los umbrales
como parámetro y el motor decide cuáles pasarle según tenga o no una nota
enganchada.

## Interpolación parabólica

El pico de la autocorrelación cae entre dos muestras. Sin más, el error de
frecuencia sería de una muestra completa de periodo, que en la zona aguda es
mucho: a 1000 Hz con 48 kHz de muestreo, el periodo son 48 muestras, y
equivocarse en una es un error de más de 30 cents.

La solución es ajustar una parábola por los tres puntos alrededor del máximo
—el pico y sus dos vecinos— y quedarse con el vértice, que cae entre muestras.
El error baja a menos de un cent en todo el rango útil.

## Captura: las tres opciones que se desactivan

`getUserMedia` se pide con:

```
audio: {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
}
```

Las tres están pensadas para videollamadas y las tres estropean el análisis:

- **`echoCancellation`** aplica un filtro adaptativo que asume que la voz y el
  altavoz están correlacionados. Con una guitarra sostenida, el cancelador la
  interpreta como eco y la atenúa: la nota se desvanece mientras suena.
- **`noiseSuppression`** recorta las bandas que considera ruido. Un tono
  sostenido y estable es justo lo que sus modelos marcan como ruido de fondo,
  así que ataca a la fundamental.
- **`autoGainControl`** cambia el nivel continuamente. Como se decide si hay
  señal con un umbral de RMS, un control de ganancia automático hace que ese
  umbral no signifique nada: el ruido de fondo acaba subiendo hasta cruzarlo.

Con un canal elegido («Canal 1» o «Canal 2», en la lista del micro) se pide además
`channelCount: { ideal: 2 }` y solo ese canal llega a la cadena; con «Mezcla», que es
lo de siempre, no se pide nada más y el analizador mezcla lo que llegue
([adr/0187](./adr/0187-el-canal-de-la-tarjeta-y-su-nivel.md)). El contexto se abre
con `latencyHint: 'interactive'`.

**El análisis no va a los altavoces, y oírse va aparte.** «Oírme», en la lista del
micro, cuelga un `GainNode` propio del puente del canal hasta `destination`: antes
de los dos pasos bajos —se oye la guitarra entera y no recortada a 3 kHz—, en mono
y a ganancia cero mientras está apagado
([adr/0189](./adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
La cadena y los motores no cambian: el puente reparte la misma señal a las dos
ramas, y lo prueba `web-audio-input.test.ts`. En la ventana de escritorio no se
ofrece.

Y con `deviceId: { exact }` cuando hay un micrófono elegido
(`state/microfono.ts`). Exacto y no preferido a propósito: con `ideal`, un
aparato que no está se sustituye en silencio por otro, y la aplicación no podría
decir que está escuchando por uno que no es el que elegiste. Si falla, se pide el
del sistema y se dice (`docs/RECORDING.md`, «Qué micrófono se usa»).

### En la ventana de escritorio, el sonido lo captura el programa

Dentro de la envoltura de Tauri (`escritorio/`, [adr/0157](./adr/0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md))
no hay `getUserMedia`: el programa abre la entrada con `cpal` sobre WASAPI, la
mezcla a mono y manda paquetes de 10 ms a la página por un canal de Tauri. La
página (`audio/native-audio-input.ts`) los mete en un `AudioWorkletNode` y de
ahí a **la misma cadena** que la web (`audio/cadena-de-analisis.ts`): los dos
pasos bajos y los dos analizadores. Los motores no saben de dónde viene el
sonido, y las medidas del adr/0152 siguen valiendo. Las tres opciones de arriba
no existen allí: WASAPI en modo compartido no cancela ecos ni ajusta ganancias
por su cuenta.

- **El `AudioContext` va a la frecuencia del aparato**, y el programa la **mide
  al abrir**: si lo que llega se aparta más de un 2 % de lo que el aparato dice,
  manda lo medido. Una M-Track Solo dice 44 100 Hz y entrega 48 000; leída a lo
  dicho, cada nota sonaría un semitono y medio alta.
- **La deriva entre relojes la aguanta la cola del worklet**: 50 ms de objetivo, y
  fuera de la franja tira o repite una muestra cada ocho bloques, 1,7 cents
  mientras corrige.
- **La latencia se sabe**: la de captura que da `cpal` (13 ms con el micro de
  mesa, 5,6 con la M-Track) más lo que espera en la cola. Es la que descuenta la
  toma con claqueta.
- La entrada se elige en el mismo mando de la barra, con la lista del programa.

## Dónde vive el cálculo

**En el hilo del audio, en un `AudioWorklet`**
([adr/0186](./adr/0186-el-tono-se-calcula-en-el-worklet.md)). El procesador
(`audio/procesador-de-tono.ts`) cuelga del segundo paso bajo de la cadena —oye lo
mismo que el analizador— y junta las muestras en un anillo de 2048. Cada 2400
muestras a 48 kHz (2205 a 44,1) copia las últimas 2048 en orden y las pasa por el
detector: el mismo bloque que da `getFloatTimeDomainData`. Al hilo principal manda
un mensaje por análisis, veinte por segundo, con la nota, la claridad, los dos
niveles, el pico del medidor y el reloj, siempre en el mismo `Float64Array`. En
`process()` no se crea ningún objeto.

**El código del worklet es el mismo que el del hilo principal.** Las tres funciones
que deciden —el detector (`crearDetectorDeTono`), el seguidor con los umbrales y la
histéresis (`seguidor-de-tono.ts`) y el anillo— van al worklet como texto, con
`toString()`, en un `blob:` que la CSP admite. Por eso **no pueden nombrar nada de
fuera de ellas**, y por eso dicen lo mismo que el motor de antes número a número:
lo comprueba `tono-en-el-worklet.equivalencia.test.ts` con seis señales y, fuera de
la suite, las 180 tomas de punteo de GuitarSet (109 596 análisis, ninguno
distinto).

**Sin `AudioWorklet`, el respaldo es el motor de siempre**: un `setInterval` en
`AutocorrelationPitchEngine` que lee el analizador y decide con el mismo seguidor.
La consola lo dice con `audio-worklet:`.

El coste es menor de lo que parece. No son 2048 × 2048 comparaciones: la búsqueda
está acotada al rango de la guitarra, así que los desplazamientos van de 34 a 686
muestras a 48 kHz, unos **1,2 millones de multiplicaciones por análisis**. La
energía acumulada del bloque se calcula una sola vez y sirve para normalizar todos
los desplazamientos.

| Medido el 24-11-2026 (adr/0186)                       | Con worklet | Sin worklet |
| ----------------------------------------------------- | ----------- | ----------- |
| JavaScript en el hilo principal, `/afinar` escuchando | 14,9 ms/s   | 30,7 ms/s   |
| Todo el hilo principal                                | 75,7 ms/s   | 87,6 ms/s   |
| Un análisis en el hilo del audio                      | 1,19 ms     | —           |

Chromium sin ventana en un equipo de sobremesa, tres medidas de 20 s de cada. **Un
análisis cae entero en un bloque de 128**, y a 44,1 kHz ese bloque tiene 2,9 ms:
en este equipo sobra, y en un móvil lento está sin medir
([PARA-PUBLICAR.md](./PARA-PUBLICAR.md)).

Los acordes no se han movido: el analizador de 8192 calcula la FFT en el hilo del
navegador y el croma la lee diez veces por segundo en el principal, que cuesta
treinta veces menos que el tono ([adr/0003](./adr/0003-analisis-en-el-hilo-principal.md)).

## Dos pasadas: mientras suena y al parar

Hasta la fase de las salidas solo había una: el motor decidía mientras sonaba, y
lo que quedaba guardado era su lectura. Ahora hay dos, y hacen cosas distintas.

**En vivo** manda `chord-engine.ts` y no ha cambiado: diez análisis por segundo,
media móvil y cuatro confirmaciones. Es lo que se ve mientras tocas, y arrastra
tres límites que no son parámetros mal puestos sino consecuencias de decidir en
el momento: la ventana tiene que ser corta o el retardo se nota, solo puede mirar
hacia atrás, y decide acorde a acorde.

**Al parar de grabar** se lee el trozo entero —también la toma de «Tocar», que se
relee de lo grabado y se escribe con eso
([adr/0234](./adr/0234-la-toma-se-relee-al-parar.md))—, y desde el 20 de diciembre de 2026
lo lee **un modelo entrenado aquí** (`audio/modelo-de-acordes.ts`,
[adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)):
una red pequeña que mira el espectro plegado a sesenta semitonos —sin fundir
octavas, que es lo que el croma pierde— de cada ventana y de ocho a cada lado, y
dice fundamental y especie o «nada». La secuencia se elige entera, cobrando cada
cambio. Los pesos (`public/modelo-de-acordes.bin`, 669 KB) bajan del propio sitio
la primera vez que se lee una grabación; **el audio no sube**. A ciegas, con una
acústica, escribe bien el acorde exacto el 63 % del tiempo y la tríada el 70 %
([MEDIR.md](./MEDIR.md)).

**Si los pesos no llegan**, o la toma acota las especies —power chords, una mezcla
con voz—, entra el respaldo, `audio/offline-chords.ts`, que es lo que había:
plantillas sobre el croma, con el trozo entero delante:

|                 | En vivo                   | Al parar                           |
| --------------- | ------------------------- | ---------------------------------- |
| Ventana         | 8192 · 5,9 Hz por casilla | 16384 · **2,9 Hz por casilla**     |
| Contexto        | Solo lo anterior          | Lo anterior y lo posterior         |
| Umbral de ruido | Fijo, escrito aquí        | **Medido en la propia grabación**  |
| Decisión        | Acorde a acorde           | **La secuencia entera de una vez** |
| Especies        | Trece                     | Nueve: sin la sexta ni los sus     |
| Techo           | 1000 Hz                   | 1000 Hz (miraba hasta 2200)        |

Lo de la ventana es el punto entero: el Mi y el Fa graves están a 4,9 Hz, así que
con 5,9 Hz por casilla en vivo caen casi en la misma y ahí abajo es donde una guitarra pasa
media canción.

Lo de la secuencia es **un Viterbi sobre todas las plantillas**
(`elegirLaSecuencia`): cada ventana lleva lo que se parece a cada acorde —y a
«ninguno», que vale el parecido mínimo—, cambiar de acorde cuesta 0,3 y quedarse
nada. Un acorde que pierde una ventana por una centésima sigue sumando casi lo
mismo, así que lo que decide es quién explica mejor el tramo entero. Con la
tonalidad, el grafo que ya estaba escrito, `nextDegrees` —de cada grado, adónde se
suele ir y cuánto—, abarata los cambios que conoce; medido, no mueve nada. Antes
cada ventana votaba solo por su mejor candidato, y un `Am` largo se partía en cuanto
una ventana se parecía un pelo más a `C6`
([adr/0156](./adr/0156-el-diferido-elige-entre-todos-los-acordes.md)).

**El diferido no busca la sexta ni los suspendidos** (`ESPECIES_DEL_DIFERIDO`):
`C6` son las mismas notas que `Am7`, y un suspendido ganaba las ventanas en que la
tercera se apaga antes. Un `Csus4` tocado sale `C` o `C5`; el en vivo sí los busca.

Y al final, **dos acordes seguidos con la misma fundamental y las notas de uno
dentro del otro se pegan** —`C#` y `C#5`, `C` y `Cmaj7`— y queda la cifra que más
ha durado (`pegarSubconjuntos`). Con guitarras de verdad, un acorde largo se leía a
ratos sin la tercera o con una nota de paso, y salía partido en cuatro. En vivo no
se hace: hasta que un acorde acaba no se sabe cuánto ha durado
([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).

El espectro lo calcula una FFT propia (`audio/fft.ts`): en vivo lo da el
navegador, pero un `AnalyserNode` mira lo que entra ahora, no un trozo de memoria
de hace dos minutos.

**Va en un worker**, y esa es la diferencia con [adr/0003](./adr/0003-analisis-en-el-hilo-principal.md):
analizar dos minutos son 1,1 s en un sobremesa y hasta diez en un móvil. El
razonamiento entero, con lo que se descartó, está en
[adr/0017](./adr/0017-escuchar-la-grabacion-entera.md).

**Solo se rehace en el hilo principal si el worker no llega a arrancar**: sin
`Worker`, o si su script no carga. Si arrancó y falla, o no contesta en su plazo
—treinta segundos más uno por segundo de sonido—, se dice «No he podido leer los
acordes» y no se repite: rehecho en el hilo fallaría igual, o congelaría otro
tanto un equipo que ya iba lento
([adr/0200](./adr/0200-el-analisis-que-falla-en-el-worker-no-se-repite.md)).

**El audio no sale del equipo.** Las muestras se quedan en memoria, se analizan
ahí y lo que sale son símbolos.

El mismo diferido lee lo que se graba o se sube para pedir ideas
([adr/0154](./adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)), y por eso
lo leído **se revisa antes de pedir**: con guitarras reales acierta entre un 60 y
un 69 % por tiempo, y eso con una guitarra sola. Una canción con voz y batería se
lee peor, y la pantalla lo dice; quien sube el audio dice si es una canción
entera, y entonces se lee con el ajuste para mezclas —64 % de tríada medido con
voz y piano, sin cifra con banda—
([adr/0214](./adr/0214-quien-sube-un-audio-dice-si-es-una-cancion-entera.md)). Si el audio está en otra tonalidad que la
canción, `tonalidadDeLoOido` lo nota por lo que no cabe y lo propone.

## La toma: el clic suena, y se transcribe todo

En «Tocando» se cuentan dos compases y **el clic sigue sonando toda la toma**,
con el tempo y el compás de la pantalla y el volumen que se elija (quitarlo no
para el pulso: el metrónomo sigue contando en silencio). El compás uno cae un
pulso después del último clic de la cuenta, medido desde **cuándo suena** ese
clic —el reloj del audio más lo que tarda el altavoz— y no desde el aviso del
temporizador (`audio/metronome.ts`, `state/cuenta-atras.ts`).

**El micro oye el clic, y eso se resuelve por su timbre, no por su tiempo.** La
onda cuadrada de 1000/1600 Hz que había tiene periodo dentro del rango del motor
de tono: metía un Si 5 en cada silencio y partía las notas largas en el pulso.
El golpe es ahora **ruido filtrado por encima de 4,5 kHz**: no se repite, así que
la autocorrelación no le encuentra periodo, y vive donde no mira ningún motor.
Detrás hay dos redes más: la entrada analiza a través de dos pasos bajos a 3 kHz
(`web-audio-input.ts`), y un ataque de la misma nota solo cuenta si el nivel
vuelve a la mitad de su golpe inicial —un clic o un hueco del sonido no llegan—.

**El punteo se transcribe de cada análisis** (`transcribirPunteo`, en
`core/music/melody.ts`), no del historial de la sesión, que guarda veinticuatro
entradas y apunta la misma nota cada cuarto de segundo. «Traer punteo», en la
hoja, no tiene la toma delante pero guarda también cada análisis mientras apunta
(`state/oir-lo-apuntado.ts`), contado desde que se pulsa; solo si el motor no los
da lee las notas que guardó la sesión (`capturedNotes`), con esa misma regla del
cuarto de segundo. Con cada análisis hay
ataques —la misma altura que vuelve a sonar fuerte es otra nota—, finales —una
nota acaba cuando deja de oírse, y si se apagó sola, se dejó sonar hasta la
siguiente—, silencios, y fuera las fantasmas: un análisis suelto con otra altura
entre dos iguales se corrige a la de sus vecinas, y una nota de un análisis no
cuenta. Cada instante se descuenta lo que tarda el motor en reconocer una nota
(40 ms) y se cuadra en la semicorchea, prefiriendo el sitio fuerte en los
empates.

**La rítmica se cuadra en la rejilla de la toma** (`captureProgression` con
`startedAt`): cada cambio cae en su pulso, descontado lo que tarda el motor de
acordes en decirlo (520 ms, medido), y el último acaba cuando dejó de sonar. Una
cuatríada oída se escribe como su tríada, porque con una guitarra el croma ve a
menudo cuatro notas (el quinto armónico de la quinta es la séptima mayor), y los
dos análisis de acordes miran hasta 1000 Hz y no hasta 2200: por encima no hay
fundamentales de guitarra, solo armónicos.

**El acorde que ya suena al llegar el compás uno es el primero.** El croma solo
avisa cuando el acorde cambia, así que el que se rasgueó durante la cuenta no
volvía a decirse y no se escribía: con C G Am F empezado dos pulsos antes de
«¡Ahora!», la toma escribía «G Am F». Ahora, al empezar a apuntar, si hay un
acorde oído **y el nivel de entrada está por encima del suelo** (0,006, el mismo
con el que el motor de tono deja de buscar nota), entra en el compás uno —con su
instante desplazado lo que tarda el motor en decirlo, para que la rejilla lo
ponga en el pulso cero y nunca antes—. El nivel es la prueba de que suena: el
croma compara formas y no tamaños, y en silencio sostiene el último acorde. Si el
croma vuelve a decir el mismo, no se repite; si dice otro antes del compás uno, el
que sonaba sobra (`startCapture` con `conElQueSuena`, `state/session-store.ts`).
Medido en Chromium con el WAV, tres pasadas en cada una de las dos pantallas que
había entonces: de 0 a 6 tomas con el Do, y las que empezaban en «¡Ahora!» siguen en C G Am F
sin un Do de más.

**No hay tope de compases.** Una toma larga se reparte en varias partes seguidas
—64 notas o 32 bloques cada una, cortando en una barra donde la parte de antes
acaba justo, para que al tocarlas seguidas cada nota caiga donde se tocó—, y a
los diez minutos se
para sola escribiendo lo tocado.

### Lo medido

Con una guitarra sintética de Karplus-Strong (`audio/guitarra-sintetica.ts`, con
la cuerda de `audio/cuerda-pulsada.ts`, y el mismo algoritmo en Python para los WAV) a 90 pulsos, en Chromium con el sonido
metido como micrófono, el clic de la aplicación colándose en él a 0,6 de su
nivel, y comparando lo escrito en la partitura con lo tocado:

| Toma                               | Antes                      | Después                        |
| ---------------------------------- | -------------------------- | ------------------------------ |
| Punteo de 20 notas, altura         | 3/20                       | 20/20                          |
| Punteo, ataque en su casilla       | 3/20                       | 20/20                          |
| Punteo, duración                   | 2/20                       | 20/20                          |
| Punteo, notas fantasma             | 0 (solo apuntaba 4)        | 0                              |
| Punteo con la onda cuadrada sumada | 3/20, 2/20, 2/20 y 1 falsa | 20/20, 20/20, 18/20 y 3 falsas |
| Rítmica C–Am–F/G–C, acordes leídos | 0/5                        | 5/5 (4/5 antes del ADR 0107)   |
| Rítmica, cambios en su pulso       | 0/5                        | 5/5                            |
| Rítmica, largos                    | 0/5                        | 5/5                            |

El «antes» apuntaba cuatro o cinco notas porque el historial se quedaba con las
últimas veinticuatro entradas, y en la rítmica todo acorde salía como cuatríada
y se descartaba. Las cifras del «después» las fija `audio/toma-sintetica.test.ts`
con la misma señal. Con la máquina muy cargada (carga 15 a 20) algunas tomas en
Chromium salieron peor; las sondas mostraron que el sonido de prueba llegaba
desplazado al análisis, que es cosa del micrófono fingido y no se ha visto con
uno de verdad —pero no se ha medido con uno de verdad—.

**Lo que no aguanta:** la toma cuadra en semicorcheas, así que un tresillo tocado cae en
la semicorchea más cercana —se escribe a mano, [adr/0291](./adr/0291-el-tresillo-de-corcheas-se-escribe.md)—; y el modelo no guarda una nota más larga que la
redonda, así que una de más de cuatro pulsos sale partida en dos iguales. **La latencia de la entrada se descuenta**: el compás uno
se corre lo que tarda el sonido en llegar al análisis
(`state/use-tocar-y-apuntar.ts`, `audio/latencia-conocida.ts`). La de escritorio la
sabe por `cpal` y su cola (adr/0157); la del navegador dice la que da Chromium, la
de la pista más `baseLatency` —21,6 ms con el micro falso—, sin contrastar con una
guitarra (adr/0187). `outputLatency` no se suma: el metrónomo ya la cuenta al decir
cuándo suena cada clic.

## Los avisos de la lección callan con el micro abierto

La lección suena al acertar (una tercera mayor), al acabar (V–I) y al cerrar la
unidad (I–IV–V–I), con la misma cuerda pulsada (`audio/avisos-sonoros.ts`,
[adr/0159](adr/0159-los-avisos-de-la-leccion-son-musica-y-callan-con-el-micro.md)).
Son notas afinadas, y **por el altavoz entran en el micro y se leen como notas**:
en un paso de tocar, el acierto de la pregunta anterior escribiría un Do y un Mi
que nadie ha tocado. A diferencia del clic, no hay forma de distinguirlos de la
guitarra, así que no se filtran: **no suenan mientras haya una entrada abierta**
(`entradaActiva()` de `state/use-listening.ts`, la fuente única del micro,
adr/0079). Se mira al pedirlo y otra vez justo antes de programarlo.

## Limitaciones que hay que asumir

**Es monofónico.** La autocorrelación devuelve _un_ periodo. Si suenan dos
cuerdas a la vez, el resultado no es «las dos notas»: es una lectura inestable
que salta entre ellas o se va a un periodo intermedio sin sentido musical. Para
afinar y para practicar escalas es suficiente; para detectar un acorde rasgueado
no sirve. Por eso el modo componer no le pregunta a este motor qué acorde suena:
lo saca de otro análisis distinto, el de «[Reconocer acordes](#reconocer-acordes)»
más abajo.

Y **el afinador lo dice cuando pasa**: con señal entrando y ninguna lectura, en
vez de «esperando a que suene algo» —que se contradecía con el medidor de nivel
lleno dos líneas más abajo— dice que te oye y no engancha, y que pruebes una
cuerda sola. Es la misma regla de decir cuándo se duda que sigue el
reconocimiento de acordes.

**El afinador avisa de la señal sucia, pero no al primer vistazo.** Una nota limpia
también baja su claridad un instante en el ataque y en la cola, así que el aviso solo
sale si la claridad se queda por debajo de 0,93 durante 600 ms seguidos
(`features/tuner/Tuner.tsx`, `SUCIA_SEGUIDA_MS`), y se retira cuando vuelve a pasar
de 0,95: con un solo umbral, una nota que ronda el 0,95 lo abría y cerraba a cada
lectura. Si el micro ni siquiera se abre, la frase la da `core/error-del-micro.ts`.

**La distorsión la confunde.** Un previo saturado genera armónicos que pueden
superar en energía a la fundamental. Cuando el segundo armónico domina, la
autocorrelación encuentra un pico igual de bueno en la mitad del periodo y
devuelve la octava de arriba. Y con la caída de octava del subarmónico ocurre
lo contrario. **La app pide señal limpia**, y eso hay que decirlo en la
interfaz, no esconderlo: con Guitar Rig, el canal limpio antes de los pedales.

**Necesita nota sostenida.** El ataque de una púa tarda unos 30 ms en
estabilizarse. La primera lectura tras pulsar suele ser mala; por eso hay
umbral de confianza y por eso el ejercicio del modo aprender valida cuando la
nota lleva sonando limpia un rato, no en el primer análisis.

**La frecuencia de muestreo la decide el navegador.** No se asume 44 100 ni
48 000: se lee del contexto una vez arrancado y todos los cálculos parten de
ahí. En el escritorio la decide el aparato, medida al abrir (arriba).

**Por encima del rango detecta un subarmónico, no silencio.** Una señal a
2000 Hz también es periódica a 1000 Hz, y ese pico sí cae dentro del rango
buscado. No afecta a la guitarra —el traste 24 de la primera cuerda está en
1319 Hz— pero conviene saberlo, y hay un test que lo fija para que no se
confunda con un fallo.

**El hueco entre dos púas no apaga la nota.** El motor espera 600 ms sin señal
antes de avisar de que ya no suena nada. Sin esa espera, la pantalla parpadearía
en cada silencio de la mano derecha.

## Reconocer acordes

La autocorrelación no puede: busca **un** periodo, y un acorde tiene tres o
cuatro a la vez. Para acordes se usa otra cosa, y solo en componer —el afinador
afina cuerda a cuerda, y analizar el espectro allí sería gastar batería por
gusto—.

El camino es: espectro → croma → plantillas.

**El croma** son doce números, uno por nota, olvidando la octava. Lo difícil no
es doblar octavas, es que los armónicos mienten: una sexta al aire suena con su
quinta y su tercera mayor encima por física pura, y un croma ingenuo lee un
acorde de E mayor donde solo hay una cuerda pulsada. Por eso no se suma el
espectro entero sino sus picos, y cada pico se descuenta —no se borra— si una
nota más grave lo explica como armónico suyo.

**Cuánto explica se mide en la serie de esa nota, no en una tabla**
([adr/0107](./adr/0107-los-armonicos-se-miden-en-su-serie.md)). Lo que una cuerda
pone en su armónico `h` se estima con lo que miden sus vecinos `h−1` y `h+1` —el
menor de los dos—, y lo que el pico tenga por encima lo pone otra nota y se queda.
Solo se descuentan los armónicos que caen en otra nota (el 3, 5, 6, 7, 9…, hasta
el 12), y un pico solo cuenta como armónico si cae a menos de una décima de
semitono del múltiplo. Antes había una tabla fija —la quinta de encima a 0,2 de
la fundamental— que exigía a la fundamental ser más fuerte que su armónico, y una
cuerda grave no lo es: el La de la quinta cuerda medía 15 dB menos que su octava,
su séptimo armónico metía un Sol y el La menor se leía `C6`.

**Y la nota más grave se sabe** (`leerEspectro` devuelve el croma y el bajo). Solo
sirve para desempatar lo que el coseno no puede separar: `Am7` y `C6` son las
mismas notas con la misma puntuación, y el empate lo ganaba el Do por salir antes
en el bucle. Con La abajo es `Am7`. Fuera de un empate exacto el bajo no manda, así
que un `C/E` sigue siendo Do.

**Las plantillas** son las especies que ya conocía el dominio. Se compara por
coseno, que castiga a la vez lo que suena y no debería y lo que debería y no
suena. Hacen falta las dos mitades: contando solo lo que sobra, un acorde de
cinco notas gana siempre; contando solo lo que falta, Am y C6 son
indistinguibles.

**Dos ventanas.** El tono quiere una ventana corta para responder al ataque; el
acorde quiere una larga, porque separar dos notas vecinas en las cuerdas graves
pide resolución en frecuencia. Son dos analizadores sobre la misma entrada:
2048 muestras para el tono, 8192 para el espectro.

**Lo que sale no es el último análisis** sino lo que se ha mantenido cuatro
décimas. Un rasgueo pasa por media docena de acordes falsos antes de asentarse,
y al cambiar de acorde la media móvil ve los dos a la vez —de C a Am se ve un
C6, que es literalmente cierto—. El suavizado y las confirmaciones se ajustan
juntos para que ese acorde de paso no llegue a confirmarse.

**Lo que no hace.** No entra solo en la canción: se propone y lo confirmas tú, y
al confirmarlo entra como bloque —con su especie si la tiene— y no en una lista
aparte ([adr/0032](./adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
Acierta con tríadas y séptimas sostenidas en limpio; las inversiones las escribe
como el acorde en estado fundamental —el bajo se pone a mano, en el acorde
elegido ([adr/0281](./adr/0281-un-bloque-guarda-su-bajo.md))—; con
omitidos duda —C sin fundamental es Em—, y con distorsión fuerte el espectro se
llena de basura y falla. Es un detector de plantillas, no una red entrenada.

**Una nota sola se lee como su quinta, y eso es el límite del croma.** Una
cuerda pulsada suena con su quinta —tercer armónico— encima. El descuento por la
serie se come casi toda, pero no toda: lo que queda, la compresión de sonoridad
(`LOUDNESS_EXPONENT`) lo levanta, y un Do suelto sale `C5`, a veces sin «?». Antes
salía como su acorde con séptima, siempre dudoso. Lo que separaría una nota de un
acorde es contar cuántas suenan a la vez, y eso no lo da el croma. Lo da el motor
de tono, que es de una voz: en un punteo lleva nota en el 83 % de lo que suena y en
un acompañamiento en el 43 %, y con eso **la toma se lee sola** al parar
(`papelDeLoOido`, [adr/0228](./adr/0228-la-toma-se-lee-sola.md)): 116 de 120 tomas
de GuitarSet a ciegas. Lo que salga se cambia con un toque.

**En vivo, la nota sola ya no llega al croma**
([adr/0206](./adr/0206-una-nota-sola-no-es-un-acorde.md)). Antes de plegar el
espectro se mide cuánto de lo que suena cabe en la serie de una sola nota
(`enUnaSerie`, de `leerEspectro`), y con 0,9 o más el motor en vivo no lee acorde.
Con guitarras de verdad, ventana a ventana: las notas sueltas por línea se dan
por nota el 96 % de las veces y los acordes por línea ninguna; un acompañamiento
de acústica por micro, el 2 %, y un punteo de acústica por micro solo el 22 %. El
diferido no lo usa: ahí la nota sola sigue saliendo como su quinta.

**Un power chord no se separa de un acorde abierto mirando el croma, y por eso lo
dice la toma** ([adr/0205](./adr/0205-una-toma-de-power-chords-solo-busca-quintas.md)).
Son dos notas, y sus armónicos ponen encima la tercera mayor y las séptimas: con
golpes cortos o algo de saturación el descuento no llega y un `E5 G5 A5 C5` sale
`E7 G A7 C7`. Con el papel «Power chords» el motor en vivo solo busca quintas
(`ChordEngine.buscarSolo`), con un suelo de parecido más bajo, 0,6, y cada acorde
entra en la canción por su fundamental, como quinta. Medido con cuerdas reales por
línea (las notas sueltas de Guitar-TECHS, sumadas): los riffs escritos enteros y
bien pasan de 4 a 212 de 216. No está medido con una toma tocada de verdad ni con
distorsión de ampli.

### Lo medido: qué acorde es

**Con guitarras de verdad, el diferido escribe bien la tríada un 60–69 % del tiempo
con una acústica**, y casi todo lo que escribe lleva «?». Medido con GuitarSet —seis
guitarristas, una acústica, un U-87 y la pastilla— y con Guitar-TECHS —una
eléctrica, acorde a acorde—, por segundos de lo que sonaba
([MEDIR.md](./MEDIR.md),
[adr/0156](./adr/0156-el-diferido-elige-entre-todos-los-acordes.md)):

| Conjunto                  | Entrada  | Tríada | Exacto | Fallos con ? | Seguro y falso/min |
| ------------------------- | -------- | ------ | ------ | ------------ | ------------------ |
| GuitarSet, ajuste (00–03) | U-87     | 60 %   | 48 %   | 97 %         | 0,4                |
| GuitarSet, ajuste         | Pastilla | 69 %   | 57 %   | 97 %         | 0,3                |
| Guitar-TECHS, `P1_chords` | Micro    | 94 %   | 90 %   | 99 %         | 0,0                |
| Guitar-TECHS              | Directo  | 95 %   | 92 %   | 92 %         | 0,2                |

El ciego de GuitarSet (04–05) no tiene fila: se gastó con el motor de antes, que daba
54 y 62 % ([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)),
y lo de ahora se ajustó sin mirarlo. Guitar-TECHS no se usó para ajustar, y da más
porque cada acorde suena solo cuatro segundos: mide si se lee un acorde puesto
delante, no si se sigue una canción. Con el motor de antes daba 82 y 84 %. Se
probaron croma NNLS y basic-pitch en su lugar, y ninguno gana lo que cuesta; el
peso del bajo, quitar los transitorios con una mediana (HPSS) y suavizar el croma,
tampoco. El en vivo no se ha medido con estos conjuntos.

**Con guitarra sintética**, el modelo de armónicos se ajustó así. Estas cifras dicen
que el modelo es coherente consigo mismo, no que acierte: la sintética tiene justo
los armónicos que se le pusieron.

Dos guitarras de Karplus-Strong distintas: la del repositorio
(`audio/guitarra-sintetica.ts`) para ajustar, y otra escrita aparte —retardo
fraccionario, posición de la púa, brillo, unos cents de desafinación por cuerda,
caja y zumbido de red— para **dos conjuntos ciegos** que se generaron antes de
tocar el motor y no se miraron hasta el final. Dieciséis acordes (C, G, D, A, E,
Am, Em, Dm, F, Bm, G7, D7, A7, E7, C/E y G/B), abiertos y con cejilla, cuatro
maneras de tocar —abajo, abajo-arriba, arpegio con los dedos, bajo y rasgueo—,
tres niveles de ruido, varias semillas y progresiones enteras. Acierta si da la
fundamental y la tríada, que es lo que se apunta.

| Conjunto            | Vía         | Antes | Después | La menor  | Si menor  |
| ------------------- | ----------- | ----- | ------- | --------- | --------- |
| Ajuste, 72 tramos   | En diferido | 75 %  | 99 %    | 0/5 → 5/5 | 0/4 → 4/4 |
| Ajuste              | En vivo     | 83 %  | 99 %    | 1/5 → 5/5 | 0/4 → 4/4 |
| Ciego 1, 116 tramos | En diferido | 64 %  | 90 %    | 0/9 → 6/9 | 0/7 → 7/7 |
| Ciego 1             | En vivo     | 74 %  | 93 %    | 0/9 → 6/9 | 1/7 → 7/7 |
| Ciego 2, 116 tramos | En diferido | 60 %  | 90 %    | 0/7 → 5/7 | 0/7 → 4/7 |
| Ciego 2             | En vivo     | 72 %  | 94 %    | 0/7 → 5/7 | 2/7 → 7/7 |

«En vivo» es el motor de verdad escuchando por `EntradaGrabada`, con el mismo
suavizado que el analizador del navegador. Los mayores, en el último ciego, pasan
de 36/45 a 41/45 en diferido y de 41/45 a 43/45 en vivo; las séptimas, de 18/28 a
27/28 y de 22/28 a 27/28.

**En Chromium**, con el micrófono falso y ocho progresiones —C F G Am; C G Am F Dm
E Em D; C C/E G7 A Bm, y las cinco del último ciego— en Do mayor, **los acordes que
nadie tocó pasan de 8 a 1** y el La menor de C F G Am se escribe en todas las
vueltas, no en una de cada dos. El Si menor no se escribe en ninguna de las dos
versiones porque no es un grado de Do mayor: se cae como «fuera».

**Lo que empeora o sigue mal:**

- Una nota sola sale como su quinta, y en diferido a veces sin «?» (de 0 a 3 de 8
  en el peor conjunto).
- Ventana a ventana, lo mal leído y sin «?» pasa del 0–2 % al 3–4 % de las
  ventanas; los bien leídos con «?» bajan del 95–98 % al 30–45 %. Tramo a tramo, lo
  mal afirmado sigue en uno o ninguno.
- El arpegio con los dedos es lo que peor aguanta: la tercera suena una vez por
  vuelta y a veces se pierde (`A5` por `Am`).
- El diferido sigue marcando con «?» la mayoría de los tramos, porque manda su peor
  ventana ([adr/0043](./adr/0043-dos-maneras-de-equivocarse.md)).

Por qué este método y no otro, con lo que se descartó por el camino, en
[adr/0004](./adr/0004-reconocimiento-de-acordes-por-croma.md).

## Lo que se apunta lleva su duda

`readChord` no devuelve solo el acorde: devuelve también los candidatos que
compitieron y **el margen**, que es cuánto se despega el elegido del segundo.

**Hay dos maneras de equivocarse, y la confianza mira las dos.**

El margen mide la ambigüedad: un 0,90 con el segundo en 0,89 es un empate resuelto
casi a cara o cruz, y un 0,85 con el segundo en 0,60 es una certeza. La puntuación
mide otra cosa, cuánto se parece el croma a una plantilla, y eso depende del
instrumento, de la sala y de la pastilla.

Hacen falta las dos porque **un acorde puede ganar de calle y no parecerse a
nada**: una cuerda que roza o una nota que no llegó a sonar dejan un croma que solo
una plantilla explica —mal, pero sola—, y eso sale con margen de sobra. Así que la
confianza es la peor de las dos holguras:

```
confianza = min( margen , puntuación − PARECIDO_MINIMO )
```

Las dos son diferencias de puntuación, así que se comparan con el mismo
`DUDOSO = 0,06` sin convertir nada. `PARECIDO_MINIMO` es 0,78, el suelo por debajo
del cual no hay acorde, y vive en un solo sitio: de él cuelga la mitad de la
confianza. El porqué entero, y el fallo de guitarra que lo destapó, en
[adr/0043](./adr/0043-dos-maneras-de-equivocarse.md).

Esa duda **sobrevive a los dos colapsos** de `captureProgression`: al fundir
fotogramas repetidos y al fundir grados iguales seguidos se conserva la peor
confianza, no la media. Si en alguno de esos análisis el motor estuvo a punto de
decir otra cosa —o se pareció bastante menos—, el acorde entero es dudoso.

**Lo analizado en diferido lleva la misma duda.** «Grabar un trozo y analizarlo»
usaba `bestChord`, que contesta el acorde a secas, así que llegaba al lienzo sin
margen y sin puntuación: confianza 1 por omisión, certeza absoluta. Ahora usa
`readChord`, y la confianza de un tramo es la de su peor ventana **de las que
oyeron ese acorde por su cuenta** —la programación dinámica extiende un acorde por
encima de ventanas que oyeron otra cosa, y la puntuación de esas habla de ese otro
acorde—. Un tramo que ninguna ventana oyó lo puso la vecindad y no el sonido: sale
con la duda máxima.

Y lo que no se pudo leer deja de ser un contador: `Capture.unread` dice cuándo
sonó, cuánto duró, qué se oyó y por qué se cayó. Varios acordes que no caben en la
tonalidad son casi siempre la misma cosa —que la tonalidad detectada no es la que
se estaba tocando—, y eso solo se ve si se enseña.

El razonamiento entero está en
[adr/0020](./adr/0020-lo-que-se-oyo-y-lo-que-se-supo.md).

## La tonalidad se detecta con notas sueltas, no rasgueando

Vale la pena decirlo aparte porque la interfaz llegó a prometer lo contrario.

La tonalidad se deduce de un **histograma de alturas**: cada nota que el motor de
tono reconoce suma en su casilla, y cada medio segundo se correlaciona el
histograma con los veinticuatro perfiles. El motor de tono es el de
autocorrelación, y es **monofónico**: con un acorde sonando no entrega ninguna
nota, así que el histograma no se llena y no hay nada que correlacionar.
Es decir: **rasgueando acordes, la tonalidad no se detecta nunca.** Tocando la
escala, sale en cuatro o cinco segundos.

Comprobado tocándole a la aplicación dos ficheros por el micrófono falso: uno de
la progresión G–C–D–Em, doce segundos y cero detección; otro de la escala de Sol
arriba y abajo, que la saca a los pocos compases —como Mi menor, que comparte
armadura con Sol mayor y es una lectura correcta para un histograma sin contexto
armónico—. Por eso la interfaz dice «toca unas notas sueltas y la detecto sola» y
no «toca unos compases».

Lo que sí oye un rasgueo es el **motor de croma**, que responde a otra pregunta
—qué acorde suena ahora— y corre a la vez que el de tono sin que se hablen.
Hubo una pantalla que le sacaba la tonalidad a los acordes oídos; se quitó
([adr/0095](./adr/0095-se-quita-componer-sencillo.md)) y esa detección ya no existe.

Lo que sí hace hoy la toma de Tocando es **deducir la tonalidad de los acordes que
escribe**, no del histograma: `laTonalidadDeLaToma` usa `tonalidadDeLoOido` —las
tonalidades donde caben, y entre ellas la que explica el primero, el último y lo que
suena—, y solo un punteo recurre al histograma de notas: una rítmica cuyos acordes
no deciden se queda sin tonalidad, porque lo que haya en el histograma es del motor
de una voz o de probar el sonido. La deducida se fija, solo si la toma ha escrito
algo, y se dice («Parece que tocas en A menor», con
«Cambiar»), porque con una guitarra que duda puede salir una lectura distinta de la
que quería quien toca
([adr/0190](./adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)). **No
está medida con una guitarra de verdad**: con el WAV de C, G, Am y F en bucle dedujo
A menor.
