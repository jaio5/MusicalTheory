# ADR 0269 — El papel de una parte se lee donde no hay selector

Fecha: 2026-12-22 · Estado: aceptada

## Contexto

Una parte dice si es estrofa, estribillo, puente o solo una idea, y eso lo leía
nada más que la IA. En «Escribir» se ve, porque el selector «Sección» va junto al
nombre de la parte. Fuera de ahí se perdía: una parte llamada «La de la playa» con
papel de estribillo salía como «La de la playa» en la tab en texto y en la
partitura que se exporta, el MIDI llegaba al secuenciador como una tira de notas
sin forma, y al ensayar no se decía por qué parte se iba ni cuál venía.

Quien usa la aplicación eligió que el papel se viera; el cómo quedó a cargo del
diseño.

## Decisión

**Donde no hay selector, el nombre de la parte lleva su papel delante**:
«Estribillo: La de la playa». Lo escribe una sola función del dominio,
`nombreConPapel` (`core/music/song.ts`), con dos reglas:

- **No se repite.** Si el nombre ya dice el papel —«Estribillo», «ESTRIBILLO
  final», con tildes o sin ellas— se queda como está.
- **Una idea no lleva nada.** «Una idea» es no haberlo decidido, y rotular eso es
  ruido.

Lo usan cuatro sitios:

- **La tab en texto**, en el título de cada parte. La parte que se llama como la
  canción lleva solo el papel, que el título ya está arriba.
- **MusicXML**, en la marca de ensayo de cada pasada.
- **El MIDI**, que gana una marca (`FF 06`) donde entra cada parte: una por
  parte y no una por vuelta (`entradasDeLasPartes`). Van sin tildes, porque el
  texto de un MIDI es ASCII; de paso el nombre de la pista deja de perder la
  letra entera («Cancin») y pierde solo la tilde.
- **Ensayar**: antes de empezar, cada acorde que abre una parte lo dice debajo;
  mientras suena, encima del acorde va la parte por la que se va y, si el acorde
  siguiente abre otra, cuál viene («Estrofa → Estribillo»). Solo con más de una
  parte con acordes.

## Alternativas descartadas

- **Un color por papel en la hoja.** Dieciséis colores y ninguno más
  ([ADR 0070](./0070-la-sala-encendida.md)), ocho papeles, y un color solo no
  dice nada a quien no lo distingue. En la hoja el papel ya se lee con palabras,
  en el selector.
- **Una tira con la forma de la canción encima de la hoja.** Es otra franja de
  mandos sobre el documento, justo lo que se quitó
  ([ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md)).
- **Escribir el papel dentro del nombre al elegirlo.** Ya se hace con los nombres
  que puso la aplicación (`nameForRole`), y con los que escribió una persona no:
  lo que escribiste no se pisa.
- **El papel detrás y entre paréntesis** («La de la playa (estribillo)»). En la
  tab en texto los paréntesis ya dicen las vueltas y la subida de tono, y delante
  es como se rotula una hoja de acordes.
- **Una marca del MIDI por vuelta.** Cuatro marcas iguales seguidas no dicen nada
  que no diga la primera.

## Consecuencias

- Las salidas ya recibidas lo dicen desde el
  [adr/0296](./0296-ideas-nombra-cada-parte-con-su-papel.md); las lecciones no
  nombran partes.
- Las marcas del MIDI se han comprobado leyendo los bytes del fichero en las
  pruebas, no abriendo el fichero en un secuenciador.
- En Ensayar el rótulo se ha visto en Chromium a 390 y a 1280 de ancho con el
  micrófono falso; no con una guitarra.
