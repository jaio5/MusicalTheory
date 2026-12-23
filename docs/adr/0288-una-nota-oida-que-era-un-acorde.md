# ADR 0288 — Una nota oída que era un acorde se cambia por él

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0287](./0287-un-acorde-oido-que-era-una-nota.md)

## Contexto

El adr/0287 cambia un acorde oído por la nota que era. Faltaba la vuelta: en una
toma leída como punteo, un acorde rasgueado entre las notas sale como una nota
más, y ponerlo en su sitio pedía borrarla y partir a mano el acorde de debajo.

## Decisión

**Una nota oída lleva en «Lo elegido» el botón «Era el acorde …»**, con el
nombre del acorde que va a escribir (`noteAsBlock` y `gradoDeLaNota` en
`arrangement.ts`, `LoElegido.tsx`). Al pulsarlo:

- la nota se va y entra **el acorde de la escala que tiene esa fundamental**: un
  Sol en Do mayor es el `V`;
- **el acorde que sonaba debajo se parte**: se queda con lo de antes y lo que le
  quedaba después sigue en otro bloque igual, así que nada se corre de compás;
- entra en el pulso entero más cercano —un acorde no empieza a medio pulso— y
  dura lo que la nota, al menos un pulso y sin pasar de donde acababa el de
  debajo. Justo al final de los acordes, se añade detrás;
- es un solo cambio para «Deshacer», y el acorde nuevo queda elegido: desde ahí
  se cambia por otro si no era ese.

**No se ofrece** si la nota se escribió a mano, si no es de la escala, si cae más
allá del último acorde —dejaría un hueco— o si los bloques nuevos no caben en la
parte.

## Alternativas descartadas

- **Preguntar qué acorde era.** Es un paso más para lo que casi siempre es el de
  la escala; el que no lo sea se cambia en el mismo panel, que se queda abierto
  con el acorde elegido.
- **Sustituir entero el acorde de debajo.** Borra lo que sonaba antes y después
  de la nota.
- **Buscar el acorde entre todos los que contienen la nota.** Una nota es la
  fundamental, la tercera o la quinta de tres acordes de la escala, y no hay con
  qué elegir; la fundamental es lo que el motor de tono suele dar de un rasgueo.

## Consecuencias

- Las notas alteradas no tienen vuelta: se borran y se escribe el acorde a mano.
- Lo de «suele dar la fundamental» no está medido.
- Comprobado en Chromium con una melodía grabada por el micro falso: el Sol del
  primer pulso ofrece «Era el acorde G», lo escribe y deshacer devuelve la nota.
  Partir un acorde de debajo lo cubren las pruebas; no se ha probado con una
  guitarra.
