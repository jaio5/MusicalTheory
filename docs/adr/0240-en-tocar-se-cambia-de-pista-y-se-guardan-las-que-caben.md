# ADR 0240 — En «Tocar» se cambia de pista, y a la cuenta suben las que caben

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0207](./0207-tocar-canciones-la-tablatura-corre-con-el-video.md)

## Contexto

Una canción para seguir guardaba **solo la pista que se eligió al montarla**
(adr/0207): quien quería tocar el bajo de una canción que montó con la guitarra
tenía que volver a subir el fichero y montarla otra vez, y perdía la coincidencia
con el vídeo que ya había ajustado. Estaba apuntado en el ROADMAP como «Cambiar de
pista», pendiente de decidir si se guardaba el fichero entero. El 21 de diciembre
de 2026 se decidió que sí.

Dos cosas lo acotan. El cuerpo de una petición tiene su techo en 128 KB
(`server/request-body.ts`), que es una defensa y no un descuido, y la tablatura,
en base64, tiene el suyo en 110 KB (`MAX_FICHERO`). Y la tablatura suele ser la
transcripción de una obra de otro: cuanto más sube, más hay que revisar antes de
abrir al público.

## Decisión

- **Con la canción abierta se cambia de pista** desde «Más» → «La pista», si el
  fichero trae más de una. La tablatura se vuelve a abrir con ella —así una
  batería o una flauta se pintan con su pentagrama, que se decide al abrir— y se
  para lo que sonaba; la coincidencia con el vídeo es de la canción y no cambia.
- **A la cuenta suben las pistas que caben en el tope de siempre**, la que se toca
  delante y las demás en su orden; las que no caben se sueltan desde el final
  (`quedarseConLasQueCaben`, en `media/hoja-importada.ts`). Si alguna se queda
  fuera, se dice cuántas han cabido. La elegida va siempre; si ella sola pesa de
  más, no se guarda y se dice, como antes.
- **Cambiar de pista en una guardada vuelve a subir la tablatura** con la nueva
  delante: `PUT /api/tutoriales` acepta `fichero`, medido como al crearla, y sin
  él sigue sin tocar la tablatura. Al volver a abrirla se abre por la primera, que
  es la última que se tocó. Los cambios van en fila para que dos seguidos no
  lleguen al revés.
- **No hay migración**: la columna `fichero` es la misma y una canción guardada
  antes, con su única pista, se abre igual y no ofrece cambiar.

## Consecuencias

- A la base sube más de una obra ajena que antes: hasta 110 KB de tablatura por
  canción, con varias pistas, en vez de una sola. Sigue privada de la cuenta, sale
  en su exportación y se borra con ella. Queda apuntado en
  `docs/PARA-PUBLICAR.md` y `docs/LEGAL-PARA-REVISAR.md`, y la política de
  privacidad dice «las pistas».
- Una canción con muchas pistas no las guarda todas: en el aparato en que se montó
  siguen todas hasta que se cierra, y al volver solo están las que cupieron.
- Comprobado en Chromium, a 1280 y a 390, con un Guitar Pro de tres pistas hecho
  aquí y una cuenta de prueba contra el Postgres local: cambiar a la tercera
  repinta la tablatura; guardar sube las tres; cambiar al bajo manda un `PUT` con
  la tablatura; al reabrir se abre por el bajo y ofrece las tres. Sin errores en
  la consola. **Sin probar** con un Guitar Pro de los que circulan, en un teléfono
  de verdad ni en Safari. Uno que no cabe entero se probó después en Node con
  alphaTab de verdad, sin pantalla ni cuenta: ocho pistas y 284 KB se quedan en
  dos bajo el tope, con la elegida delante, y se reabre con todos sus compases.

## Alternativas descartadas

**Subir el fichero entero, levantando el techo de la petición para esta ruta.**
Es lo que se pidió a la letra. Pero un Guitar Pro de banda puede pasar del mega:
treinta por cuenta son decenas de megas de obras ajenas en la base, y el techo de
128 KB es la única puerta por la que entra algo de tamaño libre. Con las que caben
se cambia de pista en casi todas las canciones sin tocar esa defensa.

**Guardar el fichero entero solo en el navegador.** No sube nada más, pero cambiar
de pista dejaría de funcionar en otro aparato y al borrar los datos del navegador,
que es justo cuando se nota.

**Una columna `pista` con el índice elegido.** Evita volver a subir la tablatura
al cambiar, y pide una migración en producción para ahorrar una subida de cien
kilobytes que pasa pocas veces.

**Cambiar de pista sin volver a abrir la tablatura** (`renderTracks`). No para lo
que suena, pero el perfil de la tira —tablatura o pentagrama— se decide al abrir,
y pasar de una guitarra a una batería dejaba la tira en blanco.
