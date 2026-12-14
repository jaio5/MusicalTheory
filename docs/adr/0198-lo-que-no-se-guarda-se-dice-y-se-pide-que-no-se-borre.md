# ADR 0198 — Lo que no se guarda se dice, y se pide que no se borre

Fecha: 2026-12-13 · Estado: aceptada · Ajusta:
[ADR 0118](./0118-la-cancion-vive-en-este-navegador-y-se-dice.md) (la canción vive
en este navegador)

## Contexto

La canción de componer se guarda sola en IndexedDB (`IndexedDbLienzo`,
`state/session-storage.ts`) y Canciones lo dice: «Tu canción se guarda sola en este
navegador» (ADR 0118). Una revisión de la aplicación del 12 de diciembre de 2026
encontró dos maneras de perderla sin que nadie se enterase:

- **Un guardado que fallaba se callaba.** `guardarElLienzo` terminaba la escritura
  con `.catch(() => {})`: con el almacenamiento bloqueado o el disco lleno, el
  lienzo seguía en memoria, todo parecía ir bien y al recargar no había nada.
- **Lo guardado era «lo que se puede tirar».** Nadie pedía
  `navigator.storage.persist()`. Sin eso, Safari borra lo que escribe una página
  tras siete días de uso del navegador sin visitarla, y todos los navegadores lo
  tiran antes que nada cuando falta disco. Sin cuenta, la canción solo vive ahí.

## Decisión

**Que no se pueda guardar se dice.** El almacén del montaje lleva `noSeGuarda`, que
pone y quita `guardarElLienzo`: se enciende al primer fallo de una racha y se apaga
en cuanto un guardado sale bien. Componer lo enseña en una franja, como lo que
llega de otra pestaña (`NoSeGuarda`, `app/screens/componer/avisos.tsx`): «Este
navegador no deja guardar la canción: si recargas o cierras la pestaña, se pierde.
Descarga una copia para no perderla», con **Descargar una copia** y **Vale**. Es la
misma copia `.caos.json` de Canciones, y la baja `descargarLaCopia`
(`state/descargar-la-cancion.ts`), que ahora usan los dos.

- **Una vez por racha.** Quien cierra el aviso y sigue escribiendo no lo ve volver a
  los 300 ms del siguiente intento; si un guardado sale bien y luego otro falla,
  vuelve a salir.
- **Lo que falla al contárselo a otra pestaña no cuenta**: lo de aquí ya está
  guardado.
- **Sin tonalidad no se ofrece la copia**, que no se podría bajar; la frase sigue
  siendo verdad. Durante una toma se calla, como los demás avisos.

**Y se pide que no se borre al guardar la primera canción con algo dentro**
(`pedirAlNavegadorQueNoLoBorre`, `state/session-storage.ts`): un acorde o una nota,
no una parte vacía. Si ya está concedido no se vuelve a pedir, y lo que conteste el
navegador no cambia nada más: guardar funciona igual, solo dura menos.

## Alternativas descartadas

- **Pedirlo con un botón en Canciones** («Que este navegador no la borre»). Sin
  sorpresas, pero solo protege a quien lo pulse, y quien no sabe que Safari borra
  lo guardado no lo va a pulsar.
- **Pedirlo al guardar en Chrome y Safari, y en Firefox solo con el botón.** Firefox
  es el único que enseña un permiso, pero separarlo pide distinguir el navegador
  por su nombre o por cómo se porta, y las dos cosas cambian sin avisar.
- **Pedirlo al abrir la aplicación.** En Firefox sería un permiso antes de haber
  escrito nada, sin que se sepa qué se guarda.
- **Avisar en cada fallo.** Con el almacenamiento bloqueado falla cada guardado, y
  el aviso volvería cada vez que se toca la canción.

## Consecuencias

En Firefox, quien escribe su primer acorde ve una vez el permiso de guardar datos
de forma persistente. Chrome lo concede o lo niega en silencio, según cuánto se ha
usado la página. **Que lo conceda Safari no está comprobado**; tampoco cuánto dura
ahí lo guardado cuando lo niega.

Lo que no cambia: una canción sigue sin sobrevivir a borrar los datos del sitio ni
pasa a otro aparato. Para eso siguen la copia y, con plan, la cuenta.
