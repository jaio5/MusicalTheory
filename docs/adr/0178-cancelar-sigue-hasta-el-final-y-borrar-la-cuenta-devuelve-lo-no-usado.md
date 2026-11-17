# ADR 0178 — Cancelar sigue hasta el final, y borrar la cuenta devuelve lo no usado

Fecha: 2026-11-17 · Estado: aceptada, **provisional hasta la revisión de un abogado**
y **sin ejecutar contra Stripe** · Completa:
[ADR 0077](./0077-la-suscripcion-se-guarda-en-la-cuenta.md) y
[ADR 0114](./0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)

## Contexto

Cancelar hacía `DELETE` sobre la suscripción: terminaba en el acto y no devolvía
nada. Quien pagaba 99,90 € al año y cancelaba en febrero perdía diez meses, que es lo
que el TRLGDCU (art. 62.3) llama «la pérdida de las cantidades abonadas por
adelantado». Y **no había botón de cancelar**: la API lo admitía y ninguna pantalla lo
llamaba; quedaban borrar la cuenta, el portal de Stripe o link.com. El art. 62.3 pide
poder terminar «en la misma forma en que se celebró», y aquí se celebra con un botón.

`docs/LEGAL-PARA-REVISAR.md` (punto 1.4) dejaba tres opciones: seguir hasta el final
del periodo, terminar ya devolviendo lo no usado, o terminar ya sin devolver (lo de
entonces).

## Decisión

Decidida por el titular el 17 de noviembre de 2026, **provisional hasta que la revise
un abogado** (preguntas 1, 2 y 14 de `LEGAL-PARA-REVISAR.md`).

- **Cancelar desde «Cuenta»** pone `cancel_at_period_end=true`: el plan sigue hasta el
  final de lo pagado, no se renueva, y lo quita el `customer.subscription.deleted` que
  Stripe manda ese día (el webhook ya lo atendía). **Se deshace** con «Seguir con el
  plan» (`cancel_at_period_end=false`) mientras no acabe. La pantalla pregunta a
  Stripe cómo está (`GET /api/suscripcion`) y enseña «Se renueva el…» o «Se cancela
  el…»; si se canceló en link.com con fecha (`cancel_at`), también.
- **Pedir el plan gratis** por `POST /api/plan` es lo mismo que el botón.
- **Borrar la cuenta corta y devuelve lo no usado**: una cuenta borrada no puede seguir
  con un plan hasta fin de mes. De cada factura cobrada que paga días por venir se
  devuelve la parte de los días que faltan (`devolverLoNoUsado`,
  `server/billing/reembolso.ts`; la cuenta en `core/billing/contratacion.ts`).
  **Primero se corta y después se devuelve** (`cortarYDevolver`, `stripe.ts`). Al
  principio era al revés, y un corte fallido después de devolver dejaba la
  suscripción cobrando lo que se acababa de devolver. Si no se puede cortar, no pasa
  nada y quien borra lo vuelve a intentar; si se corta y no se puede devolver, la
  devolución queda apuntada con la fecha del corte (`users.reembolso_pendiente`), la
  cuenta no se borra hasta que salga y la reintenta el aviso de baja de Stripe.
- **No se devuelve dos veces**: los reembolsos de una cuenta van de uno en uno, con
  un candado en la base (`server/reembolsos.ts`); antes de cada reembolso se suma lo
  ya devuelto de ese pago —por quien sea: esta aplicación, el panel o Link— y se
  devuelve lo que falta; y cada `POST /v1/refunds` lleva una `Idempotency-Key` que
  depende solo del pago y de lo ya devuelto, no del motivo ni del importe. Con el
  motivo y el importe en la clave, desistir y borrar a la vez devolvían dos veces.
- **Un día empezado cuenta como tenido**, y el total de días del tramo se redondea.
  La devolución va hacia abajo, al céntimo.

## Alternativas descartadas

**Terminar ya y devolver lo no usado también al cancelar** (opción B). Más justo en
apariencia, y pide un reembolso por cada baja: comisiones, trabajo de conciliación y
un correo de reembolso de Link por cada una. Seguir hasta el final es lo que hace casi
toda suscripción, y no deja a nadie sin lo pagado.

**Terminar ya sin devolver nada** (lo de antes). Choca con la letra del art. 62.3.

**Usar el prorrateo de Stripe al cancelar** (`DELETE` con `prorate=true`). Deja un
crédito en el saldo del cliente, no un reembolso: a quien se va no le sirve de nada.

**Calcular sobre la suscripción y no por factura.** Un cambio de plan a mitad de
periodo deja dos facturas —la del periodo y la del prorrateo— con tramos distintos;
por suscripción se devolvería de menos o de más.

**Mirar el estado de la suscripción en la base** (una columna con la fecha de baja,
escrita por el webhook). Evitaba una llamada a Stripe al abrir «Cuenta», y se habría
quedado vieja cada vez que alguien cancelara en link.com antes de que llegara el aviso.

## Consecuencias

- Botones nuevos en «Cuenta» (`features/account/MiSuscripcion.tsx`) y ruta nueva,
  `app/api/suscripcion`.
- La clave restringida necesita escribir suscripciones y reembolsos, y leer facturas y
  pagos de factura (`docs/DESPLIEGUE.md`).
- **Nada de esto se ha ejecutado contra Stripe**: que las facturas de la lista traigan
  `lines.data[].period`, que Managed Payments acepte el reembolso parcial por la API y
  qué correo manda Link al reembolsar está en [PARA-PUBLICAR.md](../PARA-PUBLICAR.md).
