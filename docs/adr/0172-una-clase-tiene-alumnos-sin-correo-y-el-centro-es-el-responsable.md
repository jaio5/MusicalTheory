# ADR 0172 — Una clase tiene alumnos sin correo, y el centro es el responsable

Fecha: 2026-11-17 · Estado: aceptada (decisiones del 30-10-2026; escrita al
auditar la documentación, con el dominio y las tablas ya en el repositorio) ·
Matiza: [ADR 0167](./0167-un-simulacro-de-la-prueba-de-acceso-puntua-y-no-coloca.md)
(la nota de un simulacro mandado como tarea sí se guarda) ·
Sigue la forma de: [ADR 0054](./0054-entrar-tiene-tope-de-intentos.md) (los topes
de entrar) y [ADR 0110](./0110-contar-sin-seguir.md) (qué se guarda de quien usa)

## Contexto

Un profesor de Lenguaje Musical quiere que su grupo use `/aprender` y ver cómo
va. Los alumnos son **menores** —el ADR 0111 ya impide crear cuentas a menores de
14— y no tienen correo, ni se les debería pedir uno. Y el profesor no es el
responsable de sus datos: lo es el centro, y esta aplicación es su encargada de
tratamiento.

De ahí salen tres restricciones que mandan sobre todo lo demás: **no guardar nada
de un niño que no haga falta**, **que el niño pueda entrar sin saber leer un
formulario** y **que el profesor vea la clase, no un ranking de niños**.

## Decisión

**Una clase es del profesor y sus alumnos no son cuentas.** Está en `core/clase/`
(dominio puro, el mismo trato que `core/music` y `core/billing`) y en siete tablas
de `server/db/schema.ts`, que son la migración `drizzle/0009_round_sir_ram.sql`.

- **El alumno es una fila de `alumnos_de_clase`, no de `users`**: un alias y la
  huella de un PIN. Sin correo, sin edad, sin nombre real. El alias lo escribe el
  profesor (hasta 24 caracteres) y el alumno **lo elige de una lista**, no lo
  escribe: ahí es donde un niño de ocho años se equivoca. Es único en su clase
  sin mirar mayúsculas.
- **El PIN son seis cifras que genera el servidor.** Nunca lo elige el profesor
  —saldría 123456 para toda la clase—. Se guarda como **HMAC-SHA256 con una clave
  sacada de `AUTH_SECRET`**, nunca el PIN, y se enseña **una sola vez**, en una
  tarjeta que se imprime. Restablecerlo sube `pin_version`, que echa las sesiones
  de antes y deja a cero el tope de intentos.
- **El código de la clase no es el secreto.** Ocho caracteres del alfabeto de
  Crockford (sin I, L, O ni U), que se dictan en voz alta; se guarda en claro y el
  profesor lo ve siempre. Solo abre la lista de alias; lo que protege a cada
  alumno es su PIN.
- **Entrar tiene topes por delante de todo**, con la forma del ADR 0054 y sin
  bloquear a nadie: 5 intentos de PIN por minuto y dirección, 30 al día por alumno
  —al ritmo máximo, acertar uno de un millón lleva unos 45 años—, 10 códigos
  desconocidos por minuto y 120 entradas por clase y minuto, ancho a propósito
  porque veinticinco alumnos salen por el router del centro. La sesión de un
  alumno dura 14 días.
- **Las tareas no tienen texto.** Una tarea es unidades del temario (hasta 12) o
  el simulacro, con fecha de inicio y límite, para toda la clase o para algunos
  alumnos (`tareas_para`; sin filas es para todos). Lo que haya que decir se dice
  en clase, y así no hay texto libre sobre menores.
- **El progreso se cuenta por destreza y trimestre, sin ranking.** `Progress` no
  tiene fechas, así que el servidor apunta cada lección nueva al fundir el avance
  (`hitos_de_alumno`, con **su** día en UTC, no el del navegador). El profesor ve
  la clase: lecciones por destreza —las asignaturas sin destrezas, por
  asignatura— y qué unidades tienen a alguien dentro. Ni «quién va primero», ni
  media al lado de un alumno, ni XP ni racha. Si quiere comparar, está el CSV, con
  `;`, BOM, `\r\n` y un apóstrofo delante de lo que parezca una fórmula.
- **El año escolar son cuatro fechas por clase**, con valores de serie
  (`trimestresDeSerie`, que sabe cuándo cae Semana Santa) que el profesor corrige.
- **La nota de un simulacro mandado como tarea se guarda**
  (`simulacros_de_alumno`, por destreza); por su cuenta, el simulacro sigue sin
  guardar nada (ADR 0167). No coloca ni bloquea.
- **El ciclo de vida lo manda el centro.** Archivar deja la clase en solo lectura
  y se borra a los 90 días —tiempo para exportar notas y para reclamaciones—.
  Borrar la cuenta del profesor se rechaza (`tiene-clases`) mientras tenga clases
  sin archivar; la cascada solo alcanza a las archivadas. Los alumnos tienen su
  propio fichero de datos (`datosDelAlumno`, en `server/mis-datos.ts`), que saca el
  profesor o el propio alumno, para que la aplicación ayude al centro a contestar
  un derecho de acceso (RGPD, art. 28.3.e).
- **Los números van juntos en `core/clase/topes.ts`**, donde los leen el servidor
  y la pantalla: 12 clases por profesor, 40 alumnos por clase, 30 tareas abiertas,
  y 30 altas por cuenta y minuto.

## Estado: el dominio y las tablas, y nada más

**Hay dominio y base; falta lo que lo usaría.** Existen `core/clase/` con sus
tests, las siete tablas y su migración, y las tablas ya cuentan en `mis-datos`.
**No existen las rutas `app/api/clases/*` ni `app/api/clase/*`, ni las pantallas**
(`/clases`, `/clase`). Los tipos de respuesta de `core/clase/api.ts` son el
contrato contra el que se escribirán.

El comentario de `schema.ts` dice que el modo clase está «cerrado salvo
`CLASES=1`». **Hoy esa variable no la lee ningún código**: está cerrado porque no
hay ruta ni pantalla que lo abra, no por una puerta. Cuando lleguen las rutas, la
puerta tendrá que escribirse, y tendrá que decidir si una base ya migrada con las
siete tablas vacías cuenta como cerrada.

## Consecuencias

- Las siete tablas existen en cada base que migra, se use o no. Están vacías y no
  cuestan, pero **`docs/REGISTRO-DE-TRATAMIENTOS.md` no los cuenta** (sus siete
  tratamientos son los de las cuentas) y no hay contrato de encargo con ningún
  centro: sin ellos no debe abrirse a un centro real. Queda en
  `docs/PARA-PUBLICAR.md`.
- Un alumno no puede recuperar nada solo: si olvida su PIN, el profesor le da uno
  nuevo. Es el precio de no tener correo.
- El profesor ve lo mínimo, y eso lo hace menos útil como panel de calificación:
  no hay notas de ejercicios sueltos ni orden entre alumnos. Es a propósito.
- Una tarea sobre una unidad posterior la **abre** aunque el camino no haya
  llegado, sin marcarla como hecha.
- Una clase borra en cascada alumnos, avance, hitos, tareas y simulacros; lo vigila
  un test que recorre el esquema.

## Alternativas descartadas

**Los alumnos como filas de `users` con el correo nulo.** Habría ahorrado una
tabla. Se descarta porque cada ruta que da por hecho que una cuenta tiene correo
—la IA, el pago, recuperar la contraseña— tendría que acordarse de que hay cuentas
que no lo son, y el olvido de una sería un fallo con menores.

**Que el profesor elija el PIN.** Sale 123456 para toda la clase. Y **de cuatro
cifras**: con treinta intentos al día, un compañero lo saca en unos cinco meses.

**Guardar el PIN con `scrypt` o `bcrypt`.** Es lo que se hace con una contraseña,
pero con seis cifras un millón de candidatos se prueban en una tarde aunque el
hash sea caro; con HMAC y una clave que no está en la base, la tabla robada no
sirve de nada.

**El nombre completo del alumno.** El nombre real lo guarda el profesor en su
cuaderno; aquí basta con algo que el niño reconozca en la lista.

**Que el alumno escriba su alias para entrar.** Es donde se equivocaría un niño; se
elige de una lista, que devuelve solo quien sabe el código de una clase abierta.

**Un campo de texto en la tarea** («haced el ejercicio 3»). Texto libre del
profesor sobre menores, y una superficie más que moderar. Se dice en clase.

**Una lista de ids dentro de `tareas`** en vez de la tabla `tareas_para`. Con la
clave ajena, quitar a un alumno lo quita de sus tareas; una lista se queda con ids
huérfanos.

**Ranking, media de la clase o XP y racha en la pantalla del profesor.** Compara
niños entre sí con datos que no se midieron para eso. La comparación, si hace
falta, vive en su CSV y su cuaderno.

**Contar el avance con las fechas del navegador, o sin fechas.** `Progress` es un
conjunto y un contador; sin día no hay trimestre, y el del navegador lo pone quien
quiere. El día lo apunta el servidor y repetir una lección no lo cambia.

**Trimestres fijos para todos.** El segundo acaba antes de Semana Santa, que cada
año cae en un sitio, y cada comunidad tiene su calendario. Los de serie son una
aproximación y se dice.

**Que borrar al profesor borre sus clases vivas.** Un profesor que se da de baja
por error se llevaría la evaluación de veinticinco niños. Se le pide archivarlas
antes.

**Exportar el CSV con comas y sin BOM**, y **sin proteger las fórmulas**. Con comas
la coma decimal parte las notas; sin BOM salen rotas las tildes; y un alias que
empiece por `=`, `+`, `-` o `@` sería una fórmula al abrir la hoja (CWE-1236).
