# ADR 0185 — La copia diaria va cifrada a Backblaze en la UE y no se puede borrar

Fecha: 2026-11-24 · Estado: aceptada, **ensayada en casa y sin ejecutar contra
Backblaze ni contra Neon**

## Contexto

La base va en Neon, en Fráncfort (`docs/DESPLIEGUE.md`). Neon guarda su historia y deja
volver a un momento anterior (PITR), y eso cubre el fallo más probable: una migración o
un borrado que sale mal. No cubre lo que pasa **dentro de la cuenta de Neon**: que se
borre el proyecto, que alguien con la clave del dueño vacíe la base y espere a que la
ventana de PITR pase, o que la cuenta quede cerrada. Para eso hace falta una copia que
viva **fuera de Neon** y que **nadie con acceso a Neon ni a GitHub pueda destruir**.

`docs/DESPLIEGUE.md` ya decía qué tiene que ser una copia —programada, cifrada antes de
salir, con la clave fuera del servidor, en otro proveedor y restaurada de vez en
cuando— y no había ninguna.

## Decisión

Decidida por el titular el 24 de noviembre de 2026: además del PITR de Neon, **un
volcado diario cifrado desde GitHub Actions a Backblaze B2 en su región de la UE**.

- **Cada noche, `.github/workflows/copia.yml`** corre `scripts/copia.sh`: `pg_dump` 17
  —la imagen de `compose.yml`, por su huella— en formato _custom_, por la cadena
  **directa** de Neon y no por el _pooler_, con un rol que **solo lee**
  (`caos_copias`, `scripts/rol-de-las-copias.mjs`) y no con `caos_app`.
- **Los recuentos y el volcado salen de la misma foto** de la base (una transacción de
  solo lectura que exporta su _snapshot_ a `pg_dump`). Con eso se puede comprobar una
  restauración tabla a tabla y fila a fila, no «más o menos».
- **Cada noche se restaura de prueba** en un Postgres del propio trabajo, antes de
  cifrar, y se comparan los recuentos. Si no cuadran, la copia no se sube y el flujo
  falla.
- **Se cifra con age** para una o más claves públicas (`COPIAS_AGE_DESTINATARIOS`). La
  privada vive en el equipo del titular y en un segundo sitio fuera de línea; **ni en
  GitHub ni en el servidor**, y el guion se niega a seguir si alguien pega una privada
  en la variable.
- **Se sube con `curl`**, que firma con AWS Signature V4 contra la API compatible con S3
  de B2, con `Content-MD5` para que el almacén compruebe que llegó entera. `curl` ya
  está en las máquinas de GitHub y en el equipo: ningún programa más ve la clave del
  almacén. age se baja por su versión y se comprueba por su huella.
- **El bucket tiene Object Lock en modo _compliance_ y treinta y cinco días de
  retención por defecto.** La clave de GitHub está limitada a ese bucket y solo puede
  escribir: ni borrar, ni leer, ni tocar retenciones. Leer lo hace otra clave, que vive
  con la privada de age.
- **Una vez al mes, el titular restaura la última copia** en su equipo con
  `pnpm copia:restaurar` (`scripts/restaurar-copia.sh`), que la baja, la descifra, la
  restaura en una base vacía y compara los recuentos.

Treinta y cinco días porque cubre un mes de restauraciones de prueba con margen: si una
clave se roba al día siguiente de la prueba mensual, la siguiente prueba llega antes de
que caduque la primera copia que el ladrón no pudo tocar.

## Alternativas descartadas

**Scaleway Object Storage** (París o Ámsterdam; empresa francesa). Era la otra con más
peso: proveedor europeo, sin transferencia a EE. UU. que justificar, con API S3 y
bloqueo de objetos. Se descartó a favor de B2 por decisión del titular: B2 da la
retención _compliance_ documentada en su consola, claves limitadas por bucket y por
capacidad —escribir sin borrar— y diez gigas gratis, que con volcados de unos megas son
años de copias. El precio de la transferencia a EE. UU. lo pagan el acuerdo de
tratamiento y que **los datos lleguen cifrados con una clave que Backblaze no tiene**.
Si el abogado dice que eso no basta (`docs/LEGAL-PARA-REVISAR.md`), Scaleway es el
cambio, y el guion no cambia: es la misma API.

**Artefactos de GitHub Actions.** Gratis y sin cuenta nueva, y por eso tentador. Pero
el repositorio es **público**, y los artefactos de un repositorio público los baja
cualquiera con una cuenta de GitHub; duran noventa días como mucho; y los borra
cualquiera con permiso de escribir en el repositorio, o un token del propio flujo. Es
justo lo contrario de una copia que no se puede destruir, y además deja todo en el
mismo proveedor que corre el código.

**Solo el PITR de Neon.** No sale de Neon, y lo que se quiere cubrir es justo lo que
pasa dentro de Neon.

**Un cron en un servidor propio** (lo que proponía `docs/DESPLIEGUE.md` para el
camino del VPS). Con Vercel no hay servidor propio, y montar uno para esto es una
máquina más que parchear. GitHub Actions ya corre la integración continua.

**rclone o la CLI de AWS para subir.** Funcionan con B2, y cualquiera de las dos
habría que bajarla por su huella. `curl` firma lo mismo desde la 7.75, y en el ensayo
subió, listó y bajó contra un almacén S3 local: un programa menos que tenga la clave.

## Consecuencias

- Hay tres cosas que dar de alta antes de publicar, y ninguna está hecha: la cuenta de
  B2 en su región de la UE (la región **se elige al crear la cuenta y no se cambia**),
  el bucket con Object Lock y las dos claves; el rol `caos_copias` en Neon; y el
  entorno `copias` de GitHub con sus secretos. Los pasos, en `docs/DESPLIEGUE.md`; lo
  que no se ha probado, en `docs/PARA-PUBLICAR.md`.
- **Las cuentas borradas siguen en las copias** hasta que caduca la última que las
  tenía: treinta y cinco días y lo que tarde la regla de ciclo de vida. La política de
  privacidad lo dice, hasta 37 días, siempre que hay cuentas —la aplicación no ve
  `COPIAS_ACTIVAS`—, y el registro de tratamientos también; y restaurar una copia
  obliga a volver a borrar lo que se borró después de ella
  (`docs/LEGAL-PARA-REVISAR.md`, pregunta de las copias).
- **Backblaze, Inc. es un encargado más**, de EE. UU.: entra en
  `docs/REGISTRO-DE-TRATAMIENTOS.md` y en `docs/LEGAL-PARA-REVISAR.md`.
- La copia programada solo corre con `COPIAS_ACTIVAS=si` en las variables del
  repositorio; a mano corre siempre. Si no, antes de publicar fallaría cada noche, y
  una alarma que suena sin motivo se acaba ignorando.
- GitHub **apaga solo** un flujo programado de un repositorio público tras sesenta días
  sin actividad, sin fallo y sin correo. La prueba mensual mira la fecha de la última
  copia por eso.
- La imagen de Postgres y la versión de age del flujo no las sube Dependabot. Que la
  imagen no se separe de la de `compose.yml` lo vigila `src/app/copias.test.ts`; age se
  sube a mano.
