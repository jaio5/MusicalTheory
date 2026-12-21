# ADR 0171 — La tablatura de lo que se toca, y el capo de la canción

Fecha: 2026-11-10 · Estado: aceptada · Amplía
[ADR 0019](./0019-punteos-y-partitura.md) (el punteo gana cuerda y sale con tablatura),
[ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)
(un sexto `popover`, el del capo),
[ADR 0153](./0153-ideas-es-un-espacio-de-componer.md) (la tablatura de las ideas
digita con capo) y [ADR 0170](./0170-una-banda-toca-debajo-de-la-cancion.md) (el
mando del capo va en la misma barra que el de la banda)

## Contexto

El punteo se guardaba como alturas en semitonos y se enseñaba en un pentagrama
(ADR 0019). Para quien toca la guitarra eso dice **qué** nota, pero no **dónde**: el
Mi de la primera al aire es también el 5 de la segunda, el 9 de la tercera y el 14 de
la cuarta, y la tablatura que se lee con la guitarra en las manos es la que elige
bien. Los acordes ya tenían quien lo decidiera (`tablatura.ts`, `chordVoicings`);
las notas sueltas, no.

Había además dos cosas que la melodía arrastraba sin decirlo. Una canción con capo
se toca con otras formas que las que suenan, y la aplicación solo sabía de lo que
suena. Y el punteo se cortaba en el Do3 por abajo: la sexta al aire, el Mi2, quedaba
fuera de una guitarra entera.

## Decisión

- **La decide el dominio, por programación dinámica**
  (`core/instrument/tablatura-del-punteo.ts`: `tabDelPunteo`, `posicionesDeUnaNota`,
  `notasDelPunteo`, `tabEnTexto`). No se elige el mejor sitio de cada nota: se busca
  la fila entera que menos cuesta, sobre estados `(cuerda, traste, posición de la
mano)` con una ventana de cuatro trastes, los mismos que da por hechos
  `chordVoicings`.
- **Lo que cuesta**: un precio fijo por cambiar de posición (`CAMBIO_DE_POSICION`, 3)
  más 0,5 por traste que recorre; 0,02 por traste que sube la nota; 0,25 por pisar
  (la cuerda al aire no cuesta); 0,5 por traste pasado el doce; 0,3 por cada cuerda
  que salta la púa; y una cuerda al aire con la mano arriba cuesta lo que un cambio
  de posición, porque suena distinta y no se apaga. Lo que manda es el precio fijo:
  con el salto cobrado solo por trastes, tres desplazamientos de dos salían más
  baratos que uno de seis y la búsqueda subía una caja de pentatónica reptando por
  una cuerda en vez de tocarla entera en la séptima.
- **Veintidós trastes**, y no los doce que se dibujan: lo decidió quien la usa, que
  prefiere no dejar un agudo fuera. Lo que no cabe se devuelve aparte, en `fuera`,
  sin inventarle sitio.
- **La cuerda pedida es un ancla.** `LeadNote.cuerda` (1 a 6, de la aguda a la grave)
  la guarda la nota cuando quien toca elige un sitio; la búsqueda la respeta y
  organiza el resto alrededor. Se **borra al cambiar la altura**, porque ya no
  señala nada, y **se conserva al transponer o al cambiar el capo**: si ya no cabe se
  recoloca, y vuelve a su cuerda si vuelve a caber.
- **El capo es de la canción**: `Arrangement.capo`, de 0 a `MAX_CAPO` (9). Los
  trastes de la tab se cuentan **desde el capo**, que es como se escriben con capo. Viaja
  con la canción por el lienzo, la copia, otra pestaña, el deshacer y el servidor,
  **sin subir la versión del documento ni migrar**: es un campo opcional que, ausente,
  vale 0. En pantalla se llama «Capo»; en el código «cejilla» sigue siendo el barré
  del índice (`cejillaDe`).
- **El guardado crece en lo mínimo**: la terna `lead` admite un cuarto elemento
  opcional, la cuerda. El rango del punteo baja hasta el Mi2 (MIDI 40,
  `MIN_OFFSET = -31`), y la captura y la edición cortan en el Mi2 absoluto
  (`offsetMasGrave`), no en el relativo a la tonalidad. De paso se arregló que las
  partes **solo de punteo se perdían al guardar** (`tieneAlgo` no las contaba).
- **Acordes con capo**: `chordVoicings` y `digitarAcordes` reciben `capo` y buscan el
  acorde en la guitarra que queda con él (cada cuerda `k` semitonos más aguda). El
  cifrado grande es **el que suena**; la forma va pequeña, «(C)», debajo, y solo
  donde hay diagrama. La posición se nombra desde el capo y la forma en la tonalidad
  de debajo del capo. **El capo no viaja a la IA**: las ideas llegan en grados.
- **La interfaz**: una vista nueva, «Partitura + tab», **con la que se abre**, que
  dibuja la tab dentro del SVG del pentagrama, alineada nota a nota. La clave de sol
  va octavada, como se escribe la guitarra. Hay aire de arriba hasta el Re6 (MIDI
  86): el clic, el arrastre y la tecla `+` paran ahí, y `-` en el Mi2
  (`features/arrange/techo-del-punteo.ts`). ↓/↑ en un hueco de trazos mueven lo que
  no cabe. El panel «Dónde se toca» (`LaCuerda`, en `LoElegido`) solo aparece con la
  tab a la vista. El carril de bloques se abre una cuarta por debajo de la nota más
  grave. El mando del capo (`MandoDelCapo.tsx`) es un `popover` en la barra, siempre
  a la vista.
- **La nota elegida vive en el almacén** (`selectedNoteId`, `elegirNota`;
  `state/nota-elegida.ts`): el mástil enciende su posición con un cuadrado, pinta el
  capo y, en el móvil, se desplaza hasta la nota; si cae fuera del dibujo, lo dice.
- **Descarga `.txt`** (botón «Tab» y desde Canciones) con cabecera título · tonalidad ·
  tempo · capo; el nombre de la parte no se repite si es el del título; el ritmo se
  cuenta solo por el espaciado. «Añadir como parte» lleva el punteo, una sección por
  parte, y avisa si el capo de la canción guardada es otro. `describeSong` cuenta
  las notas.

## Consecuencias

- Nada sale del equipo y no gasta cupo: la regla 4 de `CLAUDE.md` sigue igual. A la
  base solo suben dos números más por canción, el capo y la cuerda de cada nota.
- **Medido a ciegas** ([docs/MEDIR.md](../MEDIR.md)): sobre un segundo corpus de 45
  fragmentos y 578 notas, que no se tocó para ajustar, acierta **el 83,2 %** de las
  notas a la letra y 71 % de los fragmentos enteros. Un primer corpus de 36
  fragmentos y 440 notas dio el 85,9 % (55,6 % en posiciones altas), se usó para
  ajustar los costes y llegó al 97 % sobre él, que **ya no mide nada**. Por zonas,
  el segundo: primera posición, graves y capo, 100 %; posiciones altas, 88,3 %;
  arpegios, 58 %; cambios de posición, 36 %, casi todo digitaciones alternativas
  válidas: prefiere una posición a deslizar. Unas 3 de cada 100 notas salen
  incómodas. El corpus está fuera del repositorio.
- Lo que falla es previsible y está en [docs/ROADMAP.md](../ROADMAP.md): los arpegios
  (repite cuerda dentro de un acorde arpegiado), la manía de poner el Do4 en el
  traste 5 de la tercera, anclas que arrastran cuando hay una posición más fácil, y
  deslizar por una cuerda.
- Desde el [ADR 0247](./0247-un-punteo-que-no-cabe-abajo-se-escribe-como-un-solo.md)
  se mide contra la cuerda que tocaron los guitarristas de GuitarSet, y un punteo
  que no cabe en la primera posición lleva otros costes.
- Solo la afinación estándar: Drop D y las demás pedirían bajar de MIDI 40.
- Una canción antigua se abre igual: sin capo y sin cuerdas, la tab sale de la
  búsqueda.
- El lienzo se desplaza entero cuando le falta alto. Lo destapó la sonda con el
  mástil y Canciones abiertos a la vez.

## Alternativas descartadas

**Elegir el mejor sitio de cada nota por separado.** Es lo más sencillo y deja una
tab que salta de la cuarta cuerda a la primera sin motivo; la mano es lo que importa,
y por eso se busca la fila entera.

**Cobrar el cambio de posición solo por los trastes que recorre.** Fue lo primero:
tres saltos de dos salían más baratos que uno de seis y las frases subían reptando.
El precio fijo por moverse lo arregló.

**Una ventana de cinco trastes con la extensión cobrada aparte.** Se probó y salió
peor: la mano dejaba de cambiar de posición donde un guitarrista cambia.

**Doce trastes, los que se dibujan.** Decir que una nota en el 15 no cabe es mentir.
Veintidós, y el mástil se recorta solo para verse.

**Guardar la cuerda siempre, aunque cambie la altura.** Una cuerda que ya no da esa
nota no señala nada y la tab saldría rota. Se borra al cambiar la altura y se
conserva al transponer.

**Olvidar la cuerda pedida cuando una transposición no cabe.** Se perdería la
decisión de quien tocó; se recoloca y, si vuelve a caber, vuelve.

**Un capo por parte, o por acorde.** Un capo es físico y está en un traste mientras
suena la canción. Es de la canción.

**Subir la versión del documento y migrar.** Un campo opcional que ausente vale 0 no
cambia lo que significa ninguno de los ya guardados, y migrar obligaría a tocar cada
canción de cada cuenta.

**Guardar los cifrados con la forma, o mandar el capo a la IA.** La IA recibe grados,
y la forma es una consecuencia del capo que se calcula aquí.

**Una tabla de tab aparte en la pantalla.** Dos dibujos de la misma frase que hay que
leer por separado y que se desalinean; dentro del SVG del pentagrama van nota a nota.

**Entrar por audio a MIDI.** Se apunta como idea ([ROADMAP](../ROADMAP.md)), no se
hace ahora: un plugin como Polygraph o MIDI Guitar, por Web MIDI desde el DAW —con
MPE daría hasta la cuerda—, o Basic Pitch en el navegador para la toma. Quien decide
la cuerda hoy es el algoritmo o el dedo sobre la pantalla.
