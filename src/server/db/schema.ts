/**
 * Las veintiuna tablas. No hay más: catorce de las cuentas y siete del modo clase.
 *
 * Antes de esto la aplicación no tenía base de datos, y sigue sin necesitarla
 * para casi nada: el afinador, la rueda, el mástil, el metrónomo y la grabación
 * no guardan una fila. La base de datos existe para lo que no puede vivir en el
 * navegador: saber quién eres, qué plan tienes, cuántas llamadas al modelo
 * llevas hoy —y cuánto se ha gastado entre todos—, las canciones que has
 * guardado, cuántas peticiones seguidas lleva una dirección —desde que puede
 * haber más de un servidor—, los vales para recuperar una contraseña olvidada o
 * confirmar el correo, a quién se ha avisado ya de que su cobro ha fallado y qué
 * aceptó cada uno al contratar un plan. Y una que no es de ninguna cuenta: lo que
 * se debe devolver a mano de una cuenta ya borrada (`devoluciones_debidas`).
 *
 * **El modo clase** (al final del fichero) guarda las clases de un profesor, sus
 * alumnos —sin correo, sin edad y sin nombre real—, su avance, cuándo terminaron
 * cada lección y las tareas. Está cerrado salvo `CLASES=1`
 * ([adr/0172](../../../docs/adr/0172-una-clase-tiene-alumnos-sin-correo-y-el-centro-es-el-responsable.md)).
 *
 * **Nada de audio, aquí tampoco.** Lo que se guarda del progreso son
 * identificadores de unidad, números y fechas; lo que se guarda de una canción
 * son grados, un tempo y nombres de sección. Ni una muestra de sonido.
 */

import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import type { PuntoDeCoincidencia } from '@core/tutorial';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  /** Siempre en minúsculas: se normaliza antes de escribir. */
  email: text('email').notNull().unique(),
  /** Cómo quiere que le llamen. Puede no haberlo dicho. */
  name: text('name'),
  /**
   * La contraseña cifrada, con su formato dentro de la propia cadena. Nunca la
   * contraseña. Cómo se calcula está en `server/password.ts`.
   */
  passwordHash: text('password_hash').notNull(),
  /**
   * El identificador del plan, en texto y no como enumerado de Postgres.
   *
   * En texto porque un enumerado obliga a una migración para añadir un plan, y
   * porque `planOf` ya trata como gratis cualquier valor que no reconozca: la
   * base de datos no es el sitio donde se defiende esta regla.
   */
  plan: text('plan').notNull().default('gratis'),
  /**
   * Sube uno cada vez que se cambia la contraseña, y es lo que echa a las demás
   * sesiones.
   *
   * Hace falta porque la cookie va firmada con el secreto del servidor y no con
   * la contraseña: cambiarla no invalida nada por sí solo, así que una sesión
   * abierta en un ordenador prestado seguía viva después de cambiarla, que es
   * justo lo que se hace para cortarla.
   *
   * El número viaja dentro de la cookie y se compara al leer la cuenta, que es
   * una consulta que ya se hacía. Sigue sin haber tabla de sesiones.
   */
  sessionVersion: integer('session_version').notNull().default(0),
  /**
   * El cliente y la suscripción de Stripe, o nulo si nunca ha pagado.
   *
   * **Sin esto no se podía cancelar ni cambiar de plan sin cobrar dos veces.**
   * Cancelar bajaba la fila a gratis y Stripe seguía cobrando, porque no había
   * con qué decirle qué suscripción parar; pedir otro plan abría un Checkout
   * nuevo encima de la suscripción viva. Y el aviso de baja no encontraba a nadie:
   * llega con la suscripción, no con la sesión de pago.
   *
   * La suscripción se suelta al darse de baja; el cliente se queda, para que
   * volver a pagar use el mismo y el portal enseñe todas sus facturas.
   */
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  /**
   * Cuándo declaró tener catorce años o más, que es lo que pide la LOPDGDD
   * (art. 7) para consentir por uno mismo. Nulo en las cuentas de antes de que
   * se preguntara: no se inventa una declaración que nadie hizo
   * ([adr/0111](../../../docs/adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)).
   */
  mayorDe14En: timestamp('mayor_de_14_en', { withTimezone: true }),
  /**
   * Desde cuándo Stripe dice `past_due` —el cobro ha fallado y lo está
   * reintentando—, o nulo si va al corriente.
   *
   * Es el plazo de gracia: mientras dura se conserva el plan, y pasado
   * `DIAS_DE_GRACIA` se lee como gratis aunque `plan` siga diciendo otro. Antes
   * `past_due` conservaba el plan **sin plazo**, y dependía de que Stripe
   * estuviera configurado para acabar en `unpaid`
   * ([adr/0114](../../../docs/adr/0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)).
   */
  impagadaDesde: timestamp('impagada_desde', { withTimezone: true }),
  /**
   * Cuándo se demostró que el buzón es de quien abrió la cuenta —abriendo el
   * enlace del correo, o recuperando la contraseña con él—, o nulo si no se ha
   * hecho. **Sin esto no se abre la IA**: una dirección inventada eran quince
   * llamadas al modelo pagadas.
   *
   * Una fecha y no un sí o un no: cuesta lo mismo y dice cuándo, que es lo que
   * se pregunta el día que algo no cuadra. Nulo también en las cuentas de antes
   * de pedirlo: no se da por confirmado lo que nadie confirmó.
   */
  correoVerificadoEn: timestamp('correo_verificado_en', { withTimezone: true }),
  /**
   * **El candado de los reembolsos**: desde cuándo una petición de esta cuenta
   * está cortando y devolviendo, o nulo si ninguna. Se reclama con un `update …
   * where` y se suelta al acabar (`reembolsos.ts`). Sin él, desistir y borrar la
   * cuenta a la vez calculaban lo mismo por separado y devolvían dos veces.
   */
  reembolsoEnCursoDesde: timestamp('reembolso_en_curso_desde', { withTimezone: true }),
  /**
   * **La devolución que se debe**: la suscripción ya cortada cuya parte no usada
   * aún no ha salido, y cuándo se apuntó, con lo que se calcula si Stripe no dice
   * cuándo terminó. Se apunta antes de cortar y se borra al devolver —o al pasar a
   * `devoluciones_debidas`—; mientras está, borrar la cuenta la reintenta y el aviso
   * de baja de Stripe también (`docs/PARA-PUBLICAR.md`).
   */
  reembolsoPendiente: text('reembolso_pendiente'),
  reembolsoPendienteAl: timestamp('reembolso_pendiente_al', { withTimezone: true }),
  /**
   * Por qué se debe —`baja` o `desistimiento`—, y **el mismo en cada reintento**:
   * va en los metadatos del reembolso, y la misma clave de idempotencia con otros
   * parámetros es un error de Stripe y no el reembolso de antes.
   */
  reembolsoPendienteMotivo: text('reembolso_pendiente_motivo'),
  /**
   * Cuántas veces ha fallado ya esa devolución. A la tercera, borrar la cuenta la
   * borra igualmente y lo debido pasa a `devoluciones_debidas` (adr/0183).
   */
  reembolsoPendienteIntentos: integer('reembolso_pendiente_intentos').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * El avance, uno por cuenta y guardado entero como documento.
 *
 * Como documento y no como una fila por unidad terminada porque se lee y se
 * escribe siempre completo: la pantalla de aprender necesita el avance entero
 * para pintar el camino, y `parseProgress` ya sabe interpretarlo y limpiarlo.
 * Una tabla de unidades sería más ortodoxa y no resolvería ninguna pregunta que
 * alguien vaya a hacer.
 *
 * Lo que se pierde: no se puede preguntar «cuánta gente terminó el tercer
 * curso» sin abrir todos los documentos. Cuando eso haga falta, se normaliza.
 */
export const progress = pgTable('progress', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Cuántas llamadas al modelo lleva cada cuenta, este mes y hoy.
 *
 * **Una fila por cuenta y mes, con el día dentro.** No es un ahorro de filas: es
 * lo que permite comprobar los dos topes —el del mes y el del día— en una sola
 * sentencia atómica. Con dos tablas hacen falta dos escrituras, y entre las dos
 * hay una rendija por la que dos peticiones simultáneas se cuelan; o hay que
 * devolver la primera cuando la segunda falla, que es un caso más que puede salir
 * mal justo donde se está contando dinero.
 *
 * `day` y `dayCount` son el día en curso: cuando llega una petición de otro día,
 * el contador diario se pone a uno y el mensual sigue subiendo. Así no hace falta
 * borrar nada nunca.
 *
 * Lo que se pierde: el histórico por días. Antes había una fila por día y se podía
 * dibujar el uso de un mes; ahora solo se sabe el mes y el día de hoy. Se cambia a
 * gusto por la atomicidad, y el día que haga falta el histórico se añade una tabla
 * de solo escritura al lado, sin tocar esta.
 */
export const aiUsage = pgTable(
  'ai_usage',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `AAAA-MM`: el mes de facturación, en UTC como el resto del cupo. */
    month: text('month').notNull(),
    /**
     * Preguntas del cupo de todo el mes —una salida cuenta varias, adr/0067—. Es
     * el contador que protege el dinero.
     */
    count: integer('count').notNull().default(0),
    /** `AAAA-MM-DD` del último día con actividad. */
    day: date('day').notNull(),
    /** Preguntas del cupo de ese día. Evita fundirse el mes en una tarde. */
    dayCount: integer('day_count').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.userId, table.month] })],
);

/**
 * Lo que se ha gastado en el modelo **entre todos**, en micro-dólares, este mes y
 * hoy, y la parte de eso que es del plan gratis.
 *
 * Es el techo que faltaba: el cupo de cada cuenta acota a cada una, y nada
 * acotaba la suma. Con quince preguntas gratis por cuenta y registrarse sin
 * confirmar el correo, cien direcciones gastaban unos 650 $ por hora.
 *
 * **Una fila por mes, con el día y la parte gratis dentro**, por lo mismo que
 * `ai_usage`: los cuatro topes se comprueban en el `where` de una sola sentencia,
 * y con varias filas habría una rendija entre ellas
 * ([adr/0114](../../../docs/adr/0114-el-gasto-de-la-ia-tiene-techo-y-la-cuenta-se-cierra-en-orden.md)).
 *
 * `bigint`: un mes de 3.000 $ son 3.000 millones de micro-dólares, y eso ya no
 * cabe en un `integer`.
 */
export const aiGasto = pgTable('ai_gasto', {
  /** `AAAA-MM`, en UTC como el cupo. */
  mes: text('mes').primaryKey(),
  micros: bigint('micros', { mode: 'number' }).notNull().default(0),
  /** `AAAA-MM-DD` del último día con gasto. */
  dia: date('dia').notNull(),
  diaMicros: bigint('dia_micros', { mode: 'number' }).notNull().default(0),
  gratisMicros: bigint('gratis_micros', { mode: 'number' }).notNull().default(0),
  gratisDiaMicros: bigint('gratis_dia_micros', { mode: 'number' }).notNull().default(0),
});

/**
 * Lo que había gastado este mes una cuenta que se borró, **por la huella de su
 * correo**: un HMAC con `AUTH_SECRET`, nunca el correo.
 *
 * Sin esto, borrar la cuenta y volver con el mismo correo devolvía el cupo
 * entero. Se suma al volver, y las filas de meses pasados se borran: el cupo es
 * del mes y pasado el mes no protegen nada.
 */
export const aiUsoHeredado = pgTable(
  'ai_uso_heredado',
  {
    huella: text('huella').notNull(),
    month: text('month').notNull(),
    count: integer('count').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.huella, table.month] })],
);

/**
 * Los vales de un solo uso que viajan por correo: para recuperar la contraseña y
 * para confirmar la dirección (`para`).
 *
 * **Una tabla para los dos, y no dos tablas.** Son el mismo objeto —azar que se
 * manda a un buzón, se guarda como huella, caduca y se gasta una vez— y la
 * diferencia es qué se hace al gastarlo. Se llama `password_resets` porque nació
 * para eso, y renombrarla es una migración que no compra nada.
 *
 * **Lo que se guarda es la huella del vale, no el vale.** Lo que viaja en el
 * correo es el vale; aquí está su SHA-256. Si alguien se lleva esta tabla entera
 * no puede entrar en ninguna cuenta con lo que hay dentro, que es el mismo motivo
 * por el que las contraseñas tampoco se guardan.
 *
 * `usedAt` en vez de borrar la fila al gastarla: un enlace pulsado dos veces —el
 * correo reenviado, el botón de atrás— tiene que poder distinguirse de uno
 * inventado mientras la fila exista. Se borran las caducadas.
 */
export const passwordResets = pgTable(
  'password_resets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /**
     * Para qué vale: `contrasena` o `correo` (`server/vales.ts`). Se busca **siempre**
     * con él: un vale de confirmar el correo no puede poner una contraseña nueva,
     * aunque lleguen al mismo buzón.
     */
    para: text('para').notNull().default('contrasena'),
    /** SHA-256 del vale, en hexadecimal. Nunca el vale. */
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Cuándo se gastó, o nulo si sigue sin usar. */
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  // Se buscan siempre los de una cuenta al invalidar los anteriores.
  (table) => [index('password_resets_user_idx').on(table.userId)],
);

/**
 * Los avisos de cobro fallido que ya han salido: uno por aviso de Stripe y
 * **uno por cuenta y día**.
 *
 * Existe porque Stripe repite. Reintenta durante días un aviso que no se contestó
 * 2xx, y cada reintento del cobro de una factura es un aviso nuevo; un paso a
 * `past_due` llega además con su `customer.subscription.updated`. Sin esto, una
 * tarjeta caducada eran tres o cuatro correos iguales el mismo día.
 *
 * Las dos reglas son dos restricciones de la tabla, y apuntar el aviso es un
 * `insert … on conflict do nothing`: si no inserta, ya se avisó. Una sentencia y
 * no «mirar y luego escribir», que con dos avisos a la vez —Stripe los manda en
 * paralelo— dejaba pasar los dos.
 *
 * Se guarda el identificador del aviso de Stripe (`evt_…`), la cuenta y el día,
 * y nada más: ni el correo ni lo que decía.
 */
export const avisosDeCobro = pgTable(
  'avisos_de_cobro',
  {
    /** El `id` del aviso de Stripe que lo provocó. */
    evento: text('evento').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** El día, en UTC, en que salió. */
    dia: date('dia').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('avisos_de_cobro_cuenta_dia').on(table.userId, table.dia)],
);

/**
 * Cada pedido de un plan de pago: **la prueba de lo que se aceptó y cuándo**.
 *
 * La carga de probar que se informó y que se pidió lo que hacía falta es de quien
 * vende (TRLGDCU arts. 97.5 y 98.9), y antes no había nada: ni qué condiciones, ni
 * cuándo, ni la solicitud de empezar ya, ni la edad. Una fila por pedido y no
 * columnas en `users` porque se puede contratar, cancelar y volver a contratar, y
 * cada contrato tiene su prueba y su plazo de desistimiento
 * ([adr/0181](../../../docs/adr/0181-el-pedido-guarda-lo-que-se-acepto-y-se-confirma-por-correo.md)).
 *
 * Se apunta **al pulsar el botón de pago**, antes de salir a Stripe, con tres
 * fechas que solo existen si se dijo que sí: las condiciones, la solicitud de que
 * el servicio empiece ya (art. 98.8, adr/0179) y la mayoría de edad (adr/0180).
 * El webhook la completa al confirmarse el pago —`contratado_en` es el alta, de
 * donde cuentan los catorce días— y la vincula a su suscripción por la sesión de
 * Checkout, que es un objeto de Stripe y no un metadato.
 *
 * Se borra con la cuenta, como todo lo demás. **Cuánto habría que conservarla
 * después es una pregunta para el abogado** (pregunta 13 de `LEGAL-PARA-REVISAR.md`).
 */
export const contratos = pgTable(
  'contratos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    plan: text('plan').notNull(),
    /** `mensual` o `anual`. */
    periodo: text('periodo').notNull(),
    /** La versión de `/contratacion` que se enseñó (`VERSION_DE_LAS_CONDICIONES`). */
    condiciones: text('condiciones').notNull(),
    aceptadasEn: timestamp('aceptadas_en', { withTimezone: true }).notNull(),
    /** Cuándo pidió que el plan empezara ya, dentro del plazo de desistimiento. */
    empezarYaEn: timestamp('empezar_ya_en', { withTimezone: true }).notNull(),
    /** Cuándo declaró ser mayor de edad. */
    mayorDeEdadEn: timestamp('mayor_de_edad_en', { withTimezone: true }).notNull(),
    /** La sesión de Checkout que abrió el pedido. Nula en un cambio de plan por el portal. */
    sesion: text('sesion').unique(),
    /** La suscripción que salió del pago, cuando se confirma. */
    suscripcion: text('suscripcion'),
    /** El alta: cuándo se confirmó el pago. Nula hasta entonces. */
    contratadoEn: timestamp('contratado_en', { withTimezone: true }),
    /** Cuándo salió el correo que confirma el contrato (art. 98.7). */
    confirmadoEn: timestamp('confirmado_en', { withTimezone: true }),
    /** Cuándo desistió, si lo hizo. */
    desistidoEn: timestamp('desistido_en', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('contratos_user_idx').on(table.userId, table.createdAt)],
);

/**
 * **Lo que se debe devolver a mano de una cuenta ya borrada**
 * ([adr/0183](../../../docs/adr/0183-borrar-la-cuenta-aunque-la-devolucion-no-salga.md)).
 *
 * Cuando una devolución falla una y otra vez —una disputa abierta, un medio de pago
 * que no admite devoluciones—, la cuenta no puede quedarse sin borrar para siempre
 * (RGPD art. 17): a la tercera se borra igualmente y lo debido se apunta aquí para
 * que el titular lo devuelva a mano (`docs/PARA-PUBLICAR.md`).
 *
 * **No cuelga de `users`** a propósito: tiene que sobrevivir al borrado. Y por eso
 * no guarda ni correo ni nombre, solo identificadores de Stripe —con ellos el
 * titular encuentra en el panel a quién devolver—, el importe, el motivo y las
 * fechas. Una fila por pago sin devolver; con `pago` e `importe` nulos si Stripe ni
 * siquiera dejó calcularlo, y entonces se calcula a mano con la suscripción y la
 * fecha del corte.
 */
export const devolucionesDebidas = pgTable('devoluciones_debidas', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** El cliente de Stripe (`cus_…`), si la cuenta lo tenía. */
  cliente: text('cliente'),
  /** La suscripción cortada (`sub_…`). */
  suscripcion: text('suscripcion').notNull(),
  /** El pago que había que devolver en parte (`pi_…`), o nulo si no se llegó a saber. */
  pago: text('pago'),
  /** Cuánto, en la unidad menor de `moneda`, o nulo si no se llegó a calcular. */
  importe: integer('importe'),
  moneda: text('moneda'),
  /** `baja` o `desistimiento`. */
  motivo: text('motivo').notNull(),
  /** El código de error con el que Stripe rechazó el último intento, si lo dio. */
  fallo: text('fallo'),
  /** La fecha del corte, que es con la que se calcula lo no usado. */
  cortadaEl: timestamp('cortada_el', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  /** Cuándo la devolvió el titular. Nula mientras se debe. */
  devueltaEl: timestamp('devuelta_el', { withTimezone: true }),
});

/**
 * El límite de frecuencia, compartido entre instancias.
 *
 * Vivía solo en memoria, y eso funciona con un servidor y falla con dos: cada
 * instancia lleva su cuenta, así que el límite real es el escrito multiplicado
 * por cuántas haya. Con el cupo de la IA no pasaba —vive en `ai_usage` desde el
 * principio— pero el de por minuto sí, y es el que protege la ruta de
 * registrarse, que cifra una contraseña y cuesta cien milisegundos de procesador
 * a propósito.
 *
 * **Ventana fija y no deslizante**, a diferencia del de memoria. Una deslizante
 * necesita guardar cada instante y contarlos, o sea una fila por petición; una
 * fija son tres columnas y una sentencia atómica, la misma forma que `ai_usage`.
 * Lo que se paga por ello es que en el cruce de dos ventanas caben hasta el doble
 * de peticiones seguidas. Para lo que defiende —pulsar veinte veces el mismo
 * botón— es un precio que se paga solo.
 *
 * `key` lleva dentro para qué es el contador («registro:1.2.3.4»), porque cada ruta
 * tiene el suyo y compartir una fila entre dos límites distintos haría que gastar
 * los intentos de uno gastara los del otro.
 */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  /** Cuándo empezó la ventana en curso. */
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
});

/**
 * Las canciones de una cuenta. Una fila por canción, y no un documento por
 * cuenta como el avance.
 *
 * La diferencia con `progress` es la pregunta que se hace: el avance se lee y se
 * escribe siempre entero —la pantalla de aprender necesita el camino completo—,
 * mientras que una canción se abre, se renombra y se borra **de una en una**. Con
 * todas dentro de un documento, renombrar una sería reescribir las cincuenta, y
 * dos pestañas abiertas se pisarían la una a la otra.
 *
 * `name` sale del documento y sube a columna porque es lo único que se necesita
 * para pintar la lista: así listar veinte canciones no abre veinte `jsonb`. No
 * está duplicado dentro de `data`; el nombre vive aquí y solo aquí.
 *
 * Lo que hay en `data` son **grados**, no cifrados, y eso lo decide
 * `core/music/song.ts`. Nada de audio, aquí tampoco.
 */
export const songs = pgTable(
  'songs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    data: jsonb('data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  // Se lista siempre lo de una cuenta y por fecha. Sin este índice, cada lista
  // recorre las canciones de todo el mundo para quedarse con las de uno.
  (table) => [index('songs_user_updated_idx').on(table.userId, table.updatedAt)],
);

/**
 * Las canciones para seguir de una cuenta: una tablatura de fuera, el vídeo de
 * YouTube con el que se toca y cómo coinciden (adr/0207).
 *
 * `fichero` son las pistas que caben, la que se toca delante (adr/0240),
 * exportadas como Guitar Pro y en base64. Va
 * en su columna y no dentro de un `jsonb` porque es lo único que pesa: la lista
 * se pinta sin leerla, y solo se pide al abrir una canción.
 *
 * **El vídeo no está aquí**: `video` son los once caracteres de su
 * identificador, o nada si la canción se toca con un fichero del equipo, del que
 * no se guarda ni el nombre (adr/0220). Y sonido tampoco, como en el resto de
 * la base.
 */
export const tutoriales = pgTable(
  'tutoriales',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    video: text('video').notNull(),
    inicioMs: integer('inicio_ms').notNull().default(0),
    /** Milésimas: 1000 es «al mismo tempo». Entero, para que no baile al ir y venir. */
    ritmoMilesimas: integer('ritmo_milesimas').notNull().default(1000),
    /**
     * Los compases clavados a su momento del vídeo, para las grabaciones que
     * cambian de tempo (adr/0221): números, dieciséis como mucho.
     */
    puntos: jsonb('puntos').$type<readonly PuntoDeCoincidencia[]>().notNull().default([]),
    fichero: text('fichero').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('tutoriales_user_updated_idx').on(table.userId, table.updatedAt)],
);

/**
 * Lo que se cuenta de cómo se usa la aplicación, **sumado y sin nadie dentro**.
 *
 * Una fila por día, evento y ruta con cuántas veces pasó, y no una fila por
 * evento: así no hay nada que relacionar con nadie, ni siquiera con un
 * seudónimo. Es la mitad de la analítica que no necesita permiso
 * ([adr/0110](../../../docs/adr/0110-contar-sin-seguir.md)).
 */
export const metricasConteo = pgTable(
  'metricas_conteo',
  {
    dia: date('dia').notNull(),
    /** Uno de `CountedEvent` en `core/analytics.ts`. */
    evento: text('evento').notNull(),
    /** Uno de `KNOWN_ROUTES`, o vacío si el evento no va de una ruta. */
    ruta: text('ruta').notNull().default(''),
    cuenta: integer('cuenta').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.dia, table.evento, table.ruta] })],
);

/**
 * Quién ha vuelto, con un seudónimo y no con la persona.
 *
 * `visitante` es un HMAC —con `AUTH_SECRET`— del identificador de la cuenta o del
 * que guarda un navegador que ha dicho que sí; nunca el identificador, ni un
 * correo, ni una dirección IP. Sin el secreto no se puede volver de él a nadie.
 *
 * `primerDia` vive aquí y no se deduce de `metricasDias` porque los días se borran
 * a los trece meses, y sin él quien lleva un año viniendo parecería nuevo.
 */
export const metricasVisitantes = pgTable('metricas_visitantes', {
  visitante: text('visitante').primaryKey(),
  primerDia: date('primer_dia').notNull(),
  ultimoDia: date('ultimo_dia').notNull(),
});

/** Los días en que estuvo cada visitante. Uno por día, aunque entre veinte veces. */
export const metricasDias = pgTable(
  'metricas_dias',
  {
    visitante: text('visitante').notNull(),
    dia: date('dia').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.visitante, table.dia] }),
    // La retención se lee por fechas, y la poda borra por fechas.
    index('metricas_dias_dia_idx').on(table.dia),
  ],
);

/**
 * Las clases de un profesor, que es una fila normal de `users`.
 *
 * **Borrar al profesor borra sus clases en cascada**, y con ellas todo lo que
 * cuelga: alumnos, avance, hitos y tareas. La aplicación no deja borrar la cuenta
 * mientras tenga clases sin archivar (decisión del 30-10-2026); la cascada es para
 * las archivadas, que se borran solas a los noventa días de todos modos, y para que
 * ningún camino deje alumnos sin clase.
 *
 * `codigo` va **en claro**: no es el secreto —lo saben veinticinco niños—, y el
 * profesor tiene que poder verlo siempre. Normalizado, ocho caracteres sin guion
 * (`core/clase/codigo.ts`).
 */
export const clases = pgTable(
  'clases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profesorId: uuid('profesor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Lo escribe el profesor, hasta `MAX_NOMBRE_DE_CLASE`: «2.º EE · grupo B». */
    nombre: text('nombre').notNull(),
    codigo: text('codigo').notNull().unique(),
    entradaAbierta: boolean('entrada_abierta').notNull().default(true),
    /** El id de un curso de `COURSES` que propone por dónde empezar, o nulo. */
    curso: text('curso'),
    /**
     * El año escolar y sus trimestres, todos incluidos. Hay valores de serie
     * (`trimestresDeSerie`) y el profesor los corrige.
     */
    inicio: date('inicio').notNull(),
    finPrimero: date('fin_primero').notNull(),
    finSegundo: date('fin_segundo').notNull(),
    fin: date('fin').notNull(),
    /** Cuándo se archivó: solo lectura, sin entrar, y se borra a los noventa días. */
    archivadaEn: timestamp('archivada_en', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('clases_profesor_idx').on(table.profesorId)],
);

/**
 * Los alumnos de una clase, **que no son cuentas**: sin correo, sin edad y sin
 * nombre real. Si fueran filas de `users` con el correo nulo, cada ruta que da por
 * hecho que una cuenta tiene correo —la IA, el pago, recuperar la contraseña—
 * tendría que acordarse de que hay cuentas que no lo son.
 *
 * **Del PIN se guarda su huella**: un HMAC-SHA256 con una clave sacada de
 * `AUTH_SECRET`, nunca el PIN. Con `scrypt`, un millón de PIN se prueban en una
 * tarde; con HMAC, la tabla sin el secreto no sirve de nada.
 *
 * El alias es único en su clase sin mirar mayúsculas: «Ana» y «ANA» serían dos
 * botones iguales en la lista de elegir.
 */
export const alumnosDeClase = pgTable(
  'alumnos_de_clase',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    claseId: uuid('clase_id')
      .notNull()
      .references(() => clases.id, { onDelete: 'cascade' }),
    /** Lo escribe el profesor, hasta `MAX_ALIAS`. */
    alias: text('alias').notNull(),
    /** HMAC-SHA256 del PIN, en hexadecimal. Nunca el PIN. */
    pinHuella: text('pin_huella').notNull(),
    /**
     * Sube al restablecer el PIN o al cerrar sus sesiones. Viaja en la cookie y
     * echa las sesiones de antes, como `session_version` en `users`; y va en la
     * clave del tope de intentos, así que restablecer también lo deja a cero.
     */
    pinVersion: integer('pin_version').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('alumnos_alias_idx').on(table.claseId, sql`lower(${table.alias})`)],
);

/** El avance de un alumno: el mismo documento `Progress` que el de una cuenta (`progress`). */
export const avanceDeAlumno = pgTable('avance_de_alumno', {
  alumnoId: uuid('alumno_id')
    .primaryKey()
    .references(() => alumnosDeClase.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Cuándo terminó un alumno cada lección, **la primera vez**. Es lo que permite
 * contar por trimestre: `Progress` no tiene fechas.
 *
 * El día lo pone el servidor al fundir el avance (`hitosNuevos`), y se inserta con
 * `on conflict do nothing`: la clave es la lección, así que repetirla no la
 * duplica ni le cambia el día.
 */
export const hitosDeAlumno = pgTable(
  'hitos_de_alumno',
  {
    alumnoId: uuid('alumno_id')
      .notNull()
      .references(() => alumnosDeClase.id, { onDelete: 'cascade' }),
    unitId: text('unit_id').notNull(),
    /** De 1 a `LECCIONES_POR_UNIDAD`. */
    leccion: smallint('leccion').notNull(),
    /** `AAAA-MM-DD`, el del servidor en UTC. */
    dia: date('dia').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.alumnoId, table.unitId, table.leccion] }),
    // El progreso se lee por alumno y fechas: un trimestre.
    index('hitos_alumno_dia_idx').on(table.alumnoId, table.dia),
  ],
);

/**
 * Las tareas de una clase, con fecha. **Sin campo de texto**: lo que haya que
 * decir de una tarea se dice en clase, y así no hay texto libre sobre menores.
 */
export const tareas = pgTable(
  'tareas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    claseId: uuid('clase_id')
      .notNull()
      .references(() => clases.id, { onDelete: 'cascade' }),
    /** `unidades` o `simulacro` (`TipoDeTarea`). */
    tipo: text('tipo').notNull().default('unidades'),
    /** Los ids de `UNIT_ORDER`, como lista; vacía si es un simulacro. */
    unidades: jsonb('unidades').notNull(),
    /** Desde qué día la ven los alumnos. */
    desde: date('desde').notNull(),
    /** La fecha límite, incluida. */
    hasta: date('hasta').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('tareas_clase_hasta_idx').on(table.claseId, table.hasta)],
);

/**
 * Para quién es una tarea, cuando no es para toda la clase. **Una tarea sin filas
 * aquí es para todos.**
 *
 * Una tabla y no una lista de ids dentro de `tareas`: con la clave ajena, quitar a
 * un alumno lo quita también de sus tareas, y una lista se quedaría con ids
 * huérfanos.
 */
export const tareasPara = pgTable(
  'tareas_para',
  {
    tareaId: uuid('tarea_id')
      .notNull()
      .references(() => tareas.id, { onDelete: 'cascade' }),
    alumnoId: uuid('alumno_id')
      .notNull()
      .references(() => alumnosDeClase.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.tareaId, table.alumnoId] })],
);

/**
 * La nota de un simulacro **mandado como tarea**, por destreza
 * (`NotasDeSimulacro`). Por su cuenta, la nota del simulacro sigue sin guardarse
 * en ningún sitio (adr/0167); como tarea la ve el profesor, sin colocar ni bloquear
 * nada (decisión del 30-10-2026). Una por alumno y tarea: repetirlo la sustituye.
 */
export const simulacrosDeAlumno = pgTable(
  'simulacros_de_alumno',
  {
    alumnoId: uuid('alumno_id')
      .notNull()
      .references(() => alumnosDeClase.id, { onDelete: 'cascade' }),
    tareaId: uuid('tarea_id')
      .notNull()
      .references(() => tareas.id, { onDelete: 'cascade' }),
    /** `AAAA-MM-DD`, el del servidor. */
    dia: date('dia').notNull(),
    /** `{ ritmo, entonacion, audicion, teoria, media }`, de 0 a 10 o nulas. */
    notas: jsonb('notas').notNull(),
  },
  (table) => [primaryKey({ columns: [table.alumnoId, table.tareaId] })],
);
