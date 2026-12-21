# Para publicar y cobrar

**Lo que sigue está por hacer, o escrito y sin ejecutar.** Aquí vive todo lo que
hará falta el día que esto salga de un equipo y lo use gente que paga, y está separado del
resto a propósito: mezclarlo con lo que funciona hoy es lo que hacía imposible
leer la documentación y saber qué es cierto.

Lo que sí funciona hoy está en los demás documentos, en presente, y lo que se hizo
de esta lista se lleva a [HISTORIA.md](./HISTORIA.md). Lo que estorba
para usarla a diario, en [ROADMAP.md](./ROADMAP.md).

El plan es publicar la aplicación y **cobrar por suscripción**, con beneficio. No
hay fecha.

## Lo que está escrito y nunca se ha ejecutado

Tres puertos con la misma forma: sin sus variables de entorno hay una
implementación que no hace nada y **lo declara**, de modo que la aplicación
funciona entera sin ellos. Ninguno de los tres ha hablado con su servicio.

| Puerto     | Sin configurar                                                     | Qué falta para ejecutarlo                  |
| ---------- | ------------------------------------------------------------------ | ------------------------------------------ |
| **Cobro**  | `FakeBilling` (solo fuera de producción) cambia el plan sin cobrar | Una clave de pruebas de Stripe y una tarde |
| **Correo** | `NoMailer` no manda, y la pantalla lo dice                         | Dos variables del proveedor                |
| **Modelo** | Contesta el dominio, o el Ollama de casa                           | Una clave de API                           |

**Del de modelo, la rama de OpenAI** (`server/openai-model.ts`, [adr/0126](./adr/0126-la-ia-tambien-puede-contestar-con-openai.md))
**se ha probado contra la API de OpenAI de verdad, con `gpt-6-luna`**, el 14 de
octubre de 2026: el profesor 88/88 (en el modo verificado de serie, adr/0127, con 0 teorías falsas en las 200 preguntas ciegas) y las salidas 72/72 con 216/216 porqués verdaderos
en pantalla, sin ningún error ([AI.md](./AI.md)). **La vuelta atrás también se ha visto
contestar a un modelo real**, forzando con `OPENAI_MODEL` uno que rechaza cada cosa:
`gpt-3.5-turbo` baja los tres escalones del formato y `gpt-4.1-mini` el del
razonamiento ([MEDIR.md](./MEDIR.md)). **El texto de privacidad para OpenAI ya lo dice**:
OpenAI Ireland Ltd. como encargado y las cláusulas contractuales tipo para lo que pase
a EE. UU., sacado de su acuerdo de tratamiento (v.010126); el detalle, en
[REGISTRO-DE-TRATAMIENTOS.md](./REGISTRO-DE-TRATAMIENTOS.md). Lo que falta es que lo
lea alguien que sepa.

**El de cobro, en producción, no regala nada**: allí, sin Stripe, es `CobroCerrado`,
que no deja subir de plan. `FakeBilling` es solo fuera de producción.

**Y lo que hay escrito para Stripe** —cancelar al final del periodo y deshacerlo,
borrar la cuenta devolviendo lo no usado, desistir en catorce días con prorrateo,
cambiar de plan por el portal y no por otro Checkout, los diez avisos del webhook, el
aviso de fraude que corta, el correo del cobro fallido, el pedido atado a su sesión y
el correo que confirma el contrato
([adr/0174](./adr/0174-el-webhook-atiende-facturas-y-riesgo-y-avisa-del-impago.md),
[0178](./adr/0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md),
[0179](./adr/0179-el-desistimiento-es-de-un-servicio-y-se-paga-lo-usado.md),
[0181](./adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md) y
[0182](./adr/0182-el-fraude-corta-y-el-correo-del-impago-es-el-nuestro.md))— sale de su documentación y
está probado con avisos de la forma que ella describe, **nunca contra Stripe**
([DESPLIEGUE.md](./DESPLIEGUE.md#cobrar-de-verdad)).

**Los avisos de fallos a Sentry**
([adr/0184](./adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md),
[DESPLIEGUE.md](./DESPLIEGUE.md#los-fallos-a-sentry)) están escritos y probados con
`@sentry/nextjs` de verdad y un transporte que guarda los sobres, **nunca contra
Sentry**. Sin cuenta ni DSN, lo que no se sabe:

- Que un evento llegue a un proyecto de la región de la UE y se vea **sin correo, sin
  cookie y sin IP**, con «Prevent Storing of IP Addresses» encendido.
- Que en Vercel el envío salga después de contestar (`after`) y no se pierda al
  congelarse la función.
- Que el trozo del SDK del navegador llegue con la CSP (`connect-src` con el origen
  del DSN) y que un fallo de una pantalla aparezca.
- Que las alertas por correo y el límite de la cuota del plan gratuito hagan lo que
  dicen los pasos; **qué da exactamente el plan gratuito, sin comprobar**.
- Que **Functional Software, Inc. siga en el Marco de Privacidad de Datos**: lo dice su
  acuerdo de tratamiento, y el registro oficial no cargó el 24 de noviembre de 2026.
- **El túnel** —que el navegador mande a una ruta propia y la IP no llegue a Sentry ni
  en la conexión— queda como alternativa sin decidir (adr/0184, pregunta 20 de
  `LEGAL-PARA-REVISAR.md`).
- **El camino de Docker** lleva el del navegador solo con
  `--build-arg NEXT_PUBLIC_SENTRY_DSN=…` (`docs/DESPLIEGUE.md`); sin él, la imagen
  se construye igual y sin el SDK del navegador. Con un DSN de verdad, sin probar.

**Lo que falta probar contra Stripe**, con una clave de pruebas y la CLI
(`stripe listen`), y hasta entonces no se sabe
([adr/0077](./adr/0077-la-suscripcion-se-guarda-en-la-cuenta.md)):

- Que el portal, configurado para cambiar de plan con los cuatro precios —dos planes,
  al mes y al año—, **acepta el flujo `subscription_update_confirm`** tal como se
  construye, con su prorrateo y la autenticación de la tarjeta, también para pasar de
  mensual a anual.
- Que cancelar con `DELETE` sobre la suscripción **para el cobro** y que el aviso de
  baja llega y encuentra a su dueño.
- **Cancelar al final del periodo**: que `POST /v1/subscriptions/:id` con
  `cancel_at_period_end` lo acepta una suscripción de Managed Payments, que
  `GET` la devuelve con `cancel_at_period_end` y `items.data[].current_period_end`, que
  deshacerlo con `false` vale también si se canceló en link.com (que puede poner
  `cancel_at`, y eso no lo quita), y que el `customer.subscription.deleted` llega al
  final del periodo y baja el plan.
- **Devolver lo no usado** (al borrar la cuenta y al desistir): que
  `GET /v1/invoices?subscription=…&status=paid` trae `lines.data[].period` en cada
  factura de la lista, que `GET /v1/invoice_payments?invoice=…` da el
  `payment.payment_intent`, que `GET /v1/refunds?payment_intent=…` lista los ya hechos,
  y que **Managed Payments acepta un reembolso parcial por la API** con
  `Idempotency-Key` (la guía dice que se puede reembolsar «in the Dashboard or with the
  API»; parcial y con esta forma, sin ver). Con Adaptive Pricing, que el importe en la
  moneda del cobro es el de `amount_paid`. Qué correo manda Link al reembolsar, sin ver.
  Y que **dos `POST /v1/refunds` con la misma `Idempotency-Key` e importes distintos**
  —lo que mandarían desistir y borrar si el candado de la cuenta fallara— hacen uno:
  la documentación dice que Stripe contesta error a una clave repetida con otros
  parámetros; sin ver.
- **Una devolución que no sale, cómo se reintenta.** Se corta primero; si la
  devolución falla, queda apuntada en la cuenta (`users.reembolso_pendiente`,
  `reembolso_pendiente_al`, `reembolso_pendiente_motivo` y
  `reembolso_pendiente_intentos`) y el registro dice
  `[cobro] la cuenta … tiene sub_… cortada y la devolución no ha salido (intento N)`.
  Se reintenta sola de tres maneras, todas con la misma cuenta, el mismo motivo y la
  misma clave, que no devuelven dos veces: **el aviso `customer.subscription.deleted`
  de esa suscripción** contesta 500 mientras no salga, y Stripe lo repite durante
  tres días; **volver a borrar la cuenta**; y **volver a desistir**. **Cada reintento
  vuelve a cortar antes de devolver** —cortar es idempotente—, por si el primer corte
  no llegó. Y **a los tres intentos fallidos, borrar la cuenta la borra igualmente**
  y lo debido pasa a devolverse a mano
  ([adr/0183](./adr/0183-borrar-la-cuenta-aunque-la-devolucion-no-salga.md)): ver
  «Devolver a mano» aquí debajo. Nada de esto se ha ejecutado contra Stripe: falta
  provocar un reembolso fallido en el modo de pruebas —una disputa con la tarjeta de
  pruebas de disputas— y ver que el aviso de baja lo reintenta, que el código de error
  que se guarda es el que da Stripe y que al tercer intento la cuenta se borra.
- **Devolver a mano lo que se debe de una cuenta borrada.** Cada fila de
  `devoluciones_debidas` con `devuelta_el` nulo es una devolución pendiente, y el
  titular se entera por el registro (`[cobro] devolución que hacer a mano`) y, con
  `TITULAR_CORREO` y proveedor de correo, por un correo con los mismos
  identificadores. Para devolverla: en el panel de Stripe, buscar el pago (`pago`,
  `pi_…`) —o, si es nulo, la suscripción (`suscripcion`) y sus facturas— y
  reembolsar `importe` en la unidad menor de `moneda`; si el importe es nulo, se
  calcula con `diasUsados`/`loQueSeDevuelve` a la fecha `cortada_el`. Si el medio no
  admite devoluciones o hay una disputa abierta, esperar a que se cierre o devolver
  por otro medio contactando al cliente por el correo que Stripe tiene de `cliente`
  (`cus_…`); aquí no se guarda. Hecho, se marca:
  `update devoluciones_debidas set devuelta_el = now() where id = '…'`, con un usuario
  que pueda escribir en la base. Las devueltas se borran a mano a los cinco años
  (`docs/REGISTRO-DE-TRATAMIENTOS.md`, 1 ter). **Sin ejecutar**: ni el correo ni un
  reembolso desde el panel con Managed Payments.
- **El corte que contesta mal.** Si `DELETE /v1/subscriptions/:id` falla o se agota el
  tiempo, se consulta la suscripción (`GET`) antes de decidir: `canceled` o
  `incomplete_expired`, o un 404, es cortada y se devuelve; cualquier otra cosa deja
  lo apuntado. Sin ver: **qué contesta Stripe al cortar una suscripción ya cortada**
  —la guía no lo dice; con la consulta detrás da igual— y que trae `ended_at`, con el
  que se calcula lo no usado (si no, con la fecha del apunte).
- **El candado de los reembolsos** (`users.reembolso_en_curso_desde`) caduca a los
  quince minutos si una función muere sin soltarlo, y lo suelta solo quien lo
  reclamó; cada petición a Stripe se corta a los 25 segundos
  (`TIEMPO_MAXIMO_DE_STRIPE_MS`). Probado contra PGlite, no contra Neon ni con dos
  funciones de Vercel a la vez, ni con Stripe tardando de verdad.
- **El filtro de peticiones de otro sitio mira la ruta decodificada.** Con `next start`
  se ha visto que `/%61pi/…`, `/api%2F…` y `/API/…` dan 404 y `//api/…` redirige a
  `/api/…`, así que la ruta tal cual ya bastaba; lo que haga Vercel delante antes de
  enrutar, sin ver. Lo vigila `src/proxy.test.ts`.
- **El pedido y su confirmación**: que la sesión de Checkout devuelve su `id` y el
  `checkout.session.completed` lo trae igual (de eso depende atar el pedido), y que el
  correo de confirmación sale con un proveedor de verdad y se lee bien en un cliente
  de correo: es largo, con las condiciones enteras.
- **El aviso de fraude corta**: que con `stripe trigger radar.early_fraud_warning.created`
  se cancela la suscripción y la cuenta baja a gratis.
- Que los diez avisos llegan con los campos que se leen y que el orden en que llegan
  no cambia el plan que queda. Con `stripe listen --forward-to
localhost:3000/api/pago/webhook` y `stripe trigger`, uno por uno:
  - `checkout.session.*`: `payment_status`, `customer`, `subscription` y
    `client_reference_id`; y el precio de `items` al pedir la suscripción.
  - `invoice.paid` e `invoice.payment_failed`: **`parent.type` igual a
    `subscription_details` y `parent.subscription_details.subscription`**. Es de lo
    que depende que una factura encuentre su suscripción; con otra forma se ignora sin
    error.
  - `charge.refunded`, `charge.dispute.created` y
    `radar.early_fraud_warning.created`: `payment_intent` —o, en la disputa y el aviso
    de fraude, `charge`—, y que `GET /v1/invoice_payments` con
    `payment[type]=payment_intent`, `payment[payment_intent]` y `status=paid` devuelve
    el pago de la factura, con su `invoice`.
  - `customer.subscription.updated` en el paso a `past_due`: que trae
    `data.previous_attributes.status`. Sin él, ese paso no manda correo (el de
    `invoice.payment_failed`, sí).
- **Que la versión fijada vale.** Todas las peticiones llevan `Stripe-Version:
2026-10-28.endive` (`VERSION_DE_STRIPE`), sacada de la guía de Stripe el 17 de
  noviembre de 2026, y el endpoint del webhook tiene que crearse con la misma: si un
  aviso llega con otra, el registro lo dice. **No se ha visto contestar a Stripe con
  ella.**
- **Que la clave restringida (`rk_…`) basta.** `STRIPE_SECRET_KEY` lleva una clave
  restringida por entorno —una de pruebas y otra de verdad—, nunca la `sk_`. Lo que
  pide hoy el código: escribir sesiones de Checkout y del portal, leer y cancelar
  suscripciones, **leer cargos y facturas, listar pagos de factura, y crear y listar
  reembolsos**. Qué permiso del
  panel cubre `invoice_payments` no está comprobado.
- **El correo del cobro fallido**: que sale con un proveedor de verdad, que el fallo
  de la renovación y su `past_due` dan un correo y no dos, y que **no se cruza con el
  de Stripe**: decidido que vale el nuestro
  ([adr/0182](./adr/0182-el-fraude-corta-y-el-correo-del-impago-es-el-nuestro.md)), y
  el de Stripe se apaga en el panel (`DESPLIEGUE.md`). Que ese interruptor exista con
  Managed Payments y apague el de Link, sin ver.
- **Los precios con el impuesto incluido** (`tax_behavior: inclusive`): sin eso,
  Managed Payments suma el IVA encima y el «IVA incluido» de la aplicación sería falso.
  Es configuración del panel (`DESPLIEGUE.md`), y que la página de pago enseñe 4,99 €
  y no 6,04 €, sin ver.

### La pasarela como vendedora oficial, decidida y sin dar de alta

[adr/0105](./adr/0105-la-pasarela-y-los-precios-por-pais.md) decide **Stripe Managed
Payments**: Stripe es la vendedora oficial, cobra el IVA de cada país y lo declara
ella, en la Unión y en Latinoamérica. Nada de eso existe todavía. Lo que hay que hacer
y comprobar, en este orden:

- **Que Stripe apruebe la cuenta para Managed Payments.** Lo decide una revisión suya
  según el tipo de negocio y el país; España está entre los admitidos y una
  suscripción de software para uso personal entre los productos, pero la aprobación
  no se puede dar por hecha. **Si no la aprueba**, la alternativa escrita es Paddle,
  que pide un adaptador nuevo: no se escribe hasta entonces.
- **Los cuatro precios con el IVA incluido** (`tax_behavior: inclusive`: sin él,
  Managed Payments suma el impuesto encima) y un código fiscal en los dos productos.
  **El código no se escribe de memoria**: se elige de la lista de los admitidos por
  Managed Payments (`docs.stripe.com/payments/managed-payments/eligibility`) y se
  comprueba con la API de códigos fiscales (`GET /v1/tax_codes/{id}`) con la clave de
  la cuenta. `txcd_10103000` —«Software as a service (SaaS) - personal use»— está en
  esa lista el 17 de noviembre de 2026, pero **no es el único que encaja**: también
  están `txcd_10105001` (IA como servicio, uso personal) y `txcd_20060058` (formación
  web sin profesor). Cuál vale es una decisión fiscal, no de código, y está sin tomar.
  Los cupos suponen el IVA dentro del precio: con el IVA encima, el precio que se ve no
  sería el de la pantalla.
- **La sesión de Checkout ya pide Managed Payments**: manda
  `managed_payments[enabled]=true` y la versión fijada, que es posterior a
  `2025-03-31.basil`, como pide la guía
  (`payments/managed-payments/update-checkout`, leída el 17 de noviembre de 2026), y
  ninguno de los parámetros que esa guía prohíbe. **No se ha visto aceptarla a
  Stripe**: pide la cuenta aprobada y Managed Payments activado en el panel. Las
  suscripciones de antes de activarlo no pasan a Managed Payments. Sin este
  parámetro el vendedor era el titular
  ([LEGAL-PARA-REVISAR.md](./LEGAL-PARA-REVISAR.md#11-quién-vende-al-consumidor-y-qué-tiene-que-decir-la-aplicación-por-ello)).
- **Que el portal funcione con Managed Payments**: cambiar de plan, cancelar y ver
  facturas. La guía dice que se puede ofrecer el portal además de Link, y que la
  tarjeta de una suscripción de Managed Payments **solo se cambia desde el portal**,
  no por la API, que es lo que hace «Tarjeta y facturas». **No dice si el flujo
  `subscription_update_confirm` funciona**, y es de lo que depende cambiar de plan sin
  cobrar dos veces ([adr/0077](./adr/0077-la-suscripcion-se-guarda-en-la-cuenta.md)).
- **Quien paga también puede cancelar desde Link**, que es la vendedora para él. Llega
  como `customer.subscription.updated` o `deleted` y el webhook lo atiende; no se ha
  visto.
- **La comisión de verdad.** Los cupos suponen el peor caso, 8,65 % + 0,25 € por
  cobro (adr/0106). Con las primeras ventas se sabrá cuánto es tarjeta europea y
  cuánto de fuera: si casi todo es europeo, el 5 % + 0,25 € deja subir los cupos.

### Precios por país, decididos y sin poner

Al publicar, **un precio en euros para todos**; Stripe enseña la moneda local y
convierte. Precios rebajados por país —Latinoamérica, sobre todo— quedan fuera hasta
que haya ventas que los justifiquen, y cuando entren **el cupo se calcula con el más
bajo al que se venda el plan**, o el margen deja de ser el que dice
([adr/0105](./adr/0105-la-pasarela-y-los-precios-por-pais.md)). Lo que hay que mirar
con las primeras ventas: de dónde son, cuántas abandonan en el pago y cuánto pesa el
IVA de cada país, que con un precio igual en todas partes hace que una venta en
Hungría (27 %) deje menos que una en España.

El cobro fue mecánico porque
[adr/0006](./adr/0006-planes-y-puerto-de-facturacion.md) lo dejó como puerto desde
el principio; lo mismo el correo con
[adr/0013](./adr/0013-el-correo-como-puerto.md). Lo que falta no es escribir
código: es dar de alta servicios y probarlos.

## El dinero, que ya está calculado

Esta parte **no es una intención, es aritmética escrita y probada**, y por eso
merece leerse antes de tocar precios.

Los cupos de IA no se escriben a mano: se calculan desde lo que entra de cada plan
—el precio sin IVA ni comisión—, el precio del modelo y el peor caso de tokens de
cada petición (`core/billing/cost.ts`, [adr/0008](./adr/0008-los-cupos-salen-del-precio.md),
[adr/0106](./adr/0106-el-margen-se-cuenta-sin-iva-y-con-pago-anual.md)), y se cuentan
en preguntas al profesor ([adr/0067](./adr/0067-el-cupo-se-cuenta-en-preguntas.md)): pedir
ideas no gasta, y que la IA lea lo que escribes en ellas gasta una
([adr/0155](./adr/0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)).
Cambiar el precio de un plan cambia su cupo solo; cambiar de modelo también. Y un
test comprueba que ningún plan pierde dinero ni gastándose el cupo entero.

- **El 40 % de lo que entra puede irse en modelo**, o sea un 60 % de margen sobre
  el precio sin IVA (21 %, supuesto) y sin la comisión del peor caso (8,65 % + 0,25 €).
  Contado sobre el precio con IVA, como se hacía, era un 43–45 %.
- **Tres planes en el catálogo, dos de pago**: Gratis, Básico 4,99 € y Medio 9,99 €, o 49,90 € y 99,90 € al
  año, cada uno con algo que el anterior no tiene. Pro se fundió en Medio
  ([adr/0104](./adr/0104-el-plan-pro-se-replantea.md)).
- **El modelo por defecto es Sonnet 5.5**: 96 preguntas al mes en Básico y 193 en
  Medio ([adr/0103](./adr/0103-los-modelos-vigentes-y-el-de-por-defecto.md)).
- **El plan gratis pierde dinero a propósito**: quince preguntas al mes por cuenta,
  diecinueve céntimos con el modelo por defecto contando el reintento —191 $ al mes
  cada mil cuentas; la cifra viva está en [CUENTAS-Y-PLANES.md](./CUENTAS-Y-PLANES.md)—.
  Es gasto de captación, y es el único sitio de la aplicación que
  pierde dinero queriendo. A partir de unos cientos de cuentas deja de ser captación
  y pasa a ser una factura; entonces hay que decidir, no descubrirlo.

El detalle entero, con la tabla de qué da cada plan y qué se guarda de ti, está en
[CUENTAS-Y-PLANES.md](./CUENTAS-Y-PLANES.md).

### Lo que el dinero supone y no mide

- **Los cupos suponen los tokens de entrada, no los miden.** La estimación sale de
  la longitud de los prompts, con holgura y un test que la vigila; confirmarla con
  `count_tokens` pide clave y red.
- **El precio del modelo está comprobado a mano** contra la tabla de la API el 7
  de octubre de 2026, y lo que acepta cada modelo para pensar, contra su
  documentación el mismo día. Si cambia, se cambia en un sitio y los cupos se
  recalculan solos.
- **La calidad de Sonnet 5.5 no está medida.** El examen del profesor
  (`scripts/examen-del-profesor.ts`) y el de las salidas se han pasado con el modelo
  de casa, no con la API. Antes de publicar hay que pasarlos con Sonnet 5.5 y con
  Haiku 4.5: si Haiku da lo mismo, dobla los cupos
  ([adr/0103](./adr/0103-los-modelos-vigentes-y-el-de-por-defecto.md)). Cuesta dinero
  y pide clave.
- **La reserva para pensar es una estimación.** Mil veinticuatro tokens para Opus 5.5
  y Fable, que no dejan apagarlo; lo que piensan de verdad con esfuerzo `low` y un
  esquema JSON se lee en `usage.output_tokens_details.thinking_tokens` y no se ha
  mirado nunca.
- **`between_tools` no se ha probado contra la API.** El SDK instalado (0.131) ya lo
  conoce y no lleva `as`, pero que la API lo acepte junto a `output_config.format`
  está en su documentación y no se ha probado.

## Lo que exige publicar y hoy no existe

- **El tono en el worklet, medido solo en un equipo de sobremesa**
  ([adr/0186](./adr/0186-el-tono-se-calcula-en-el-worklet.md)). Cada análisis cae
  entero en un bloque de 128 y allí ocupa 1,19 ms de los 2,9 que tiene; en un móvil
  de gama media, cinco a diez veces más lento, no cabría. **Falta medirlo en un
  teléfono de verdad** con la consola remota de Chromium, mirando si el contexto
  avisa de cortes y si llegan los veinte mensajes por segundo. Si no cabe, el
  remedio es repartir la autocorrelación entre bloques, que cambia la forma del
  detector y pide volver a pasar la prueba de equivalencia.
- **La latencia de la web, la que dice el navegador y sin contrastar**
  ([adr/0187](./adr/0187-el-canal-de-la-tarjeta-y-su-nivel.md)). Se descuenta lo que
  da Chromium (la pista y `baseLatency`: 21,6 ms en el micro falso), pero nadie ha
  medido con una guitarra de verdad si eso es lo que tarda.
- **Oírse al tocar, sin probar con una tarjeta ni con auriculares**
  ([adr/0189](./adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
  La ida y vuelta que se enseña es la del navegador (pista, `baseLatency` y
  `outputLatency`); en el micro falso de WSL2 sale entre 83 y 272 ms, porque la
  salida es un servidor de audio emulado. **Falta medirla en un equipo con
  tarjeta**, con un bucle (la salida de auriculares a la entrada) para saber si la
  cifra es lo que tarda, y comprobar que el apagado solo salta al desenchufar la
  tarjeta en Windows y macOS.
- **El programa de escritorio tiene instalador y está sin firmar**
  ([adr/0157](./adr/0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md),
  [DESPLIEGUE.md](./DESPLIEGUE.md#el-escritorio-una-ventana-sobre-la-web-publicada)).
  `tauri build` hace un NSIS que abre la dirección de `CAOS_URL`, fijada al
  compilar; se ha construido solo con `https://ejemplo.invalid` y sin instalarlo.
  **Falta el certificado; con él, se firma así**: su huella en
  `bundle.windows.certificateThumbprint` de `escritorio/src-tauri/tauri.conf.json`
  (o un `signCommand` con `signtool` si la clave está en un token), y `tauri build`
  firma el programa y el instalador. Los pasos, en `escritorio/LEEME.md`. Sin firma,
  SmartScreen avisa con «Editor desconocido». Para un particular en España, firmar
  en Windows es **un certificado OV** (150–300 $ al año, con la clave en un token o
  un HSM) **o la Microsoft Store** (gratis y sin aviso de SmartScreen desde el
  primer día, pero pide MSIX o firmar el `.exe` igualmente). Azure Artifact Signing
  no se da a particulares fuera de EE. UU. y Canadá; el EV ya no quita el aviso
  antes que el OV. Precios y condiciones según la página de Microsoft leída el
  30-10-2026, sin haber comprado nada. **Falta también la dirección**: el
  instalador de verdad sale el día que la web tenga la suya.

- **La copia diaria de la base está escrita y ensayada en casa, y nunca ha corrido
  contra el servicio real**
  ([adr/0185](./adr/0185-la-copia-diaria-va-cifrada-a-backblaze-en-la-ue-y-no-se-puede-borrar.md),
  [DESPLIEGUE.md](./DESPLIEGUE.md#copias-de-la-base)). Lo ensayado el 24-11-2026 es
  volcar, restaurar, cifrar, subir, listar y bajar contra Postgres 17 en Docker y un
  almacén S3 local. **Sin ejecutar**, y hay que mirarlo el primer día:
  - **Contra Backblaze B2**: que una clave con solo `writeFiles` suba por la API S3
    (si pide además `listBuckets`, se le da; nunca `deleteFiles`); que la retención
    por defecto del bucket se aplique a lo subido por S3 sin cabeceras de bloqueo
    —la documentación de B2 lo dice de lo «subido o copiado» en general, y su
    ejemplo de S3 las pone a mano—; que con la clave de leer la bajada traiga
    `x-amz-object-lock-mode`; que la de escribir **no** pueda borrar una versión; las
    órdenes `b2 key create` tal como están escritas; y la regla de ciclo de vida.
  - **Contra Neon**: la cadena directa con `sslmode=verify-full` y
    `sslrootcert=system` desde la imagen de Postgres; que el dueño de Neon pueda
    dar los permisos de `pnpm copias:rol`, y `CREATE DATABASE` para restaurar.
  - **En GitHub Actions**: el flujo entero, el entorno `copias` limitado a `main`,
    `COPIAS_ACTIVAS` en la condición del trabajo y el correo cuando falla.
  - **La política de privacidad dice** que las cuentas borradas siguen en las copias
    hasta 37 días, siempre que hay cuentas: `COPIAS_ACTIVAS` es una variable del
    repositorio y la aplicación no la ve, así que lo dice aunque las copias no corran.
    Si basta como está dicho lo tiene que decir el abogado
    ([LEGAL-PARA-REVISAR.md](./LEGAL-PARA-REVISAR.md#3-acuerdos-de-tratamiento-y-transferencias)).
- **«Descargar mis datos» (`/cuenta#privacidad`) cubre lo que hay en la base**
  ([adr/0139](./adr/0139-descargar-mis-datos.md)); lo que vive solo en el navegador
  no sale de él.
- **Sin probar contra un proveedor de correo de verdad.** El vale de un solo uso y
  el flujo entero están probados contra Postgres; el envío, nunca.
- **Cambiar de dirección de correo sigue sin poder hacerse.** Pide confirmar la
  nueva y avisar a la vieja: dos correos y dos vales más. No lo ha pedido nadie.
- **Que alguien que sepa lea el aviso legal y la política de privacidad.** Están
  escritos ([adr/0111](./adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)) y
  los datos del titular salen del entorno (sección de abajo), pero **los textos no los
  ha revisado nadie que sepa de leyes**.
- **Las cuentas contra Postgres: la integración continua lo repite, pero no hay una
  copia publicada.** Se ejecutó a mano dos veces —el 25 y el 26 de agosto de 2026— y
  las dos salieron fallos que ningún test veía; hoy el trabajo `postgres` de la CI
  corre los tests con base contra un Postgres 17 y el rol de la aplicación
  ([adr/0121](./adr/0121-la-base-de-los-tests-se-migra-una-vez-y-el-reloj-corre-aparte.md)).
  Lo que no hay es una base con datos de verdad a la que migrar.
- **Brotli, sin poner, y no hace falta.** Delante va Caddy con zstd y gzip
  ([adr/0140](./adr/0140-preparar-la-beta.md)); en el ensayo general de casa la
  portada llega con zstd. En Vercel comprime Vercel. La caché de lo estático ya no hace falta: lo que
  había en `public/` —el vídeo de la portada— se fue, y lo que lo sustituye llega con
  huella en el nombre ([adr/0069](./adr/0069-la-portada-es-una-escena-de-pixel.md)).
- **El límite de frecuencia en memoria** es por instancia. Con base de datos se
  comparte; con varias instancias y sin ella, cada una lleva su cuenta.
- **El contador de intentos al entrar de memoria es por instancia**: sin base de
  datos, cada una lleva su cuenta
  ([adr/0054](./adr/0054-entrar-tiene-tope-de-intentos.md)).
- **Los topes por dirección piden `TRUSTED_PROXY_HOPS`.** Sin ella no se cree
  `X-Forwarded-For` —la escribe el cliente— y todo el mundo comparte un contador
  ([DESPLIEGUE.md](./DESPLIEGUE.md#detrás-de-un-proxy-de-quién-es-cada-petición)).
  Detrás del Caddy de `compose.produccion.yml`, en el ensayo general de casa, aguanta:
  el sexto registro da 429 aunque cada uno traiga otro `X-Forwarded-For`
  ([DESPLIEGUE.md](./DESPLIEGUE.md#el-ensayo-general-en-casa)). **En un servidor
  público, todavía no.**
- **El lienzo de componer es de quien mira, no de quien se sienta.** Se guarda en
  la IndexedDB de este navegador, uno por cuenta y uno para quien no ha entrado
  ([adr/0138](./adr/0138-el-lienzo-es-de-quien-mira.md)): salir de una cuenta ya no
  deja su canción a la vista de otra. **Se acepta**: el lienzo de sin cuenta sigue
  siendo compartido; la huella del correo lleva sal pero no secreto, así que permite
  comprobar si un correo conocido tiene lienzo en ese navegador; y otra pestaña no se
  entera de un cambio de cuenta hasta recargar. **Siguen siendo por navegador** las
  sesiones de práctica, el avance sin cuenta y la tonalidad. Quien cambie de aparato
  no ve su lienzo.
- **La inyección, medida con un solo modelo.** Contra la API (`gpt-6-luna`, 15 de octubre de 2026, `pnpm examen:inyecciones --api`) se pasaron 20 inyecciones al profesor y 16 a las salidas; ninguna llegó a la pantalla. El modelo solo obedeció una en bruto, poner "Sin IA" en el título de las salidas, y desde entonces esa marca no se lee del texto del modelo. Es una muestra de un solo modelo: hay que repetirla al cambiar de modelo o de proveedor.
- **El correo se confirma antes de la IA** ([adr/0137](./adr/0137-el-correo-se-confirma-antes-de-la-ia.md)):
  sin confirmar, 403 `email_unverified`, o 503 si esta copia no manda correo. Eso
  convierte mandar correo en requisito de la IA, y **el envío no se ha probado contra
  un proveedor de verdad**, que es el primer punto de esta lista. Las cuentas
  anteriores a la migración 0008 quedan sin confirmar.

### Las tablaturas de `/tocar` son de obras ajenas

Quien monta una canción para seguir sube a su cuenta las pistas de una tablatura
que quepan en 110 KB ([adr/0240](./adr/0240-en-tocar-se-cambia-de-pista-y-se-guardan-las-que-caben.md)), que
normalmente transcribe una obra de otro, y la toca sobre un vídeo de YouTube
incrustado ([adr/0207](./adr/0207-tocar-canciones-la-tablatura-corre-con-el-video.md)).
Hoy la usa una persona y la tablatura es privada de su cuenta. **Antes de abrir al
público hay que decidir** si eso se queda así, si se limita a guardar en el
navegador o si hace falta un aviso y una vía de retirada; y leer las condiciones
de YouTube sobre los reproductores incrustados, que no se han leído. Está apuntado
para el abogado en `LEGAL-PARA-REVISAR.md`. La migración `0014` crea la tabla y
no se ha aplicado a ninguna base publicada.

## Para abrir al público sin cobrar

Los pasos, en orden y diciendo qué está probado, están en
[DESPLIEGUE.md](./DESPLIEGUE.md#la-primera-copia-pública-sin-cobro-los-pasos). Lo que
de ahí no es técnico y **es requisito para abrir**:

- **Los datos del titular: `TITULAR_NOMBRE`, `TITULAR_NIF`, `TITULAR_DOMICILIO`,
  `TITULAR_CORREO` y `TITULAR_ALOJAMIENTO`.** Mientras falte uno, el aviso legal y la
  política de privacidad dicen que faltan —con el nombre de la variable— y que sin
  ellos no se abre. No se inventan: un NIF de ejemplo publicado parece cumplir y no
  identifica a nadie (LSSI-CE art. 10).
- **Que alguien que sepa lea los tres textos**: privacidad, aviso legal y
  condiciones de uso. Lo que dicen de la aplicación está comprobado contra el código
  y lo vigila `app/legales.test.tsx`; lo que dicen de la ley lo ha escrito quien
  programa, contrastado con el BOE, EUR-Lex y la AEPD, pero no un abogado.
- **Aceptar el acuerdo de tratamiento del proveedor de IA** que conteste. **Ni
  Anthropic ni OpenAI están en el Marco de Privacidad de Datos UE-EE. UU.**
  (comprobado en su registro oficial el 15 de octubre de 2026): los dos transfieren
  con cláusulas contractuales tipo, y es lo que dice la política. La frase de antes,
  que amparaba Anthropic en el Marco, no era verdad. Contratar como residente en el
  EEE para que la otra parte sea su filial irlandesa.
- **El registro de actividades de tratamiento** (RGPD art. 30): hace falta aunque
  el titular sea una persona, porque tratar las cuentas no es ocasional. Hay un
  borrador en [REGISTRO-DE-TRATAMIENTOS.md](./REGISTRO-DE-TRATAMIENTOS.md) que tiene
  que completar y firmar el titular.
- **Los acuerdos de tratamiento del alojamiento, la base y el correo**, y el de
  Sentry si hay DSN. Tratan datos por cuenta de quien publica (RGPD art. 28); con
  Vercel, Neon, Resend o Sentry es aceptar el suyo. Sentry no tiene entidad en la UE:
  los eventos se guardan en Fráncfort y la cuenta en EE. UU. (adr/0184).
- **La analítica sin cuenta solo cuenta a quien dice que sí**, y no se le pregunta
  con ninguna ventana: se decide en `/privacidad`. Así que la retención que sale es
  casi entera la de quien tiene cuenta. Si hace falta la de todos, lo que hay que
  añadir es una pregunta al entrar, con «sí» y «no» igual de grandes
  ([adr/0110](./adr/0110-contar-sin-seguir.md)). Un identificador sin preguntar
  podría estar exento con las condiciones de la guía de la AEPD de enero de 2024
  (solo medir, solo para el editor, datos anónimos, trece meses de vida), que es más
  de lo que decía adr/0110; preguntar sigue siendo lo seguro, y cambiarlo es una
  decisión con su ADR.
- **Las migraciones 0006 a 0009** —la analítica y la edad declarada; el techo
  de gasto y el plazo de gracia; el correo confirmado; las tablas del modo clase—
  se aplican en los tests y en el Postgres de la integración
  continua, pero ninguna se ha aplicado a una base con datos de verdad: la primera
  vez es al desplegar.
- **El modo clase no se abre sin su papeleo.** Sus alumnos son menores sin cuenta y
  el centro es el responsable ([adr/0172](./adr/0172-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md)):
  hace falta el contrato de encargo con cada centro y que
  [REGISTRO-DE-TRATAMIENTOS.md](./REGISTRO-DE-TRATAMIENTOS.md) cuente esos
  tratamientos, que hoy no están. Además faltan las rutas y las pantallas.

## Lo que pedirá cobrar, además de Stripe

**Lo legal, con sus normas, lo que no cuadra con el código, un borrador de condiciones
de contratación y las preguntas para el abogado, está en
[LEGAL-PARA-REVISAR.md](./LEGAL-PARA-REVISAR.md)**, pendiente de revisión profesional.

- **La revisión del abogado de lo decidido provisionalmente**: la mayoría de edad
  declarada al pagar ([adr/0180](./adr/0180-la-mayoria-de-edad-se-declara-al-pagar.md)),
  el desistimiento como servicio con prorrateo y la solicitud de empezar ya como
  condición para pagar ([adr/0179](./adr/0179-el-desistimiento-es-de-un-servicio-y-se-paga-lo-usado.md)),
  cancelar al final y devolver al borrar
  ([adr/0178](./adr/0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md)),
  y las condiciones de contratación de `/contratacion`, el botón «Contratar con
  obligación de pago» y el correo de confirmación
  ([adr/0181](./adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)).
  Están escritos y probados; **que basten no lo dice nadie que sepa**.
- **Cuánto se conserva la prueba del contrato** (`contratos`) al borrar la cuenta: hoy
  se borra con ella (pregunta 13 de `LEGAL-PARA-REVISAR.md`).

## Qué decidir cuando llegue el momento

No hace falta decidirlo hoy, pero conviene que esté escrito para no improvisarlo:

- **Qué modelo se sirve.** Está decidido Sonnet 5.5
  ([adr/0103](./adr/0103-los-modelos-vigentes-y-el-de-por-defecto.md)), y es una
  variable de entorno: cambiarlo es barato en código y caro en calidad, y hay que
  medir otra vez si las salidas valen la pena. Un modelo nuevo de la API va primero a
  la tabla de `cost.ts` con lo que acepta; si no, se cobra como el peor caso.
- **Qué se hace con el plan gratis** cuando la captación pase a ser factura: bajar
  el número o quitarle la IA. El tope de gasto global ya existe (`IA_TOPE_*_USD`,
  [adr/0114](./adr/0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)):
  lo que queda por decidir son sus cifras cuando haya clientes.
- **Dónde se despliega.** Lo que hace falta y qué se rompe según dónde está en
  [DESPLIEGUE.md](./DESPLIEGUE.md).
