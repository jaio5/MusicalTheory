# ADR 0186 — El tono se calcula en el worklet

Fecha: 2026-11-24 · Estado: aceptada · Sustituye en parte:
[ADR 0003](./0003-analisis-en-el-hilo-principal.md) (el tono sale del hilo
principal; los acordes se quedan donde estaban) · Amplía:
[ADR 0157](./0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md)
(el escritorio lo hace igual)

## Contexto

El ADR 0003 dejó la autocorrelación en el hilo principal, en un `setInterval`, y
dio dos razones. Que costaba poco —1,6 % del hilo medido en Node— y que llevarla
a un `AudioWorklet` obligaba a **una segunda copia del algoritmo**: el módulo de
un worklet se carga por URL, fuera del empaquetador, y con Turbopack eso era un
JavaScript suelto en `public/`.

Las dos razones han cambiado. La fase 2 convierte `/componer` en un estudio que
pinta mientras se toca, y el hilo principal es donde pinta. Y la entrada de
escritorio (ADR 0157) ya carga un worklet de un `blob:` que la CSP admite tal
como está, así que hay un camino probado para cargar código propio en el hilo del
audio sin tocar el empaquetador.

La decisión de mover la captura y el tono al worklet, y dejar los acordes en el
`AnalyserNode`, la tomó quien manda en el proyecto. Lo que este ADR registra es
cómo, y la condición que se le puso: **la detección no puede cambiar**.

## Decisión

**El tono se calcula en un `AudioWorkletProcessor` y al hilo principal solo llega
el resultado.** Los acordes siguen como estaban: el `AnalyserNode` de 8192 calcula
la FFT en su hilo y el motor de croma la lee diez veces por segundo.

- **El worklet oye lo mismo que el analizador del tono**: cuelga del segundo paso
  bajo de `cadena-de-analisis.ts`, el mismo nodo que alimenta a los dos
  analizadores. No se reproducen los filtros dentro: el `BiquadFilterNode` no lo
  escribimos nosotros, y otro filtro sería otra cosa que medir.
- **Junta las muestras en un anillo de 2048 y cada 50 ms analiza las últimas
  2048**, que es lo que da `getFloatTimeDomainData`. La cadencia se lleva en
  muestras: 2400 a 48 kHz no son un número de bloques de 128, y lo que sobra pasa
  al siguiente, así que salen veinte análisis por segundo y no 18,75.
- **Al hilo principal va un mensaje por análisis, veinte por segundo**, con todo
  junto: lo que pasó (nota, nada o silencio), la frecuencia, la claridad, los dos
  niveles, el pico del medidor (ADR 0187) y el reloj. Es siempre el mismo
  `Float64Array`, reservado al crear el procesador; lo que se copia lo copia
  `postMessage`. **En `process()` no se crea nada**: ni objetos, ni arrays, ni
  vistas.
- **El código es el mismo, no una copia.** El detector (`crearDetectorDeTono`), el
  seguidor que lleva los umbrales y la histéresis (`crearSeguidorDeTono`) y el
  anillo (`crearAnalisisDelWorklet`) son funciones de TypeScript que no nombran
  nada de fuera de ellas, y el procesador las lleva dentro con `toString()`
  (`audio/procesador-de-tono.ts`). Son las que usa el hilo principal cuando no hay
  worklet y las que prueban los tests. El texto se evalúa en los tests sin nada
  alrededor: si una función nombrara algo de fuera, fallaría allí.
- **La autocorrelación ya no reserva nada por análisis.** La lista de picos era
  un array nuevo cada vez; ahora son dos pasadas sobre los mismos tramos, que
  eligen el mismo pico. El resultado va a un objeto que se reutiliza.
- **El respaldo es el motor de siempre.** Sin `AudioWorkletNode`, o si el módulo
  no carga, `AutocorrelationPitchEngine` lee bloques del analizador con su reloj y
  decide con el mismo seguidor. Lo dice la consola con `audio-worklet:`.
- **Con worklet, el reloj del motor solo vigila.** Un contexto dormido no corre
  `process()` y no llega nada; el motor de antes lo veía porque la entrada decía
  que no tenía bloque. Si pasan tres análisis sin mensaje y la nota lleva callada
  más del margen, la apaga y pide al worklet que vuelva a empezar.
- **El escritorio lo hace igual**: el worklet del tono cuelga de la misma cadena,
  detrás del worklet que recibe el sonido del programa.

## Lo medido

**La detección no cambia.** `audio/tono-en-el-worklet.equivalencia.test.ts` pasa
seis señales por tres caminos —el motor de `1d03433` copiado en el test como vara
de medir, el respaldo de ahora y el texto del procesador ejecutado bloque a
bloque— y exige lo mismo número a número: cada análisis, cada nota y cada
silencio. Fuera de la suite, las **180 tomas de punteo de GuitarSet** (micro,
44,1 kHz) por el motor de `1d03433` y por el texto del procesador: **109 596
análisis, 81 062 con nota, 0 distintos** (comparados con `Object.is`, también la
claridad y los dos niveles).

**El hilo principal**, en Chromium 1255 sin ventana, WSL2 en un equipo de 16 hilos,
compilación de producción, `/afinar` escuchando una toma de GuitarSet por el micro
falso, 20 s por medida y tres medidas de cada, alternadas. El «sin worklet» es la
misma compilación con `AudioWorkletNode` borrado antes de cargar, que es el
respaldo, que es el camino de antes. Cifras de `Performance.getMetrics` de CDP:

| Hilo principal, ms por segundo | Con worklet        | Sin worklet        |
| ------------------------------ | ------------------ | ------------------ |
| JavaScript (`ScriptDuration`)  | 15,7 · 14,2 · 14,9 | 29,8 · 32,5 · 29,8 |
| Media                          | **14,9 (1,5 %)**   | **30,7 (3,1 %)**   |
| Todo (`TaskDuration`)          | 77,6 · 74,0 · 75,5 | 84,0 · 95,6 · 83,1 |
| Media                          | **75,7**           | **87,6**           |
| Mensajes del worklet           | 20,0 por segundo   | —                  |

Las tres medidas se tomaron con el equipo casi en reposo (carga 1,4). Repetida una
vez de 10 s con el equipo cargado por otros procesos (carga 11): 30,1 ms/s con
worklet frente a 76,9 sin él.

**El JavaScript del hilo principal baja a la mitad**, 15,8 ms por segundo menos,
que es lo que costaba la autocorrelación allí. Lo que queda es pintar el afinador.

**En el hilo del audio**, el análisis cuesta **1,19 ms** con el anillo (Node,
el mismo equipo, medido sobre las 180 tomas). Cae entero en un bloque de 128, que
a 44,1 kHz son 2,9 ms: ocupa el 41 % del plazo de ese bloque, uno de cada
diecisiete. En este equipo no da cortes —los mensajes llegan a 20,0 por segundo y
la consola no avisa—, pero **en un móvil de gama media, cinco a diez veces más
lento (ADR 0003), no cabe**: está sin medir en un aparato de verdad, y es lo
primero que mirar (`docs/PARA-PUBLICAR.md`).

## Alternativas descartadas

**Para el código del procesador:**

- **Escribir el procesador a mano, como texto.** Es lo que hace la entrada
  nativa con su cola, que es pequeña y no decide nada. Con la autocorrelación
  sería la segunda copia que el ADR 0003 descartó con razón.
- **Un fichero en `public/`.** Lo mismo, y además fuera de los tipos, del lint y de
  los tests.
- **Empaquetarlo aparte** (un paso de `esbuild` antes de `next build` que deje el
  procesador como texto). Una copia, con tipos, pero una herramienta y un paso de
  compilación más, y un fichero generado que hay que no olvidar regenerar.
- **`new URL('./procesador.ts', import.meta.url)`.** Turbopack lo resuelve para
  `new Worker`, no para `audioWorklet.addModule`: daría la URL de un fichero sin
  compilar.

`toString()` tiene su precio: las funciones no pueden nombrar nada de fuera, y el
texto que llega al worklet es el que deja el minificador. Lo vigilan el test que
evalúa el texto solo y la compilación de producción probada en Chromium (sin
errores en la consola, veinte mensajes por segundo, el afinador leyendo la toma).

**Para lo demás:**

- **Mandar el bloque al hilo principal y analizar allí.** Es lo de antes con un
  salto más.
- **Un `Web Worker`** (la primera opción del ADR 0003). Necesita que alguien le
  lleve las muestras: o el hilo principal, que es lo que se quiere aliviar, o un
  `SharedArrayBuffer`, que pide aislar la página (`COOP` y `COEP`): todo lo que se
  cargue de otro origen tendría que permitirlo expresamente.
- **Mover también los acordes.** El análisis de acordes cuesta treinta veces
  menos que el tono (ADR 0003) porque la FFT ya la hace el navegador en su hilo;
  llevarlo al worklet sería escribir una FFT propia, y las medidas del ADR 0152
  dejarían de valer.
- **Repartir la autocorrelación entre varios bloques** para que no caiga entera en
  uno. Es lo que pediría un móvil lento, pero cambia la forma del detector, y la
  condición era que no cambiara. Queda para cuando se mida en un móvil.

## Consecuencias

- El hilo principal ya no analiza el tono: le llegan veinte mensajes por segundo.
- El hilo del audio carga con 1,2 ms cada 50 ms en este equipo. En un móvil está
  sin medir.
- `detectPitch` y `signalRms` siguen exportados con la misma forma: los usan el
  respaldo, el análisis de una grabación y los tests.
- La regla de no nombrar nada de fuera vale para tres funciones. Quien las toque
  la verá en su comentario y, si se la salta, en `procesador-de-tono.test.ts`.
