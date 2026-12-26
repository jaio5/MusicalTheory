# ADR 0305 — La especie que escribe la IA se lee también como en un cifrado

Fecha: 2026-12-23 · Estado: aceptada · Amplía:
[ADR 0208](./0208-la-ia-lee-la-cancion-entera-y-opina.md) y
[ADR 0294](./0294-la-novena-sobre-la-sexta-o-la-septima.md)

## Contexto

El adr/0294 dejó dicho que la IA no se había examinado con `C69` ni `Cmaj9`. El
23 de diciembre de 2026 se examinó contra `gpt-6-luna` ([MEDIR.md](../MEDIR.md),
«4 bis»), y salió algo que no es de esas dos especies:

- **Las lee bien**: preguntada por una estrofa con `I(seisNueve)` e `I(major9)`,
  dijo sus cinco notas en 6 de 6 pasadas. En 3 de las 6 las llamó «C seisNueve»
  y «C major9», con el nombre con el que viajan.
- **Al escribirlas pone el sufijo del cifrado**, `maj9` o `6/9`, y no el nombre
  con el que las lee. El dominio solo aceptaba el nombre: quitaba la especie y
  dejaba la tríada. En 5 pasadas de dos peticiones que pedían una novena, ninguna
  la trajo. Unas veces la variante se caía por ser igual que la parte; otras
  pasaba **como tríadas, con un porqué en pantalla que prometía el `C6/9`**.

El prompt de la canción no nombra las especies —no cabe: está en su tope
(adr/0115)— y el esquema de la respuesta las deja como texto libre.

## Decisión

**La especie de una variante o de un cambio se lee por su nombre o por su sufijo
de cifrado** (`especieEscrita`, en `core/music/chords.ts`).

- Los sufijos salen de las mismas tablas con las que la aplicación escribe el
  cifrado (`7`, `maj7`, `m7b5`, `sus4`, `6`, `69`, `maj9`…), y hay seis de
  cancionero aparte (`6/9`, `M7`, `M9`, `min7`, `min`, `+`).
- La mayúscula cuenta: `M7` es séptima mayor y `m7`, menor.
- Lo que no es ninguna se sigue quitando, y el acorde queda en su tríada.
- El prompt no cambia.

## Consecuencias

- Con el cambio, las mismas dos peticiones traen la novena en 7 de 8 pasadas
  (3 de 4 y 4 de 4). El examen general, con los cuatro casos nuevos, 24 de 25 en
  una pasada. Unas 55 llamadas y 0,011 $. Un solo modelo.
- Vale para todas las especies, no solo las dos nuevas: un `7` o un `m7`
  escritos así también se perdían.
- Sigue pudiendo pasar una variante cuyo porqué promete algo que el acorde no
  lleva, si el modelo escribe una especie que no existe: el porqué no se
  comprueba contra los acordes.
- «Dame otra manera de tocar la estrofa sin perder el color» sobre la estrofa de
  bossa trajo una variante en 3 de 9 pasadas; en las demás no escribió ninguna o
  devolvió la misma estrofa, que el dominio tira por repetida. Cinco
  redacciones del prompt, probadas el 26 de diciembre de 2026, no lo mueven
  (de 0 de 9 a 5 de 9): lo lee como tocar los mismos acordes de otra forma, y
  el prompt se queda como estaba ([MEDIR.md](../MEDIR.md), «4 bis»).
- **El consejo decía a veces «C seisNueve»**: es el nombre con el que la especie
  viaja en la canción, y el modelo lo copia. Lo que se pinta pasa por
  `conLasEspeciesComoSeCifran`, que lo deja en `C69`, y `V(dominant7)` en `V7`;
  solo los nombres que no son palabras de músico —`menor` o `sexta` se quedan—.
  Comprobado con las frases que contestó el modelo, no con una pasada nueva.
- No lo ha leído ni oído un músico.

## Alternativas descartadas

- **Decirle al modelo los nombres de las especies en el prompt.** No cabe en el
  tope, y subirlo baja los cupos de los planes (adr/0115).
- **Cerrar `especie` con un enumerado en el esquema.** Es lo limpio, pero el
  esquema viaja en cada llamada y veinte nombres pesan como una frase del prompt;
  el modo estricto de un proveedor y el de otro no lo tratan igual.
- **Tirar la variante si su especie no existe.** Se pierde una idea que casi
  siempre vale sin el adorno (adr/0208).
- **Mandarle la canción con los sufijos** (`I(69)`, `ii(m7)`) en vez de con los
  nombres. Leería y escribiría con las mismas palabras pero cambia lo que ve el modelo en todas las canciones, y con eso
  lo ya medido de la forma, el hilo y el papel: pide volver a pasar esos
  exámenes.
- **Comprobar el porqué contra los acordes**, buscando cifrados en la prosa. Es
  leer texto libre con una expresión regular para afirmar algo de música.
