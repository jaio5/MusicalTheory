# ADR 0152 — Los acordes se miden con guitarras reales, y el motor se queda

Fecha: 2026-10-30 · Estado: aceptada · Amplía:
[ADR 0107](./0107-los-armonicos-se-miden-en-su-serie.md) (la cifra que daba era
de guitarra sintética) y [ADR 0017](./0017-escuchar-la-grabacion-entera.md) (el
diferido gana un último paso)

## Contexto

Hasta aquí, todo lo medido del motor de acordes salía de guitarras sintéticas de
Karplus-Strong y de una tarde con una guitarra de verdad. La sintética tiene
justo los armónicos que se le pusieron, así que la cifra del 90–99 %
([adr/0107](./0107-los-armonicos-se-miden-en-su-serie.md)) decía que el modelo
era coherente consigo mismo, no que acertara.

Con el banco por tiempo (`core/music/medir-por-tiempo.ts`, [MEDIR.md](../MEDIR.md))
se pasó el motor por dos conjuntos de guitarras reales anotados por otros:

- **GuitarSet** (CC BY 4.0): seis guitarristas, una acústica, dos micros —un
  Neumann U-87 y la pastilla—. Los guitarristas 00 a 03 son el conjunto de
  **ajuste** (240 tomas por micro); el 04 y el 05, el **ciego**, que no se miró
  hasta congelar cada candidato.
- **Guitar-TECHS**, `P1_chords` (Zenodo 14963133, CC BY 4.0): una eléctrica, 28
  tandas de acordes de una especie —mayores, menores, séptimas, disminuidos,
  aumentados— grabadas a la vez con el ampli por micro (`micamp`) y por línea
  (`directo`), un acorde cada cuatro segundos. Las etiquetas salen del MIDI de la
  pastilla hexafónica; 78 de 1053 acordes no casan con su especie y quedan como
  hueco.

La primera línea base, la del motor de serie el 27 de octubre, sobre el ajuste:
**la tríada bien escrita, por tiempo, el 53 % con el U-87 y el 62 % con la
pastilla**, casi todo con «?» y con un defecto a la vista: un `C#` de diez
segundos salía `C# C#5 C# C#5…`, y un punteo escribía 75 acordes por minuto.

La pregunta era si había otro motor que acertara bastante más, o si el de serie
se quedaba con algún arreglo.

## Decisión

**Se queda el motor de serie, con un paso más al final del diferido: el pegado de
subconjuntos** (`pegarSubconjuntos`, en `audio/offline-chords.ts`).

Dos acordes seguidos **con la misma fundamental y las notas de uno dentro de las
del otro** —`C#` y `C#5`, `C` y `Cmaj7`— son el mismo acorde leído a ratos con
una nota de más o de menos: se pegan en uno, que empieza donde el primero, y se
escribe **la cifra que más ha durado** sumando todas sus apariciones del grupo; en
un empate, la de más notas. `C` y `Am` no se pegan aunque compartan dos notas:
cambia la fundamental, y eso es un cambio de acorde.

**El croma en vivo no cambia.** El pegado necesita saber cuánto dura cada lectura,
y en vivo no se sabe hasta que acaba.

### El techo, dicho claro

**Con una guitarra acústica real, el motor escribe bien la tríada un 55–60 % del
tiempo.** Lo que hace bien es avisar: de lo que escribe mal, el 98–99 % lleva
«?», y lo afirmado y falso es medio tramo por minuto. Es un motor honesto y poco
certero, y ningún candidato de los medidos lo mueve más de unos puntos.

### Las cifras

Columnas del banco: tríada y exacto **por tiempo** (WCSR), lo escrito con «?», de
lo mal escrito cuánto con «?», tramos sin «?» y mal por minuto, y milisegundos de
análisis por segundo de audio.

**Ajuste** (GuitarSet 00–03). La fila de serie es la línea base de antes; la de
pegado, la de ahora, regenerada con el código de este cambio:

| Motor               | Micro    | Tríada | Exacto | Con ? | Fallos con ? | Seguro y falso/min | Escritos en punteo/min |
| ------------------- | -------- | ------ | ------ | ----- | ------------ | ------------------ | ---------------------- |
| Serie               | U-87     | 53 %   | 38 %   | 97 %  | 98 %         | 0,8                | 76                     |
| Serie               | Pastilla | 62 %   | 47 %   | 96 %  | 98 %         | 0,9                | 74                     |
| **Serie + pegado**  | U-87     | 55 %   | 41 %   | 98 %  | 99 %         | 0,5                | 67                     |
| **Serie + pegado**  | Pastilla | 66 %   | 53 %   | 97 %  | 99 %         | 0,3                | 63                     |
| NNLS + pegado       | U-87     | 54 %   | 39 %   | 97 %  | 99 %         | 0,3                | 49                     |
| NNLS + pegado       | Pastilla | 65 %   | 56 %   | 90 %  | 97 %         | 0,9                | 47                     |
| basic-pitch, mín. 3 | U-87     | 58 %   | 53 %   | 74 %  | 79 %         | 2,3                | 6                      |
| basic-pitch, mín. 3 | Pastilla | 59 %   | 54 %   | 73 %  | 79 %         | 2,1                | 6                      |

Los milisegundos del ajuste no valen: se midieron con hasta dieciséis análisis a la
vez.

**Ciego** (GuitarSet 04–05), una sola pasada con cada candidato congelado:

| Motor              | Micro    | Tríada | Exacto | Con ? | Fallos con ? | Seguro y falso/min | ms/s |
| ------------------ | -------- | ------ | ------ | ----- | ------------ | ------------------ | ---- |
| Serie              | U-87     | 52 %   | 41 %   | 97 %  | 98 %         | 0,8                | 9,2  |
| Serie              | Pastilla | 59 %   | 49 %   | 95 %  | 98 %         | 1,0                | 9,6  |
| **Serie + pegado** | U-87     | 54 %   | 43 %   | 98 %  | 99 %         | 0,4                | 9,1  |
| **Serie + pegado** | Pastilla | 62 %   | 53 %   | 97 %  | 98 %         | 0,5                | 9,4  |
| NNLS + pegado      | U-87     | 54 %   | 41 %   | 97 %  | 99 %         | 0,6                | 12,6 |
| NNLS + pegado      | Pastilla | 60 %   | 52 %   | 92 %  | 96 %         | 1,3                | 12,9 |
| basic-pitch        | U-87     | 60 %   | 54 %   | 77 %  | 77 %         | 3,7                | 101  |
| basic-pitch        | Pastilla | 59 %   | 53 %   | 76 %  | 78 %         | 3,3                | 96   |

**Guitar-TECHS** (eléctrica, en ciego para todos):

| Motor              | Entrada | Tríada | Exacto | Con ? | Fallos con ? | Seguro y falso/min | ms/s |
| ------------------ | ------- | ------ | ------ | ----- | ------------ | ------------------ | ---- |
| Serie              | Micro   | 82 %   | 78 %   | 96 %  | 99 %         | 0,1                | 10,7 |
| Serie              | Directo | 83 %   | 79 %   | 94 %  | 98 %         | 0,2                | 10,1 |
| **Serie + pegado** | Micro   | 82 %   | 79 %   | 98 %  | 99 %         | 0,1                | 12,4 |
| **Serie + pegado** | Directo | 84 %   | 81 %   | 96 %  | 99 %         | 0,1                | 11,2 |
| NNLS + pegado      | Micro   | 83 %   | 80 %   | 93 %  | 98 %         | 0,3                | 13,3 |
| NNLS + pegado      | Directo | 83 %   | 80 %   | 90 %  | 97 %         | 0,3                | 13,1 |
| basic-pitch        | Micro   | 84 %   | 77 %   | 69 %  | 87 %         | 0,9                | 125  |
| basic-pitch        | Directo | 82 %   | 75 %   | 71 %  | 85 %         | 1,1                | 124  |

En Guitar-TECHS cada acorde suena cuatro segundos solo y limpio, y por eso todos
pasan del 80 %: mide si un motor sabe leer un acorde que se le pone delante, no si
sigue una canción. GuitarSet es la cifra que se parece a tocar.

### Lo que dice el pegado

En el ciego, **la tríada por tiempo sube de 52 a 54 % con el U-87 y de 59 a 62 %
con la pastilla, y lo afirmado y falso baja a la mitad** —de 0,8 a 0,4 y de 1,0 a
0,5 por minuto—. Cuesta lo mismo: unos 9 ms por segundo de audio, dos minutos de
grabación en poco más de un segundo. En Guitar-TECHS no estorba. Es un arreglo
pequeño, pero va en la buena dirección en los dos conjuntos y los dos micros, y no
tiene contrapartida medida.

## Alternativas descartadas

- **Croma NNLS** (Mauch y Dixon, 2010): el espectro explicado como una suma de
  notas, en vez de plantillas sobre el croma. Se prototipó entero (`core/nnls.ts`,
  `audio/nnls.ts`), con el mismo pegado y la misma programación dinámica para que
  la diferencia fuera la lectura. **Empata** —54 y 60 % en el ciego, contra 54 y
  62 %— y **cuesta un 35 % más** (12,7 ms/s contra 9,3). Con la pastilla avisa
  peor: lo afirmado y falso pasa de 0,5 a 1,3 por minuto. Se retira el prototipo.
- **basic-pitch** (Spotify, Apache-2.0): una red pequeña que transcribe notas,
  corriendo en el navegador con tfjs y su backend wasm; las notas se leían con el
  mismo `readChord`. **En GuitarSet su cifra no vale**: se entrenó con GuitarSet,
  así que el ciego no es ciego para ella. En Guitar-TECHS, que no vio, **no gana**
  —82–84 % de tríada como el de serie—, **afirma en falso 0,9–1,1 tramos por
  minuto contra 0,1**, su «?» marca solo el 85–87 % de los fallos (el 77–78 % en
  GuitarSet), y **cuesta unas diez veces más**: 124 ms por segundo de audio, y
  tres dependencias con tfjs dentro. Se retira el prototipo con sus dependencias.
- **CREPE y SPICE**: detectan **un tono** cada vez. Son modelos monofónicos, como la
  autocorrelación del afinador, y un acorde son varias notas a la vez. No se
  midieron.
- **Essentia.js**: tiene croma y reconocimiento de acordes ya hechos, pero es
  **AGPL-3.0**. Una aplicación que se publica y se cobra tendría que abrir su
  código entero. No se midió.
- **madmom**: el código es BSD, pero **los modelos entrenados van con licencia no
  comercial** (CC BY-NC-SA). Y es Python: correría en un servidor, y el audio no
  sale del equipo. No se midió.
- **BTC y ChordMini** (que lo sirve): transformadores de reconocimiento de acordes
  en PyTorch, entrenados con canciones mezcladas. Traerlos al navegador es
  convertir y medir un modelo entero sin saber si una guitarra sola se parece a
  sus datos; llevar el audio a su servidor rompe la regla 4. No se midieron.
- **Pedir cuatro ventanas por acorde (`minFrames` 4), en vez de dos.** Lo afirmado
  y falso baja mucho —0,2 y 0,3 por minuto en el ajuste— pero **la tríada por
  tiempo cae de 53 a 46 % con el U-87 y de 62 a 56 % con la pastilla**: se tira
  acordes de verdad que duran poco. Tres ventanas con el pegado se quedó a medio
  camino (53 y 64 %) sin ganar en nada que importe más.
- **Pegar solo las quintas** (`C#5` dentro de `C#`, y nada más): da casi lo mismo
  que pegar cualquier subconjunto en el ajuste (55 y 66 %) con lo afirmado y falso
  algo más alto con la pastilla (0,5 contra 0,3). Se queda la regla general, que
  además cubre `C` y `Cmaj7`.
- **Quitar la tonalidad de la programación dinámica**: en GuitarSet no cambió ni
  un tramo, al decimal, con ningún motor. Se deja como está, porque tampoco
  estorba.

## Consecuencias

- **El conjunto ciego de GuitarSet se ha gastado una vez.** Lo que se ajuste a
  partir de aquí ya no se puede medir limpio con él: hace falta otro conjunto, o
  las tomas propias de [MEDIR.md](../MEDIR.md) con una guitarra apartada.
- La línea base de [MEDIR.md](../MEDIR.md) y de
  [AUDIO-PITCH.md](../AUDIO-PITCH.md) es la de serie con pegado.
- El techo del 55–60 % es del croma con plantillas: subirlo de verdad pide otra
  manera de oír, no otro ajuste. Ninguna de las medidas lo pide todavía con más
  fuerza que lo que ya da la duda: casi todo lo dudoso se pregunta.
- Se retiran `@spotify/basic-pitch`, `@tensorflow/tfjs` y
  `@tensorflow/tfjs-backend-wasm`, con el override y el `core-js` de
  `pnpm-workspace.yaml` que traían.
- El conversor de Guitar-TECHS (MIDI hexafónico a `etiquetas.csv`) se queda fuera
  del repositorio, junto al banco: el conjunto ya está convertido y su
  `etiquetas.csv` viaja con el audio.
