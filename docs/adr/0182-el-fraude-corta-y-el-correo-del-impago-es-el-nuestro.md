# ADR 0182 — El fraude corta, y el correo del impago es el nuestro

Fecha: 2026-11-17 · Estado: aceptada, **provisional** y **sin ejecutar contra Stripe**
· Resuelve las dos decisiones pendientes de
[ADR 0174](./0174-el-webhook-atiende-facturas-y-riesgo-y-avisa-del-impago.md)

## Contexto

El ADR 0174 dejó dos preguntas abiertas: qué hacer con el plan en un reembolso, una
disputa o un aviso de fraude temprano, y quién manda el correo del cobro fallido —el
nuestro, el de Stripe (Link) o los dos—.

## Decisión

Decidida por el titular el 17 de noviembre de 2026, con la recomendación del 0174.

- **`radar.early_fraud_warning.created` cancela en el acto** cada suscripción que pagó
  ese cargo (`DELETE /v1/subscriptions/:id`) y baja su cuenta a gratis, soltándola. Se
  encuentra por el mismo grafo que ya había. **No se devuelve nada desde aquí**: con
  Managed Payments las disputas y los reembolsos los lleva Stripe, y devolver por
  nuestra cuenta podría devolver dos veces. Si Stripe no cancela o la base no escribe,
  500 y Stripe lo repite; cancelar dos veces es una.
- **Disputa y reembolso se siguen solo registrando**, como hasta ahora.
- **El correo del cobro fallido es el nuestro**, que dice los días de gracia, que solo
  sabe esta aplicación. **El de Stripe se apaga en el panel**, en «Subscriptions and
  emails»: es configuración, y está en `docs/DESPLIEGUE.md`.

## Alternativas descartadas

**Bajar el plan también en disputas y reembolsos.** Castiga a quien disputa por error o
recibe un reembolso parcial de buena fe —el de borrar la cuenta o desistir, sin ir más
lejos—.

**Esperar a que la disputa se resuelva** (`charge.dispute.closed` con `lost`). Lo
justo, y pide un aviso más y guardar en qué está cada cargo; sin ventas no compensa.

**Devolver el cargo con el aviso de fraude**, que es lo que suele aconsejarse para
evitar la disputa. Con Managed Payments lo decide Stripe.

**Los dos correos, o el de Stripe solo.** Dos correos el mismo día por lo mismo; el de
Stripe no sabe los días de gracia.

## Consecuencias

- El registro del servidor dice las suscripciones canceladas por fraude; buscar
  `[cobro] ` lista todo lo que mirar en el panel.
- Un paso más al configurar Stripe (`docs/DESPLIEGUE.md`).
