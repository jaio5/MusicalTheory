# Registro de actividades de tratamiento — borrador

**Es un borrador, escrito por quien programa y no por un abogado.** Lo que dice de la
aplicación está sacado del código (`src/server/db/schema.ts`, `server/mis-datos.ts`,
`server/metricas.ts`, las rutas de `src/app/api`) el 15 de octubre de 2026. Lo que
falta lo tiene que completar el titular —marcado con **[completar]**— y lo tiene que
revisar alguien que sepa antes de abrir al público
([PARA-PUBLICAR.md](./PARA-PUBLICAR.md#para-abrir-al-público-sin-cobrar)).

Lo que se le cuenta a quien usa la aplicación está en `/privacidad`; esto es lo que
el titular guarda para sí y enseña a la AEPD si se lo pide (RGPD art. 30.4).

## Por qué hace falta, aunque el titular sea una persona

El art. 30.5 del RGPD exime del registro a quien emplea a menos de 250 personas,
**salvo** que el tratamiento «pueda entrañar un riesgo para los derechos y libertades
de los interesados, **no sea ocasional**, o incluya categorías especiales». La
excepción cae por la segunda: las cuentas, el avance y los topes se tratan cada día,
no de vez en cuando. Una persona física que publica un servicio con cuentas es
responsable igual que una empresa (art. 4.7). Así que hace falta, al menos para los
tratamientos de abajo que no son ocasionales.

- Texto del art. 30, en el BOE: <https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807>

## Lo que no hace falta, y por qué

- **Delegado de protección de datos: no.** El art. 37.1 del RGPD lo exige a
  autoridades públicas, a quien observa «de manera habitual y sistemática» a
  interesados **a gran escala** o trata a gran escala categorías especiales. Aquí no
  hay nada de eso: no hay perfiles, ni datos de salud, ni seguimiento entre sitios. La
  lista española del art. 34.1 de la LOPDGDD solo añade, para servicios como este,
  a los que «elaboren a gran escala perfiles» de sus usuarios (letra d), y tampoco es
  el caso. Si un día hay perfiles o publicidad, se vuelve a mirar.
  LOPDGDD: <https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673>
- **Evaluación de impacto (art. 35): probablemente no.** Ningún tratamiento es de
  los de la lista de la AEPD por sí solo; el único rasgo que toca es que puede haber
  usuarios de 14 a 17 años. **[completar: que lo confirme quien revise]**.

## Responsable

| Campo               | Valor                                    |
| ------------------- | ---------------------------------------- |
| Nombre              | `TITULAR_NOMBRE` **[completar]**         |
| NIF                 | `TITULAR_NIF` **[completar]**            |
| Domicilio           | `TITULAR_DOMICILIO` **[completar]**      |
| Contacto y derechos | `TITULAR_CORREO` **[completar]**         |
| Delegado de datos   | No hay (ver arriba)                      |
| Representante en UE | No hace falta: el titular está en España |

## Los tratamientos

Plazos: los que aplica el código. «Hasta borrar la cuenta» quiere decir que borrarla
lo borra en cascada (`users` con `onDelete: 'cascade'`) y llama a `olvidarCuenta`.

### 1. Cuentas

- **Para qué**: dar el servicio que se pide al registrarse —guardar el avance y las
  canciones, el profesor, el plan—.
- **Base**: contrato (art. 6.1.b).
- **Interesados**: personas de 14 años o más que crean una cuenta.
- **Datos**: correo, nombre si lo da, contraseña cifrada (scrypt), plan, fecha de la
  declaración de edad, fecha de confirmación del correo, avance (identificadores de
  unidad, números, fechas), canciones (grados, tempo, nombres de sección), contador
  mensual y diario de preguntas a la IA. **Ningún audio.**
- **Plazo**: hasta borrar la cuenta.
- **Destinatarios**: alojamiento y base de datos (encargados).

### 1 bis. El contrato de un plan de pago

Escrito el 17 de noviembre de 2026, **provisional** y sin revisar
([adr/0181](./adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md);
`docs/LEGAL-PARA-REVISAR.md`, pregunta 11 y 13).

- **Para qué**: celebrar el contrato de un plan de pago y poder probar lo aceptado
  (TRLGDCU arts. 97.5 y 98.9); confirmarlo por correo (art. 98.7); atender la
  cancelación, el desistimiento y la devolución de lo no usado.
- **Base**: contrato (art. 6.1.b) y obligación legal (art. 6.1.c).
- **Interesados**: quien contrata un plan, que declara ser mayor de edad.
- **Datos** (`contratos`): plan, periodo, versión de las condiciones y las fechas en
  que se aceptaron, se pidió que el plan empezara ya y se declaró la mayoría de edad;
  la sesión y la suscripción de Stripe, el alta, cuándo salió la confirmación y, si se
  desiste, cuándo. Y en `users`, los identificadores de cliente y suscripción y desde
  cuándo falla un cobro.
- **Plazo**: hasta borrar la cuenta. **Si hay que conservar la prueba después, y
  cuánto, está por decidir** (pregunta 13).
- **Destinatarios**: Stripe/Link, como vendedora oficial —correo e identificador de la
  cuenta—; **qué papel tiene, sin decidir** (pregunta 11). El proveedor de correo, para
  la confirmación.

### 1 ter. Lo que se debe devolver de una cuenta borrada

Escrito el 17 de noviembre de 2026, **provisional** y sin revisar
([adr/0183](./adr/0183-borrar-la-cuenta-aunque-la-devolucion-no-salga.md);
`docs/LEGAL-PARA-REVISAR.md`, pregunta 14).

- **Para qué**: devolver a mano lo no usado de una suscripción cuando la devolución
  automática ha fallado tres veces y la cuenta se ha borrado igualmente, para no
  retener el borrado que se pidió (art. 17).
- **Base**: obligación legal (art. 6.1.c): devolver lo pagado por adelantado al
  terminar el contrato (TRLGDCU art. 62.3) o al desistir (art. 108.4).
- **Interesados**: quien pagaba un plan y ha borrado su cuenta.
- **Datos** (`devoluciones_debidas`): los identificadores de Stripe del cliente, la
  suscripción y el pago; el importe y la moneda; el motivo (`baja` o
  `desistimiento`); el código de error de Stripe; la fecha del corte, la del apunte
  y la de la devolución. **Ni correo ni nombre, ni el identificador de la cuenta**:
  quién es lo sabe Stripe por su cliente, y el titular lo busca allí.
- **Plazo**: hasta devolverlo y, ya marcado como devuelto, **cinco años**, lo que
  tarda en prescribir la reclamación de quien pagó (Código Civil art. 1964.2), para
  poder probar que se devolvió. **Provisional** (pregunta 14), y **se borra a mano**:
  no hay tarea programada que lo haga.
- **Destinatarios**: Stripe/Link, que hace la devolución. El proveedor de correo, que
  lleva el aviso al titular con estos mismos identificadores.

### 2. Confirmar el correo y recuperar la contraseña

- **Para qué**: comprobar que el buzón es de quien abre la cuenta —la IA lo pide— y
  dejar recuperar la contraseña.
- **Base**: contrato (art. 6.1.b).
- **Datos**: la huella SHA-256 del vale, su uso (`correo` o `contrasena`), cuándo
  caduca y cuándo se gastó. El vale en claro solo viaja en el correo.
- **Plazo**: un día el de confirmar, una hora el de la contraseña; las caducadas se
  podan y todo se va al borrar la cuenta.
- **Destinatarios**: el proveedor de correo (Resend, Inc.), que recibe la dirección
  y el enlace.

### 3. El uso que queda de una cuenta borrada

- **Para qué**: que borrar la cuenta y volver con el mismo correo no devuelva las
  preguntas gratis del mes.
- **Base**: interés legítimo (art. 6.1.f) en que el servicio gratis no lo gasten
  unos pocos. **[completar: la ponderación por escrito]**.
- **Datos**: HMAC del correo con `AUTH_SECRET` y el número de preguntas del mes.
- **Plazo**: hasta que acaba el mes; las filas de meses pasados se borran.

### 4. Topes contra el abuso

- **Para qué**: frenar a quien aporrea el registro, la entrada o la IA, y a quien
  prueba contraseñas.
- **Base**: interés legítimo (art. 6.1.f) en la seguridad del servicio (cdo. 49).
- **Datos**: la dirección IP (agrupada en /64 si es IPv6) o una huella del correo,
  con un contador y el inicio de la ventana.
- **Plazo**: lo que dura cada ventana, minutos; se podan después.

### 5. Analítica propia

- **Para qué**: saber qué pantallas se usan y si la gente vuelve.
- **Base**: sin cuenta, consentimiento (art. 6.1.a y LSSI-CE art. 22.2), que se da y
  se retira en `/privacidad`; con cuenta, interés legítimo (art. 6.1.f), con
  oposición por correo. Nada si el navegador manda Do Not Track o GPC.
- **Datos**: recuentos sumados por día, evento y ruta (anónimos); y, por visitante,
  un HMAC del identificador de la cuenta o del número al azar del navegador, con los
  días en que vino.
- **Plazo**: los días de cada uno, trece meses; el visitante que no vuelve en trece
  meses, también. Lo sumado no es de nadie y se queda.
- **Destinatarios**: ninguno fuera del alojamiento.

### 6. Preguntas a la IA

- **Para qué**: contestar al profesor y proponer salidas.
- **Base**: contrato (art. 6.1.b).
- **Datos**: lo que se escribe en la pregunta (hasta 240 caracteres) y símbolos de
  música; al seguir preguntando por la canción, también las dos preguntas
  anteriores y lo último que contestó la IA, recortadas, que vuelven del navegador
  (adr/0213, adr/0264). Ni correo, ni nombre, ni audio, ni identificador de la cuenta. **La
  aplicación no guarda la pregunta**: solo suma una al cupo.
- **Destinatarios y transferencias**: el proveedor que esté configurado, como
  encargado:
  - **Anthropic Ireland, Limited** si quien contrata reside en el EEE (sus
    condiciones comerciales), que puede pasarlo a Anthropic, PBC (EE. UU.). Su
    acuerdo de tratamiento incorpora las **cláusulas contractuales tipo** (módulos
    dos y tres; Decisión de Ejecución (UE) 2021/914). No entrena con lo que llega
    por la API.
    <https://www.anthropic.com/legal/commercial-terms> ·
    <https://www.anthropic.com/legal/data-processing-addendum>
  - **OpenAI Ireland Ltd.** si quien contrata reside en el EEE; lo que pase a otras
    empresas de OpenAI fuera del EEE va con **cláusulas contractuales tipo** o una
    decisión de adecuación (su DPA v.010126, cl. 4.1). No entrena con lo que llega
    por la API; guarda registros de abuso hasta 30 días.
    <https://cdn.openai.com/pdf/openai-data-processing-addendum.pdf> ·
    <https://developers.openai.com/api/docs/guides/your-data>
  - **Ni Anthropic ni OpenAI están en el Marco de Privacidad de Datos UE-EE. UU.**:
    buscados en el registro oficial el 15 de octubre de 2026, activos e inactivos,
    no aparecen. <https://www.dataprivacyframework.gov/list>
- **Plazo**: en la aplicación, nada. En el proveedor, lo que diga su contrato.

### 7. Correos que llegan al titular

- **Para qué**: contestar a quien ejerce sus derechos o avisa de un fallo (el enlace
  «Avisar de un fallo» abre un correo con el asunto puesto).
- **Base**: obligación legal para los derechos (art. 6.1.c, arts. 12 a 22); interés
  legítimo en arreglar la aplicación para los avisos (art. 6.1.f).
- **Datos**: la dirección de quien escribe y lo que cuente.
- **Plazo**: **[completar]**. Propuesta: los avisos, hasta arreglar el fallo y tres
  meses más; las peticiones de derechos, hasta tres años, lo que tardan en
  prescribir las infracciones muy graves de la LOPDGDD (art. 72.2), para poder
  demostrar que se contestaron.
- **Destinatarios**: el proveedor del buzón del titular **[completar]**.

### 8. Avisos de fallos

Escrito el 24 de noviembre de 2026, **sin ejecutar contra Sentry**
([adr/0184](./adr/0184-los-errores-van-a-sentry-en-la-ue-sin-datos-de-nadie.md);
`docs/LEGAL-PARA-REVISAR.md`, pregunta 20). Solo si hay `SENTRY_DSN` o
`NEXT_PUBLIC_SENTRY_DSN`.

- **Para qué**: enterarse de que algo se ha roto y arreglarlo —una página que falla, el
  webhook de cobro que no atiende, una devolución que no sale, el gasto de la IA cerca
  del techo—.
- **Base**: interés legítimo (art. 6.1.f) en que el servicio funcione.
  **[completar: la ponderación por escrito]**.
- **Interesados**: quien usa la aplicación cuando algo falla; quien paga, en los avisos
  de cobro, solo por los identificadores de Stripe.
- **Datos**: el mensaje del fallo y la pila, en qué página (sin consulta), el
  navegador o el servidor donde pasó; en los avisos de cobro, identificadores de Stripe
  (suscripción, cliente, pago, aviso), importe y motivo. **Ni usuario, ni correo, ni
  nombre, ni cookies, ni cabeceras, ni cuerpos, ni el texto libre, ni audio**: el SDK no
  los recoge (`RECOGER_NADA`) y las cribas los quitan si llegan
  (`src/core/errores-sin-datos.ts`). **La IP del navegador llega en la conexión**, como
  a cualquier servidor, y el proyecto se configura para no guardarla
  (`docs/DESPLIEGUE.md`).
- **Plazo**: la retención del plan de Sentry; treinta días en el gratuito según su
  página de precios, leída el 24 de noviembre de 2026.
- **Destinatarios y transferencias**: **Functional Software, Inc.** (Sentry), como
  encargado. Los eventos se guardan en su región de la UE (Fráncfort); la cuenta, los
  ajustes de la organización y las claves DSN, en EE. UU. Su acuerdo de tratamiento
  ampara la transferencia en el Marco de Privacidad de Datos y, si no bastara, en
  **cláusulas contractuales tipo** (Decisión 2021/914, módulos dos y tres). **No está
  comprobado en el registro oficial del Marco**: el 24 de noviembre de 2026 la página
  no cargó. <https://sentry.io/legal/dpa/> ·
  <https://docs.sentry.io/organization/data-storage-location/>

### 9. Copias de seguridad de la base

- **Para qué**: poder recuperar la base si se pierde o se destruye dentro del
  proveedor (adr/0185). Es una medida del art. 32.1.c —restablecer la disponibilidad
  y el acceso a los datos—, no un fin nuevo.
- **Base**: la misma de cada dato copiado; para la copia en sí, obligación de
  seguridad (art. 32) e interés legítimo en no perder las cuentas (art. 6.1.f).
- **Datos**: **todo lo que guarda la base**, de los tratamientos 1 a 6, cifrado con
  age antes de salir de GitHub Actions. Backblaze guarda un fichero que no puede
  leer: la clave privada la tiene solo el titular.
- **Plazo**: cada copia, 35 días bloqueada y uno o dos más hasta que la borra la
  regla del bucket. **Una cuenta borrada sigue en las copias hasta 37 días** después
  de borrarse; si se restaura una copia, las cuentas borradas después de ella se
  vuelven a borrar a mano (`docs/DESPLIEGUE.md`, «Restaurar de verdad»). La política de
  privacidad lo dice siempre que hay cuentas, porque desde la aplicación no se sabe si
  las copias corren. **[revisar]**: si basta como está dicho (pregunta 21 de
  `docs/LEGAL-PARA-REVISAR.md`).
- **Destinatarios**: GitHub (ejecuta el volcado; ve los datos en claro mientras dura
  el trabajo, en una máquina que se tira después) y Backblaze (guarda la copia
  cifrada). Encargados los dos.

## Encargados, y su acuerdo

| Quién                              | Para qué                         | Dónde                                                 | Garantía de transferencia                                                     | Acuerdo aceptado |
| ---------------------------------- | -------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------- |
| `TITULAR_ALOJAMIENTO`              | Servidor y registros de acceso   | **[completar]**                                       | **[completar]**                                                               | **[completar]**  |
| Base de datos                      | Postgres                         | **[completar]**                                       | **[completar]**                                                               | **[completar]**  |
| Resend, Inc.                       | Correo de confirmar y recuperar  | EE. UU.                                               | Marco de Privacidad (activo)                                                  | **[completar]**  |
| Anthropic u OpenAI                 | La IA, el que esté configurado   | Irlanda, y EE. UU.                                    | Cláusulas contractuales tipo                                                  | **[completar]**  |
| Functional Software, Inc. (Sentry) | Avisos de fallos, si hay DSN     | Eventos en Fráncfort; la cuenta, EE. UU.              | Marco de Privacidad (sin comprobar en el registro) y cláusulas tipo           | **[completar]**  |
| Backblaze, Inc.                    | Copia diaria de la base, cifrada | Ámsterdam (región EU Central); la empresa, en EE. UU. | Marco de Privacidad, según su aviso de privacidad; su DPA trae cláusulas tipo | **[completar]**  |
| GitHub, Inc.                       | Ejecutar el volcado cada noche   | EE. UU.                                               | **[completar]**                                                               | **[completar]**  |

Sobre los de la tabla, del registro oficial del Marco el 15 de octubre de 2026:
**Vercel Inc.** está activo; **Neon Inc.** aparece **inactivo** («Inactive – Lapse»),
así que si la base va en Neon la garantía no puede ser el Marco —sus cláusulas tipo,
o la región de Fráncfort con lo que diga su contrato—; **Resend** aparece activo con
la renovación en revisión. Hay que volver a mirarlo el día de abrir.

## Medidas de seguridad (art. 32)

Las que tiene el código, para la columna de medidas del registro:

- Contraseñas con scrypt; vales y claves de topes como huella, nunca en claro.
- Seudónimos de la analítica como HMAC con un secreto del servidor.
- Sesión firmada que se invalida al cambiar la contraseña (`sessionVersion`).
- Topes por dirección y por cuenta, techo de gasto de la IA.
- Todo escucha en `127.0.0.1` y la aplicación entra en Postgres con un usuario sin
  permisos de dueño (adr/0055, adr/0117).
- La exportación de datos no incluye secretos (`server/mis-datos.ts`).
- Copia diaria de la base, cifrada con age antes de salir, en un bucket donde 35
  días no se puede borrar, con una clave de subir que no puede ni leer ni borrar y
  un rol de base que solo lee; restaurada de prueba cada noche y una vez al mes
  con la clave privada, que solo tiene el titular (adr/0185).
- **[completar]**: quién tiene acceso, y qué se hace ante una brecha (notificar a
  la AEPD en 72 horas, art. 33).
