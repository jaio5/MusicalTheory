# ADR 0174 — El webhook atiende las facturas y el riesgo, y avisa del impago

Fecha: 2026-11-17 · Estado: aceptada, **sin ejecutar contra Stripe**; las dos
decisiones que dejaba pendientes las toma el
[ADR 0182](./0182-el-fraude-corta-y-el-correo-del-impago-es-el-nuestro.md) · Completa:
[ADR 0077](./0077-la-suscripcion-se-guarda-en-la-cuenta.md),
[ADR 0105](./0105-la-pasarela-y-los-precios-por-pais.md) y
[ADR 0114](./0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)

## Contexto

Se cobra desde el primer día. El webhook atendía cuatro avisos —los dos de pago de
Checkout y los dos de la suscripción— y la guía de suscripciones de Stripe
(`billing/subscriptions/webhooks`) pide más para dar una integración por terminada:
las facturas (`invoice.paid`, `invoice.payment_failed`), el pago tardío que falla
(`checkout.session.async_payment_failed`) y **el riesgo**: reembolsos, disputas y
avisos de fraude temprano. Y pide **resolver cada aviso por el grafo de objetos** —del
cargo a su factura y de ella a su suscripción—, no por `metadata`.

Había además dos huecos:

- **Con `past_due` no se le decía nada a quien paga.** Empezaba el plazo de gracia
  (`DIAS_DE_GRACIA`, siete días) y el primer aviso de que la tarjeta había caducado
  era descubrir que el plan se había ido.
- **La versión de la API no estaba fijada.** Sin la cabecera `Stripe-Version`, Stripe
  contesta con la de la cuenta. Desde `2025-03-31.basil` la factura ya no trae
  `subscription` sino `parent.subscription_details.subscription`, y el cargo ya no
  trae `invoice`: el grafo depende de la versión.

## Decisión

**Diez avisos, en tres grupos**, todos por el camino que ya había: del aviso solo se
saca **qué suscripción es**, y cómo está se le pregunta a Stripe (`alCambiar`,
adr/0114).

| Aviso                                                                            | Dónde está la suscripción                  | Qué se hace                                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| `checkout.session.completed`, `async_payment_succeeded`                          | `subscription` de la sesión                | Lo de antes: vincular y dar el plan                                 |
| `checkout.session.async_payment_failed`                                          | `subscription` de la sesión                | Lo que diga Stripe hoy, a quien la tenga; casi nunca hay nadie      |
| `customer.subscription.updated`, `deleted`                                       | `id`                                       | Lo de antes; el paso a `past_due` manda el correo                   |
| `invoice.paid`                                                                   | `parent.subscription_details.subscription` | Lo que diga Stripe hoy: con `active`, el plan, y se acaba la gracia |
| `invoice.payment_failed`                                                         | `parent.subscription_details.subscription` | Lo que diga Stripe hoy: con `past_due`, la gracia y el correo       |
| `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created` | Por el grafo, abajo                        | **Se registra y no se toca el plan**                                |

**El grafo del riesgo**, el que documenta Stripe para la versión fijada: el
`payment_intent` del objeto —o, si la disputa o el aviso de fraude no lo traen, el de
su cargo (`GET /v1/charges/:id`)—; sus pagos de factura cobrados
(`GET /v1/invoice_payments?payment[type]=payment_intent&payment[payment_intent]=…&status=paid`,
paginando, con un tope de cinco páginas); cada factura, y de ella la suscripción y el
cliente. La cuenta se busca por **la suscripción o el cliente guardados**
(`cuentasDeStripe`): la suscripción se suelta al darse de baja y el cliente se queda,
así que una disputa de alguien que ya canceló solo se encuentra por el cliente. Si
Stripe o la base no contestan, 500 y Stripe lo repite.

**La versión de la API, fijada**: `VERSION_DE_STRIPE = '2026-10-28.endive'`, la que da
la guía de Stripe el 17 de noviembre de 2026, en la cabecera de cada petición. El
endpoint del webhook se crea con la misma, y un aviso que llegue con otra se atiende y
se dice en el registro.

**El correo del impago** (`server/billing/aviso-de-impago.ts`): con
`invoice.payment_failed`, o con un `customer.subscription.updated` cuyo
`data.previous_attributes.status` dice que el estado acaba de cambiar, **y solo si
Stripe dice hoy `past_due`**. Dice que el cobro no ha entrado, cuántos días le quedan y
hasta qué día —con la misma cuenta que quita el plan, `finDeLaGracia`—, y que la
tarjeta se cambia en «Cuenta» → «Tarjeta y facturas». No lleva el enlace del portal,
que es una sesión que caduca en minutos.

**Un correo por aviso y ninguno repetido el mismo día**, con una tabla,
`avisos_de_cobro`: el `id` del aviso de Stripe como clave primaria y un único sobre
cuenta y día. Antes de mandar se apunta con `insert … on conflict do nothing`; si no
inserta, ya se avisó. Si el correo no sale se borra lo apuntado, para que el siguiente
intento avise. **Lo que pase con el correo no cambia la respuesta a Stripe**: el plan
ya está escrito, y un proveedor caído no puede hacer que Stripe repita días un aviso ya
atendido.

**Y la sesión de Checkout pide Managed Payments**: `managed_payments[enabled]=true`,
que es lo que dice la guía (`payments/managed-payments/update-checkout`) con una
versión `2025-03-31.basil` o posterior. Sin él, la venta era nuestra y el IVA de cada
país también, que es justo lo que [adr/0105](./0105-la-pasarela-y-los-precios-por-pais.md)
quería evitar.

## Lo que quedó por decidir

Las dos preguntas de abajo se quedaron abiertas al escribir este ADR, y **las
decidió el [ADR 0182](./0182-el-fraude-corta-y-el-correo-del-impago-es-el-nuestro.md)**:
el aviso de fraude cancela la suscripción y baja el plan, la disputa y el reembolso
solo se registran, y el correo del cobro fallido es el nuestro. Se dejan aquí con
sus opciones porque son el porqué de aquella decisión.

**1. Qué hacer con el plan en un reembolso, una disputa o un aviso de fraude.**
Al escribir esto no se hacía nada y quedaba en el registro. Las tres opciones de
verdad:

- **Bajar a gratis en el acto** —y cancelar la suscripción en el aviso de fraude—.
  Corta el gasto de IA de una tarjeta robada, que es dinero que no vuelve. Castiga a
  quien disputa por error o recibe un reembolso parcial de buena fe.
- **Esperar a que se resuelva**: con la disputa perdida (`charge.dispute.closed` con
  `lost`) o el reembolso total, bajar. Es lo justo, y pide atender un aviso más y
  guardar en qué está cada cargo.
- **Solo registrar**, como hoy, y decidir a mano desde el panel. Lo más simple, y
  depende de que alguien lea el registro.

Con Managed Payments, **Stripe responde él a las disputas** y puede devolver un cobro
sin preguntar en los 60 días siguientes. Recomendación: **cancelar en el aviso de
fraude, que suele ser una tarjeta robada, y solo registrar en disputas y reembolsos**
hasta que haya volumen que lo justifique. Lo que cuesta cada una no se sabe sin
ventas.

**2. Quién manda el correo del cobro fallido.** Con Managed Payments, Stripe (Link)
puede mandar el suyo de cobro fallido y de tarjeta caducada, según «Subscriptions and
emails» del panel. Si se dejan los dos, llegan dos. Opciones: **el nuestro**, que dice
los días de gracia, que solo sabe esta aplicación; **el de Stripe**, que cuesta cero y
dice lo que Stripe sabe; o **los dos**. Recomendación: el nuestro, y apagar en el panel
el de cobro fallido de Stripe.

## Alternativas descartadas

**Resolver por `metadata`.** El `userId` va en los metadatos de la sesión y de la
suscripción, pero no en el cargo, la disputa ni la factura, y los metadatos los
escribe quien crea el objeto: cualquier objeto creado desde el panel viene sin ellos.
La guía de Stripe lo desaconseja. El grafo lo escribe Stripe.

**Mirar `subscription` en la factura y `invoice` en el cargo**, como en las versiones
de antes de `basil`. Es el camino que muchos ejemplos enseñan y con la versión de hoy
esos campos no existen: las facturas se ignorarían sin un error.

**No fijar la versión.** Es lo que había. Funciona hasta el día en que alguien cambia
la versión por defecto de la cuenta desde el panel.

**Idempotencia del correo por factura e intento** (`attempt_count`). Para los
reintentos de un mismo aviso vale igual, pero el paso a `past_due` llega con otro
aviso sin intento, y el fallo y el paso juntos eran dos correos el mismo día. **Solo
por día y cuenta** no basta: Stripe reintenta durante tres días, y el reintento del
día siguiente volvía a mandar.

**Mandar y luego apuntar.** Si se cae entre medias, el reintento manda otra vez; y
con dos avisos a la vez —Stripe los manda en paralelo— salían dos. Apuntar primero lo
para la base.

**Contestar 500 si el correo no sale**, para que Stripe lo repita. Con un proveedor
caído serían tres días de reintentos de un aviso cuyo plan ya está escrito.

**El SDK de Stripe.** Lo descartó [adr/0077](./0077-la-suscripcion-se-guarda-en-la-cuenta.md)
y nada de esto lo pide: son tres `GET` más.

## Consecuencias

- Una tabla más, `avisos_de_cobro` (migración 0010), que se borra con la cuenta y
  sale en la descarga de tus datos.
- La clave restringida necesita leer cargos y facturas y listar pagos de factura.
- **Nada de esto se ha ejecutado contra Stripe**: lo que falta probar, con `stripe
listen`, está en [PARA-PUBLICAR.md](../PARA-PUBLICAR.md).
