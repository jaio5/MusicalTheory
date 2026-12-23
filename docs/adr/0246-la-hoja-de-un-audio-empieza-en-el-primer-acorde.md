# ADR 0246 — La hoja sacada de un sonido empieza en el primer acorde

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0242](./0242-tocar-saca-los-acordes-de-un-video-o-un-sonido-propio.md) ·
Ajustada por: [ADR 0289](./0289-la-barra-sale-de-donde-cambian-los-acordes.md)

## Contexto

La hoja de acordes que «Tocar» saca de un vídeo o un sonido propio contaba los
pulsos desde el principio del fichero (adr/0242): el uno del primer compás era
el segundo cero, y un silencio, una cuenta o alguien hablando al principio se
escribían como compases en blanco y dejaban las barras corridas lo que durase
esa entrada. Los acordes caían entre pulsos y se redondeaban al más cercano.

Componer ya pone el compás uno de una grabación donde entra su primer acorde
(`state/escribir-una-grabacion.ts`), y la sincronía de «Tocar» ya sabe decir en
qué momento del medio empieza la tablatura (`inicioMs`).

## Decisión

**La hoja empieza donde entra el primer acorde, y de ahí cuenta los pulsos.**

- `hojaDeLoOido` no escribe lo de antes y devuelve `empiezaEnMs`; al abrir la
  canción, ese es el `inicioMs` de su sincronía. No hay nada nuevo que guardar:
  viaja con la canción como el de cualquier otra.
- **El primer acorde se trae a donde de verdad suena** (`desdeQueSuena`). El
  modelo de acordes mira alrededor de cada ventana y lo da por empezado antes:
  con una toma que abre con 2,5 s de silencio lo ponía en 2,18. Se lleva al primer
  análisis que suena, con el retardo del motor de tono descontado, y queda en
  2,55. Si antes ya sonaba otra cosa —una batería, una voz—, se queda donde estaba.
- Quien la saca lo lee: el primer compás empieza donde entra el primer acorde, y
  si la canción no entra ahí se mueve en «Que coincidan».

## Consecuencias

- Sigue siendo una suposición. Una canción que entra en anacrusa, o cuyo primer
  acorde se lee tarde, lleva las barras corridas; lo arreglan los mandos de
  «Que coincidan», que ya existían.
- Los cambios de acorde caen en su pulso solo si el tempo leído es el de la
  canción (adr/0230, adr/0245).
- Una hoja guardada antes de esto sigue como estaba: empieza en el cero.
- Comprobado en Chromium a 1280 con la toma de GuitarSet precedida de 2,5 s de
  silencio: «Empieza en 0:02,55», 16 compases en vez de 17, y el compás marcado
  cambia cada 1,58 s desde ahí, que es lo que dura a 152. Sin errores en la
  consola. **Sin probar** con una canción entera que abra con otros instrumentos,
  en un teléfono ni en Safari.

## Alternativas descartadas

**Dejar el cero en el principio del fichero.** No pide nada, y deja las barras
donde no significan nada.

**Buscar el compás en el audio.** Haría falta un detector de partes fuertes, que
no hay, y un conjunto a ciegas para medirlo, que se gastó con el del tempo
(adr/0230).

**Escribir la entrada como una anacrusa en la tablatura.** Lo que dura no es un
número entero de figuras: habría que redondearlo, y el redondeo descoloca toda la
hoja respecto al sonido.
