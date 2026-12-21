# ADR 0242 — «Tocar» saca los acordes de un vídeo o un sonido propio

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md),
[ADR 0219](./0219-tocar-con-un-video-o-un-sonido-propio-que-no-sube.md)

## Contexto

Para seguir una canción en «Tocar» había que **traer la tablatura hecha**: un
Guitar Pro o un MusicXML. Quien solo tiene la grabación —un ensayo, una maqueta,
un vídeo suyo— no podía montar nada. Estaba en el ROADMAP como «Sacar la
tablatura del vídeo», pendiente de decidir de dónde. El 21 de diciembre de 2026
se decidió: **de ficheros propios**, no de enlaces de YouTube.

Las piezas ya existían. Un fichero de sonido se decodifica y se oye entero en el
navegador (`leerUnAudio`, `oirLaGrabacionEntera`, adr/0229, adr/0233), con su
tempo (adr/0230); «Tocar» ya suena con un fichero propio (adr/0219); y alphaTab
sabe escribir un Guitar Pro.

## Decisión

- **Al montar una canción se puede elegir un vídeo o un sonido propio en vez de
  una tablatura.** Se dice si suena una guitarra sola o una canción entera —el
  motor no lo distingue y cada caso pide su ajuste, `PARA_UNA_MEZCLA`—, se leen
  los acordes en el navegador y se escribe **una hoja de acordes**: la posición
  de cada acorde, un golpe por pulso, con su cifrado encima.
- **El reloj de la hoja es el del fichero.** Cada pulso dura lo que dice el tempo
  que sale del audio (120 si no sale) y lleva el acorde que sonaba a mitad de ese
  pulso (`hojaDeLoOido`, en `core/tutorial`). Así la hoja coincide con el sonido
  desde el principio, sin ajustar nada, aunque el tempo leído no sea el de la
  canción. Lo que no se sabe es dónde cae el compás: las barras son para contar,
  y se dice.
  **Desde el [ADR 0246](./0246-la-hoja-de-un-audio-empieza-en-el-primer-acorde.md)
  la hoja empieza donde entra el primer acorde**, no en el principio del fichero.
- **Se toca con ese mismo fichero.** No se pide enlace ni otro medio.
- **La hoja es un Guitar Pro como los demás** (`hojaDeAcordes`, en
  `media/hoja-importada.ts`: alphaTex → alphaTab → Guitar Pro). Se abre, se
  repite por compases y se guarda en la cuenta por el camino de siempre, sin
  ruta, columna ni migración nuevas.
- **Se dice que es una lectura automática.** Lo oído con duda (`confianzaDe` por
  debajo de `DUDOSO`) lleva `?`; el texto avisa de que se equivoca, más con una
  canción entera que con una guitarra sola, y de los límites de siempre: 5
  minutos y 50 MB.
- **Con un Mi, La o Si bemol entre los acordes, la hoja entera se escribe con
  bemoles**; sin ninguno, con sostenidos. No se deduce la tonalidad: basta para
  que un Re bemol no salga como Do sostenido junto a un La bemol.

## Consecuencias

- El sonido sigue sin salir del aparato. **A la cuenta, si se guarda, sube la
  hoja**: los acordes leídos, que son símbolos. La política de privacidad y la
  exportación lo dicen; del fichero de sonido sigue sin guardarse nada, y al
  reabrir la canción se vuelve a pedir (adr/0220). El título que se propone es
  el nombre del fichero sin su extensión: se puede cambiar antes de abrirla, y
  si se guarda tal cual, ese nombre sube como título.
- La hoja hereda lo que acierta el motor: con guitarra acústica, el acorde exacto
  un 63 % del tiempo y la tríada un 70 % (adr/0233); con una mezcla, menos. No es
  una transcripción: no lleva el rasgueo, el punteo ni la melodía.
- El tempo que se lee puede no ser el de la canción —en la prueba salió 152 de
  una toma a 114—. La hoja corre igual con el sonido, pero los compases no son
  los de la canción.
- La hoja más larga que cabe —5 minutos a 220 pulsos por minuto con un acorde por
  segundo— pesa 78 KB como Guitar Pro, 104 KB en base64: entra en el tope de
  110 KB (`MAX_FICHERO`).
- Comprobado en Chromium, a 1280 y a 390, con una toma de GuitarSet
  (`00_Funk1-114-Ab_comp_mic.wav`, 25 s): se lee en algo más de un segundo, escribe
  seis acordes (`Ab`, `Db7`, `Ab?`…), la tablatura los pinta con su nombre y, al
  tocar, el compás que marca es el que toca según el reloj del sonido en cuatro
  lecturas seguidas. Sin errores en la consola y sin nada inalcanzable.
- Comprobado después, a 1280 y con una cuenta de prueba contra el Postgres local:
  con **un vídeo** (WebM de 22 s hecho de una toma de GuitarSet) se leen los
  acordes, suena el vídeo y la hoja lo sigue; **guardarla** sube 7 KB, y al
  reabrirla pide el fichero otra vez, como dice adr/0220. Con **una canción
  entera de 4 min 49 s** (voz y piano, Winterreise) se lee en 9 segundos, escribe
  153 acordes en 143 compases y guardarla sube 48 KB. Un fichero de 5 min 25 s
  dice que dura más de cinco minutos y no monta nada. **Sin medir** cuánto
  acierta la hoja de una canción entera, y **sin probar** en un teléfono de
  verdad ni en Safari.

## Alternativas descartadas

**Leer el sonido de un enlace de YouTube.** Es lo que más se pediría, y no se
puede sin bajar el vídeo: el marco de YouTube no deja leer su sonido, y bajarlo
por otro lado va contra sus condiciones y haría pasar el audio por un servidor.

**Transcribir nota a nota (punteo y rasgueo).** El motor de tono es monofónico y
la tablatura del punteo no está medida a ciegas; una hoja que pareciera una
transcripción y fallara nota a nota engañaría más que una de acordes que dice lo
que es.

**Ajustar los compases a mano antes de abrirla** (decir dónde cae el uno y el
compás). Más pasos antes de oír nada, y la hoja ya corre con el sonido sin ello.
Si hace falta, es un mando más con la canción delante.

**Pintar solo los nombres de los acordes, sin tablatura.** Habría pedido otra
vista y otro seguimiento; como Guitar Pro reutiliza todo lo de «Tocar» y además
enseña una posición con la que tocarlo.

**Mandar el sonido a un servicio que transcriba.** Rompe la regla de que el audio
no sale del dispositivo (adr/0023).
