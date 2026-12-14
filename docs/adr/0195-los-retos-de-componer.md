# ADR 0195 — Los retos de componer, y afinar cuerda a cuerda

> **La franja la sustituye [ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md):** el reto es una píldora en la barra de componer. Los ocho retos no cambian.

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0190](./0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md) (se entra
tocando) y [ADR 0192](./0192-la-toma-te-dice-que-hiciste.md) (la toma te dice qué
hiciste) · Se apoya en: [ADR 0028](./0028-componer-tambien-cuenta.md) (componer
también cuenta) y [ADR 0065](./0065-lo-que-se-abre-desde-una-fila-que-se-desplaza-es-un-popover.md)
(lo que se abre encima no empuja)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que aprender y componer
**se sientan como un juego guiado**. Componer ya entra tocando y dice después qué
hiciste (ADR 0190, ADR 0192). Lo que faltaba es **lo de antes**: quien no sabe
música abre componer y no sabe por dónde empezar. Tampoco sabe afinar, y con la
guitarra desafinada todo lo demás suena mal.

## Decisión

### Ocho retos en orden, y cada uno se comprueba con la canción

`core/music/retos.ts` trae una lista cerrada de ocho:

1. Afina la guitarra.
2. Tu primer acorde.
3. Tres acordes distintos.
4. Acaba en casa.
5. Tensión y vuelta.
6. Una melodía encima.
7. Estrofa y estribillo.
8. Tócala entera.

Cada reto tiene un título, una frase con qué hacer y una pista.

**Se superan haciéndolo, no pulsando «hecho».** `retosCumplidos` mira la canción.
Tres acordes distintos han de estar en la misma parte. Acabar en casa mira el
último acorde de la canción (I o i), aunque la última parte sea solo punteo. Tensión y vuelta es un V justo antes de
la casa, dentro de una parte. La melodía pide cuatro notas o más
(`NOTAS_DE_UNA_MELODIA`).

Dos retos no se ven en la canción, y llegan como logros que apunta quien los ve
pasar. **Afinar** lo apunta el afinador con las seis cuerdas buenas. **Tócala
entera** lo apunta el ensayo al llegar al final, el mismo momento en que ya suma
a la meta del día (`use-ensayo.ts`).

El reto de ahora es **el primero sin cumplir**. Se pueden cumplir otros
antes, que no se exige el orden, pero se propone.

### Lo conseguido se queda, en este navegador

`state/retos.ts` guarda lo conseguido y los logros en `localStorage`, como la
numeración. **No sube a la cuenta**: es el primer camino de quien empieza, no
avance, y el avance de verdad (XP, racha, medallas) ya lo lleva `progress`.

**Un reto conseguido no se pierde** al borrar la canción. Lo roto o lo de otra
versión se lee sin romper nada: se queda lo que se reconoce (`leerLosRetos`).

### Una línea encima de la canción

`features/learn/RetoDeAhora.tsx` se monta en `/componer`, debajo de los avisos y
en los cuatro espacios. Es **una línea**: «Reto 3 de 8: Tres acordes distintos».
Al abrirla, flotando sobre la canción sin empujarla (`Disclosure flotante`), salen:

- qué hacer;
- la pista;
- el enlace a afinar, si toca;
- los ocho retos, con los conseguidos en verde y con su marca.

Al conseguir uno se dice, en verde y por la región viva: «Reto conseguido: Tu
primer acorde». Si se consiguen varios a la vez, se dicen juntos. «Vale» lo quita.
Con los ocho conseguidos, la franja se va.

**Lo que llega con la canción guardada se apunta callado.** Quien tenía una
canción de antes de los retos no tiene que oír seis enhorabuenas seguidas por
algo que hizo hace un mes. La señal es `llegada` (`state/arrangement-store.ts`), la
canción que llegó entera y ya hecha: la guardada al cargar el lienzo, una abierta
de la lista, una copia, la de otra pestaña. Mientras lo que se ve sea esa misma,
no se ha hecho nada aquí. **El historial de deshacer no sirve**: abrir una
canción de la lista también apila, y felicitaba por todo lo que traía. Usar una
idea sí cuenta como hecho aquí. La enhorabuena se olvida al salir de componer.
Los logros se dicen
siempre, porque llegan de algo que se acaba de hacer. **Durante una toma se
calla**, como los demás avisos de componer.

### Afinar cuerda a cuerda

En `/afinar`, `CuerdasDeLaAfinacion` señala la cuerda que toca, de la sexta a la
primera. Debajo, una línea dice qué hacer: «Empieza por la 6.ª (E grave): tócala
al aire y gira la clavija hasta que diga que está afinada», y luego «Ahora la 5.ª
(A). Van 1 de 6».

**Una cuerda cuenta cuando se queda afinada 800 ms seguidos**
(`AFINADA_SEGUIDA_MS`). Al girar la clavija la aguja pasa por el cero de camino, y
eso no es estar afinada. Por eso **la marca verde «afinada» de cada cuerda sale
solo cuando cuenta**; mientras está en el cero sin haber llegado, dice «déjala
sonar», y si se apaga antes, no queda marca. Con todas buenas lo dice y apunta el logro. Otra
afinación empieza de cero.

## Alternativas descartadas

- **Un botón de «hecho» en cada reto.** Es más fácil de escribir y no enseña
  nada. Que se supere haciéndolo es lo que lo hace juego y no lista de tareas.
- **Retos sin orden, todos a la vista.** Es lo que pasaba con el banco entero, y
  es el problema que se quería quitar. Ocho a la vez son otra vez demasiados
  mandos.
- **Guardarlos en la cuenta.** Habría pedido una migración y un campo nuevo en el
  avance para algo que se hace una vez. Con cuenta, en otro navegador se vuelven a
  ver los retos. Eso es lo que se pierde, y es poco.
- **Un mapa con casillas.** El plan lo nombraba. Ocho pasos caben en una lista,
  y un mapa pide arte, sitio y otra pantalla. Se queda para cuando haya más
  retos que ocho.
- **Exigir el orden de las cuerdas al afinar.** Afinar la primera antes no tiene
  nada de malo. Se propone el orden y cuenta cualquier cuerda buena.
- **Dar la cuerda por buena en cuanto marca «afinada».** Pasar por el cero al
  girar la clavija la daría por buena sin estarlo.

## Consecuencias

- Componer tiene una línea más arriba, de 44 px. Se va con los ocho conseguidos.
- **Los retos no están medidos con personas.** Que ocho sean los buenos, y en
  este orden, es una apuesta que tiene que contestar `docs/VALIDAR.md`.
- Los tests de la pantalla de componer dan los ocho por conseguidos para que la
  franja no se cruce con lo que miran. La franja se prueba en su fichero.
