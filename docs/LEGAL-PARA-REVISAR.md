# Lo legal, para que lo revise un abogado antes de cobrar

> **PENDIENTE DE REVISIÓN PROFESIONAL.** Esto no es asesoramiento jurídico. Lo ha
> escrito quien prepara el cumplimiento, que **no es abogado**. Lo que dice del código
> está comprobado contra el repositorio el 17 de noviembre de 2026, con `fichero:línea`
> para que se pueda mirar. Lo que dice de la ley está leído en el BOE y en EUR-Lex ese
> mismo día, con el enlace al lado. **Lo que no se ha podido comprobar dice «sin
> comprobar».** Nada de este documento es una conclusión jurídica: es material para
> que la saque quien sepa.

Es el complemento legal de [PARA-PUBLICAR.md](./PARA-PUBLICAR.md): aquel dice qué
falta hacer; este reúne lo que un abogado necesita leer para dar el visto bueno a
**publicar cobrando**. El registro de actividades de tratamiento está aparte, en
[REGISTRO-DE-TRATAMIENTOS.md](./REGISTRO-DE-TRATAMIENTOS.md).

Cómo se lee:

- **[DECIDIR]** marca una decisión con alternativas de verdad. Aquí no se elige: se
  dan las opciones y lo que pide cada una. La decisión, cuando se tome, va a un ADR.
- **`TITULAR_*`** es el nombre de una variable de entorno, no un dato. Los datos del
  titular no se escriben en ningún documento ni se inventan
  ([adr/0111](./adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)).
- **«Sin comprobar»** quiere decir que no se ha leído la fuente primaria, o que la
  fuente no lo dice.

## El escenario que se revisa

Fase 1, tal como está decidida y **sin ejecutar**:

- Se publica en **Vercel** con la base en **Neon** (región de Fráncfort).
- **Se cobra desde el primer día** con **Stripe Managed Payments**: Stripe —en
  realidad su marca Link, ver el punto 1— como vendedora oficial
  ([adr/0105](./adr/0105-la-pasarela-y-los-precios-por-pais.md)).
- Dos planes: **Básico, 4,99 € al mes o 49,90 € al año**, y **Medio, 9,99 € al mes o
  99,90 € al año**, con el IVA dentro (`core/billing/plans.ts`).
- La IA la contesta **Anthropic**, o **OpenAI** como alternativa. El correo lo manda
  **Resend**.
- Las cuentas se crean **desde los 14 años declarados** (LOPDGDD art. 7). **Para
  pagar se declara además la mayoría de edad** (adr/0180).
- Existe el **modo clase**
  ([adr/0172](./adr/0172-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md)):
  alumnos sin correo y el centro como responsable. Tiene tablas y dominio, **no tiene
  rutas ni pantallas** y no se vende.

## Lo decidido provisionalmente, y ya en la aplicación

El titular eligió el 17 de noviembre de 2026 entre las opciones marcadas
**[DECIDIR]** abajo. **Son provisionales hasta esta revisión**, cada una con su ADR, y
están escritas y probadas en el código **sin ejecutar contra Stripe**. En el punto 1,
**«Qué había antes»** cuenta de dónde se partía, para que se vea por qué se decidió
lo que se decidió, y **«Qué hace hoy»** dice lo que hace el código; el punto 2 habla
solo de hoy.

| Punto | Decisión provisional                                                                                                                                                                                                                                                                       | ADR                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 1.4   | **Cancelar: A**, sigue hasta el final del periodo (`cancel_at_period_end`), con botón en «Cuenta» y deshacerlo. **Borrar la cuenta**: corta y devuelve lo no usado.                                                                                                                        | [0178](./adr/0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md) |
| 1.3   | **Desistimiento: A**, servicio con prorrateo: solicitud de empezar ya antes de pagar, guardada con fecha y **exigida para pagar** (pregunta nueva para la 4); botón de desistir durante catorce días desde el alta; información y formulario.                                              | [0179](./adr/0179-el-desistimiento-es-de-un-servicio-y-se-paga-lo-usado.md)                 |
| 1.5   | **Menores: A**, mayoría de edad declarada al pagar, guardada con fecha; sin ella no se paga. Las cuentas con `mayor_de_14_en` nulo la declaran igual.                                                                                                                                      | [0180](./adr/0180-la-mayoria-de-edad-se-declara-al-pagar.md)                                |
| 1.2   | Condiciones de contratación en `/contratacion` (del borrador del punto 4, marcadas como pendientes de revisión); «IVA incluido» en cada precio; botón «Contratar con obligación de pago»; versión y fechas guardadas por pedido; confirmación del contrato por correo con las condiciones. | [0181](./adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)            |
| 2     | Los tres textos legales dejan de decir «hoy no se cobra nada» y «gratis y sin tarjeta» **cuando hay pasarela**, y lo siguen diciendo sin ella; la política nombra a Link como quien cobra.                                                                                                 | [0181](./adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)            |
| —     | Aviso de fraude temprano: cancela y baja el plan; disputa y reembolso, solo registro. El correo del cobro fallido es el de la aplicación, y el de Stripe se apaga en el panel.                                                                                                             | [0182](./adr/0182-el-fraude-corta-y-el-correo-del-impago-es-el-nuestro.md)                  |
| 1.4   | **Borrar la cuenta con una devolución que no sale**: al tercer intento fallido se borra igualmente, y lo debido pasa a `devoluciones_debidas` sin correo ni nombre, para devolverlo a mano.                                                                                                | [0183](./adr/0183-borrar-la-cuenta-aunque-la-devolucion-no-salga.md)                        |

**El teléfono** sigue sin decidir (pregunta 9): hay una variable opcional,
`TITULAR_TELEFONO`, que se enseña si se pone, y `pnpm listo` no la exige.

## 1. Lo que bloquea cobrar, en orden

El orden es el de dependencia: lo de arriba cambia lo que hay que escribir abajo.

### 1.1. Quién vende al consumidor, y qué tiene que decir la aplicación por ello

**Qué dice Stripe** (documentación leída el 17-11-2026):

- Con Managed Payments, **el comprador ve a Link como vendedora oficial**: «The
  customer sees Link as the merchant of record, and sees purchases as _Sold through
  Link_». El cargo sale en el extracto como `LINK.COM* [descriptor]`. Link manda los
  recibos y facturas, atiende las incidencias del cobro, gestiona las disputas y
  **puede reembolsar sin preguntar** si el negocio no contesta en 48 horas.
  <https://docs.stripe.com/payments/managed-payments/how-it-works>
- **El cliente puede cancelar la suscripción en link.com**, sin pasar por la
  aplicación (misma página, «Manage orders»).
- **Las condiciones de Link** («Condiciones de venta a través de Link», sección «Sold
  Through Link Terms» de <https://link.com/terms#sold-through-link-terms>) dicen,
  entre otras cosas:
  - que **el negocio sigue siendo responsable del producto**, «incluido el
    cumplimiento de la ley aplicable»;
  - que para la Unión Europea **«el período de reflexión es de 14 días a partir de la
    fecha en que recibas el acceso»**, y se pide al soporte de Link;
  - que **«a menos que lo exija la ley, no proporcionamos reembolsos por períodos de
    suscripción no utilizados»**.
- **Qué entidad de Link contrata con un consumidor de España en una venta «Sold
  through Link»: sin comprobar.** La página de entidades
  (<https://link.com/terms/contracting-entity>) nombra a Stripe Technology Company,
  Limited (Irlanda) para Link en general, y no dice cuál es para estas ventas.
- **Para que una sesión de Checkout vaya por Managed Payments hay que mandar
  `managed_payments[enabled]=true`**, con una versión de la API `2025-03-31.basil` o
  posterior, y quitar parámetros que Managed Payments controla.
  <https://docs.stripe.com/payments/managed-payments/update-checkout>

**Qué hace el código hoy:**

- **Desde el 17 de noviembre de 2026**, `src/server/billing/stripe.ts` crea la sesión
  de Checkout **con `managed_payments[enabled]=true`** y todas las peticiones llevan
  la cabecera `Stripe-Version: 2026-10-28.endive`
  ([adr/0174](./adr/0174-el-webhook-atiende-facturas-y-riesgo-y-avisa-del-impago.md)).
  Antes no mandaba ninguna de las dos, y la venta no habría ido por Managed Payments.
  **Que Stripe la acepte no se ha visto**: pide la cuenta aprobada.
- **Con pasarela puesta**, la ventana de pago dice que «cobra Link, de Stripe, como
  vendedora oficial» (`src/features/account/Checkout.tsx:248-255`) y la política de
  privacidad nombra a Link como quien cobra y trata los datos del pago para lo suyo
  (`src/app/(marco)/privacidad/page.tsx:318-327`). **Ni las condiciones de uso ni las
  de contratación (`/contratacion`) nombran a Link**: dicen quién presta el servicio,
  no quién lo cobra.

**Qué falta, y por qué bloquea:** todo lo de abajo —quién informa, quién reembolsa,
quién confirma el contrato, quién responde del desistimiento— depende de cómo reparten
la ley española y las condiciones de Link el papel de «empresario» entre el titular y
Link. La aplicación tiene que decir, antes de pagar, **quién presta el servicio
(el titular) y quién lo cobra (Link)**, y no prometer al consumidor algo que contradiga
las condiciones de Link que acepta en el Checkout.

- TRLGDCU art. 97.1.b, c y d: identidad y dirección del empresario «y, cuando proceda,
  la del empresario por cuya cuenta actúa».
  <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a97>

### 1.2. Las condiciones de contratación y la información antes de pagar

**Qué pide la ley:**

| Obligación                                                                                                                                         | Norma                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Información precontractual completa (características, identidad, precio total, desistimiento, duración, resolución, garantía legal...)             | TRLGDCU art. 97.1 <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a97> y art. 60.2 (#a60)                                                    |
| **Precio total con impuestos**; en una suscripción, el total por periodo de facturación y, si es tarifa fija, también el mensual                   | TRLGDCU art. 97.1.e                                                                                                                                 |
| Decir si el precio incluye o no los impuestos                                                                                                      | LSSI-CE art. 10.1.f <https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10>                                                                     |
| **Dirección completa, teléfono y correo** del empresario                                                                                           | TRLGDCU art. 97.1.c                                                                                                                                 |
| Justo antes del pedido, **destacado**: características, precio total, duración y condiciones de resolución, duración mínima                        | TRLGDCU art. 98.2, párrafo primero <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a98>                                                      |
| **El botón que obliga a pagar dice «pedido con obligación de pago»** o algo igual de inequívoco; si no, el consumidor no queda obligado            | TRLGDCU art. 98.2, párrafo segundo                                                                                                                  |
| Antes de contratar: los trámites, si se archiva el documento y si es accesible, cómo corregir errores, la lengua                                   | LSSI-CE art. 27.1 <https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a27>                                                                       |
| Las condiciones generales, **antes**, de forma que se puedan guardar y reproducir                                                                  | LSSI-CE art. 27.4                                                                                                                                   |
| Las condiciones generales solo se incorporan si se informó expresamente de ellas y se dio un ejemplar; si no se pudieron conocer, no se incorporan | Ley 7/1998 (LCGC) arts. 5.1 y 7.a <https://www.boe.es/buscar/act.php?id=BOE-A-1998-8789#a5>                                                         |
| Confirmación del contrato en soporte duradero, con la información del art. 97.1 y, si procede, la de la renuncia al desistimiento                  | TRLGDCU art. 98.7 (y art. 100: sin confirmación, el contrato es anulable a instancia del consumidor); LSSI-CE art. 28 (acuse de recibo en 24 horas) |
| La prueba de haber informado es del empresario                                                                                                     | TRLGDCU arts. 60.5, 97.5, 97.8 y 98.9                                                                                                               |

**Qué hace hoy** (adr/0181, provisional): hay condiciones de contratación en
`/contratacion`, sacadas del borrador del punto 4; cada precio dice «IVA incluido»
(`IVA_INCLUIDO`, `src/core/billing/contratacion.ts:98`); con pasarela, el botón dice
«Contratar con obligación de pago» (`Checkout.tsx:334`) y antes enseña el precio, la
renovación, cómo se cancela y el desistimiento (`Checkout.tsx:248-280`); cada pedido
guarda la versión de las condiciones y las fechas de lo declarado (tabla `contratos`,
`src/server/contratos.ts`), y al confirmarse el pago se manda un correo con las
condiciones (`src/server/billing/confirmacion.ts`). Que Stripe marque los precios
como `tax_behavior: inclusive` está en `PARA-PUBLICAR.md`, sin hacer.

**Qué había antes del 17 de noviembre de 2026:**

- **No había condiciones de contratación.** `/condiciones` son las de una beta gratis y
  lo dicen: `src/app/(marco)/condiciones/page.tsx:62` («esta beta gratuita») y `:103-106`
  («Es gratis y no se te pide ninguna tarjeta. Si un día se cobra algo, será con
  condiciones nuevas que se te enseñarán antes»). Hay un borrador en el punto 4 de este
  documento.
- **El precio no dice «IVA incluido».** `priceLabel` (`src/core/billing/plans.ts:232-240`)
  escribe «4,99 € al mes» y es la única forma de escribir un precio en la aplicación.
- **Stripe suma el IVA encima por defecto** si el precio no se marca como
  `tax_behavior: inclusive` (documentación de `update-checkout`, «Configure the tax
  behavior»). Si no se marca, el precio de la pantalla no es el precio total. Está en
  `PARA-PUBLICAR.md` como tarea; aquí importa porque es el art. 97.1.e.
- **Adaptive Pricing va siempre encendido** con Managed Payments: fuera de la zona euro
  el Checkout enseña el precio convertido a la moneda local, distinto del que enseña
  la aplicación (sin comprobar qué ve un comprador de Hungría o Polonia).
- **El botón de la ventana de pago dice «Activar el plan Básico»**
  (`src/features/account/Checkout.tsx:247-249`). Lleva a Stripe, donde está el botón
  que paga de verdad, cuyo texto controla Stripe (sin comprobar cuál es en español).
- **Lo que se enseña antes del botón** (`Checkout.tsx:228-234`): que se sale a pagar,
  que el plan se activa al confirmarse el pago y que «se cobra 4,99 € al mes hasta que
  lo canceles». **No dice**: IVA incluido, que se renueva sola, cómo se cancela, el
  desistimiento, quién vende, ni enlaza unas condiciones de contratación.
- **No hay teléfono del titular.** Las variables son cinco y ninguna es un teléfono
  (`src/server/titular.ts:34-38`). No se inventa: es una pregunta (punto 5).
- **No se guarda qué condiciones aceptó cada cuenta ni cuándo.** La tabla `users`
  guarda la fecha de la declaración de edad y la del correo confirmado
  (`src/server/db/schema.ts:92` y siguientes), y nada sobre condiciones, versión o
  renuncia al desistimiento. Las condiciones de uso lo dicen: «no se guarda una copia
  firmada para cada persona» (`condiciones/page.tsx:89-91`). Con la carga de la prueba
  en el empresario (art. 97.5 y 98.9), **no habría cómo demostrar lo que se aceptó**.
- **La confirmación del contrato** (art. 98.7) la mandaría Link —recibo y factura en
  PDF, según Stripe—, pero **un recibo de Link no lleva las condiciones del titular ni
  la confirmación de la renuncia al desistimiento** (art. 98.7.b). La aplicación no
  manda ningún correo al pagar: el webhook (`src/app/api/pago/webhook/route.ts`) solo
  cambia el plan.

### 1.3. El desistimiento de catorce días

**Qué pide la ley:**

- **Catorce días naturales para desistir sin dar motivo**, desde la celebración del
  contrato en los servicios y en el contenido digital sin soporte material.
  TRLGDCU arts. 102.1 y 104.a y c.
  <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a102>
- **Si no se informa, el plazo se alarga doce meses** (art. 105.1).
- **Las cláusulas que penalizan el desistimiento o lo renuncian son nulas** (art. 102.2).
- **Las dos excepciones que podrían aplicar**, y no son iguales (art. 103,
  <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a103>):
  - **Servicios (letra a)**: no hay desistimiento solo **cuando el servicio está
    completamente ejecutado**, si empezó con consentimiento expreso y sabiendo que lo
    perdería al ejecutarse entero. Si el consumidor pide empezar durante el plazo
    (art. 98.8) y luego desiste, **paga la parte proporcional** de lo prestado
    (art. 108.4). Una suscripción mensual no está «completamente ejecutada» a los
    catorce días.
  - **Contenido digital sin soporte material (letra m)**: no hay desistimiento cuando
    la ejecución ha empezado y se cumplen **las tres** condiciones: consentimiento
    previo para empezar dentro del plazo, que exprese saber que lo pierde, y que se le
    haya dado la confirmación del art. 98.7. Si falta alguna, **no paga nada** de lo
    suministrado (art. 108.5.b).
- **Qué es esta aplicación a estos efectos está sin decidir.** Una suscripción con IA,
  cuenta y avance guardado se parece a un **servicio digital**; los textos del Grado
  Profesional que se abren al pagar se parecen a **contenido digital**. La Directiva
  (UE) 2019/2161 amplió «contrato de servicios» de la Directiva 2011/83 a los servicios
  digitales (leído de memoria, **sin comprobar** en el texto), y eso apuntaría a la
  letra a, no a la m. Es la pregunta 3 del punto 5.
- **La renuncia «al empezar a usarlo» que pedía el encargo solo existe tal cual en la
  letra m.** En la letra a lo que hay es pedir que empiece ya y pagar lo proporcional.
- **El reembolso**, en catorce días desde que se comunica, por el mismo medio de pago
  (art. 107.1). Tras desistir, el consumidor deja de usar el servicio y el empresario
  puede cerrarle el acceso (arts. 108.3 y 107.8), pero tiene que dejarle llevarse lo
  que creó (art. 107.6 y 107.7) —aquí, las canciones—.
- **La información**: condiciones, plazo, procedimiento y el modelo de formulario
  (art. 97.1.j), o en qué circunstancias se pierde (art. 97.1.m). El modelo de
  formulario es la letra B del anexo I del TRLGDCU.
- **La «función de desistimiento» en línea** —un botón para desistir del contrato en
  la propia interfaz, mientras dure el plazo— la añade el art. 11 bis de la Directiva
  2011/83, introducido por la **Directiva (UE) 2023/2673**, con aplicación desde el 19
  de junio de 2026 según la bibliografía consultada.
  <https://eur-lex.europa.eu/eli/dir/2023/2673/oj> · **Que España la haya traspuesto:
  sin comprobar.** El texto consolidado del TRLGDCU en el BOE, actualizado el
  04-11-2026, no contiene esa función (búsqueda en el texto, 17-11-2026).

**Qué hace hoy** (adr/0179, provisional): para pagar hay que pedir que el plan
empiece ya (`empezarYa`, exigido en `src/app/api/plan/route.ts`); durante catorce
días desde el alta, «Cuenta» enseña un botón de desistir
(`src/features/account/MiSuscripcion.tsx`) que **corta la suscripción y después
devuelve el precio menos los días tenidos**, de uno en uno por cuenta
(`cortarYDevolver`, `src/server/billing/stripe.ts:562`). El alta, de la que cuentan
los catorce días, es la fecha del aviso de pago de Stripe, no la de su llegada. Si la
devolución falla con la suscripción ya cortada, el desistimiento queda hecho, la
devolución apuntada y se reintenta sola (`docs/PARA-PUBLICAR.md`).

**Qué había antes del 17 de noviembre de 2026:** nada. Ni información, ni
consentimiento para empezar, ni formulario, ni forma de desistir en la aplicación, ni
reembolso automático. Lo único que existía era lo de Link (14 días desde el acceso,
pidiéndolo a su soporte), que **no estaba dicho en ninguna parte de la aplicación**.

**[DECIDIR] Cómo se trata el desistimiento.** Opciones, sin elegir:

| Opción                                             | Qué pide en la aplicación                                                                                                                                                                                                              | Qué cuesta                                                                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **A. Servicio (art. 103.a)**                       | Antes de pagar, una solicitud expresa de empezar ya (art. 98.8). Si desiste dentro de los catorce días, se devuelve el precio menos la parte proporcional de los días usados (art. 108.4). Botón para desistir.                        | Calcular y devolver prorrateos, en Stripe; la IA gastada esos días no se recupera, y el prorrateo es por días, no por uso.     |
| **B. Contenido digital con renuncia (art. 103.m)** | Una casilla sin marcar, aparte, con el consentimiento para empezar y el «sé que pierdo el desistimiento», guardados con fecha y versión; y la confirmación del art. 98.7 con esa renuncia, por correo, que la aplicación no manda hoy. | Si la calificación no es la buena, la renuncia no vale y, sin las tres condiciones, el consumidor no paga nada (108.5.b).      |
| **C. Devolver entero dentro de los catorce días**  | Botón para desistir y reembolso completo, sin prorrateo. Es dar más de lo que pide la ley.                                                                                                                                             | La IA gastada en esos días; abrir la puerta a quien paga, gasta el cupo y desiste. Se puede acotar con el cupo, no con la ley. |
| **D. Dejarlo en manos de Link**                    | Decir en las condiciones que el desistimiento se pide a Link en sus catorce días.                                                                                                                                                      | Si la ley pone la obligación en el titular (punto 1.1), no basta con remitir. Sin comprobar cómo encaja con la letra a o m.    |

### 1.4. Renovación automática y cómo se cancela

**Qué pide la ley:**

- **Las condiciones de resolución** de un contrato que se prolonga solo
  (TRLGDCU art. 97.1.p, párrafo primero, y art. 60.2.f).
- **En un contrato de duración determinada que se renueva, avisar con quince días de
  antelación** del vencimiento del plazo para decir que no se renueva y de lo que pasa
  si no se dice nada (art. 97.1.p, párrafo segundo, añadido por la disposición final
  3.6 de la **Ley 10/2025**, en vigor desde el 28-12-2025).
  <https://www.boe.es/buscar/act.php?id=BOE-A-2025-26698>. El resto de esa ley
  (servicios de atención a la clientela) se aplica a empresas de 250 trabajadores o 50
  millones de facturación (su art. 2.2), y no a esta.
- **Poner fin al contrato «en la misma forma en que lo celebró»**, sin cargas como
  **«la pérdida de las cantidades abonadas por adelantado» o «el abono de cantidades
  por servicios no prestados»** (art. 62.3,
  <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a62>).
- **El contrato tiene que decir expresamente cómo se pone fin** (art. 62.4).

**Qué hace hoy** (adr/0178, provisional): «Cuenta» tiene un botón para cancelar
(`src/features/account/MiSuscripcion.tsx:124`), que pone `cancel_at_period_end` en
Stripe (`programarBaja`, `src/server/billing/stripe.ts:833-851`): el plan sigue hasta
el final de lo pagado, no se renueva, y se deshace con «Seguir con el plan» mientras
no acabe. **Borrar la cuenta corta ya y devuelve lo no usado** (`cancel`,
`stripe.ts:797`): primero se corta y después se devuelve; si la devolución falla, la
cuenta no se borra en ese intento, y se dice. Al tercer intento fallido se borra
igualmente y lo debido queda para devolverlo a mano (adr/0183, pregunta 14). El aviso de renovación y lo del cobro
fallido siguen como abajo.

**Qué había antes del 17 de noviembre de 2026:**

- **No había en la aplicación un botón para cancelar la suscripción.** La API lo admite
  (`plan: 'gratis'`, `src/app/api/plan/route.ts:116-119`), pero ninguna pantalla lo
  llama: la ventana de pago solo existe para los planes de pago y `/planes/gratis` da
  404 (`src/app/(marco)/planes/[plan]/page.tsx`), y en `/planes` la tarjeta del plan
  gratis le enseña a quien ya paga **«Crear una cuenta»**
  (`src/features/account/PlanCards.tsx:265-270`). Quedan dos caminos: **borrar la
  cuenta**, que cancela antes de borrar (`src/app/api/cuenta/route.ts:264-267`), y
  **«Tarjeta y facturas»**, que abre el portal de Stripe (sin comprobar si el portal se
  configura para cancelar: `docs/DESPLIEGUE.md` solo pide configurarlo para cambiar de
  plan). Fuera de la aplicación, link.com. El comentario de `cuenta/route.ts:264` y
  `docs/DESPLIEGUE.md` hablan del «botón de cancelar»; ese botón no existe.
- **Cancelar es inmediato y sin devolver nada.** `cancelarEnStripe`
  (`src/server/billing/stripe.ts:241-244`) hace `DELETE` sobre la suscripción, que la
  termina ya; `cancel` (`stripe.ts:377-381`) baja el plan a gratis a continuación. No
  se pide prorrateo ni reembolso. **Quien paga 99,90 € al año y cancela en el segundo
  mes pierde los diez meses pagados**, que es lo que el art. 62.3 llama «pérdida de
  las cantidades abonadas por adelantado».
- **El aviso de renovación**: Stripe manda, con Managed Payments, un correo antes del
  **aniversario de doce meses** a todos los clientes, quince días antes por defecto, y
  antes de cada renovación si se enciende «Upcoming renewals» (documentación de
  `how-it-works`). **Si ese correo cumple el art. 97.1.p** —lo manda Link, no el
  titular, y no se sabe qué dice— **está sin comprobar**. La aplicación no avisa de
  nada.
- **Un cobro que falla** conserva el plan siete días (`DIAS_DE_GRACIA`,
  `src/core/billing/plans.ts:254`) y después se lee como gratis; **la aplicación no le
  dice nada a quien paga** esa semana (`PARA-PUBLICAR.md`).

**[DECIDIR] Qué pasa al cancelar.** Elegida provisionalmente la A, con B al borrar la
cuenta (adr/0178). Las opciones que había:

| Opción                                            | En Stripe                                 | Para quien paga                                                      |
| ------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| **A. Sigue hasta el final del periodo pagado**    | `cancel_at_period_end` en vez de `DELETE` | Conserva lo pagado y no se renueva. Es lo habitual en suscripciones. |
| **B. Termina ya y se devuelve lo no usado**       | `DELETE` con prorrateo y reembolso        | Recibe la parte proporcional. Más trabajo y más comisiones.          |
| **C. Termina ya sin devolver nada (lo de antes)** | `DELETE` sin más                          | Pierde lo pagado por adelantado. Choca con la letra del art. 62.3.   |

Y aparte: **el botón para cancelar dentro de la aplicación**, donde se contrató (art.
62.3, «en la misma forma»), y lo mismo al borrar la cuenta.

### 1.5. Que pague alguien de 14 a 17 años

**Qué dice la ley:**

- **La LOPDGDD art. 7** deja consentir **el tratamiento de datos** desde los 14 años.
  <https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673#a7>. **No dice nada de
  contratar.**
- **Código Civil art. 1263**: los menores no emancipados pueden celebrar «los
  [contratos] relativos a bienes y servicios de la vida corriente propios de su edad de
  conformidad con los usos sociales» y los que las leyes les permitan.
  <https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763#art1263>
- Si el contrato no es de esos, es **anulable**: la acción caduca a los cuatro años
  desde que sale de la patria potestad (art. 1301.3), y el menor solo restituye «en
  cuanto se enriqueció» (art. 1304).
- **TRLGDCU art. 98.1**: la información a distancia respetará «los principios de
  protección de quienes sean incapaces de contratar».
- **Si una suscripción de 4,99 € al mes, o de 99,90 € al año, es «de la vida corriente
  propia de su edad»: sin decidir.** Es la pregunta 6 del punto 5.

**Qué hace hoy** (adr/0180, provisional): la ventana de pago pregunta «¿Eres mayor de
edad?» y `POST /api/plan` no apunta el pedido ni sale a pagar sin un sí; la fecha se
guarda en el pedido, y a una cuenta sin la declaración de los catorce se le pone la
misma (`apuntarPedido`, `src/server/contratos.ts`).

**Qué había antes del 17 de noviembre de 2026:**

- La cuenta pide declarar «¿Tienes 14 años o más?» (`src/features/account/AccessForm.tsx:225-240`)
  y el servidor lo exige al crearla (`createUser`, adr/0111); se guarda **cuándo**
  (`users.mayor_de_14_en`, `src/server/db/schema.ts:92`). Las cuentas de antes tienen
  nulo.
- **Para pagar no se pregunta nada.** Ni `Checkout.tsx` ni `POST /api/plan`
  (`src/app/api/plan/route.ts:72-125`) miran la edad. `PARA-PUBLICAR.md` («Lo que
  pedirá cobrar») ya lo apuntaba.
- **Si Link exige mayoría de edad para su cuenta o para comprar como invitado: sin
  comprobar.** Aunque la exigiera, sería una declaración ante Link, no ante el titular.

**[DECIDIR] Cómo se trata la edad al pagar.** Opciones, sin elegir:

| Opción                                                                                    | Qué pide                                                                                             | Qué no resuelve                                                                                                   |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **A. Declarar la mayoría de edad al pagar**, y negarse sin ella                           | Un sí o no en la ventana de pago, guardado con fecha; las cuentas con `mayor_de_14_en` nulo, también | Es una declaración, como la de 14. Deja fuera a los de 14 a 17 aunque sus padres quieran pagar.                   |
| **B. A, más una vía para 14–17 con la autorización de quien tenga la patria potestad**    | Que declare que la tiene, y quizá el correo del progenitor para confirmarlo                          | No se comprueba quién es el progenitor (lo descartó adr/0111 por eso). Un correo más de un tercero.               |
| **C. Tratar el plan como un servicio de la vida corriente (CC art. 1263)**                | Nada nuevo; quizá limitar el anual a quien declare ser mayor                                         | Depende de una calificación que puede no sostenerse; el contrato quedaría anulable si no lo es.                   |
| **D. Verificación por un tercero** (identidad digital, proveedor de verificación de edad) | Integrar un servicio de verificación; más datos personales y un encargado más                        | Desproporcionado según adr/0111 para la cuenta; para el pago, sin decidir. Disponibilidad y coste, sin comprobar. |

### 1.6. Lo que se contrata tiene que ser conforme, y cambiarlo tiene reglas

**Qué pide la ley:**

- **Garantía legal de conformidad** de los contenidos y servicios digitales (TRLGDCU
  arts. 114 y siguientes, en especial 115 bis y 115 ter), y recordarla antes de
  contratar (art. 97.1.n). Directiva (UE) 2019/770:
  <https://eur-lex.europa.eu/eli/dir/2019/770/oj>
- **Modificar** un servicio digital que se presta durante un tiempo, más allá de lo
  necesario para mantenerlo conforme, solo si el contrato lo permite **con una razón
  válida**, sin coste, informando, y con derecho a resolver en treinta días si le
  perjudica (arts. 126 y 126 bis,
  <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a126>).
- Son abusivas las cláusulas que excluyen la responsabilidad o vinculan el contrato a
  la voluntad del empresario (arts. 85 y 86; `condiciones/page.tsx:45-50` ya lo cita).

**Qué no cuadra con lo que hace el código:**

- **El cupo de preguntas depende del modelo que esté puesto.** «Son los que salen con
  `claude-sonnet-5-5` [...]; con otro salen otros» (`docs/CUENTAS-Y-PLANES.md:57-59`).
  Cambiar `ANTHROPIC_MODEL` u `OPENAI_MODEL` **cambia el cupo de quien ya ha pagado**.
  Eso es una modificación del servicio (art. 126) si el cupo es parte de lo
  contratado, y la ventana de pago enseña el cupo como parte de lo que se compra
  (`Checkout.tsx:177-190`).
- **El techo de gasto global cierra la IA también a quien paga**, con un `503`
  (`IA_TOPE_*_USD`, `docs/CUENTAS-Y-PLANES.md:308`,
  [adr/0114](./adr/0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)).
  Para quien paga, eso es no recibir parte de lo contratado durante un tiempo.
- **Las condiciones de la beta avisan de que «algunas partes pueden desaparecer o
  cambiar de sitio»** y de que puede perder datos (`condiciones/page.tsx:97-101` y
  `:115-135`). Para una beta gratis es un aviso; a quien paga no se le puede oponer
  como exclusión.
- **Correo confirmado para usar la IA** ([adr/0137](./adr/0137-el-correo-se-confirma-antes-de-la-ia.md)):
  quien paga sin haber confirmado no tiene IA. Tiene que decirse antes de pagar.

### 1.7. Privacidad al cobrar: Stripe entra y la política dice que no

**Qué pide la ley:** informar de los destinatarios y de las transferencias (RGPD art.
13.1.e y f, <https://eur-lex.europa.eu/eli/reg/2016/679/oj>); un contrato con cada
encargado (art. 28.3); y una garantía para cada transferencia fuera del EEE (arts. 44
a 46: decisión de adecuación del Marco de Privacidad de Datos UE-EE. UU., Decisión de
Ejecución (UE) 2023/1795, <https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj>, o
cláusulas contractuales tipo, Decisión de Ejecución (UE) 2021/914,
<https://eur-lex.europa.eu/eli/dec_impl/2021/914/oj>).

**Qué manda la aplicación a Stripe** (`src/server/billing/stripe.ts:601-631`): **el
correo** de la cuenta si aún no hay cliente de Stripe (`:614`, `customer_email`), y
**el identificador de la cuenta** en `client_reference_id` y en los metadatos de la
sesión y de la suscripción (`:618-628`), con el plan y el periodo. Y guarda de vuelta
los identificadores de cliente y de suscripción (`schema.ts:86-87`), y, mientras una
devolución está pendiente, la suscripción cortada y la fecha del corte
(`schema.ts:130-131`).

**Qué papel tiene Stripe/Link: sin decidir.** Como vendedora oficial, contrata en su
nombre con el comprador y trata sus datos para su propio fin; la política de
privacidad de Stripe dice que «actúa como Merchant of Record» en Managed Payments
(<https://stripe.com/privacy>, citado por la búsqueda, **sin leer el apartado
entero**). Eso apunta a **responsable independiente**, no a encargado. Es la pregunta 11.

El detalle de lo que no cuadra está en el punto 2, y los acuerdos y transferencias en
el punto 3.

### 1.8. Fiscal y administrativo: fuera de este documento, y bloquea

Sin comprobar, para un asesor fiscal y no para este documento: el alta del titular
(censo, actividad, régimen de Seguridad Social si es persona física), qué factura el
titular a Stripe y con qué IVA cuando Stripe es la vendedora, y cómo se declaran los
pagos que llegan de Stripe. Se cita porque **sin eso no se cobra**, no porque se haya
mirado.

### 1.9. Reclamaciones y resolución de conflictos

- **El enlace a la plataforma europea de resolución de litigios en línea ya no se
  pide**: el Reglamento (UE) 524/2013 quedó derogado con efectos del 20 de julio de
  2025 por el Reglamento (UE) 2024/3228. <https://eur-lex.europa.eu/eli/reg/2024/3228/oj>.
  Las condiciones no deben citarla.
- **Informar del procedimiento de reclamaciones** y, si procede, del sistema
  extrajudicial (TRLGDCU arts. 60.2.k y 97.1.u). Si el titular tiene que informar de
  una entidad de resolución alternativa aunque no esté adherido (Ley 7/2017), **sin
  comprobar**.
- **Hojas de reclamaciones** en línea: dependen de cada comunidad autónoma, **sin
  comprobar** cuál aplica al domicilio del titular.

### 1.10. El modo clase no bloquea cobrar, pero no se abre sin lo suyo

No tiene rutas ni pantallas y no se vende. **Si se abre**, el titular es encargado de
cada centro: contrato del art. 28.3 RGPD con cada uno, sus tratamientos en
[REGISTRO-DE-TRATAMIENTOS.md](./REGISTRO-DE-TRATAMIENTOS.md) (hoy no están), y una
evaluación de impacto probablemente (menores, art. 35; sin decidir). Si el centro
pagara, sería un contrato entre empresas y no de consumo: otras condiciones.

### 1.11. Las frases de músicos de Ideas: cita, traducción y nombres de personas reales

> **PENDIENTE DE REVISIÓN PROFESIONAL.** Añadido el 11 de diciembre de 2026. El
> código se comprobó ese día y las normas se leyeron ese día en el BOE; lo que no se
> pudo leer dice «sin comprobar». No bloquea cobrar por sí mismo, pero **bloquea
> publicar**: [adr/0196](./adr/0196-consejos-de-musicos-con-su-fuente.md) dice que no
> se publica sin esta revisión.

**Qué hace el código hoy:**

- `src/core/music/citas.ts` trae **catorce frases de diez músicos**, escritas a mano:
  el texto en español, el original en inglés cuando no se dijo en español, el autor,
  la obra (`fuente`), si esa obra es de otro que la recoge (`citada`) y la página de Wikiquote donde se comprobó que esa obra la recoge
  (`comprobada`). **La obra misma no se ha consultado** (adr/0196, «Consecuencias»).
  La IA no escribe ni elige ninguna.
- `src/features/salidas/ConsejoDeMusico.tsx` las pinta con el rótulo **«Un consejo de
  músico»** (`:27`), la traducción entre comillas, el original en cursiva con su
  `lang`, y al pie «Autor, en Obra» o, si es de segunda mano, «Autor, citado en Obra»,
  con «La traducción es nuestra» cuando la hay. El
  enlace a Wikiquote **no se enseña**.
- **Dónde sale**: en Ideas, dos veces (`src/features/salidas/Ideas.tsx`). Mientras se
  piden ideas (`:590`), que es del plan Medio (`:191`). Y **al pie de la pantalla de
  pedir, para todo el que abre Ideas, con cuenta o sin ella y pague o no** (`:924`),
  en la misma pantalla que «Pedir ideas es del plan Medio» y el enlace a los planes
  (`:688-691`). No es contenido solo de pago: es contenido **dentro de un producto que
  se vende**, y a veces junto a la llamada a comprar.
- Las catorce viajan en el JavaScript a todos los navegadores: `@core/music` hace
  `export * from './citas'` (`src/core/music/index.ts:49`).
- **Autores fallecidos** (fechas de quien escribe esto, sin comprobar en fuente
  primaria): Charlie Parker (1955), Ígor Stravinski
  (1971), Duke Ellington (1974), Pete Seeger y Paco de Lucía (2014). **Vivos**, según
  lo que sabe quien escribe y **sin comprobar a esta fecha**: Paul McCartney, Bob
  Dylan, Dolly Parton, Willie Nelson y Keith Richards.
- **Letras de canciones**: el ADR y el comentario de `citas.ts` las excluyen, y las
  catorce vienen, según su `fuente`, de libros, entrevistas y artículos. Que
  ninguna coincida con un verso de alguna canción **no se ha comprobado** contra una
  base de letras.
- **Ni el aviso legal ni las condiciones dicen nada** de contenido de terceros, de
  propiedad intelectual ni de que esos músicos no tengan relación con la aplicación
  (búsqueda en `src/app/(marco)/aviso-legal/page.tsx` y
  `src/app/(marco)/condiciones/page.tsx` sin resultados). `src/app/legales.test.tsx`
  no vigila nada de esto.

**Lo que no cuadraba, y ya se corrigió en el código (11-12-2026):**

- **El «original» de Chaikovski no era el original.** La carta a Nadezhda von Meck es
  de 1878, en ruso, y lo que se enseñaba como original con `lang="en"` era una
  traducción inglesa sin traductor conocido. **La frase se quitó**, y la lista admite
  solo frases dichas en inglés o en español (comentario de `citas.ts`, adr/0196).
- **«Autor, en Obra» se leía como que el autor lo dijo en esa obra**, y varias son de
  segunda mano: Parker en un libro de 1977 y en un diccionario de citas de 1990,
  Ellington en un artículo de The New Yorker, Dolly Parton en una entrevista de Roger
  Ebert, Willie Nelson en una de The Guardian, Richards en un manual de guitarra, Seeger
  en una biografía y Paco de Lucía en la noticia de su muerte. Ahora esas llevan
  `citada: true` y el pie dice **«citado en»**. Si eso basta como indicación de «la
  fuente» del art. 32 sigue siendo pregunta (la 26).

**Lo que tiene que revisar el abogado:**

1. **Si cabe en el derecho de cita, TRLPI art. 32.1**
   (<https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930>, texto consolidado,
   última actualización 30-03-2022). Permite incluir «en una obra propia» fragmentos
   de obras ajenas ya divulgadas, **«a título de cita o para su análisis, comentario o
   juicio crítico»**, y solo **«con fines docentes o de investigación»**, en la medida
   justificada e **indicando la fuente y el nombre del autor**. Los puntos dudosos:
   - **El fin**: la aplicación enseña música, pero la frase es un consejo de pantalla
     de carga, sin análisis ni comentario. Si eso es «a título de cita» con fin
     docente, sin comprobar.
   - **El «diálogo» con la obra**: el TJUE, en la sentencia Pelham (C-476/17), según
     quien escribe esto, exige que quien cita entre en diálogo con lo citado (ilustrar
     una afirmación, defender una opinión, comparar). **Sin comprobar**: la página de
     EUR-Lex no devolvió el texto el 11-12-2026. La norma europea que interpreta es la
     Directiva 2001/29/CE, art. 5.3.d, **sin releer**.
   - **«Obra propia»**: si la aplicación, o la pantalla de Ideas, es la obra propia en
     la que se incluye el fragmento, sin comprobar.
   - **El límite del art. 40 bis**: los límites no pueden aplicarse de forma que
     perjudiquen injustificadamente los intereses legítimos del autor o vayan en
     detrimento de la explotación normal de la obra. Un uso dentro de un producto de
     pago, y al lado de la llamada a comprar, es lo que se pesaría aquí.
   - **Si una frase de diez palabras es obra protegida**: el art. 10.1 pide «creaciones
     originales», y la sentencia Infopaq (C-5/08) dice, según quien escribe esto, que
     un extracto de once palabras puede serlo si refleja la creación intelectual del
     autor. **Sin comprobar.** Si alguna no fuera obra, no necesitaría el art. 32, pero
     seguiría el punto 3.
2. **Las traducciones como obra derivada.** El art. 11.1 trata las traducciones como
   obra derivada, y el art. 14.4 da al autor el derecho a la integridad de la suya. Las
   catorce traducciones son nuestras («La traducción es nuestra»). Si el art. 32
   ampara citar **traduciendo**, o hace falta permiso para la traducción, sin
   comprobar. La frase de Chaikovski se quitó de la lista porque se traducía de una
   traducción inglesa de traductor sin identificar (ver «Lo que no cuadraba»).
3. **El nombre de personas reales en un producto comercial.** La LO 1/1982
   (<https://www.boe.es/buscar/act.php?id=BOE-A-1982-11196>, última actualización
   23-06-2010), art. 7.6, considera intromisión ilegítima «la utilización del nombre,
   de la voz o de la imagen de una persona para fines publicitarios, comerciales o de
   naturaleza análoga», salvo que lo autorice la ley o haya «consentimiento expreso»
   (art. 2.2). El art. 8.1 excluye los casos en que predomina un interés histórico,
   científico o cultural relevante. Lo que hay que valorar:
   - Si **nombrar al autor de una cita**, que el art. 32 exige, es «utilizar el nombre
     para fines comerciales», o es justamente lo que la ley autoriza (art. 2.2).
   - Si el **rótulo «Un consejo de músico»** (`ConsejoDeMusico.tsx:27`) y elegir la
     frase por el estilo de quien compone presentan al músico como si aconsejara al
     usuario de esta aplicación, más allá de citarle.
   - **Los fallecidos**: las acciones las ejercen quien designó en testamento, o el
     cónyuge, descendientes, ascendientes y hermanos, y a falta de todos el Ministerio
     Fiscal hasta ochenta años después de la muerte (art. 4). Las cinco personas
     fallecidas de la lista están dentro de ese plazo.
   - **Ley aplicable**: los diez no son, salvo Paco de Lucía, españoles. Qué ley rige
     el derecho al nombre de un músico estadounidense, británico o ruso usado en una
     aplicación española, sin comprobar (el Reglamento Roma II excluye de su ámbito la
     intimidad y los derechos de la personalidad, art. 1.2.g, **sin releer**).
   - **Marcas**: si alguno de esos nombres está registrado como marca y el uso choca
     con la Ley 17/2001, de Marcas, sin comprobar.
4. **Que sugiera respaldo: publicidad engañosa.** La Ley 3/1991, de Competencia
   Desleal (<https://www.boe.es/buscar/act.php?id=BOE-A-1991-628>, última
   actualización 27-12-2025), art. 5.1.d, considera engañosa «cualquier afirmación o
   símbolo que indique que el empresario o profesional o el bien o servicio son objeto
   de un patrocinio o una aprobación directa o indirecta», también con información
   veraz si su presentación puede inducir a error. Si poner la frase al pie de la
   pantalla que vende el plan Medio (`Ideas.tsx:688-691`, `:924`) puede leerse así, y
   si lo arregla un aviso, sin comprobar.
5. **Plazos de protección.** El general es la vida del autor y setenta años (TRLPI
   art. 26); para autores fallecidos antes del 7 de diciembre de 1987 rige la duración
   de la Ley de 10 de enero de 1879 (disposición transitoria cuarta, leída). **Cuál es
   ese plazo y cómo se aplica a autores extranjeros, sin comprobar.** Ninguno de
   la lista parece de dominio público por cualquier cómputo, y
   las obras donde están las frases (libros de Reisner, Denyer, Dunaway; entrevistas de
   Zollo, Ebert, The Guardian, El País) tienen sus propios autores, cuyo papel en una
   cita literal del músico sin comprobar.

**[DECIDIR] Si la respuesta es que no basta.** No se elige aquí; cada opción cambia el
código y el ADR 0196:

- **A. Mantener la lista y reforzar el carácter de cita**: añadir a cada frase un
  comentario propio que la relacione con lo que se está componiendo o con una unidad
  (el «diálogo» con la obra), quitar el rótulo «Un consejo de músico» por uno que diga
  que es una cita, y un aviso visible del tipo del borrador de abajo. Lo que pide:
  escribir quince comentarios, cambiar `ConsejoDeMusico.tsx`, y que el abogado diga
  si con eso cabe en el art. 32.
- **B. Licencia o autorización**: pedirla a los titulares (los músicos vivos o sus
  representantes, los herederos, y quizá las editoriales de los libros). Lo que pide:
  identificar a cada titular, coste y plazos sin estimar; probablemente no compense
  para catorce frases decorativas.
- **C. Solo autores de dominio público**: Chaikovski (quitado de la lista actual),
  traducido **del ruso** o de una
  traducción de dominio público identificada, y otros músicos fallecidos hace más del
  plazo que diga el punto 5, con frases sobre componer o practicar (cuáles, sin buscar).
  Lo que pide: rehacer la lista; el jazz, el rock, el pop, el country, el folk y el
  flamenco **se quedan sin frase propia**, que es lo que el ADR quería.
- **D. Quitar los nombres**: **no resuelve el derecho de autor**. El art. 32 exige
  nombrar al autor y el art. 14.3 le da derecho a que se le reconozca; publicar su
  frase sin nombre sería peor. Solo vale si deja de ser una cita: consejos **escritos
  por nosotros** que recojan la idea (las ideas no se protegen; si una paráfrasis
  cercana es transformación, sin comprobar), sin atribuirlos a nadie.
- **E. Quitar la función** hasta tener respuesta. Lo que pide: retirar las dos
  llamadas de `Ideas.tsx` (`:590`, `:924`); el resto de Ideas no depende de ella.

**Borrador de aviso, pendiente de revisión profesional** y **no puesto en la
aplicación** (iría en el aviso legal, y quizá en una línea junto a la frase):

> Las frases de músicos que salen en Ideas son citas, con su autor y la obra donde se
> recogen; las traducciones son nuestras. Ninguna de esas personas, ni sus herederos
> ni sus representantes, tiene relación con Caos ordenado ni respalda la aplicación.
> Si eres titular de los derechos de alguna y quieres que la quitemos, escríbenos a
> [COMPROBAR: correo del titular, `TITULAR_*`].

### 1.11 bis. Las capas grabadas: sonido que se guarda en el navegador

Desde el 23 de diciembre de 2026, lo que se graba encima de una canción —puede ser
una voz— **se guarda en el navegador de quien lo graba**, en IndexedDB
([adr/0279](./adr/0279-las-capas-se-guardan-en-el-navegador.md)). No se sube, tampoco
con cuenta, y se borra al quitarlo, al abrir otra canción, al borrar los datos del
sitio o al borrar la cuenta. La política de privacidad lo cuenta en «Lo que no sale
de tu aparato». Para revisar, sin revisar aún:

- Si un sonido que solo vive en el aparato del usuario, y que el titular no puede
  leer, es un tratamiento del que haya que informar más de lo que ya se informa.
- Si hace falta decir algo más para un navegador compartido: sin cuenta, las capas
  las oye quien use ese navegador sin cuenta.

### 1.12. Las canciones para seguir: tablaturas de obras ajenas y un marco de YouTube

`/tocar` ([adr/0207](./adr/0207-tocar-canciones-la-tablatura-corre-con-el-video.md))
deja subir a la cuenta las pistas de una tablatura que quepan en 110 KB
([adr/0240](./adr/0240-en-tocar-se-cambia-de-pista-y-se-guardan-las-que-caben.md); antes era una sola) —un fichero de Guitar Pro, que suele
ser la transcripción de una obra con derechos— y tocarla sobre un vídeo de YouTube
incrustado. Para revisar, sin revisar aún:

- Si alojar esas tablaturas, privadas de cada cuenta, hace responsable al titular
  (LSSI-CE art. 16) y qué vía de retirada hace falta.
- Lo mismo para la hoja de acordes que la aplicación lee de un vídeo o un sonido
  que sube quien la usa
  ([adr/0242](./adr/0242-tocar-saca-los-acordes-de-un-video-o-un-sonido-propio.md)):
  el sonido no sale del aparato, pero los acordes leídos de una obra ajena, y el
  nombre del fichero como título, sí se guardan en la cuenta.
- Si el uso que se hace del reproductor incrustado —mandarlo desde fuera, sin su
  guion, y pintar encima una tablatura sincronizada— cabe en las condiciones de
  YouTube.
- Si la política de privacidad dice bastante de YouTube: hoy dice que el marco se
  carga al pulsar «Tocar», desde `youtube-nocookie.com`, y que YouTube ve la
  dirección IP y aplica su política.

### 1.13. La canción entera viaja a la IA, y llega a la pantalla texto de un modelo

Desde el 14 de diciembre de 2026 «Pregúntale por tu canción» manda al proveedor del
modelo la canción entera en símbolos —acordes, notas del punteo y **los nombres que
la persona haya puesto a sus partes**, que son texto libre— y enseña un consejo
escrito por el modelo ([adr/0208](./adr/0208-la-ia-lee-la-cancion-entera-y-opina.md)).
La política de privacidad ya lo dice. Para el abogado:

- Si los nombres de las partes (hasta doce, de 30 letras) cambian algo del análisis
  de qué datos personales se mandan al encargado: hoy se pide no escribir nada
  personal en ellos, como en la pregunta.
- Si el aviso que acompaña al consejo —«Es la opinión de una IA y puede
  equivocarse»— basta para el art. 50 del Reglamento de IA y para la
  responsabilidad por lo que aconseje, o hace falta decirlo también en las
  condiciones.
- La función está en el plan gratuito: si eso toca a lo dicho sobre menores de 14,
  que no pueden crear cuenta y por tanto no llegan a ella.

### 1.14. El modelo de acordes se entrenó con grabaciones de licencia CC BY

Los pesos que se sirven en `public/modelo-de-acordes.bin` salen de entrenar una red
con dos conjuntos de grabaciones publicados con licencia **CC BY 4.0**: GuitarSet y
Guitar-TECHS
([adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)).
El fichero no lleva ninguna grabación, solo números. El crédito a los dos
conjuntos, con sus autores y su licencia, se sirve junto a él en
`public/modelo-de-acordes.txt`; **ninguna pantalla lo enlaza**.

Para revisar: si unos pesos entrenados con obras CC BY son una obra derivada que
obliga a atribuir; si lo son, si un fichero de texto servido al lado basta o tiene
que verse desde la aplicación —el aviso legal, por ejemplo—; y si cobrar por un
servicio que los usa cambia algo. CC BY permite el uso comercial.

## 2. Lo que dicen hoy los textos, y lo que no cuadra con el código

Las tres páginas son de servidor y leen el entorno al pintarse
([adr/0111](./adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)). Lo que
dicen de la aplicación lo vigila `src/app/legales.test.tsx`. Es la lista de lo que
había que cambiar; lo que sigue es lo que dicen hoy, y lo que sigue pendiente de
revisión profesional.

### Lo que cambia según haya pasarela

Lo que dicen del dinero cuelga de `billing().charges`, como la ventana de pago
(`Checkout.tsx:248`): sin pasarela siguen diciendo que no se cobra, y con ella dejan
de decirlo (adr/0181). Las dos caras las prueba `src/app/legales.test.tsx:434-491`.

| Dónde                                              | Sin pasarela                                                                      | Con pasarela                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `src/app/(marco)/privacidad/page.tsx:318-327`      | «Hoy no se cobra nada, así que no hay pasarela de pago ni datos de tarjeta.»      | Link, de Stripe, cobra como vendedora oficial y trata el pago para lo suyo        |
| `src/app/(marco)/condiciones/page.tsx:104`, `:123` | «Es una beta, y es gratis»; «Es gratis y no se te pide ninguna tarjeta»           | «Es una beta, y se puede usar gratis»; los planes de pago, con sus condiciones    |
| `src/app/(marco)/aviso-legal/page.tsx:74-96`       | «Hoy se usa gratis y no se cobra nada»; «Es una beta gratuita, para uso personal» | Se cobra por los planes de pago; «Es una beta, para uso personal»                 |
| `src/features/account/Checkout.tsx:248-280`        | «Aquí todavía no se cobra nada», sin hablar de cancelar ni de desistir            | Quién cobra, el precio con IVA, la renovación, cómo se cancela y el desistimiento |

### La política de privacidad (`src/app/(marco)/privacidad/page.tsx`)

| Línea      | Qué dice                                                                                                                                                        | Qué hace el código, o qué falta                                                                                                                                                                                                                                                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:152-154` | Sin pasarela: «Si algún día pagas, también los identificadores de la pasarela de pago»; con ella, además lo aceptado al contratar y desde cuándo falla un cobro | Con pasarela cuadra con lo que se guarda, menos **la devolución pendiente** (`schema.ts:131-143`) y **lo que se debe devolver a mano de una cuenta borrada** (`devoluciones_debidas`, adr/0183), que no nombra. Lo que se manda a Stripe —el correo y el identificador de la cuenta (`stripe.ts:614`, `:618-628`)— lo dice la lista de quién más interviene (`:318-327`). |
| `:288-292` | «Todos, menos quien cobra, tratan los datos por encargo del titular [...] (RGPD art. 28)»                                                                       | Con pasarela trata a Link como responsable independiente, que es lo que pregunta el punto 1.7: **sin confirmar por un abogado**.                                                                                                                                                                                                                                          |
| `:294-298` | Un solo «quien aloja el servidor y la base de datos», sacado de `TITULAR_ALOJAMIENTO`                                                                           | En la Fase 1 son **dos proveedores** (Vercel y Neon), los dos estadounidenses: **no se dice ninguna transferencia ni su garantía**. Neon aparecía «Inactive – Lapse» en el Marco el 15-10-2026 (`REGISTRO-DE-TRATAMIENTOS.md:160-164`).                                                                                                                                   |
| `:300-305` | Resend, Inc. (EE. UU.), amparado en el Marco de Privacidad, «en cuya lista oficial está»                                                                        | El 15-10-2026 estaba activo **con la renovación en revisión** (`REGISTRO-DE-TRATAMIENTOS.md:163-164`). Hay que volver a mirarlo el día de abrir; su DPA trae además las cláusulas tipo (punto 3).                                                                                                                                                                         |
| `:332-337` | Menores: 14 años para la cuenta                                                                                                                                 | Con pasarela añade que para pagar hay que ser mayor de edad (adr/0180); sin ella, nada sobre el pago (punto 1.5).                                                                                                                                                                                                                                                         |
| `:232-236` | A la IA va «con el plan Medio, qué unidades llevas hechas»                                                                                                      | Cuadra. Se cita porque es dato del avance que sale al proveedor solo con plan de pago.                                                                                                                                                                                                                                                                                    |
| —          | Plazo de conservación de lo que exige la ley al cobrar                                                                                                          | No hay: ni de la prueba de lo aceptado (punto 1.2), ni de lo que guarde Stripe al borrar la cuenta. Borrar la cuenta borra los identificadores de Stripe de la base; **lo que conserva Link no lo controla el titular**.                                                                                                                                                  |

### Las condiciones de uso (`src/app/(marco)/condiciones/page.tsx`)

| Línea      | Qué dice                                                                                                                            | Qué no cuadra, o qué pregunta abre                                                                                                                                                                                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `:95`      | «Usar la aplicación sin cuenta es aceptarlas.»                                                                                      | Aceptar por usar, sin acto expreso: si eso incorpora condiciones generales (LCGC arts. 5.1 y 7.a) es la pregunta 15.                                                                                                                                                                 |
| `:95-98`   | Se aceptan con el botón de crear la cuenta; «no se guarda una copia firmada para cada persona»                                      | Cierto para las de uso (`AccessForm.tsx:264-275`). Las de contratación sí se guardan por pedido: versión y fechas, en `contratos` (adr/0181).                                                                                                                                        |
| `:129-131` | Si se cierra la beta, se avisa con quince días                                                                                      | A quien pagó por adelantado, ¿qué se le devuelve? No lo dice.                                                                                                                                                                                                                        |
| `:186`     | No se permite crear una cuenta «con menos de 14 años»                                                                               | Lo de pagar siendo menor de 18 lo pide la ventana de pago (adr/0180) y no lo dicen estas condiciones.                                                                                                                                                                                |
| `:189-192` | Se puede cortar la IA o cerrar la cuenta, avisando antes salvo urgencia                                                             | A quien paga: ¿qué pasa con lo pagado? (TRLGDCU arts. 62.3 y 85).                                                                                                                                                                                                                    |
| `:203-208` | La cuenta se borra cuando quieras y se lleva lo guardado; con pasarela, que borrarla termina el plan ese día y devuelve lo no usado | Cuadra: borrarla **corta la suscripción y después devuelve la parte de los días no usados** (`cuenta/route.ts:278-294`, `stripe.ts:797`). Si la devolución falla, la cuenta no se borra hasta el tercer intento, y después se borra y se devuelve a mano (adr/0183); eso no lo dice. |
| `:212-218` | Cambios con quince días de aviso, y puedes irte sin coste                                                                           | Para el servicio de pago rige el art. 126: razón válida, sin coste, información en soporte duradero y derecho a resolver en treinta días (art. 126 bis). Quince días contra treinta.                                                                                                 |
| `:235-241` | Ley española, tribunales del domicilio del consumidor, servicios de consumo                                                         | Cuadra con el art. 90 TRLGDCU. Falta el procedimiento de reclamaciones del art. 97.1.h y u.                                                                                                                                                                                          |

### El aviso legal (`src/app/(marco)/aviso-legal/page.tsx`)

| Línea    | Qué dice                                         | Qué falta para cobrar                                                                                                                         |
| -------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `:42-54` | Titular, NIF, domicilio, correo (de `TITULAR_*`) | **Teléfono** (TRLGDCU art. 97.1.c) y, si el titular es una sociedad, los datos del Registro Mercantil (LSSI-CE art. 10.1.b). No hay variable. |
| —        | Nada sobre precios                               | LSSI-CE art. 10.1.f: si se habla de precios, si incluyen impuestos. La aplicación los enseña sin decirlo (`plans.ts:232-240`).                |

### El registro de tratamientos y PARA-PUBLICAR

- `docs/REGISTRO-DE-TRATAMIENTOS.md:61-64`: los datos de la cuenta no incluyen los
  identificadores de Stripe ni `impagada_desde`; **no hay un tratamiento «cobro»**
  (base: contrato y obligación legal; destinatario: Stripe/Link) ni Stripe en la tabla
  de encargados (`:151-158`). Los siete tratamientos del modo clase tampoco están
  (lo dice el propio ADR 0172).
- `docs/PARA-PUBLICAR.md` decía que Checkout podía no pedir nada para ir por Managed
  Payments; según la documentación de Stripe sí lo pide. Corregido allí, apuntando
  aquí.

### Lo que vigila `src/app/legales.test.tsx` y lo que no

Vigila (con el código como referencia): el titular sin inventar, el aviso de la IA,
a quién va la pregunta según el modelo, las cláusulas tipo de Anthropic y OpenAI, la
caducidad de los vales, lo que se exporta en «descargar mis datos», el lienzo, lo que
queda al borrar la cuenta, Resend en el Marco, la analítica y los enlaces.

**Del cobro vigila** que los tres textos digan lo que toca con pasarela y sin ella
(`legales.test.tsx:434-491`), y que la política nombre a Link cuando hay pasarela.
**No vigila** que el precio de la pantalla sea el que cobra Stripe ni que las
condiciones de `/contratacion` cuadren con lo que hace `stripe.ts` al cancelar y al
desistir: eso lo prueban los tests del cobro, no los de los textos.

## 3. Acuerdos de tratamiento y transferencias

RGPD art. 28.3 (contrato con cada encargado) y arts. 44 a 46 (transferencias).
**Ninguno está aceptado**: es cosa del titular, al contratar cada servicio.

| Proveedor                                          | Papel (propuesto, sin decidir)                                                  | Datos que le llegan                                                                                                                                                                               | Dónde                                                                                           | Garantía de la transferencia                                                                                                                                                                                | Acuerdo                                                                                                                                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vercel Inc.**                                    | Encargado: alojamiento y registros de acceso                                    | Todo lo que pasa por el servidor; registros técnicos (IP)                                                                                                                                         | EE. UU.; región de las funciones, [completar]                                                   | Marco de Privacidad (activo el 15-10-2026, según el registro); su DPA trae cláusulas tipo                                                                                                                   | DPA en <https://vercel.com/legal/dpa>. **Si cubre el plan gratuito de Vercel, y si ese plan admite uso comercial: sin comprobar.**                                                                     |
| **Neon Inc.**                                      | Encargado: la base de datos                                                     | Todo lo que guarda la base (punto «Qué se guarda de quien entra» de CUENTAS-Y-PLANES)                                                                                                             | Fráncfort; la empresa, en EE. UU.                                                               | **No el Marco**: «Inactive – Lapse» el 15-10-2026. Cláusulas tipo de su DPA (según la búsqueda; **sin leer el texto**)                                                                                      | DPA en <https://neon.tech/pdf/DPA.pdf> (también citado como neon.com/dpa)                                                                                                                              |
| **Resend, Inc.**                                   | Encargado: correo de confirmar y recuperar                                      | Dirección de correo y el enlace                                                                                                                                                                   | EE. UU. (región de envío, sin comprobar)                                                        | Marco de Privacidad (activo, renovación en revisión, 15-10-2026); su DPA trae cláusulas tipo de la Decisión 2021/914                                                                                        | DPA en <https://resend.com/legal/dpa>                                                                                                                                                                  |
| **Anthropic Ireland, Limited**                     | Encargado: la IA                                                                | Texto de la pregunta (hasta 240 caracteres) y símbolos de música; con Medio, unidades hechas                                                                                                      | Irlanda, y Anthropic, PBC en EE. UU.                                                            | Cláusulas tipo (módulos dos y tres) en su DPA; no está en el Marco (15-10-2026)                                                                                                                             | <https://www.anthropic.com/legal/data-processing-addendum>, dentro de sus condiciones comerciales; contratar como residente en el EEE                                                                  |
| **OpenAI Ireland Ltd.** (si se usa)                | Encargado: la IA                                                                | Lo mismo                                                                                                                                                                                          | Irlanda; región europea si `OPENAI_BASE_URL` es la de la UE                                     | Cláusulas tipo o adecuación (DPA v.010126, cl. 4.1); no está en el Marco (15-10-2026)                                                                                                                       | <https://cdn.openai.com/pdf/openai-data-processing-addendum.pdf>. **Si hay que firmarlo aparte o va con las condiciones: sin comprobar.**                                                              |
| **Stripe / Link** (Managed Payments)               | **Responsable independiente** como vendedora oficial (sin decidir; pregunta 11) | Correo e identificador de la cuenta (`stripe.ts:341`, `:345-355`); lo que el comprador escriba en el Checkout                                                                                     | Irlanda y EE. UU. (sin comprobar)                                                               | Las suyas, si es responsable                                                                                                                                                                                | Si es encargado en alguna parte (por ejemplo, el portal), su DPA: **sin comprobar**                                                                                                                    |
| **Functional Software, Inc.** (Sentry), si hay DSN | Encargado: avisos de fallos (adr/0184)                                          | Qué falló y dónde del código, la página sin consulta, identificadores de Stripe en los avisos de cobro; **la IP llega en la conexión** del navegador y el proyecto se configura para no guardarla | Los eventos en Fráncfort (región de la UE); la cuenta, los ajustes y las claves DSN, en EE. UU. | Marco de Privacidad según su DPA y su nota de transferencias; **en el registro oficial, sin comprobar** (no cargó el 24-11-2026). Si no bastara, cláusulas tipo de la Decisión 2021/914, módulos dos y tres | DPA en <https://sentry.io/legal/dpa/>: se acepta electrónicamente; **cómo, en el plan gratuito, sin comprobar**. No tiene entidad en la UE para contratar                                              |
| **Backblaze, Inc.**                                | Encargado: la copia diaria de la base (adr/0185)                                | Todo lo que guarda la base, **cifrado con una clave que Backblaze no tiene**                                                                                                                      | Ámsterdam (región EU Central); la empresa, en EE. UU.                                           | Marco de Privacidad, según su aviso de privacidad (sin mirar el registro oficial); su DPA trae cláusulas tipo                                                                                               | DPA en <https://www.backblaze.com/company/policy/dpa-for-eea-eu-residents>, que para **clientes particulares** dice aplicar el módulo uno (responsable a responsable) y no el dos: **sin leer entero** |
| **GitHub, Inc.**                                   | Encargado: ejecuta el volcado cada noche (adr/0185)                             | Lo mismo, en claro, en la máquina del trabajo mientras dura                                                                                                                                       | EE. UU.                                                                                         | **Sin comprobar**                                                                                                                                                                                           | **Sin comprobar** si hay un DPA para una cuenta personal de GitHub                                                                                                                                     |
| Buzón del titular                                  | Encargado                                                                       | Correos de derechos y de fallos                                                                                                                                                                   | [completar]                                                                                     | [completar]                                                                                                                                                                                                 | [completar]                                                                                                                                                                                            |

**Además, con cláusulas tipo**, las recomendaciones 01/2020 del Comité Europeo de
Protección de Datos piden evaluar el país de destino antes de transferir; **si hace
falta por escrito en este caso, sin comprobar** (pregunta 12).

## 4. Borrador de condiciones de contratación

> **BORRADOR SIN REVISAR. No está en la aplicación ni debe ponerse sin la revisión de
> un abogado.** Está escrito para el escenario de arriba. Donde hay una decisión
> abierta, van las opciones entre corchetes: hay que elegir una y borrar las demás.
> Los `TITULAR_*` son variables que se rellenan en el entorno, nunca aquí.

### Condiciones de contratación de los planes de pago de Caos ordenado

**Versión: [fecha de entrada en vigor]**

#### 1. Quién presta el servicio y quién lo cobra

El servicio Caos ordenado lo presta **[TITULAR_NOMBRE]**, con NIF **[TITULAR_NIF]**,
domicilio en **[TITULAR_DOMICILIO]**, correo **[TITULAR_CORREO]** y teléfono
**[sin variable: DECIDIR si se añade y cuál]** (en adelante, «el titular»).

El pago lo cobra **[entidad de Link/Stripe que vende a consumidores de tu país:
COMPROBAR]**, que actúa como **vendedora oficial** («Sold through Link»): emite el
recibo y la factura, cobra el IVA de tu país y atiende las incidencias del cobro. Al
pagar aceptas también sus condiciones, que verás en su página de pago:
<https://link.com/terms>. **El servicio que contratas, su contenido y su conformidad
son responsabilidad del titular.** [COMPROBAR con el abogado cómo se reparte la
responsabilidad entre las dos partes y decirlo aquí en una frase.]

#### 2. Cómo se contrata

1. Eliges un plan y si lo pagas al mes o al año en su página (`/planes/basico` o
   `/planes/medio`), donde ves el precio total con el IVA incluido y lo que trae.
2. Si no tienes cuenta, la creas ahí mismo. Hace falta tener **[DECIDIR: 14 años /
   18 años / 14 años con autorización de quien tenga la patria potestad]** (cláusula 9).
3. Lees estas condiciones, que puedes guardar o imprimir desde esta página.
4. [Si se elige la opción B de desistimiento: marcas, aparte y sin que venga marcado,
   la casilla de la cláusula 7.]
5. Pulsas **«[Pagar y suscribirme / Pedido con obligación de pago]»** y vas a la
   página de pago de Link, donde puedes revisar y corregir tus datos antes de pagar.
6. Al confirmarse el pago, el plan se activa en tu cuenta y recibes por correo **[de
   Link: el recibo y la factura; del titular: la confirmación con estas condiciones
   en PDF y, si procede, tu consentimiento de la cláusula 7]**.

El contrato se celebra en español. **[DECIDIR: el titular guarda la versión de estas
condiciones que aceptaste y la fecha / no la guarda]**, y puedes pedirla en
[TITULAR_CORREO].

#### 3. Qué contratas

| Plan       | Al mes | Al año (dos meses gratis) | Lo que trae                                                                                                                                                                             |
| ---------- | ------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Básico** | 4,99 € | 49,90 €                   | Todo lo gratuito, más el Grado Profesional (seis cursos), el avance guardado en tu cuenta, el repaso de lo que fallaste, tus canciones en tu cuenta y [N] preguntas al profesor al mes. |
| **Medio**  | 9,99 € | 99,90 €                   | Todo lo de Básico, más ideas para tu canción, un profesor que sabe por dónde vas y [N] preguntas al profesor al mes; que la IA lea lo que escribes en Ideas gasta una pregunta.         |

**Los precios incluyen el IVA.** [COMPROBAR: que los precios de Stripe estén marcados
con el impuesto incluido.] Si pagas desde un país sin euro, la página de pago te
enseña el importe en tu moneda.

**El número de preguntas** es el que se ve en la página del plan al contratar.
[DECIDIR: el número queda fijo durante el periodo pagado / puede cambiar si cambia el
modelo de IA, con aviso y derecho a resolver (cláusula 11)]. Para usar la IA hace
falta haber **confirmado tu correo**. La IA puede equivocarse: es una ayuda para
aprender y componer, no la opinión de un profesor.

**El sonido no sale de tu aparato**: lo que oye el micrófono se analiza en tu
navegador, con plan o sin él.

#### 4. Duración y renovación

- **Al mes**: se renueva sola cada mes, por el mismo precio, hasta que la canceles.
- **Al año**: se renueva sola cada año. **[COMPROBAR: quince días antes de la fecha
  límite para no renovar te avisamos por correo]** de que se va a renovar y de lo que
  pasa si no haces nada.
- El cobro se hace al empezar cada periodo, con el medio de pago que diste.
- **Si un cobro falla**, conservas el plan siete días mientras se reintenta; después
  pasas al plan gratis hasta que el pago se arregle. [DECIDIR: avisarte por correo
  cuando falle.]

#### 5. Cómo cancelar

Puedes cancelar cuando quieras, sin coste y sin dar motivo:

- en la aplicación, en **[Tu cuenta → Plan → Cancelar la suscripción: este botón no
  existe todavía]**;
- en tu cuenta de Link, en <https://link.com>;
- [si se configura: desde «Tarjeta y facturas», en el portal de pago];
- o escribiendo a [TITULAR_CORREO].

**Al cancelar: [DECIDIR una]**

- [A] sigues con el plan hasta el final del periodo que ya pagaste, y no se vuelve a
  cobrar.
- [B] el plan termina ese día y se te devuelve la parte proporcional de lo que
  pagaste y no has usado.

**Borrar tu cuenta cancela la suscripción** con el mismo efecto.

#### 6. Cambiar de plan o de periodo

Puedes pasar de Básico a Medio, o de mensual a anual, desde la página del plan. El
cambio y su prorrateo los calcula la página de pago antes de que confirmes, y no se
cobra dos veces por el mismo periodo.

#### 7. Derecho de desistimiento

Tienes **catorce días naturales** desde que contratas para desistir sin dar motivo.
Para hacerlo: **[el botón «Desistir del contrato aquí» en tu cuenta: no existe
todavía]**, un correo a [TITULAR_CORREO] o el modelo de formulario de abajo. Basta con
que lo mandes antes de que acaben los catorce días.

**[DECIDIR una de estas redacciones]:**

- **[A — servicio]** Si pides que el servicio empiece ya, dentro de esos catorce días,
  y luego desistes, se te devuelve lo que pagaste **menos la parte proporcional a los
  días que has tenido el plan**. Lo pides al contratar con esta casilla, que no viene
  marcada: «Quiero que el plan empiece ahora. Sé que, si desisto, pagaré la parte de
  los días que lo haya tenido».
- **[B — contenido digital]** Al contratar puedes pedir que se te dé acceso ya. Si lo
  pides, con esta casilla que no viene marcada —«Quiero acceder ya al contenido del
  plan y sé que, al hacerlo, pierdo mi derecho de desistimiento»—, **pierdes el
  derecho a desistir** en cuanto se te da acceso. Te confirmaremos por correo que lo
  pediste.
- **[C — devolución entera]** Si desistes dentro de los catorce días, se te devuelve
  todo lo que pagaste.

El reembolso se hace en un plazo máximo de catorce días desde que nos lo comunicas,
por el mismo medio de pago, sin coste para ti. Desde ese día el plan termina, y puedes
llevarte tus canciones y tu avance desde «Descargar mis datos».

**Modelo de formulario de desistimiento** (TRLGDCU, anexo I, letra B):

> (sólo debe cumplimentar y enviar el presente formulario si desea desistir del contrato)
>
> – A la atención de [TITULAR_NOMBRE], [TITULAR_DOMICILIO], [TITULAR_CORREO]:
>
> – Por la presente le comunico/comunicamos (\*) que desisto de mi/desistimos de
> nuestro (\*) contrato de venta del siguiente bien/prestación del siguiente servicio (\*)
>
> – Pedido el/recibido el (\*)
>
> – Nombre del consumidor y usuario o de los consumidores y usuarios
>
> – Domicilio del consumidor y usuario o de los consumidores y usuarios
>
> – Firma del consumidor y usuario o de los consumidores y usuarios (solo si el
> presente formulario se presenta en papel)
>
> – Fecha
>
> (\*) Táchese lo que no proceda.

#### 8. Garantía legal

El servicio tiene que ser conforme con lo contratado durante todo el tiempo que lo
tienes, y para eso la ley te da una **garantía legal** que estas condiciones no
recortan (TRLGDCU, arts. 114 y siguientes). Si algo no funciona como se describe,
escribe a [TITULAR_CORREO]. [COMPROBAR con el abogado qué decir aquí del techo de
gasto de la IA, que puede cerrarla un tiempo también a quien paga.]

#### 9. Menores

**[DECIDIR una]**

- [A] Para contratar un plan hay que ser mayor de edad, y lo declaras al pagar.
- [B] Si tienes entre 14 y 17 años, necesitas la autorización de quien tenga tu
  patria potestad, y declaras que la tienes.
- [C] A partir de 14 años puedes contratar el plan mensual; el anual, solo siendo
  mayor de edad.

#### 10. Si el titular corta el servicio

Si se usa la aplicación para lo que prohíben las condiciones de uso, el titular puede
suspender la IA o cerrar la cuenta, avisando antes y diciendo por qué, salvo que haga
falta pararlo ya. **[COMPROBAR: qué se devuelve de lo pagado en ese caso.]** Si el
titular deja de prestar el servicio, avisará con al menos [treinta] días y devolverá
la parte no usada de lo pagado.

#### 11. Cambios en el servicio y en estas condiciones

El titular puede cambiar el servicio **solo por una razón válida** —por ejemplo, que
el proveedor de IA deje de ofrecer un modelo—, sin coste para ti y avisándote antes
por correo. **Si el cambio te perjudica**, puedes resolver el contrato sin coste en
los treinta días siguientes al aviso, y se te devuelve la parte no usada. Lo que te
afecte a peor en estas condiciones vale para el siguiente periodo que pagues, nunca
para el que ya pagaste.

#### 12. Tus datos

Lo que se hace con tus datos, también con los del pago, está en la
política de privacidad (`/privacidad`). Link trata los datos del pago como [responsable
independiente: COMPROBAR], según su propia política.

#### 13. Reclamaciones, ley y tribunales

Escribe primero a [TITULAR_CORREO]; se contesta en [plazo: DECIDIR]. Para lo del
cobro, también el soporte de Link. Puedes acudir a los servicios de consumo de tu
comunidad autónoma y [COMPROBAR: hojas de reclamaciones; entidad de resolución
alternativa, si procede]. Estas condiciones se rigen por la ley española, sin quitarte
la protección de la ley de tu país de residencia si es otro de la Unión. Si eres
consumidor, puedes reclamar ante los tribunales de tu domicilio.

## 5. Preguntas para el abogado

Concretas, y en el orden en que bloquean.

**Quién vende**

1. Con Stripe Managed Payments («Sold through Link»), **¿quién es el «empresario»
   frente al consumidor a efectos del TRLGDCU** —el titular, Link o los dos—, y qué
   obligaciones de los arts. 97, 98, 102-108 y 62 quedan en el titular? ¿Basta con lo
   que dicen las condiciones de Link sobre el periodo de reflexión, los reembolsos y
   la cancelación, o el titular tiene que ofrecer lo suyo?
2. ¿Qué tiene que decir la aplicación, y dónde, sobre que el cobro lo hace Link?
   ¿Choca con algo de las condiciones de Link que el titular prometa más (por ejemplo,
   reembolsar lo no usado al cancelar)?

**Desistimiento**

3. ¿Esta suscripción es **servicio digital** (art. 103.a) o **contenido digital**
   (art. 103.m) a efectos del desistimiento? ¿Y los textos del Grado Profesional que
   se abren al pagar, por separado?
4. Según la respuesta, ¿cuál de las opciones A a D del punto 1.3 cumple? Si es la A,
   ¿el prorrateo se hace por días o puede hacerse por uso (preguntas a la IA)?
5. ¿La «función de desistimiento» de la Directiva (UE) 2023/2673 obliga ya en España
   sin trasposición? ¿Conviene ponerla igual?

**Menores**

6. ¿Una suscripción de 4,99 € al mes es un contrato «de la vida corriente propio de su
   edad» (CC art. 1263) para alguien de 14 a 17 años? ¿Y una anual de 99,90 €?
7. ¿Qué opción del punto 1.5 es suficiente? Si basta una declaración, ¿cómo se redacta
   y qué se guarda como prueba?

**Información y botón**

8. El botón de la aplicación dice «Activar el plan Básico» y lleva a la página de
   Stripe, donde está el botón que paga. **¿Cuál tiene que cumplir el art. 98.2**, y
   la información «justo antes del pedido» se tiene que dar en la aplicación, en la
   página de Stripe o en las dos?
9. ¿Hace falta **teléfono** (art. 97.1.c) siendo el titular una persona física con
   correo como medio de contacto? Si hace falta, ¿vale uno solo de texto o de
   formulario?
10. Con Adaptive Pricing, quien paga fuera de la zona euro ve otro importe en la página
    de pago. ¿Cumple el art. 97.1.e que la aplicación enseñe euros?

**Datos**

11. ¿Stripe/Link es **responsable independiente** o encargado respecto del correo y el
    identificador de la cuenta que le manda la aplicación? ¿Hay que nombrarlo en la
    política como destinatario y con qué base?
12. Con las transferencias amparadas en cláusulas tipo (Anthropic, OpenAI, Neon),
    ¿hace falta una evaluación de impacto de la transferencia por escrito? ¿Y una
    evaluación de impacto (art. 35) por haber usuarios de 14 a 17 años?
13. ¿Cuánto tiempo hay que conservar la prueba de lo que aceptó cada cliente
    (versión, fecha, consentimiento de la cláusula 7) después de borrar la cuenta, y
    con qué base, si la cuenta se borra en cascada?

**Contrato**

14. Hoy cancelar deja el plan hasta el final del periodo pagado y no se renueva, y
    borrar la cuenta lo corta ese día y devuelve la parte de los días no usados
    (adr/0178). ¿Basta lo primero para no ser una «pérdida de las cantidades abonadas
    por adelantado» del art. 62.3? Si la devolución falla con la suscripción ya
    cortada, la cuenta no se borra en ese intento; **al tercer intento fallido se
    borra igualmente** y lo que se debe queda en `devoluciones_debidas` —solo
    identificadores de Stripe, importe, motivo y fechas, sin correo ni nombre— para
    devolverlo a mano, con aviso al titular (adr/0183). ¿Es aceptable esperar esos
    intentos antes de borrar (RGPD art. 17)? ¿Es la obligación de devolver (art.
    6.1.c) base suficiente para conservar esa fila después de borrar la cuenta, y
    vale el plazo propuesto —hasta devolverlo y cinco años más, Código Civil art.
    1964.2—? Se descartaron bloquear el borrado para siempre y bloquearlo treinta
    días.
15. ¿«Usar la aplicación sin cuenta es aceptarlas» incorpora las condiciones de uso
    (LCGC arts. 5 y 7)? ¿Y crear la cuenta con la frase «al crear la cuenta aceptas
    las condiciones» sin casilla?
16. Que el cupo de preguntas dependa del modelo de IA configurado, y que el techo de
    gasto global pueda cerrar la IA a quien paga: ¿cómo se redacta para que sea una
    modificación válida (art. 126) o un límite conocido, y no una falta de
    conformidad?
17. ¿El aviso de renovación del art. 97.1.p, párrafo segundo, se aplica al plan
    mensual o solo al anual? ¿Lo cumple el correo que manda Link antes del aniversario?
18. ¿Hay que informar de una entidad de resolución alternativa de litigios (Ley
    7/2017) sin estar adherido? ¿Qué hojas de reclamaciones aplican?
19. ¿Algo de este escenario cambia si el titular es una persona física en vez de una
    sociedad, más allá de los datos del aviso legal?

**Errores**

20. Los fallos van a Sentry (Functional Software, Inc., EE. UU.) con los eventos
    guardados en Fráncfort, sin usuario, cookies, cabeceras, cuerpos ni texto libre
    (adr/0184), con interés legítimo en que la aplicación funcione (RGPD art. 6.1.f).
    ¿Basta esa base sin ponderación escrita? La IP del navegador llega a Sentry en la
    conexión aunque no se guarde: ¿es una comunicación de datos que hay que contar así,
    o lo resuelve un túnel por el servidor propio, que es la alternativa que el ADR
    deja abierta? ¿Hace falta algo más, siendo una empresa de EE. UU. sin entidad en la
    UE, que su DPA con el Marco de Privacidad y las cláusulas tipo de respaldo?

**Copias**

21. La copia diaria de la base va a Backblaze, Inc. (EE. UU.), guardada en Ámsterdam
    y **cifrada antes de salir con una clave que Backblaze no tiene** (adr/0185).
    ¿Sigue siendo una transferencia internacional que necesita garantía (arts. 44 a
    46), o el cifrado con la clave en la UE la deja fuera? ¿Vale el Marco de
    Privacidad, o sus cláusulas tipo, y cuál de sus módulos, si el titular contrata
    como particular? La alternativa descartada era Scaleway, francesa. Y una cuenta
    borrada sigue en las copias hasta 37 días, y la política de privacidad lo dice
    siempre que hay cuentas, corran o no las copias: ¿basta así, y basta con volver a borrar a mano lo borrado después de una copia
    si un día se restaura (art. 17)? GitHub ejecuta el volcado y lo ve en claro
    unos minutos: ¿es encargado, y qué acuerdo hace falta con una cuenta personal?

**Frases de músicos** (punto 1.11; pendiente de revisión profesional)

22. Catorce frases de músicos, de cinco a veintiuna palabras, salen en Ideas como «Un
    consejo de músico», con autor y obra, sin análisis ni comentario, en una
    aplicación que se vende y a veces en la misma pantalla que la llamada a comprar
    el plan Medio. **¿Cabe en el art. 32.1 TRLPI** («a título de cita», «con fines
    docentes») y en el art. 5.3.d de la Directiva 2001/29/CE tal como la interpreta
    el TJUE? Si no, ¿qué base haría falta, o basta con la opción A del punto 1.11
    (comentario propio y aviso)? ¿Alguna de esas frases es tan corta que no llega a
    ser obra (art. 10.1)?
23. Las traducciones al español son nuestras, con el original en inglés al lado.
    **¿Ampara el art. 32 citar traduciendo**, o la traducción es una transformación
    (art. 11; el 21, sin releer) que necesita permiso? Si se recuperase la frase de
    Chaikovski, que se quitó por traducirse de una traducción inglesa de autor sin
    identificar de una carta rusa de 1878: ¿qué habría que comprobar de esa traducción?
24. **¿Nombrar al autor de una cita en un producto de pago es «utilizar su nombre con
    fines comerciales»** (LO 1/1982, art. 7.6), o lo cubre la ley que obliga a
    nombrarle (art. 2.2)? ¿Cambia la respuesta entre los vivos y los fallecidos (art.
    4), y para músicos extranjeros, qué ley se aplica?
25. ¿El rótulo «Un consejo de músico», elegir la frase por el estilo de quien
    compone y ponerla junto a «Pedir ideas es del plan Medio» **pueden leerse como
    patrocinio o aprobación** (Ley 3/1991, art. 5.1.d)? ¿Lo arregla el borrador de
    aviso del punto 1.11, y dónde tiene que ir: junto a la frase, en el aviso legal o
    en los dos?
26. Varias frases son de segunda mano (un libro sobre el músico, un diccionario de
    citas, la noticia de su muerte) y el pie dice «Autor, citado en Obra». **¿Indica
    bien «la fuente»** que pide el art. 32, o hace falta más (la edición, la página,
    el enlace)? ¿Hay que
    consultar la obra original antes de publicar, como pide el ADR 0196?
27. Si nada de lo anterior basta, ¿cuál de las opciones B a E del punto 1.11 es
    viable, y quedarse **solo con autores de dominio público** exige comprobar también
    el plazo de la Ley de 1879 (disposición transitoria cuarta TRLPI) para autores
    extranjeros fallecidos antes de 1987?

## Fuentes, y cuándo se leyeron

Leídas el 17 de noviembre de 2026:

- Real Decreto Legislativo 1/2007, texto refundido de la Ley General para la Defensa
  de los Consumidores y Usuarios (texto consolidado, última actualización publicada
  el 04-11-2026): <https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555>
- Ley 34/2002, de servicios de la sociedad de la información y de comercio
  electrónico: <https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758>
- Código Civil: <https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763>
- Ley 7/1998, sobre condiciones generales de la contratación:
  <https://www.boe.es/buscar/act.php?id=BOE-A-1998-8789>
- Ley 10/2025, de servicios de atención a la clientela:
  <https://www.boe.es/buscar/act.php?id=BOE-A-2025-26698>
- Stripe, «How Managed Payments works»:
  <https://docs.stripe.com/payments/managed-payments/how-it-works>
- Stripe, «Update a Stripe Checkout integration to use Managed Payments»:
  <https://docs.stripe.com/payments/managed-payments/update-checkout>
- Link, condiciones para consumidores y «Sold Through Link Terms»:
  <https://link.com/terms#sold-through-link-terms>; entidad contratante:
  <https://link.com/terms/contracting-entity>
- Reglamento (UE) 2024/3228, que deroga la plataforma de resolución de litigios en
  línea: <https://eur-lex.europa.eu/eli/reg/2024/3228/oj>

Citadas por su dirección oficial y **no releídas** el 17-11-2026 (lo que se dice de
ellas viene del registro de tratamientos, del 15-10-2026, o de búsquedas):

- RGPD: <https://eur-lex.europa.eu/eli/reg/2016/679/oj>
- LOPDGDD: <https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673>
- Directiva 2011/83/UE: <https://eur-lex.europa.eu/eli/dir/2011/83/oj>
- Directiva (UE) 2023/2673: <https://eur-lex.europa.eu/eli/dir/2023/2673/oj>
- Directiva (UE) 2019/770: <https://eur-lex.europa.eu/eli/dir/2019/770/oj>
- Decisión de Ejecución (UE) 2021/914 (cláusulas tipo):
  <https://eur-lex.europa.eu/eli/dec_impl/2021/914/oj>
- Decisión de Ejecución (UE) 2023/1795 (Marco de Privacidad de Datos):
  <https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj>
- Lista del Marco de Privacidad de Datos: <https://www.dataprivacyframework.gov/list>
- Acuerdos de tratamiento: Vercel <https://vercel.com/legal/dpa>, Neon
  <https://neon.tech/pdf/DPA.pdf>, Resend <https://resend.com/legal/dpa>, Anthropic
  <https://www.anthropic.com/legal/data-processing-addendum>, OpenAI
  <https://cdn.openai.com/pdf/openai-data-processing-addendum.pdf>
- Política de privacidad de Stripe: <https://stripe.com/privacy>

Buscadas el 24 de noviembre de 2026, **sin leer el texto entero** (adr/0185):

- Backblaze, acuerdo de tratamiento para residentes en el EEE y la UE:
  <https://www.backblaze.com/company/policy/dpa-for-eea-eu-residents>; módulos uno
  y dos: <https://www.backblaze.com/company/policy/dpa-module-1>,
  <https://www.backblaze.com/company/policy/dpa-module-2>
- Backblaze, aviso de privacidad para el EEE, el Reino Unido y Suiza (dice cumplir
  el Marco de Privacidad): <https://www.backblaze.com/company/policy/gdpr>
- Backblaze, la región de una cuenta se elige al crearla y no se cambia:
  <https://www.backblaze.com/docs/cloud-storage-data-regions>

Leídas el 11 de diciembre de 2026, para el punto 1.11 (adr/0196):

- Real Decreto Legislativo 1/1996, texto refundido de la Ley de Propiedad Intelectual
  (texto consolidado, última actualización publicada el 30-03-2022), arts. 10.1, 11,
  14, 26, 32.1, 40 bis y disposición transitoria cuarta:
  <https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930>
- Ley Orgánica 1/1982, de protección civil del derecho al honor, a la intimidad
  personal y familiar y a la propia imagen (última actualización 23-06-2010), arts.
  2, 4 a 8: <https://www.boe.es/buscar/act.php?id=BOE-A-1982-11196>
- Ley 3/1991, de Competencia Desleal (última actualización 27-12-2025), arts. 5.1,
  7, 18 y 21: <https://www.boe.es/buscar/act.php?id=BOE-A-1991-628>
- Wikiquote, la página de Chaikovski (la fuente de la frase de la carta, sin
  traductor ni edición; la frase ya no está en la lista): <https://en.wikiquote.org/wiki/Pyotr_Ilyich_Tchaikovsky>

Citadas el 11 de diciembre de 2026 y **sin leer** (lo que se dice de ellas es de
quien escribe esto, sin comprobar):

- Directiva 2001/29/CE, art. 5.3.d (cita): <https://eur-lex.europa.eu/eli/dir/2001/29/oj>
- TJUE, sentencia Pelham, C-476/17 (la página no devolvió el texto):
  <https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:62017CJ0476>
- TJUE, sentencia Infopaq, C-5/08:
  <https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:62008CJ0005>
- Reglamento (CE) 864/2007 (Roma II), art. 1.2.g:
  <https://eur-lex.europa.eu/eli/reg/2007/864/oj>
- Ley 17/2001, de Marcas: <https://www.boe.es/buscar/act.php?id=BOE-A-2001-23093>
- Ley de 10 de enero de 1879, de Propiedad Intelectual: sin dirección comprobada.
