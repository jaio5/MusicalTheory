# ADR 0289 — La barra de la hoja sale de dónde cambian los acordes

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0246](./0246-la-hoja-de-un-audio-empieza-en-el-primer-acorde.md)

## Contexto

La hoja de acordes que «Tocar» saca de un vídeo o un sonido propio pone el uno
del primer compás donde entra el primer acorde (adr/0246). Es una suposición: si
lo oído entra a mitad de compás —una anacrusa, o un fichero cortado— todas las
barras van corridas, y no había manera de arreglarlo: «Que coincidan» mueve
cuándo empieza la tablatura, no dónde cae la barra.

Medido con los acompañamientos de GuitarSet quitándoles por delante uno, dos o
tres pulsos (`pnpm medir:compas`), la barra quedaba en su sitio en 11 de 261
pasadas de ajuste y 14 de 120 a ciegas.

## Decisión

**La primera barra se busca en los cambios de acorde** (`anacrusaDe`, en
`core/tutorial/hoja-de-lo-oido.ts`). Un acorde suele entrar con el compás:

- se cuenta en qué pulso del compás —contando desde el primer acorde— entra un
  acorde en los primeros ocho compases, cada pulso una vez;
- si en un pulso que no es el primero entran **al menos dos más** que en el
  primero y más que en cualquier otro, la barra está ahí; si no, se queda en el
  primer acorde, como hasta ahora;
- la hoja **sigue empezando en el primer acorde** (`empiezaEnMs` no cambia) y abre
  con un **compás corto** de esos pulsos, que alphaTab sabe escribir y leer
  (`\ac` en alphaTex, y sobrevive al Guitar Pro);
- la pantalla lo dice —«abre con un compás corto de 2 pulsos»— y ofrece
  **«Empezar el compás en el primer acorde»**, que la reescribe sin buscar la
  barra y se conserva al cambiar a la mitad o al doble.

Los ocho compases y la ventaja de dos se eligieron mirando a los guitarristas de
ajuste (00 a 03); los otros dos se pasaron una vez, después.

| Conjunto, con el tempo bien leído | Sin quitar nada | Quitando 1 | Quitando 2 | Quitando 3 |
| --------------------------------- | --------------- | ---------- | ---------- | ---------- |
| Ajuste, antes                     | 87 de 88        | 2 de 88    | 3 de 85    | 6 de 88    |
| Ajuste, ahora                     | 88 de 88        | 82 de 88   | 83 de 85   | 82 de 88   |
| **Ciego, antes**                  | 36 de 42        | 4 de 39    | 6 de 41    | 4 de 40    |
| **Ciego, ahora**                  | 38 de 42        | 26 de 39   | 31 de 41   | 27 de 40   |

## Alternativas descartadas

- **Empezar la hoja antes, con silencios hasta el primer acorde.** No pierde nada,
  pero necesita sitio antes del primer acorde y un fichero que empieza sonando no
  lo tiene: el principio de la sincronía no baja de cero.
- **Empezar la hoja en la primera barra y no escribir lo de antes.** Tira los
  acordes de la anacrusa.
- **Buscar la barra en los acentos del sonido.** El tempo ya sale de la curva de
  ataques y acierta en dos de cada tres tomas; el acento del uno en un rasgueo no
  se distingue ahí del de los demás pulsos, y no hay con qué medirlo sin clic.
- **Mirar todos los cambios de la canción.** Con las tomas de ajuste da lo mismo
  o algo peor: un tempo leído con un poco de error corre los cambios un pulso
  entero a partir de unos ocho compases.
- **Mover la barra con un solo cambio de ventaja.** Con todas las tomas de
  ajuste movía más barras que estaban bien.

## Consecuencias

- A ciegas, de las 42 pasadas sin anacrusa con el tempo bien leído, una que
  estaba bien se mueve y tres que estaban mal se arreglan; con anacrusa, 84 de
  120 quedan en su sitio donde antes quedaban 14. Contando también las tomas con
  el tempo mal leído, sin anacrusa se queda igual (52 de 59, cuatro se mueven y
  cuatro se arreglan) y con anacrusa pasa de 22 a 100 de 177.
- **Lo que la medida no dice**: son acompañamientos de veinte a cuarenta
  segundos, a 4/4, tocados contra un clic con una acústica, y la «anacrusa» es un
  recorte del fichero, no una entrada escrita así. Una canción entera con otros
  instrumentos no está medida, y un 3/4 se sigue escribiendo a cuatro.
- Con menos de tres cambios de acorde en ocho compases no hay con qué decidir y
  la barra se queda en el primer acorde.
- El compás corto es el primero para «Que coincidan» y para repetir un trozo: se
  cuenta como un compás más.
- Comprobado en Chromium con un sonido sintético que entra dos pulsos antes de la
  barra: dice «abre con un compás corto de 2 pulsos», la hoja se abre con ese
  compás y los cambios caen en las barras, sin errores en la consola. Sin probar
  en Safari ni con una grabación de verdad subida desde un teléfono.
