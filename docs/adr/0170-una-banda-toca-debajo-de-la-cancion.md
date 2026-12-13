# ADR 0170 — Una banda toca debajo de la canción, y la decide el dominio por reglas

Fecha: 2026-11-10 · Estado: aceptada · Amplía
[ADR 0041](./0041-la-cancion-sale-en-midi.md) (el MIDI lleva canales) y
[ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)
(un quinto `popover`, en la barra del lienzo). Ampliado por
[ADR 0197](./0197-la-partitura-sale-en-musicxml.md): el punteo pasa al tercer canal

## Contexto

Lo que se oía al escuchar la canción eran los acordes, del principio al final de
cada bloque, y el punteo, todo con el mismo timbre de órgano. Sirve para comprobar
que los acordes son los que se querían; no sirve para saber **si la idea
funciona**, que es lo que se pregunta quien compone. Para eso hace falta oírla con
una base debajo: una batería que diga el estilo, un bajo que marque los cambios y
un acompañamiento con el ritmo de ese estilo.

Es lo que venden los estudios de bolsillo para guitarra: grabas un riff, eliges un
género y el aparato te devuelve una pista entera. La aplicación ya tenía las tres
cosas que hacen falta para eso: los acordes con su sitio en el tiempo (`soundOf`),
un estilo elegido para la canción (`styleId`, doce) y un reproductor que lo
programa todo contra el reloj del audio.

## Decisión

- **La banda la decide el dominio, por reglas** (`core/music/banda.ts`). Cada estilo
  tiene un patrón de un compás para la batería —dieciséis casillas por golpe, con
  `X`, `x` y `o` para la fuerza—, otro para el bajo, que dice qué nota del acorde
  toca (fundamental, tercera, quinta, sexta, séptima, octava o la de llegada), y
  otro para el acompañamiento. El bajo y el acompañamiento tocan **el acorde que
  suena en ese golpe** y se callan donde cambia. Si un acorde entra donde el patrón
  calla, el bajo toca su fundamental al entrar. Cada parte entra con un platillo, y
  un redoble lleva a la siguiente. El blues y el jazz van con swing.
- **El estilo es el de la canción**, `styleId`, el mismo que mira lo que se propone:
  la base y las ideas hablan el mismo idioma. Lo que se guarda aparte es si la banda
  suena y qué pistas (`banda` en las preferencias), y sale **apagada de fábrica**.
- **Tres pistas que se apagan sueltas**: batería, bajo y acompañamiento. Sin
  acompañamiento no suena ningún acorde, para tocar uno mismo la guitarra encima.
- **Todo pasa por el mismo camino**: `loQueSuena` elige entre `soundOf` y
  `sonidoConBanda`, y lo usan el botón de escuchar y la descarga. Cada evento dice
  quién lo toca (`instrumento`) y con qué fuerza. La línea de tiempo de los acordes
  sale de un solo sitio, `tramosDe`, que también usa `soundOf`.
- **Suena con osciladores**, en el mismo reproductor: el bombo y el tom son un seno
  que cae de tono, los metales son ruido filtrado, la caja lleva de los dos, y el
  bajo es un diente de sierra con un filtro de paso bajo. No se descarga ningún
  sonido.
- **El MIDI sigue siendo de formato 0, pero con canales**: la batería en el diez,
  con los números de la percusión general MIDI, y el bajo en el dos, con su sonido
  delante. Los acordes siguen en el primero, y el punteo va al tercero desde el ADR 0197.
- **El mando es un `popover`** en la barra del lienzo, al lado de «Escuchar la
  canción», porque esa barra se desplaza de lado en un teléfono. Lo que se cambia
  se oye al volver a escuchar: la canción se programa entera al pulsar.

## Consecuencias

- No sale nada del equipo y no gasta cupo: la regla 4 de `CLAUDE.md` y el
  [ADR 0023](./0023-grabar-solo-el-sonido.md) siguen igual. Funciona sin red.
- Suena a caja de ritmos buena, no a banda grabada. Los patrones son los de manual
  de cada estilo, uno por estilo y sin variaciones fuera del redoble.
- Los compases de tres y de seis toman los pulsos del patrón de cuatro (uno, dos y
  cuatro: un vals). Uno de cinco, que el metrónomo no ofrece, usa el de cuatro tal
  cual.
- Encender una pista a mitad no se oye hasta volver a escuchar. Mezclar en caliente
  pide un volumen por pista en el reproductor; va con las capas, que son lo
  siguiente (`docs/ROADMAP.md`).
- **No se ha escuchado con oídos ajenos.** Los patrones se comprueban golpe a golpe
  en `banda.test.ts`, no con músicos que digan si «suena a reggae».

## Alternativas descartadas

**Que lo genere un modelo de audio en la nube.** Sonaría a banda de verdad, pero
obliga a mandar el riff fuera del equipo, que es justo lo que esta aplicación no
hace (regla 4, ADR 0023); cuesta por cada escucha, depende de un tercero y no se
puede probar golpe a golpe.

**Que un modelo de texto elija el patrón o los rellenos.** Recibiría solo
símbolos, como Ideas, pero gastaría cupo cada vez que alguien da a escuchar, para
elegir entre doce patrones que ya elige el estilo. Si un día hay variantes por
estilo, puede volver a pensarse.

**Muestras de batería y de bajo grabadas.** Suenan mejor, pero hay que descargarlas,
y son las primeras de la aplicación: todo lo que suena hoy son osciladores
precisamente para no descargar nada y sonar igual en todos los navegadores.

**Un estilo de banda propio, separado del de la canción.** Deja probar un reggae sin
tocar las ideas, pero hace que la base y lo que se propone hablen de cosas
distintas, y añade un segundo selector de estilo con los mismos doce nombres.

**Un MIDI de formato 1, una pista por instrumento.** Lo abren igual todos los
secuenciadores, pero obliga a partir la lista de `loQueSuena` por instrumento, que
es la forma de que lo que se baja y lo que se oye dejen de coincidir. Con canales
basta para que el secuenciador lo separe.
