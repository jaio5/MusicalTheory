# ADR 0154 — Ideas desde un audio que se graba o se sube

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0153](./0153-ideas-es-un-espacio-de-componer.md) (llena el hueco de los
orígenes) · Se apoya en:
[ADR 0023](./0023-grabar-solo-el-sonido.md) (el sonido no sale),
[ADR 0017](./0017-escuchar-la-grabacion-entera.md) (el diferido en el worker),
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (el micro es uno) y
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
(lo que acierta el motor)

## Contexto

El usuario pidió que a Ideas se llegue **no solo con lo escrito, sino con lo que
graba en la aplicación o con un audio que sube**. El ADR 0153 dejó el hueco:
`Ideas` acepta `origenes`, pinta «De dónde sale» y pone el `Panel` del elegido en
`data-hueco="analisis-de-la-cancion"`; el panel llama a `onLista` con una
`CancionAnalizada` y hasta entonces no hay botón de pedir.

Lo que había que decidir:

1. **Dónde se analiza el sonido.** La regla 4 de CLAUDE.md dice que el audio no sale
   del dispositivo, y la política de privacidad lo promete.
2. **Si lo leído se manda tal cual.** El motor de acordes acierta **entre un 55 y un
   66 % por tiempo** con guitarras reales (adr/0152), y eso con una guitarra sola.
   Una canción con voz, bajo y batería se lee peor.
3. **Cuánto se deja subir**, y qué se dice cuando no se puede.
4. **Qué pasa si el audio está en otra tonalidad** que la canción: los acordes se
   escriben como grados de la canción, y lo que no cabe se cae.

## Decisión

### Dos orígenes, cada uno en su trozo

`ComposeScreen` monta `<Ideas origenes={ORIGENES_DE_LA_CANCION} />` con dos:

- **«Grabarla»** (`features/salidas/GrabarlaAhora.tsx`). **El micro es uno**:
  si la barra lo tiene abierto se graba de esa entrada; si no, se abre por
  `useListening` y se cierra al acabar, porque lo abrió esto. Graba con el grabador
  de la entrada (`AudioRecorder`, el mismo que reanaliza las tomas) y, mientras
  graba, **sujeta la entrada** (`sujetarLaEntrada`) como la toma de Tocando: cambiar
  de micro a mitad espera. Sin cuenta atrás ni clic: no se escribe en la rejilla de
  la canción. Tope de tres minutos, el de la grabación (`MAX_RECORDING_SECONDS`): al
  llegar se para sola, se lee y se dice. Irse a mitad para la grabación, suelta la
  entrada y cierra el micro si era suyo.
- **«Subir un audio»** (`features/salidas/SubirUnAudio.tsx`). Un `<input
type="file" accept="audio/*">` escondido que abre un botón, como el de
  `EnEsteNavegador`. El fichero lo lee `audio/leer-un-audio.ts`: `decodeAudioData`
  en un `OfflineAudioContext` a 44,1 kHz —la frecuencia de las tomas con las que se
  midió el motor—, **mezclado a mono** con la media de los canales (una canción
  puede llevar la guitarra a un lado) y devuelto como `Recording`.

Los dos llegan en su trozo (`diferidos.tsx`, `panelDiferido`), y en Ideas el hueco
lleva su `Suspense` para no tapar el resto mientras llega.

### El análisis va en el navegador

Lo grabado y lo subido pasan por `analyzeRecording` —el diferido de
`offline-chords.ts`, en el worker— con la tonalidad de la canción como pista, y
de ahí salen `CapturedChord[]` y la duración (`LoOido`). Se escriben en grados con
`captureProgression`, **sin el tope de una parte** (Ideas dice lo que no viaja) y
medidos al tempo de la canción, de acorde a acorde: un audio no tiene compás uno
marcado.

**El fichero y el sonido no se mandan a ningún sitio.** No hay ni una línea de
subida: el sonido vive en memoria mientras se analiza y lo que queda son
símbolos. A Ideas llega el nombre —«Lo grabado» o el del fichero, que no viaja— y
los pasos; a la IA, grados, pulsos y la marca `heard` de lo dudoso
(`pasosDeLoGrabado`). `/privacidad` lo dice en su apartado de lo que no sale del
aparato.

### Revisar antes de pedir es obligatorio

Con el acierto medido, pedir ideas sobre lo leído sin mirarlo es pedirlas sobre
otra canción. Así que el panel enseña **«Revisa lo que he oído»**
(`RevisarLaCancion.tsx`):

- Los acordes **compás a compás**, cada uno un botón con su número de compás y su
  cifrado, y **los dudosos con «?»** y borde discontinuo (`DUDOSO`, la misma duda
  que el lienzo). Se empieza con el primer dudoso elegido.
- Elegido uno, la pieza de corregir del lienzo, que **sube a `ui/CorregirAcorde`**
  para que la usen los dos (un feature no importa de otro): lo que también pudo
  ser, «Estaba bien», y debajo «Otro acorde» —cualquier grado del modo— y «Quitar
  este compás». Lo corregido deja de ser dudoso y se pasa al siguiente; el foco va
  a él, o a «Usar estos acordes» si no queda ninguno (adr/0084).
- Encima, siempre: **«Funciona con una guitarra sola. Una canción con voz y batería
  se leerá mal.»**
- **Solo «Usar estos acordes» llama a `onLista`**, y entonces aparece «Pedir ideas».
  Lo que se deja con «?» viaja como dudoso, y se dice. «Cambiar los acordes»
  retira la canción (`onLista(null)`) y vuelve a la lista con lo corregido.

### Un audio en otra tonalidad

Los acordes suenan en otra tonalidad (`tonalidadDeLoOido`, en `core/music`: primero
las tonalidades donde caben todos o casi todos, por lo que suena cada uno; entre
ellas, la que tiene su tónica en el primer acorde, en el último y más tiempo; y de
desempate, los perfiles de `detectKey`. Con los perfiles solos, G Bm Em C de
BN3-119-G salía Si menor, donde el C no cabe) **y no es la relativa**
de la de la canción —La menor y Do mayor son las mismas notas, y los perfiles las
confunden—: se dice, con lo que no cabe si algo no cabe —«2 acordes no caben en C
mayor. Suena más a E mayor que a C mayor»—, y un botón «Poner la canción en E
mayor». No hace falta que se caiga nada: una toma de GuitarSet en Sol leída en Do
sale entera, con el D como dominante de la dominante, y se pedirían ideas sobre
otra canción. Hacen falta **tres acordes distintos** de los leídos: G y D solos son el I y
el V de Sol o el IV y el I de Re, y con doce segundos grabados se proponía Re. Los acordes se vuelven a escribir sin volver a analizar, porque oír
y escribir van separados.

### Los topes

| Tope                        | Cuánto        | Por qué                                                                                         |
| --------------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| Tamaño de lo que se sube    | **50 MB**     | Cinco minutos de WAV estéreo. Se mira **antes de leerlo**: uno de dos gigas no llega a memoria. |
| Duración de lo que se sube  | **5 minutos** | Una canción entera: 53 MB de muestras y unos tres segundos de análisis en sobremesa.            |
| Duración de lo que se graba | **3 minutos** | El de la grabación de la entrada; una canción para pedir ideas cabe de sobra.                   |

Cada fallo tiene su frase y qué hacer (`porQueNoSeLee`): vacío, más de 50 MB («en
MP3»), más de 5 minutos («recórtalo») y un formato que el navegador no lee
(«prueba con un MP3, un WAV o un M4A»). Sin acordes oídos, se dice también, con el
nombre del fichero.

## Consecuencias

- El selector «De dónde sale» aparece en Ideas con tres opciones; sin nada
  escrito, se empieza por «Grabarla». **Los rótulos son cortos —«Lo escrito»,
  «Grabarla», «Subir un audio»— para que quepan en un renglón a 390**: con «Lo que
  llevas escrito» y «Grabarla ahora» el carril se partía en dos.
- `CorregirAcorde` vive en `ui/` y pide lo justo de un acorde (`AcordeEnDuda`), una
  `pregunta` y `children`. El lienzo no cambia.
- Una idea usada desde un audio entra **al final de la canción** con su duda
  (`aplicarSalida`, `tipo: 'grabado'`), como decía el ADR 0153.
- Ideas, de paso: los dos grupos de inspiración se nombran con `useId` (sus ids
  llevaban espacio y `aria-labelledby` los partía), el contador de caracteres solo
  avisa al lector de pantalla a 20 del tope, y la explicación de la inspiración
  elegida se lee debajo, no solo en el `title`.
- «Poner la canción en E mayor» cambia la tonalidad de **toda la canción**, también
  lo ya escrito en el lienzo, porque un montaje son grados. Por eso la frase lo
  dice antes de pulsar, el cambio deja un paso en el deshacer del lienzo
  (`cambiarTonalidad`, que apila la tonalidad de antes como al abrir una copia) y
  justo después se ve «Deshacer: volver a C mayor», que solo deshace si lo último
  sigue siendo ese cambio.
- **Lo que no se sabe**: cuánto acierta el motor con una canción mezclada. Lo medido
  es con guitarras solas; el texto honesto lo dice, y no hay cifra que dar.

## Alternativas descartadas

1. **Subir el audio al servidor y analizarlo allí.** Más máquina y un motor mejor
   posible, pero rompe la regla 4 y la promesa de la privacidad, y obliga a guardar,
   borrar y declarar ficheros de sonido de quien los sube. El análisis ya existe
   en el navegador, en un worker.
2. **Mandar el audio al modelo.** Los modelos que oyen cobran por segundo de
   sonido, sus acordes no se pueden comprobar como se comprueba lo que construye el
   dominio (adr/0127), y es la misma ruptura de la regla 4 con un tercero detrás.
3. **Pedir sin revisar.** Un paso menos, pero con un 55–66 % de acierto por tiempo
   las ideas saldrían de una canción que no es la tuya, y lo pagarías de tu cupo.
   La revisión se puede hacer de un toque —«Usar estos acordes»— si lo leído vale.
4. **Analizar a otra frecuencia más baja para ir más rápido.** Ahorra memoria,
   pero el motor está medido a 44,1 kHz y bajarla cambiaría lo que se mide.
5. **Preguntar el tempo del audio.** Mediría mejor los pulsos, pero es un mando
   más antes de pedir; se mide al de la canción, que es el que va a tener la idea.
