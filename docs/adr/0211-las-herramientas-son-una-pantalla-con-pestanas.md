# ADR 0211 — Las herramientas son una pantalla con pestañas

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0144](./0144-afinador-profesor-y-legales.md) (afinar y nada más) · Se apoya en:
[ADR 0171](./0171-la-tablatura-del-punteo-y-el-capo.md) (el capo)

## Contexto

De las herramientas de quien toca, solo el afinador tenía pantalla. El metrónomo
era un triángulo y un número en la barra de componer, con el tempo en un panel, y
la cejilla una pastilla con un desplegable en la barra de la hoja. Quien quería
practicar con metrónomo tenía que entrar en componer, y la cejilla no enseñaba lo
único que hace falta entender de ella: que suena lo mismo y se toca con otras
formas.

Se enseñaron bocetos de las tres como una sola pantalla con pestañas, y de dos
afinadores. Se eligió el de la nota grande —el que ya hay— y la pantalla con
pestañas.

## Decisión

**`/afinar` se llama «Herramientas» y lleva tres pestañas: Afinador, Metrónomo y
Cejilla. Se ve una.**

- Las pestañas son un `ui/Segmentado`: tres botones con `aria-pressed` en un grupo
  con nombre, como los demás conmutadores de la aplicación.
- **Se entra por el afinador**, que no cambia: las cuerdas, la afinación y el
  botón. Sigue sin tonalidad, acordes ni sugerencias; lo vigila el mismo test.
- **El afinador se esconde sin desmontarse** al cambiar de pestaña: conserva qué
  cuerdas iban ya afinadas. **El micro no se cierra**, como no se cierra al cambiar
  de pantalla ([ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md)): se ve y se apaga en la
  barra.
- **El metrónomo entero** (`features/metronome/MetronomoEntero.tsx`): el tempo en
  grande, los pulsos del compás que se encienden, menos y más de uno en uno, un
  deslizador, los pulsos por compás, «Marcar el pulso» y un botón de empezar y
  parar. Usa el tempo y el compás de siempre (`session-store`), así que lo que se
  pone aquí es lo que lleva la canción. Al salir de la pestaña se calla.
- **La cejilla** (`features/arrange/Cejilla.tsx`): menos y más, el mástil con un
  botón por traste y, si la canción tiene acordes y tonalidad, «Suena» y «Lo tocas
  como». Es la cejilla de la canción, la misma de `MandoDelCapo`, y cada cambio es
  un paso del deshacer.
- **El metrónomo y la cejilla se descargan al pedirlos** (`lazy`): la cejilla se
  trae el almacén de la canción, y quien viene a afinar no lo paga.

## Alternativas descartadas

- **Tres rutas** (`/metronomo`, `/cejilla`). Tres entradas más en una navegación
  que ya está en el límite de lo que cabe abajo en un teléfono.
- **Un `tablist` de ARIA.** Pide flechas, foco itinerante y paneles enlazados; la
  aplicación ya resuelve «una de varias» con `Segmentado` en todas partes y quien
  usa lector de pantalla ya lo conoce.
- **El afinador del clavijero** (el otro boceto). Más vistoso, pero no se lee a un
  metro y se complica con otras afinaciones y otros instrumentos.
- **Cerrar el micro al dejar la pestaña del afinador.** Sería la única parte de la
  aplicación donde el micro se cierra solo; el mando de la barra ya lo enseña.
- **Reutilizar `Metronome.tsx` aquí.** Es un mando de barra: lo que se cambia está
  detrás de un panel, y a un metro no se lee.
- **Dejarla con el nombre «Afinar»**, con un metrónomo y una cejilla dentro. Fue
  la primera versión, para no tocar la navegación; se descartó al verla.
- **Cambiar la dirección a `/herramientas`.** Rompe los enlaces guardados y lo que
  ya apunta a `/afinar` —el recorrido, el humo, la analítica— por un nombre que
  nadie escribe.

## Consecuencias

- **La pantalla se llama «Herramientas»** en la navegación, la cabecera, el título
  de la página y la portada. La dirección sigue siendo `/afinar`.
- En la barra de abajo de un teléfono de 320 px el rótulo ocupa su hueco entero,
  de borde a borde: cabe, sin aire. Medido a 320, 390, 700 y 1024.
- La pestaña elegida no se guarda ni va en la dirección: al volver se entra por el
  afinador.
- La cejilla de esta pantalla cambia la canción que haya abierta en componer.
- Hay dos metrónomos, el de la barra y este, sobre el mismo tempo. Si suenan los
  dos a la vez en dos pestañas del navegador, no se coordinan.
- Visto en Chromium a 390 × 844 y a 1280 × 800 contra el servidor de producción:
  las tres pestañas cargan sin errores de consola, nada desborda y todo lo que se
  pulsa mide 44 px. Ahí salió que diez trastes en una fila no caben en un teléfono:
  el mástil de la cejilla va en dos filas por debajo de `sm`. No está visto en
  Safari ni en Firefox, ni oído el metrónomo, ni medido el peso de la ruta.
