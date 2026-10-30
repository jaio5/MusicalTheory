# ADR 0143 — La portada en cuatro apartados

Fecha: 2026-10-27 · Estado: aceptada · Aplica a la portada el
[ADR 0142](./0142-menos-chapa.md); no toca la escena de los
[ADR 0069](./0069-la-portada-es-una-escena-de-pixel.md),
[0071](./0071-la-sala-va-a-sangre-detras-del-titular.md) y
[0073](./0073-las-pantallas-llenan-el-ancho.md)

## Contexto

La portada (`app/page.tsx`) tenía ocho apartados y unas mil palabras escritas en
el JSX, contadas con el pie, la barra y las respuestas plegadas. Mirada a 390 y a
1440 px:

- **Una pregunta frecuente decía cosas falsas.** «¿Cuánto cuesta?» hablaba de
  «tres planes desde 4,99 €» y de «unas preguntas al profesor al día». Los de pago
  son dos (`PAID_PLANS`), y lo gratis son quince preguntas al mes
  (`FREE_MONTHLY_ALLOWANCE`) y como mucho tres en un día (`dailyAiRequests`).
- **Lo mismo, dicho tres veces.** «Tu audio no sale de aquí» estaba en la
  entradilla, en el texto del afinador y en un apartado entero. «Graba lo que
  tocas» era otro apartado de tres líneas que acababa diciéndolo otra vez.
- **Seis apartados con la misma forma**: el titular grande a la izquierda y un
  párrafo a la derecha. En cuatro de ellos la columna de la derecha solo llevaba
  texto.
- **Debajo del botón, tres lemas con un punto de latón** delante de cada uno.
  Eran puntos de adorno que no indicaban ningún estado, y «0 bytes de audio
  enviados» repetía la entradilla.
- **Cuatro tarjetas con 60 a 80 palabras cada una**, y debajo de cada una un
  «Abrir X», que era lo único que se podía pulsar.
- **La despedida repetía el botón del encabezado**, «Empezar una canción», y el
  «Abrir» de la barra era un tercer botón que llevaba al mismo sitio.
- Los dos botones principales estaban escritos a mano y ya no se parecían al de
  `ui/Button`.

## Decisión

**El encabezado y, debajo, cuatro apartados: lo que se prueba, lo que se ve,
adónde se va y lo que se pregunta.** Se quedan en unas 350 palabras.

1. **El encabezado**: el titular, la entradilla y los dos botones, hechos con
   `estiloBoton`. Se quitan los tres lemas. La entradilla es uno de los dos sitios
   donde se dice que el audio no sale del equipo.
2. **El afinador** (`#probar`), con una frase que explica además que en componer
   se graba. Absorbe el apartado de grabar. Se quita el enlace «Con otra
   afinación…», porque ya lo dice la tarjeta de Afinar.
3. **La rueda**, en una frase.
4. **Las cuatro pantallas** (`#pantallas`): el titular sin la frase que llevaba
   debajo, y cada tarjeta con el nombre y una línea. **La tarjeta entera es el
   enlace**, con `.superficie` y `.tarjeta-pulsable`. Por eso la franja va sobre
   el hielo: sobre la blanca la tarjeta se quedaría en su borde (`ESTILO.md`).
5. **Las preguntas** (`#preguntas`), con el titular encima y no al lado. Se suma
   «¿Mi audio sale de aquí?», que es el otro sitio donde se dice lo de la
   privacidad, y se arregla «¿Cuánto cuesta?» con las cifras de `core/billing`.
   El test de la portada saca las cifras de allí y falla si dejan de cuadrar.

Solo dos apartados conservan las dos columnas: el afinador y la rueda, que llevan
al lado algo que se toca. El orden lo decide qué fondo necesita cada uno: hielo
(afinador), blanco (rueda), hielo (tarjetas), blanco (preguntas).

**Sin despedida.** «Empezar una canción» sale una sola vez. El «Abrir» de la barra
pasa a ser un enlace de texto, para quien ya conoce la casa. En la barra,
«Privacidad» se cambia por «Preguntas», porque ese apartado ya no existe.

**«Versión de prueba» solo sale en el pie**: es una decisión del usuario, y en la
aplicación la tiene también `/cuenta`.

## Consecuencias

- La escena de píxel, el velo, la barra que aparece al bajar y el marco a todo lo
  ancho siguen como estaban. `escena-portada.css` no cambia.
- Desaparece el ancla `#privacidad` de la portada. Nada enlazaba a ella; la de
  `/cuenta#privacidad` es otra.
- Las respuestas dicen menos: la de los acordes ya no cuenta el ejemplo del La
  menor ni la de las inversiones, y se quita «¿Sirve con guitarra eléctrica?».
  Ese detalle está en `docs/AUDIO-PITCH.md` y en la propia pantalla de componer.

## Alternativas descartadas

**Quedarse con la despedida y quitar el botón del encabezado.** El encabezado es
lo que se ve sin bajar, y en un teléfono la despedida está a varias pantallas.

**Mantener la despedida como único botón repetido.** Se podía hacer, pero sumaba
otro apartado con titular y párrafo y más de cuarenta palabras para repetir una
acción que ya está arriba.

**Dejar las tarjetas como columnas con la raya de arriba, sin caja.** El ADR
0142 quita la caja de las listas que se leen. Estas cuatro no se leen: se
pulsan, y una zona pulsable sin borde no parece pulsable.

**Meter el apartado de privacidad en el pie.** El pie son enlaces. Una promesa
escondida ahí no se lee, y la pregunta frecuente ya contesta a quien la busca.
