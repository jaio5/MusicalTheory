# ADR 0309 — La precisión de los acordes tiene candado, con grabaciones dentro

Fecha: 2026-12-26 · Estado: aceptada · Amplía:
[ADR 0233](./0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md) y
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)

## Contexto

Lo que acierta el motor de acordes con guitarras de verdad se mide a mano, con
bancos de varios gigas que viven fuera del repositorio (`docs/MEDIR.md`). Las
pruebas dicen que el motor hace lo que su código dice, no que oiga bien: un
cambio en el espectro, en el modelo o en cómo se juntan los tramos podía bajar
el acierto diez puntos y pasar todos los comprobantes. Los recorridos de la CI
(adr/0307) tocan senos limpios y tampoco lo ven.

Hasta ahora ningún sonido iba en un commit, y `.gitignore` cierra el paso a
cualquier fichero de audio: la regla es que el sonido de quien toca no sale de
su equipo.

## Decisión

**Siete tomas de GuitarSet viven en el repositorio, y la CI comprueba en cada
empujón que lo que acierta el motor con ellas no baja** (`pnpm candado`,
`scripts/candado-de-precision.ts`).

- **Qué grabaciones.** Seis acompañamientos y un punteo de los guitarristas 04 y
  05, por el micro de aire: rock, bossa, funk, jazz y cantautor, 2,8 minutos. El
  modelo no se entrenó con ellos. GuitarSet es CC BY 4.0: se puede repartir
  diciendo de quién es, y lo dice `grabaciones/LICENCIA.md`.
- **En FLAC.** Pesan 5,5 MB en vez de 15, y al descomprimirlas salen las mismas
  muestras: medidas así dan lo mismo que el WAV original, cifra por cifra.
- **Se mide con el guion del banco**, `medir-tomas.ts`: el motor y los pesos que
  sirve la aplicación.
- **Qué se vigila.** El acierto por tiempo, con el acorde exacto y con la tríada,
  no puede bajar más de dos puntos; lo afirmado en falso sin «?» y lo escrito en
  el punteo no pueden subir más de 0,4 por minuto. El motor es determinista: la
  holgura es para que un cambio que mueve un tramo no pida apuntar de nuevo.
- **El suelo se mueve a mano**, con `pnpm candado --apuntar`, y va en el commit:
  quien lo baja lo dice. Si mejora, el guion avisa para apuntarlo.
- **La excepción en `.gitignore` es de esa carpeta y de ese formato.** La regla
  de que el audio de quien toca no se sube sigue igual: estas no son de nadie que
  use la aplicación.

## Alternativas descartadas

- **Bajar el banco en la CI.** Son 3,7 GB en Zenodo: cada pasada dependería de
  un servidor ajeno y tardaría minutos.
- **WAV.** Sin dependencia de `ffmpeg`, pero 15 MB para siempre en cada clon.
- **Remuestrear a 22 kHz para que pesen la mitad.** Medido: el motor da otras
  cifras (62 % frente a 66 % con diez tomas), porque no es lo que lee la
  aplicación.
- **Leer el FLAC por el camino de `medir-tomas` para lo comprimido.** Remuestrea
  a 48 kHz, y la cifra cambia (52,6 % frente a 48,8 %) y dependería de la versión
  de `ffmpeg` de cada equipo.
- **Grabaciones propias.** No hay ninguna con sus acordes anotados por otro, y
  anotarlas uno mismo mide lo que uno cree que tocó.
- **Guardar el banco ciego que queda sin tocar** (`P3_music`, `P2_chords` de
  Guitar-TECHS). Vigilarlo en cada empujón lo gastaría: los guitarristas 04 y 05
  ya estaban gastados (adr/0152).
- **Una prueba de Vitest.** Tardaría en cada `pnpm test` y pediría `ffmpeg` para
  pasar los seis comprobantes en cualquier equipo.

## Consecuencias

- Un cambio que empeore los acordes con estas tomas no se puede juntar sin decir
  que lo hace.
- **La cifra no es la de la aplicación**: 48,8 y 54,4 % con estas siete, frente a
  63 y 70 % del banco ciego entero. Avisa de que algo se ha movido; cuánto, lo
  dice el banco.
- Siete tomas se pueden sobreajustar. Un cambio del motor se sigue midiendo con
  el banco entero antes de darlo por bueno.
- El clon pesa 5,5 MB más, y `pnpm candado` pide `ffmpeg`.
- Solo vigila los acordes de una grabación. La tablatura del punteo, el tempo y
  el compás siguen midiéndose a mano.
