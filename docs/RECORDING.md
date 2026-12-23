# Grabación de sesión

## Qué hace

Grabar **el sonido** de lo que estás tocando, dejarte oírlo ahí mismo y, si vale,
descargarlo a tu equipo.

Es opcional y vive donde se compone: es «Solo grabar», el cuarto papel de la toma
de `/componer`, que graba sin escribir en la canción
([adr/0056](./adr/0056-grabar-es-un-papel-de-la-toma.md)). Se graba, se oye y se
descarga. La aplicación funciona entera sin tocarla nunca.

**Ya no graba vídeo.** Lo hizo, con la cámara puesta detrás de la interfaz y los
datos detectados quemados encima de la imagen; el porqué de quitarlo está en
[adr/0023](./adr/0023-grabar-solo-el-sonido.md), y el resumen es que costaba un
canvas a treinta fotogramas por segundo, un bloque de CSS que dejaba la
aplicación entera en contorno y el permiso más caro que hay, para un fichero que
había que abrir en otro programa para saber si servía.

## Lo primero: no hay subida

**El sonido no sale del dispositivo.** No hay servidor de subida, ni
almacenamiento en la nube, ni copia «temporal» en ningún sitio. El flujo entero
—micro, codificación, fichero— ocurre en el navegador, y el resultado se guarda
con una descarga normal a la carpeta que elija quien graba.

Esto no es una promesa de la interfaz: es que no existe código de subida, ni lo
habrá sin una decisión explícita registrada como ADR. Es la regla 4 de la
arquitectura.

### Para pedir ideas: grabar o subir, y se lee aquí

Ideas acepta la canción grabada en el momento («Grabarla») o un audio que se
sube («Subir un audio»), y las dos siguen esta regla
([adr/0154](./adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)). Lo grabado
sale del grabador de la entrada que ya está abierta —el micro es uno—; lo subido lo
decodifica el propio navegador (`audio/leer-un-audio.ts`, `decodeAudioData`),
mezclado a un canal. Los dos se analizan en el worker y se revisan antes de pedir.
**Ni el fichero ni el sonido viajan**: a la IA van los acordes revisados, en grados.
Topes: 50 MB y 5 minutos lo subido, 3 minutos lo grabado.

## Permisos

El micrófono se pide **dos veces y por separado**, y es a propósito:

- **Para escuchar**, al entrar en cualquier pantalla que analice. Lo abre
  `audio/`, no guarda nada y su frase es: «Abrimos el micrófono, te decimos qué
  nota suena y cuánto le falta. El audio no sale de tu equipo.»
- **Para grabar**, solo al pulsar el botón de grabar. Lo abre `media/`, y lo que
  hace con el flujo es quedárselo.

Son dos flujos con dos vidas distintas —analizar no debería parar porque se pare
de grabar— y el navegador los reparte sin problema. El segundo permiso, en la
práctica, ya está concedido si se estaba escuchando.

Si no se abre, el mensaje dice qué ha pasado y qué hacer, y es el mismo venga de
donde venga (`core/error-del-micro.ts`, que traduce el error de `getUserMedia`): permiso
bloqueado —«Pulsa el candado de la barra de direcciones, permite el micrófono y vuelve
a pulsar»—, ningún micrófono, otra aplicación usándolo, u otro motivo. Denegarlo no
rompe nada: se puede seguir componiendo sin grabar.

## Qué micrófono se usa

**Uno, elegido para toda la aplicación** con el mando que va pegado al botón del
micro, en la barra de arriba de todas las pantallas (`features/workspace/ElegirMicro`).
La elección vive en `state/microfono.ts`, se guarda con las preferencias —el
identificador y el nombre— y la usa quien abre el micro (`state/use-listening.ts`).
La toma de componer, también «Solo grabar», **graba de ese mismo micro**: no abre
otro, le pide prestado el flujo al que ya escucha (`audio/stream-source.ts`).

- **Sin permiso, la lista no tiene nombres**: el navegador los deja en blanco, y
  el mando lo dice. Salen en cuanto se da.
- **Si el elegido no está** —desenchufado, o de otro equipo—, se escucha por el
  del sistema y se dice: en el mando, con una marca, y en su lista. Si vuelve a
  enchufarse, se vuelve a él.
- **El identificador cambia** si el permiso es «solo esta vez»: el navegador da
  otro en cada página. Por eso se guarda también el nombre, y con él se le
  reconoce.
- **Cambiar con el micro abierto lo cambia en caliente**, con los mismos motores.
  **Durante una toma, el cambio espera a que acabe**: un `MediaRecorder` no cambia
  de pista a mitad, y cerrar la vieja cortaría lo grabado. El mando lo dice.

### El canal y el nivel

**Debajo de la lista, el canal y una barra de nivel**
([adr/0187](./adr/0187-el-canal-de-la-tarjeta-y-su-nivel.md)), que es lo que hace
falta con una tarjeta enchufada:

- **«Mezcla», «Canal 1» o «Canal 2».** En una tarjeta de dos entradas cada canal es
  un aparato —la guitarra en uno, un micro en el otro—, y con la mezcla se oyen los
  dos. Con un canal elegido se piden dos canales al navegador y solo ese llega al
  análisis. Se guarda con el micro y se cambia en caliente; si se abrió con la
  mezcla y el navegador la dio en mono, al pasar a un canal se abre otra vez
  pidiendo dos, como al cambiar de micro. Durante una toma espera, como el micro. **La toma se graba entera** —los dos canales— y al parar se vuelve
  a analizar el que se oía. En el escritorio no sale: el programa mezcla a uno.
- **La barra es el pico de lo que entra**, de −60 a 0 dBFS, medido en el worklet
  sobre la señal sin filtrar. Desde −1 dBFS avisa: «Satura: baja la ganancia de la
  tarjeta hasta que deje de avisar». Solo se mueve con la lista abierta y el micro
  escuchando.

### Oírse al tocar

**Debajo del nivel, el interruptor «Oírme», apagado de fábrica**
([adr/0189](./adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
Con la guitarra por cable no se oye nada si nadie devuelve la señal, y esto la
devuelve por los auriculares:

- **Al encenderlo avisa de los auriculares**: por los altavoces, lo que suena vuelve
  a entrar por el micro y se acopla.
- **Con la entrada del propio ordenador pide confirmarlo** («Llevo auriculares») y,
  si con él encendido la entrada pasa a serlo —se desenchufa la tarjeta—, **se apaga
  solo** y lo dice. Se reconoce como la línea de la entrada del estudio, por el
  nombre.
- **Volumen propio**, y junto a él la ida y vuelta que dice el navegador, en ms.
- **Con una tarjeta con monitorización directa, mejor apagado**: se oiría dos veces.
- **Al recargar empieza apagado**: solo se guarda el volumen (`volumenDeOirme`).
- **No entra en la toma**: lo que se graba es la pista del aparato, y lo que sale
  por los auriculares no vuelve a ella.
- **En el escritorio no se ofrece**: la cola de 50 ms de la entrada nativa lo haría
  llegar tarde, y la lista lo explica.

## La entrada del estudio

**La entrada que se recomienda es la guitarra por cable**: guitarra → cable de
jack → tarjeta de sonido USB con entrada de instrumento (Hi-Z) → ordenador. Por
cable se oye solo la guitarra, sin la sala, y lo que se escribe acierta más:
medido en GuitarSet, la pastilla escribe bien la tríada el 62 % del tiempo y el
micro el 54 %
([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
Es lo que hace acertar a un aparato dedicado de transcripción, y una tarjeta de
una entrada suele costar bastante menos. **Se recomienda, no se exige**: con el
micro todo funciona igual
([adr/0188](./adr/0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md)).

La dibuja `ui/EntradaDelEstudio`, sin marcas, modelos ni precios, en dos sitios:

- **En la lista del mando del micro**, debajo de las entradas, siempre.
- **En la toma de Tocando**, antes de tocar —no durante la cuenta ni mientras
  suena—, hasta que se pulsa «Ocultar». Lo oculto se guarda con las preferencias
  (`entradaDelEstudioOculta`) y el foco pasa a «Tocar».

**Si la entrada en uso se llama como la del propio ordenador**, la toma lo dice:
«Ahora suena por la entrada del propio ordenador.» Se mira el nombre, que es lo
único que da el navegador, y solo cuenta cuando lo dice sin rodeos —«integrado»,
«built-in», «MacBook», el Realtek de la placa— (`core/entrada-del-estudio.ts`). Sin
permiso no hay nombres, y un nombre que no se reconoce no se supone: una tarjeta,
unos auriculares y una cámara web se pueden llamar igual. Lo que lleva «USB» en el
nombre calla siempre, aunque sea un Realtek: es un dock o un adaptador. Con «El
del sistema» elegido, su nombre solo lo da Chromium (la entrada `default`); en
Firefox y Safari no se sabe, y la línea no sale.

## Las mejoras de llamada van apagadas

`getUserMedia` pide `echoCancellation`, `noiseSuppression` y `autoGainControl` en
**false**. Están pensadas para una voz en una videollamada, y con una guitarra
delante se comen los armónicos y bajan el volumen en cuanto una nota se sostiene.
Lo que se quiere aquí es la señal tal cual entra.

## Cómo se graba

Sin composición ni canvas: se le da a `MediaRecorder` el flujo del micro y se
recogen los trozos.

1. `media/browser-mic-input.ts` abre el micrófono.
2. `media/stream-recorder.ts` crea el `MediaRecorder` con el contenedor que se
   haya negociado y lo arranca troceando cada segundo, para no retener una sesión
   larga entera en un solo `Blob`.
3. Al parar, los trozos se juntan en un `Blob` y se devuelve con su duración y su
   nombre.

La duración se mide **con el reloj**, no contando trozos: si el hilo se atasca,
`ondataavailable` se retrasa y el conteo mentiría. Lo que se pasa en pausa no
cuenta.

## Formatos por navegador

No hay un contenedor que funcione en todas partes. Se negocia probando candidatos
con `MediaRecorder.isTypeSupported()` y quedándose con el primero que acepte:

| Candidato                    | Dónde funciona                                              |
| ---------------------------- | ----------------------------------------------------------- |
| `audio/webm;codecs=opus`     | Chrome, Edge, Firefox. El preferido: mejor calidad por bit. |
| `audio/webm`                 | Respaldo si el navegador no sabe contestar por códec.       |
| `audio/mp4;codecs=mp4a.40.2` | Safari, que no graba WebM. El `.m4a` lo abre cualquiera.    |
| `audio/ogg;codecs=opus`      | Último recurso en Firefox antiguos.                         |

La extensión del fichero se deriva del tipo negociado, y `Recording.mimeType`
expone cuál ha sido. Si no hay ninguno soportado, el grabador entra en estado
`unsupported` y la interfaz explica que ese navegador no puede grabar, en vez de
fallar al pulsar el botón.

## Oírla primero, descargarla después

Al parar, **lo primero que sale es el reproductor** del navegador, con la toma
cargada. Después están descargar y descartar.

Ese orden es la decisión, no un detalle: antes se paraba y salía un botón para
descargar un fichero que no habías oído, así que para saber si la toma valía había
que bajarla y abrirla en otro programa. El reproductor del navegador ya sabe
buscar dentro, cambiar la velocidad y decir cuánto dura, y nada de eso lo íbamos a
hacer mejor a mano.

La descarga dispara un `<a download>` con nombre del tipo
`caos-ordenado-2026-09-08-1905.webm`. La URL del `Blob` se libera con
`URL.revokeObjectURL` al empezar la siguiente toma, al descartarla o al salir de
la pantalla: un objeto grande retenido es memoria que no vuelve.

## Las capas: grabar encima de la canción

Desde «Hoja» → «Capas», en `/componer`, se graba una toma **mientras suena la
canción entera**, con un compás de clics delante, y se queda como una pista más:
suena al escuchar la canción, con su volumen y su interruptor
([adr/0278](./adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).

- **Se graba del mismo micro**, con la grabadora de la entrada
  (`audio/recorder.ts`): si estaba abierto se usa y se deja abierto, y si no, se
  abre y se cierra al acabar. Corta a los tres minutos.
- **Acaba cuando la canción deja de sonar**: con «Parar» o con su último compás.
- **Dónde cae se calcula y se puede mover.** El compás uno de la grabación sale
  de cuándo arrancó cada reloj y de las latencias de salida y de entrada que da el
  navegador (`desfaseDeLaCapa`); como son estimaciones, cada capa se adelanta o
  se atrasa a mano, de 10 en 10 ms. No está oído con altavoces ni con un micro de
  verdad.
- **Con auriculares.** La cancelación de eco va apagada (más arriba), así que por
  los altavoces la canción y los clics entran en la capa.
- **Se guardan en este navegador**, en IndexedDB y bajo la misma clave que la
  canción de quien mira —sin cuenta, o la huella de cada cuenta—
  ([adr/0279](./adr/0279-las-capas-se-guardan-en-el-navegador.md)). No viajan con
  la canción a la cuenta y no salen del equipo. Caben cuatro; tres minutos de una
  son unos 17 MB guardados, en enteros de 16 bits.
- **Se borran** al quitarlas, al borrar la cuenta y al abrir otra canción, que
  pregunta antes: la canción de antes vuelve con «Deshacer» y la grabación no. Al
  salir de la cuenta dejan de oírse y esperan guardadas a que vuelva.
- Si el navegador no deja escribir, suenan igual y el mando dice que se perderán
  al recargar.
- Una capa grabada a otro tempo no suena. Al escuchar una parte suelta entra por
  donde esa parte cae en la canción, y se apaga con ella
  ([adr/0280](./adr/0280-las-capas-suenan-con-una-parte-suelta.md)).
- **Cada una se descarga** como un WAV de un canal y 16 bits que empieza en el
  compás uno de la canción, con lo que se haya movido a mano dentro
  ([adr/0283](./adr/0283-una-capa-se-lleva-en-un-wav.md)). Lo escribe el
  navegador en el equipo; no viaja a ningún sitio.
- **Con dos o más que suenen, se descargan mezcladas** en un solo WAV, cada una a
  su volumen y sin la canción de debajo
  ([adr/0298](./adr/0298-las-capas-se-llevan-mezcladas.md)). Si la suma se pasa,
  baja entera.
- **La canción entera se descarga como sonido**, con «Sonido» en «Hoja»: un WAV
  de lo que se oye al escuchar, con la banda, el punteo y las capas que suenan
  ([adr/0300](./adr/0300-la-cancion-se-lleva-como-sonido.md)). Lo hace el
  navegador fuera de tiempo real y se queda en el equipo. Es el sonido del
  reproductor, no una grabación.

## Coste y límites

- **La toma vive en memoria y no se guarda.** Al descartarla o al recargar, se
  pierde ([adr/0023](./adr/0023-grabar-solo-el-sonido.md)). Lo único con sonido
  que se guarda son las capas, más arriba.
- Un minuto de Opus sale por un mega en Chromium: medido, 236 KB una toma de
  catorce segundos. Una toma larga cabe de sobra en memoria, que es justo lo
  contrario de lo que pasaba con el vídeo en 1080p.
- **Una toma de «Tocando» no tiene tope de compases**, solo el de diez minutos
  (`TOPE_DE_LA_TOMA_S`), que no es musical: es la red para quien deja el micro
  abierto y se va. A los diez minutos se para sola y escribe lo tocado. Además
  del sonido, mientras dura se guardan los análisis del motor de tono para
  transcribirla —unos 130 bytes cada uno, veinte por segundo: megabyte y medio en
  diez minutos—.
- **El clic del metrónomo suena durante la toma y no entra en lo grabado de forma
  que importe**: es un golpe de ruido muy agudo, sin altura. Se oye en lo que te
  descargas si sale por los altavoces, como en cualquier grabación hecha con
  claqueta; con auriculares, no.
- Grabar y analizar a la vez cuesta poco: `MediaRecorder` codifica fuera del hilo
  principal, y ahí ya no hay ningún canvas compitiendo con los dos motores de
  análisis.
