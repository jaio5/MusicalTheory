# ADR 0183 — Borrar la cuenta aunque la devolución no salga

Fecha: 2026-11-17 · Estado: aceptada, **provisional hasta que la revise el abogado** y
**sin ejecutar contra Stripe** · Cambia una consecuencia de
[ADR 0178](./0178-cancelar-sigue-hasta-el-final-y-borrar-la-cuenta-devuelve-lo-no-usado.md)

## Contexto

Borrar la cuenta corta la suscripción y devuelve lo no usado (ADR 0178). Si la
devolución falla, queda apuntada en la cuenta y **la cuenta no se borra hasta que
salga**, para no perder a quién se le debe.

Eso vale para un fallo de red, que se cura en el siguiente intento. No vale para el que
no se cura nunca: una disputa abierta sobre ese cargo, o un medio de pago que no admite
devoluciones. Entonces la cuenta no se podía borrar jamás, y quien pide que se borren
sus datos (RGPD art. 17) se quedaba con ellos dentro por una razón que no depende de él.

## Decisión

Decidida por el titular el 17 de noviembre de 2026.

- **Cada intento fallido de la devolución apuntada se cuenta**
  (`users.reembolso_pendiente_intentos`), venga de borrar, de desistir o del aviso de
  baja de Stripe.
- **A los tres** (`INTENTOS_ANTES_DE_DEBERLA`), **borrar la cuenta la borra
  igualmente**. Lo que se debe pasa, en la misma transacción que lo quita de la cuenta,
  a la tabla `devoluciones_debidas`: identificadores de Stripe —cliente, suscripción,
  pago—, importe y moneda, motivo, el código con el que Stripe lo rechazó y las fechas.
  **Ni correo ni nombre**, y **sin clave de la cuenta**, así que no se va con ella. Si
  Stripe no dejó ni calcularlo, la fila lleva la suscripción y la fecha del corte, y el
  importe se calcula a mano.
- **Se avisa al titular**: al registro siempre, con solo identificadores
  (`[cobro] devolución que hacer a mano`), y por correo a `TITULAR_CORREO` si hay
  proveedor de correo.
- **El titular devuelve a mano y marca la fila** (`devuelta_el`). Cómo, en
  `docs/PARA-PUBLICAR.md`.
- Solo borrar deja de esperar. Desistir y el aviso de baja cuentan los intentos y
  siguen reintentando: no hay nada que borrar ahí.

Tres porque un fallo de red no suele repetirse tres veces seguidas y lo que falla tres
veces suele ser lo que no se cura solo; y porque cada intento lo provoca quien quiere
irse, que no tiene por qué esperar más. Es un número para cambiar con lo que se vea.

## Alternativas descartadas

**Bloquear el borrado para siempre**, lo que había. Retiene datos de alguien que ha
pedido borrarlos por un motivo ajeno a él, sin plazo. Choca con el art. 17, que no
prevé esperar a una devolución.

**Bloquear con plazo de treinta días** y borrar después. Treinta días de datos
retenidos sin necesidad cuando lo que se debe se puede apuntar aparte sin ellos, y una
tarea programada que no hay (`docs/PARA-PUBLICAR.md`) para borrar al cumplirse.

## Consecuencias

- Una tabla nueva que sobrevive a borrar la cuenta. Qué guarda, por qué y cuánto
  tiempo: `docs/REGISTRO-DE-TRATAMIENTOS.md`. **El plazo de conservación es provisional**
  (pregunta 14 de `docs/LEGAL-PARA-REVISAR.md`).
- Devolver a mano es trabajo del titular, y se entera por el registro o el correo.
  Mientras haya pocas ventas, son pocas filas.
- Quien se borra con una devolución pendiente oye en el segundo intento que, si sigue
  sin salir, se borrará igualmente y se le devolverá a mano. Al borrarse, la respuesta
  trae `devolucionAMano` —y `centimosAMano` si se sabe cuánto en euros— y la pantalla
  se queda en «Cuenta» para decirle que está borrada, cuánto se le debe y a quién
  escribir (`features/account/LaDevolucionAMano.tsx`).
