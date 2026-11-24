/**
 * El rol con el que se hace la copia diaria: lee todo y no puede escribir nada.
 *
 * **No es `caos_app`.** La cadena de la copia vive en los secretos de GitHub
 * Actions, fuera del servidor; si se filtra de ahí, quien la tenga lee la base —que
 * es lo que hace una copia— pero no puede borrar filas, cambiar planes ni crear
 * tablas. Con la de la aplicación podría (docs/adr/0185).
 *
 * Lo que `pg_dump` necesita y nada más: entrar en la base, ver los esquemas que se
 * copian —`public`, el de la aplicación, y `drizzle`, el de las migraciones hechas—
 * y `SELECT` en sus tablas y secuencias. Además, **cada sesión suya empieza en solo
 * lectura** (`default_transaction_read_only`), por si algún día alguien le da un
 * permiso de más; y no admite más de tres conexiones, que una copia abre una.
 *
 * Se corre con la cadena del dueño de la base —la de migrar—, una vez al crear la
 * base y otra después de cada migración que traiga un esquema nuevo. Las tablas
 * nuevas de los esquemas de siempre las recibe solas: van con
 * `alter default privileges`, que vale para lo que cree ese mismo dueño.
 * Idempotente: si el rol ya existía con más poderes, se le quitan.
 *
 * `.mjs` y no TypeScript por lo mismo que `rol-de-la-aplicacion.mjs`: corre con
 * `node` a secas, sin los alias ni el cargador de `scripts/`.
 */

import postgres from 'postgres';

const url = process.env['DATABASE_URL'];
const usuario = process.env['POSTGRES_COPIAS_USER'] || 'caos_copias';
const clave = process.env['POSTGRES_COPIAS_PASSWORD'];
const deLaAplicacion = process.env['POSTGRES_APP_USER'] || 'caos_app';

/** Lo que se copia. Un esquema que no esté aquí no entra en la copia (`scripts/copia.sh`). */
const ESQUEMAS = ['public', 'drizzle'];

if (!url || !clave) {
  console.error(
    'copias-rol: faltan DATABASE_URL o POSTGRES_COPIAS_PASSWORD; sin ellas no se puede dar de alta el rol de las copias.',
  );
  process.exit(1);
}

// El nombre va pegado en el SQL —un rol no se puede pasar como parámetro—, así
// que solo se admite lo que Postgres acepta sin comillas.
if (!/^[a-z_][a-z0-9_]{0,62}$/.test(usuario)) {
  console.error(`copias-rol: POSTGRES_COPIAS_USER no es un nombre de rol válido: ${usuario}`);
  process.exit(1);
}

if (usuario === deLaAplicacion) {
  // Sería darle a la cadena que vive en GitHub los permisos de escribir.
  console.error(`copias-rol: el rol de las copias (${usuario}) no puede ser el de la aplicación.`);
  process.exit(1);
}

/** Un literal de texto de SQL: la comilla simple se dobla y ya no cierra nada. */
const literal = (texto) => `'${texto.replaceAll("'", "''")}'`;
/** Un identificador entre comillas dobles, por si la base lleva mayúsculas. */
const nombre = (texto) => `"${texto.replaceAll('"', '""')}"`;

const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  const [{ base, yo }] = await sql`select current_database() as base, current_user as yo`;
  if (yo === usuario) {
    throw new Error(
      `copias-rol: POSTGRES_COPIAS_USER (${usuario}) no puede ser el mismo que el dueño de la base.`,
    );
  }

  const presentes = await sql`
    select nspname from pg_namespace where nspname in ${sql(ESQUEMAS)} order by nspname`;

  await sql.begin(async (tx) => {
    const existe = await tx`select 1 from pg_roles where rolname = ${usuario}`;
    if (existe.length === 0) {
      await tx.unsafe(`create role ${usuario} login`);
    }
    await tx.unsafe(
      `alter role ${usuario} with login nosuperuser nocreatedb nocreaterole noreplication nobypassrls connection limit 3 password ${literal(clave)}`,
    );
    // Para siempre en solo lectura, en cualquier base de este servidor.
    await tx.unsafe(`alter role ${usuario} set default_transaction_read_only = on`);
    await tx.unsafe(`grant connect on database ${nombre(base)} to ${usuario}`);

    for (const { nspname } of presentes) {
      const esquema = nombre(nspname);
      await tx.unsafe(`grant usage on schema ${esquema} to ${usuario}`);
      // Si alguna vez tuvo más, fuera: escribir no es cosa de una copia.
      await tx.unsafe(
        `revoke insert, update, delete, truncate, references, trigger on all tables in schema ${esquema} from ${usuario}`,
      );
      await tx.unsafe(`revoke update on all sequences in schema ${esquema} from ${usuario}`);
      await tx.unsafe(`grant select on all tables in schema ${esquema} to ${usuario}`);
      // `pg_dump` lee de cada secuencia dónde va, y eso pide `SELECT` en ella.
      await tx.unsafe(`grant select on all sequences in schema ${esquema} to ${usuario}`);
      await tx.unsafe(
        `alter default privileges in schema ${esquema} grant select on tables to ${usuario}`,
      );
      await tx.unsafe(
        `alter default privileges in schema ${esquema} grant select on sequences to ${usuario}`,
      );
    }
  });

  console.log(
    `copias-rol: ${usuario} al día; lee ${presentes.map((e) => e.nspname).join(' y ')} y no escribe nada.`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
