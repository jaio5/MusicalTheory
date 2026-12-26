# ADR 0308 — El humo y los recorridos se repiten en WebKit

Fecha: 2026-12-26 · Estado: aceptada · Amplía:
[ADR 0307](./0307-los-recorridos-se-hacen-en-la-ci.md)

## Contexto

El humo y los recorridos corrían solo en Chromium. Safari es WebKit, y en un
iPhone lo es cualquier navegador; el sonido es lo que más cambia de un motor a
otro. En el equipo de trabajo WebKit no arranca —le faltan bibliotecas del
sistema—, así que nunca se había abierto la aplicación con ese motor.

## Decisión

**La CI repite el humo y los cuatro recorridos con el WebKit de Playwright**
(`HUMO_NAVEGADOR=webkit`), en el mismo trabajo y contra el mismo servidor.

- **El micrófono se pone desde dentro.** WebKit no tiene dispositivo falso ni
  deja dar el permiso desde fuera. El guion cambia `getUserMedia` por una función
  que devuelve el WAV sonando en bucle por un `AudioContext`
  (`microfonoDeUnWav`). Lo que viene detrás —el worklet, el análisis, la
  pantalla— es lo que corre de verdad en ese motor.
- **Se cambia en el prototipo, `MediaDevices.prototype`.** Puesta en el objeto
  `navigator.mediaDevices`, WebKit seguía llamando a la suya.
- **El contexto se despierta dentro del gesto**, antes del primer `await`.
- **En WebKit la toma se acepta con duda.** El WebKit de Playwright para Linux no
  trae `MediaRecorder`: la toma no se graba ni se relee (adr/0234), la pantalla
  dice «Este navegador no puede grabar sonido» y queda lo oído en vivo, que marca
  con «?» lo que no tiene claro. El recorrido pide ahí los cuatro acordes aunque
  lleven la marca. En Chromium, que relee con el modelo, tienen que salir limpios.

## Lo que se vio la primera vez

Las dieciocho rutas abren en WebKit a los tres anchos sin errores ni nada fuera
de alcance. El afinador da por afinada la sexta, la hoja sacada de un sonido se
pinta y la lección se termina. La toma escribe los cuatro acordes por el camino
de en vivo.

## Alternativas descartadas

- **Dejar los recorridos de micrófono fuera de WebKit.** Son justo los que
  prueban lo que cambia entre motores.
- **Poner `getUserMedia` de pega también en Chromium.** Su dispositivo falso pasa
  por el `getUserMedia` de verdad y por el permiso; cambiarlo sería probar menos.
- **Exigir en WebKit los acordes sin duda.** No se puede con ese binario: sin
  grabadora no hay relectura.
- **Firefox.** Pesa menos entre quienes tocan con el teléfono; queda fuera.

## Consecuencias

- Lo que rompa una pantalla o el análisis en vivo en WebKit no se puede juntar.
- **No es Safari.** Es el mismo motor en Linux, sin grabadora y sin los códecs de
  un iPhone: grabar la toma, releerla y descargarla en Safari sigue sin probarse,
  y sigue pidiendo un teléfono de verdad.
- El trabajo `humo` tarda algo más de un minuto más.
