# ADR 0181 — El pedido guarda lo que se aceptó, y se confirma por correo

Fecha: 2026-11-17 · Estado: aceptada, **provisional hasta la revisión de un abogado**
y **sin ejecutar contra Stripe** · Completa:
[ADR 0105](./0105-la-pasarela-y-los-precios-por-pais.md) y
[ADR 0174](./0174-el-webhook-atiende-facturas-y-riesgo-y-avisa-del-impago.md)

## Contexto

Para cobrar a un consumidor a distancia, `docs/LEGAL-PARA-REVISAR.md` (puntos 1.2 y 2)
recoge lo que faltaba:

- **No había condiciones de contratación**, solo las de uso de una beta gratis, que
  decían «Es gratis y no se te pide ninguna tarjeta» —y un test lo exigía—.
- **El precio no decía «IVA incluido»** (LSSI-CE art. 10.1.f; TRLGDCU art. 97.1.e).
- **El botón decía «Activar el plan Básico»**, no que es un pedido con obligación de
  pago (TRLGDCU art. 98.2: si no, el consumidor no queda obligado).
- **No se guardaba qué condiciones aceptó cada cuenta ni cuándo**, y la prueba es del
  empresario (arts. 97.5 y 98.9).
- **No se confirmaba el contrato** en soporte duradero (art. 98.7; sin ella es
  anulable, art. 100): Link manda recibo y factura, no las condiciones del titular.

## Decisión

**Provisional hasta que lo revise un abogado.**

- **Las condiciones de contratación en `/contratacion`**, a partir del borrador del
  punto 4 con las decisiones de adr/0178, 0179 y 0180, con un aviso arriba de que
  están pendientes de revisión profesional y su versión. El texto vive en
  `server/contratacion.ts` y **lo copian igual la página y el correo**. Los datos del
  titular salen de `TITULAR_*`; si faltan, se dice qué variable falta.
- **Una versión, `VERSION_DE_LAS_CONDICIONES`** (una fecha, en `core/billing`). La
  ventana de pago la manda con el pedido y el servidor la compara: si la página se
  abrió con otras, 409 y se pide recargar.
- **Una tabla, `contratos`** (migración 0011): una fila por pedido, apuntada **al pulsar
  el botón de pago y antes de salir a Stripe**, con la versión y tres fechas —las
  condiciones, la solicitud de empezar ya y la mayoría de edad—. Se ata a la sesión de
  Checkout por su `id` (un objeto de Stripe, no un metadato); sin poder atarla no se
  sale a pagar. El webhook, al confirmarse el pago, escribe el alta y la suscripción.
  Se borra con la cuenta y sale en «Descargar mis datos».
- **El correo que confirma el contrato** (`server/billing/confirmacion.ts`), al
  confirmarse el pago: plan, precio con el IVA, fechas de lo declarado, hasta cuándo se
  puede desistir, y las condiciones enteras con el formulario modelo. **Sale una vez**:
  se reclama el pedido antes de mandar y se suelta si no sale. **Lo que pase con el
  correo no cambia la respuesta a Stripe**, como el del impago.
- **El precio dice «IVA incluido»** en la ventana de pago, en las tarjetas de planes y
  en las condiciones; y **el precio de Stripe tiene que marcarse con el impuesto
  incluido**, que es configuración y está en `docs/DESPLIEGUE.md`.
- **El botón, con pasarela, dice «Contratar con obligación de pago»**; antes, todo lo
  que pide el art. 98.2 junto y destacado: precio con IVA, renovación, cómo se cancela,
  el desistimiento, quién cobra (Link, de Stripe) y el enlace a las condiciones.
- **Los textos legales dicen lo que hay según la pasarela**, como ya hacía la ventana
  de pago: sin ella, que no se cobra nada; con ella, que hay planes de pago, quién
  cobra, qué se guarda del contrato y la edad para pagar (`billing().charges`).
- **El teléfono del titular**, `TITULAR_TELEFONO`, **opcional**: se enseña si se pone y
  no lo exige `pnpm listo`. El documento lo lista entre lo que pide el art. 97.1.c pero
  deja abierto si hace falta con el correo como medio de contacto (pregunta 9).

## Alternativas descartadas

**Columnas en `users`** con la última versión aceptada. Se puede contratar, cancelar y
volver; cada contrato tiene su prueba y su plazo, y la segunda vez borraría la primera.

**Atar el pedido por metadatos** de la sesión. La guía de Stripe pide resolver por el
grafo de objetos; el `id` de la sesión lo escribe Stripe.

**Una casilla de «acepto las condiciones»** además del botón. No la pide la ley
española para condiciones generales informadas antes y con ejemplar (LCGC arts. 5 y 7),
y el botón ya dice que es un pedido; si el abogado la quiere (pregunta 15), es una
pregunta más con la misma forma.

**Mandar las condiciones en PDF adjunto.** El correo es de texto llano (`mail/port.ts`)
y el texto entero en el cuerpo ya es soporte duradero; un PDF pide una librería más.

**El texto exacto del botón**: «Pedido con obligación de pago» es el de la ley y se lee
mal en un botón; «Pagar» solo podría no ser inequívoco. Si vale el de la aplicación o
el de la página de Stripe es la pregunta 8.

## Consecuencias

- Una tabla, una página (`/contratacion`), un correo y tres preguntas más en la
  ventana de pago.
- `src/app/legales.test.tsx` prueba las dos caras: sin pasarela dicen que no se cobra;
  con ella, no.
- **Sin ejecutar contra Stripe ni con correo real** ([PARA-PUBLICAR.md](../PARA-PUBLICAR.md)).
