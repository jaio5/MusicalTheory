# ADR 0147 — El tema sigue al sistema, y la barra se queda con lo suyo

Fecha: 2026-10-27 · Estado: aceptada · Sustituye en parte a
[ADR 0010](./0010-tema-claro-por-defecto.md) y
[ADR 0070](./0070-la-sala-encendida.md) (el oscuro como tema de casa), matiza
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md)
(dónde está el micro) y [ADR 0140](./0140-preparar-la-beta.md) (dónde está el
rótulo de la beta). Va con el rediseño de
[ADR 0142](./0142-menos-chapa.md).

## Contexto

La barra de arriba llevaba lo mismo en todas las pantallas: la marca, las cuatro
pantallas, el micro con su mando de elegir cuál, el conmutador de tema, el avatar
y, desde 80 rem, la pastilla «Versión de prueba». En privacidad, en los planes o
en el profesor, el micro era un botón que encendía algo que nadie iba a usar; el
tema, un botón que casi nadie pulsa más de una vez; y la beta se decía en la barra
y en el pie de la portada.

El tema era oscuro salvo que se pidiera claro, sin mirar `prefers-color-scheme`
«a propósito»: la sala de ensayo es de noche. Quien tiene el equipo en claro de
día llegaba a una pantalla negra y tenía que encontrar el sol en la barra.

## Decisión

**1. El tema sigue al sistema mientras no se elija nada.** Sin preferencia
guardada manda `prefers-color-scheme`, también si cambia con la página abierta.
Elegido a mano, se guarda «claro» u «oscuro» —los dos: el oscuro ya no es la
ausencia de preferencia— y manda eso.

- El guion del `<head>` (`GUION_TEMA` en `state/theme.ts`) pone siempre
  `data-tema`, también en oscuro, y se queda escuchando al sistema mientras no
  haya nada guardado. Vive en el guion y no en el conmutador porque el conmutador
  está dentro de un desplegable casi siempre cerrado.
- `globals.css` no cambia: `:root` sigue siendo el oscuro de partida —es lo que se
  ve sin JavaScript y en el servidor—, y `color-scheme` lo lleva cada bloque de
  tema.
- La escena de la portada sigue siendo de noche en los dos.

**2. El tema sale de la barra y entra en el desplegable de la cuenta.** La
esquina de la barra es un solo botón redondo:

- con cuentas y sesión, el avatar, con los cuatro sitios de `/cuenta`, el tema y
  salir;
- con cuentas y sin sesión, la silueta, con «Entrar o crear tu cuenta» y el tema
  (antes era un enlace directo a `/registro`: se paga un clic para entrar);
- sin cuentas en esta copia, el propio conmutador de tema, sin desplegable.

**3. El micro, solo donde se escucha**: `/componer`, `/afinar` y las unidades de
tocar (`kind: 'play'`). **Y mientras está abierto, en todas**: el micro es uno y
sobrevive a navegar (0079), y escondido seguiría escuchando sin un botón con el
que cerrarlo. Las unidades de oído no lo llevan: suenan, pero se contestan
pulsando y no abren el micro. **Una de tocar, solo si está abierta**: cerrada o
sin el plan no hay nada que tocar. Lo dice la unidad al pintarse abierta
(`state/micro-de-la-unidad.ts`), porque saberlo desde la barra era traerse el
temario a todas las rutas.

**4. «Versión de prueba» sale de la barra.** Queda en el pie de la portada y en
una línea al final de `/cuenta`, que la página lee en el servidor con `enBeta()`.

## Alternativas descartadas

- **Un tercer estado, «sistema», en el conmutador.** Obliga a pasar por el que no
  quieres para volver al que sí, y nadie entiende qué hace el tercer clic. Lo del
  sistema es lo que hay antes de pulsar; volver a él es borrar los datos del
  sitio, y quien eligió a mano no suele querer volver.
- **Seguir al sistema desde CSS** (`@media (prefers-color-scheme: light)` sobre
  `:root:not([data-tema])`). Funciona sin JavaScript, pero duplica los dos bloques
  del claro de `globals.css` y deja dos sitios que mantener iguales; la aplicación
  no funciona sin JavaScript de todas formas.
- **El tema en una pantalla de «Ajustes».** Una pantalla para una sola opción, y
  otro destino en la navegación.
- **El tema en el pie de cada pantalla.** Las pantallas de trabajo no tienen pie:
  miden lo que mide la ventana.
- **Dejar el micro en todas y apagarlo donde no sirve.** Un botón apagado que no
  se explica es peor que ninguno, y ocupa lo mismo.
- **Cerrar el micro al salir de una pantalla que escucha.** Rompe lo que el 0079
  arregló: pasar de afinar a componer sin volver a pedir permiso.
- **Contar las unidades de oído como pantallas que escuchan.** Ninguna abre el
  micro; el botón no cambiaría nada de lo que pasa en ellas. Si una llega a
  escuchar, es una línea en `seEscuchaAqui` (`app/AppShell.tsx`).

## Consecuencias

- Con el sistema en claro y nada guardado, la primera visita es clara. Los
  guiones que hacen capturas sin guardar la clave salen en el tema del navegador
  de pruebas, que para Chromium sin opciones es claro: hay que fijar
  `colorScheme` en el contexto o guardar la clave.
- La barra tiene 44 px más de sitio en todas las pantallas, y en las que no
  escuchan, 88 más. Los cortes de la marca medidos con el tema dentro se quedan:
  ahora sobran.
- Quien no ha entrado tarda un clic más en llegar a `/registro` desde la barra.
- El micro se busca donde se usa: quien abre la aplicación por el profesor no lo
  ve hasta ir a componer, afinar o una unidad de tocar.
