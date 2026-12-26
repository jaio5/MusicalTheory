# ADR 0307 — Los recorridos se hacen en la CI, con un WAV por micrófono

Fecha: 2026-12-26 · Estado: aceptada · Amplía:
[ADR 0121](./0121-la-base-de-los-tests-se-migra-una-vez-y-el-reloj-corre-aparte.md)

## Contexto

La cobertura está en el cien por cien y el humo abre cada ruta de la compilación
de producción en tres anchos. Ninguna de las dos cosas pulsa un botón en un
navegador: la cobertura dice que cada línea corre en alguna prueba, y el humo que
la página contesta y no escribe errores. Que tocar acabe escrito en la canción,
que el afinador oiga una cuerda o que una lección se pueda terminar se comprobaba
a mano en cada cambio, con el Chromium y el micrófono falso de la skill
`arrancar`. Si uno de esos caminos se rompía, la CI seguía en verde.

## Decisión

**Cuatro recorridos corren en cada empujón, detrás del humo y contra el mismo
servidor** (`scripts/recorridos.mjs`):

- **Tocar y que salga escrito.** Cuatro acordes por el micrófono en `/componer`;
  al parar, los cuatro están en «Lo que ya llevas».
- **Afinar una cuerda.** Un mi grave en `/afinar`; dice «Está afinada» y que es
  la sexta al aire.
- **Sacar la hoja de un sonido.** El mismo sonido, subido en `/tocar`; lee sus
  acordes y la hoja se pinta.
- **Hacer una lección.** La primera de la primera unidad, hasta «Lección hecha»,
  y el camino cuenta sus puntos al volver.

Cada uno falla también si la consola escribe un error.

- **El micrófono es un WAV que escribe el propio guion**, con senos y dos
  armónicos: no se guarda sonido en el repositorio. Chromium lo repite en bucle,
  así que la toma graba algo más que la vuelta entera y se pide que estén los
  cuatro acordes, no su orden.
- **La lección no lleva las respuestas escritas.** Contesta la primera opción;
  cuando falla, la lección dice cuál era la buena y la repite al final, y a la
  segunda acierta. Pasa por acertar y por fallar, y no se rompe cuando cambia el
  temario.
- **Un navegador por recorrido y los cuatro a la vez**: el WAV se dice al
  arrancar el navegador. Tardan unos veinte segundos.

## Lo que encontró al escribirlo

La salida `standalone` no trae `public/`, y el `Dockerfile` no la copiaba: su
comentario decía que no había carpeta pública. La hay desde que viven en ella la
letra de alphaTab (adr/0207) y los pesos del modelo de acordes (adr/0233). Con la
imagen del `Dockerfile`, la tablatura de `/tocar` no se pintaba y los acordes los
leían las plantillas. El humo no lo veía porque ninguna ruta pide esos ficheros
al abrirse. Ahora el `Dockerfile` y la CI copian `public/`. En Vercel no pasaba:
sirve `public/` por su cuenta.

## Alternativas descartadas

- **El corredor de pruebas de Playwright (`@playwright/test`).** Da informes,
  reintentos y trazas, y es un paquete más y otra configuración. Cuatro
  recorridos caben en un guion como el del humo, con la biblioteca que ya está.
- **Hacer la unidad entera.** Las lecciones de «Practica» y «Úsalo» traen otros
  tipos de pregunta, y un guion que los conteste todos hay que tocarlo cada vez
  que el temario gana uno. Con la primera lección se prueba el camino completo:
  enseñar, preguntar, corregir, repetir, acabar y guardar.
- **Guardar una guitarra de verdad en el repositorio.** Probaría otra cosa —si el
  motor acierta—, que se mide aparte con grabaciones que no viven aquí
  (`docs/MEDIR.md`). Esto vigila que las piezas encajen, no la precisión.
- **Un trabajo aparte en la CI.** Tendría que compilar otra vez o pasar la
  compilación de un trabajo a otro; el del humo ya tiene el servidor levantado.

## Consecuencias

- Un cambio que rompa uno de los cuatro caminos no se puede juntar.
- Los recorridos buscan los mandos por su nombre: cambiar «Parar y escribirlo» o
  «Lección hecha» pide tocar el guion.
- No prueban Safari ni Firefox, ni una guitarra en una habitación. La señal es
  limpia y el navegador es Chromium.
