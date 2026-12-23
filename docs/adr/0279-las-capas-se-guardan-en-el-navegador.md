# ADR 0279 — Las capas se guardan en el navegador, con la canción de quien mira

Fecha: 2026-12-23 · Estado: aceptada · Amplía:
[ADR 0278](./0278-las-capas-se-graban-encima-de-la-cancion.md) y
[ADR 0081](./0081-el-lienzo-se-guarda-solo-en-el-navegador.md) · Ajusta:
[ADR 0023](./0023-grabar-solo-el-sonido.md)

## Contexto

Las capas vivían en la pestaña (adr/0278): una voz grabada sobre la canción se
perdía al recargar. La canción, en cambio, se guarda sola en el navegador
(adr/0081), una por quien mira. El adr/0023 dejaba dicho que guardar sonido
pedía antes decidir cuánto se guarda y qué se borra.

## Decisión

**Las capas se guardan en IndexedDB, bajo la misma clave que el lienzo de quien
mira** (`state/capas-guardadas.ts`, `claveDelLienzo`): sin cuenta, o la huella de
cada cuenta.

- **Cuánto**: hasta cuatro capas de tres minutos por dueño (adr/0278), en enteros
  de 16 bits (`aPcm16`): unos 17 MB por capa entera, 70 con las cuatro.
- **El sonido y su ficha van aparte.** El sonido no cambia nunca; la ficha
  —volumen, interruptor, ajuste— cambia con cada toque, y junta reescribiría
  megas. Guardar sigue al almacén (`seguirGuardando`): la capa nueva entera, de
  la que cambia solo su ficha, y la quitada se borra.
- **Cambian de dueño con la canción** (`guardarElLienzoDeQuienMira`): al salir de
  una cuenta se quedan guardadas en ella y dejan de oírse; al entrar, vuelven las
  suyas. Si lo escrito sin cuenta se va con la cuenta, sus capas también, y se
  borran de sin cuenta.
- **Qué se borra, y cuándo**: una capa, al quitarla; todas las de una cuenta, al
  borrar la cuenta (`olvidarElLienzoDe`); y **todas las de la canción de ahora al
  abrir otra canción** —de la lista o de una copia—, **preguntando antes**
  (`useAntesDeBorrarLasCapas`): la canción de antes vuelve con «Deshacer» y la
  grabación no. Lo eligió quien usa la aplicación.
- **Si el navegador no deja escribir**, las capas siguen sonando y el mando lo
  dice: «al recargar se perderán».
- **No salen del equipo.** No hay subida, y la canción que se guarda en la cuenta
  va sin capas (regla 4). La página de privacidad lo cuenta.

## Consecuencias

- Mirado en Chromium con el micrófono falso, en 390: se graba una capa, se le
  baja el volumen y se atrasa 10 ms; tras recargar sigue ahí con su volumen y su
  ajuste, y suena; al quitarla, el almacén queda vacío. Sin errores en la
  consola.
- La base del navegador sube a la versión 3. Subirla no borra nada.
- **Es por navegador**: una capa grabada en el portátil no está en el teléfono,
  aunque la canción sí lo esté con cuenta.
- **Sin cuenta, las oye cualquiera que use ese navegador sin cuenta**, como ve la
  canción (adr/0081). Es sonido, no grados: la página de privacidad lo dice.
- Dos pestañas no se cuentan las capas: la de una aparece en la otra al
  recargar. Si entre las dos pasan de cuatro, se leen las cuatro primeras.
- Usar una idea, cambiar la tonalidad o editar la canción no borran las capas:
  es la misma canción. Si cambian los compases, la capa sigue entrando en el
  compás uno y lo demás puede no cuadrar; se quita a mano.
- No está probado en Safari, donde lo guardado sin visitar la página siete días
  se borra salvo que conceda la persistencia (adr/0198), que se pide al guardar
  la primera capa.

## Alternativas descartadas

- **Guardarlas crudas, en coma flotante.** El doble de sitio para una diferencia
  que no se oye.
- **Comprimirlas** (Opus con `MediaRecorder`, o un codificador propio). Diez
  veces menos sitio, pero habría que decodificar cada capa al abrir, el formato
  cambia con el navegador y la grabadora de la entrada da muestras, no un
  fichero. Con cuatro capas de tope, 70 MB caben.
- **Junto al lienzo, en su misma ficha.** El lienzo se reescribe con cada nota
  que se mueve.
- **Borrarlas sin preguntar al abrir otra canción.** Una grabación se perdería
  sin aviso, y el deshacer de la canción no la devuelve.
- **Dejarlas hasta que se quiten a mano.** Sonarían encima de otra canción.
- **Una clave por canción.** El lienzo no tiene identidad de canción: es «lo que
  hay delante» (adr/0081). Dársela es otra decisión, y más grande.
- **Subirlas a la cuenta.** El audio no sale del dispositivo.
