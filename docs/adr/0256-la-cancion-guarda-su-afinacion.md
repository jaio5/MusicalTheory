# ADR 0256 — La canción guarda su afinación

Fecha: 2026-12-21 · Estado: aceptada · Completa:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md)

## Contexto

El afinador tiene ocho afinaciones (`core/instrument/tunings.ts`) y el motor de
tablatura ya aceptaba una (`tabDelPunteo`, `digitarAcordes`, `chordVoicings`), pero
componer escribía siempre en la estándar: quien toca en Drop D veía los trastes de
otra guitarra. La única pieza que usaba otra afinación era «Pregúntale por tu
canción», que leía la del afinador.

## Decisión

**La afinación es de la canción, como el capo** (`Arrangement.afinacion`, `Song.afinacion`).
Es una de las ocho del afinador; ausente quiere decir estándar, así que las
canciones de antes no cambian. **No cambia ninguna altura**: dice en qué cuerda y en
qué traste se lee lo que suena.

- **Se elige en el mismo desplegable que el capo** (`MandoDelCapo`). Con otra que la
  estándar el botón la nombra delante: «Drop D · Capo 3».
- **La leen todas las vistas que escriben trastes**, con `useCuerdas` o `cuerdasDe`
  (`state/nota-elegida.ts`): la hoja en tablatura y la tab bajo el pentagrama, lo
  elegido —la cuerda, el traste y las formas del acorde—, teclear un traste, la tab
  de la toma, el mástil, las formas de «Acorde» y el dibujo de una idea.
- **Se guarda con la canción** —en el lienzo, en la copia, en la cuenta— y se deshace
  como el capo.
- **Sale en lo que se descarga**: la tab en texto la dice en la cabecera y nombra
  cada cuerda como suena al aire; el MusicXML la declara con `staff-tuning` y la
  escribe encima del primer compás. La estándar no se dice.
- **A la IA viaja la de la canción**, no la del afinador.

## Consecuencias

- **Lo más grave que se escribe y se capta sigue siendo el Mi2 en esta decisión**
  (lo baja el [adr/0257](./0257-el-suelo-del-punteo-baja-con-la-afinacion.md))
  (`MIDI_MAS_GRAVE_DEL_PUNTEO`): en Drop D la sexta al aire, un Re2, no se puede
  escribir desde la pantalla ni la recoge una toma. Lo que cambia hoy es dónde cae
  lo que ya cabe —el Mi2 pasa al traste 2 de la sexta— y las formas de los acordes.
- Al añadir una parte a una canción guardada manda la afinación de la guardada, como
  su capo, y se dice si es otra que la del lienzo.
- El afinador sigue con su propia afinación, que es una preferencia: poner Drop D
  en la canción no cambia el afinador, ni al revés.
- Sin probar con una guitarra en otra afinación: las formas salen de la búsqueda de
  siempre (`chordVoicings`) sobre otras cuerdas, y no las ha tocado nadie.
- El mástil de las lecciones (`MarcarEnElMastil`, `EscalaMini`) sigue en estándar:
  no es de ninguna canción.

## Alternativas descartadas

**Usar la afinación del afinador.** Es lo que hacía la IA. Pero el afinador es del
rato que se está tocando: abrir mañana una canción en Drop D con el afinador en
estándar cambiaría su tablatura sin que nadie tocara nada. Es el mismo argumento
que hizo del capo algo de la canción (adr/0171).

**Solo Drop D.** Las ocho ya están comprobadas contra fuentes en `tunings.ts` y el
motor no distingue una de otra; ofrecer una sola pedía una lista aparte.

**Un mando propio en la barra.** La barra del lienzo ya se desplaza de lado en un
teléfono, y capo y afinación contestan a la misma pregunta: cómo está la guitarra.

**Bajar a la vez el suelo del punteo.** Toca lo que se capta del micro, lo que se
guarda y lo que se propone, y un suelo más bajo en la estándar deja pasar errores
de octava de la detección: va aparte, atado a la afinación.
