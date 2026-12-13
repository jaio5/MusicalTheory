# shellcheck shell=bash
# Lo que comparten `copia.sh` y `restaurar-copia.sh`. Se carga con `source`, no
# se ejecuta solo.
#
# Tres cosas que tienen que hacer igual los dos, o una copia no se restaura:
#
# - **Las cadenas de conexión nunca van en la línea de órdenes.** Se leen de una
#   variable de entorno, se parten en `PGHOST`, `PGUSER`, `PGPASSWORD`… y los
#   clientes de Postgres las leen de ahí. Una cadena pasada como argumento sale en
#   `ps`, y en un `set -x` sale en el registro (docs/DESPLIEGUE.md, «Las claves, en
#   un fichero»).
# - **Los clientes de Postgres son los 17**, los de la base. Si en el equipo no hay
#   `pg_dump`, corren dentro de la misma imagen que `compose.yml`, por su huella.
# - **Los recuentos se calculan con la misma consulta** al copiar y al restaurar.
#
# Todo lo que escriben empieza por `copias-`, para encontrarlo en el registro.

# Los esquemas que entran en la copia: el de la aplicación y el de las migraciones
# hechas, sin el cual `pnpm db:migrate` sobre una base restaurada intentaría
# migrarlo todo otra vez. Los mismos que lee `scripts/rol-de-las-copias.mjs`.
COPIAS_ESQUEMAS=(public drizzle)

copias_log() { printf 'copias-%s: %s\n' "$1" "$2"; }
copias_falla() {
  printf 'copias-%s: %s\n' "$1" "$2" >&2
  exit 1
}

# ---------------------------------------------------------------------------
# Partir una cadena de conexión en las variables de libpq.
#
# `copias_partir NOMBRE_DE_LA_VARIABLE` exporta PGHOST, PGPORT, PGUSER,
# PGPASSWORD, PGDATABASE y los parámetros que traiga la cadena. Se llama dentro de
# un subshell —`( copias_partir X; … )`— para que lo exportado no se quede para la
# siguiente base.
#
# Con Node porque una URL lleva la contraseña con `%` escapados, y decodificarla
# en bash a mano es como se pierde una contraseña con `@`. Node está en el equipo
# —es un proyecto de Node— y en las máquinas de GitHub.
# ---------------------------------------------------------------------------
copias_partir() {
  local variable=$1
  [[ -n ${!variable:-} ]] || copias_falla conexion "falta $variable."
  local par
  # shellcheck disable=SC2016 # el `${…}` es de JavaScript, no de bash
  while IFS= read -r -d '' par; do
    export "${par?}"
  done < <(CADENA="${!variable}" node -e '
    const salir = (m) => { process.stderr.write(`copias-conexion: ${m}\n`); process.exit(1); };
    let u;
    try { u = new URL(process.env.CADENA); } catch { salir("la cadena no es una URL de Postgres."); }
    if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") salir("la cadena no empieza por postgres://.");
    const host = decodeURIComponent(u.hostname).replace(/^\[(.*)\]$/, "$1");
    if (!host) salir("la cadena no dice a qué máquina conectarse.");
    // **La copia va por la conexión directa.** El pooler de Neon reparte cada
    // transacción entre conexiones, y la copia necesita una sola transacción
    // abierta de principio a fin para que los recuentos y el volcado vean lo mismo.
    if (/-pooler\./.test(host)) salir("la cadena es la del pooler; la copia va por la directa (sin «-pooler» en la máquina).");
    const local = host === "localhost" || host === "::1" || /^127\./.test(host) || !host.includes(".");
    const variables = {
      PGHOST: host,
      PGPORT: u.port || "5432",
      PGUSER: decodeURIComponent(u.username),
      PGPASSWORD: decodeURIComponent(u.password),
      PGDATABASE: decodeURIComponent(u.pathname.replace(/^\//, "")),
    };
    const parametros = {
      sslmode: "PGSSLMODE",
      sslrootcert: "PGSSLROOTCERT",
      channel_binding: "PGCHANNELBINDING",
      options: "PGOPTIONS",
      connect_timeout: "PGCONNECT_TIMEOUT",
      application_name: "PGAPPNAME",
      sslnegotiation: "PGSSLNEGOTIATION",
    };
    for (const [clave, valor] of u.searchParams) {
      if (!(clave in parametros)) salir(`la cadena trae un parámetro que esto no sabe pasar: ${clave}.`);
      variables[parametros[clave]] = valor;
    }
    // Fuera del equipo, cifrado y **comprobando el certificado**, como la
    // aplicación (`tlsPara` en `src/server/db/client.ts`): el `sslmode=require`
    // que pega Neon cifra sin mirar a quién se habla. `system` es el almacén de
    // autoridades del sistema, que libpq entiende desde la 16.
    if (!local && (!variables.PGSSLMODE || variables.PGSSLMODE === "require")) {
      variables.PGSSLMODE = "verify-full";
      variables.PGSSLROOTCERT ??= "system";
    }
    for (const [k, v] of Object.entries(variables)) if (v) process.stdout.write(`${k}=${v}\0`);
  ')
  # Si Node se quejó, no hay nada exportado que valga.
  wait $! || exit 1
  # En GitHub, que un error de `psql` no deje en el registro público a qué máquina
  # y con qué rol se conecta: la contraseña ya la tapa GitHub, esto no.
  if [[ ${GITHUB_ACTIONS:-} == true ]]; then
    echo "::add-mask::$PGHOST"
    echo "::add-mask::$PGUSER"
  fi
  [[ -n ${PGDATABASE:-} ]] || copias_falla conexion "la cadena de $variable no dice qué base."
}

# ---------------------------------------------------------------------------
# Los clientes de Postgres.
#
# Los del equipo si los hay; si no, los de la imagen de `compose.yml`, que es la de
# la base. `COPIAS_PG_IMAGEN` la fija —lo hace el flujo de GitHub, con la misma
# huella—, y vacía se busca en `compose.yml`.
#
# Dentro del contenedor, la red es la del equipo (`--network host`) para que
# `localhost` siga siendo el equipo, el usuario es el mismo que el de fuera para
# que los ficheros no salgan de root, y las variables de libpq entran por nombre,
# sin valor en la línea de órdenes.
# ---------------------------------------------------------------------------
COPIAS_RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

copias_preparar_pg() {
  if [[ -z ${COPIAS_PG_IMAGEN:-} ]] && ! command -v pg_dump >/dev/null 2>&1; then
    if ! command -v docker >/dev/null 2>&1; then
      copias_falla requisitos 'no hay pg_dump 17 en el PATH ni Docker para usar el de la imagen. Instala postgresql-client-17 o Docker.'
    fi
    COPIAS_PG_IMAGEN="$(sed -n 's/^ *image: *\(postgres:[^ ]*\) *$/\1/p' "$COPIAS_RAIZ/compose.yml" | head -n 1)"
    [[ -n $COPIAS_PG_IMAGEN ]] || copias_falla requisitos 'no encuentro la imagen de Postgres en compose.yml.'
  fi
  export COPIAS_PG_IMAGEN="${COPIAS_PG_IMAGEN:-}"
}

# `copias_pg herramienta argumentos…`, con el directorio de trabajo montado.
copias_pg() {
  if [[ -n $COPIAS_PG_IMAGEN ]]; then
    docker run --rm -i --network host --user "$(id -u):$(id -g)" \
      -v "$COPIAS_TRABAJO:$COPIAS_TRABAJO" -w "$COPIAS_TRABAJO" \
      -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE \
      -e PGSSLMODE -e PGSSLROOTCERT -e PGCHANNELBINDING -e PGOPTIONS \
      -e PGCONNECT_TIMEOUT -e PGAPPNAME -e PGSSLNEGOTIATION \
      "$COPIAS_PG_IMAGEN" "$@"
  else
    "$@"
  fi
}

# Un `psql` que no lee `~/.psqlrc`, no adorna la salida y para al primer error.
copias_psql() {
  copias_pg psql --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 "$@"
}

# La consulta que cuenta: una línea `esquema.tabla|filas` por tabla, en orden.
# Escrita una vez para que copiar y restaurar cuenten exactamente lo mismo.
copias_lista_sql() {
  local lista
  lista="$(printf "'%s'," "${COPIAS_ESQUEMAS[@]}")"
  printf '%s' "${lista%,}"
}

copias_sql_recuentos() {
  cat <<SQL
select format('select %L || ''|'' || count(*) from %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname in ($(copias_lista_sql))
order by n.nspname, c.relname
\gexec
SQL
}

# Los recuentos de la base de las variables PG* exportadas, fuera de transacción.
copias_recuentos() {
  copias_sql_recuentos | copias_psql
}

# Que la base de destino esté vacía: restaurar encima de otra cosa mezcla filas.
copias_exigir_vacia() {
  local tablas
  tablas="$(
    copias_psql -c "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p', 'v', 'm', 'S') and n.nspname in ($(copias_lista_sql))"
  )"
  [[ $tablas == 0 ]] || copias_falla restaurar "la base de destino «$PGDATABASE» no está vacía ($tablas objetos): restaurar ahí mezclaría filas."
}

# Restaurar un volcado en la base de las variables PG*. Sin dueños ni permisos: en
# la base de destino quizá no existan `caos_app` ni `caos_copias`, y después se dan
# de alta con sus scripts.
#
# **Sin el `CREATE SCHEMA public`** que trae el volcado: toda base nueva ya tiene
# ese esquema, y con `--exit-on-error` la restauración paraba ahí. Tampoco su
# comentario, que solo puede poner el dueño del esquema, y en Neon no es quien
# restaura. Se quitan de la lista de lo que se restaura, y lo demás va entero.
copias_pg_restore() {
  local volcado=$1 lista
  lista="$(dirname "$volcado")/lista.txt"
  copias_pg pg_restore --list "$volcado" |
    grep -Ev '^[0-9]+; [0-9]+ [0-9]+ (SCHEMA - public|COMMENT - SCHEMA public) ' >"$lista"
  copias_pg pg_restore --no-owner --no-privileges --exit-on-error --single-transaction \
    --use-list="$lista" --dbname="$PGDATABASE" "$volcado"
}

# Comparar dos ficheros de recuentos y decir cuántas tablas y filas cuadran.
# **Sin enseñar cifras de ninguna tabla**: el registro de GitHub de un repositorio
# público lo lee cualquiera, y cuántas cuentas hay no es cosa suya.
copias_comparar() {
  local esperados=$1 obtenidos=$2 donde=$3
  if ! cmp -s "$esperados" "$obtenidos"; then
    local distintas
    distintas="$(diff "$esperados" "$obtenidos" | sed -n 's/^[<>] \([^|]*\)|.*/\1/p' | sort -u | tr '\n' ' ')"
    copias_falla "$donde" "los recuentos no cuadran en: ${distintas}"
  fi
  local tablas filas
  tablas="$(wc -l <"$esperados" | tr -d ' ')"
  filas="$(awk -F'|' '{ s += $2 } END { print s + 0 }' "$esperados")"
  printf '%s %s\n' "$tablas" "$filas"
}

# ---------------------------------------------------------------------------
# El almacén: la API compatible con S3 de Backblaze B2, con `curl` firmando.
#
# Sin herramienta aparte: `curl` firma con AWS Signature V4 (`--aws-sigv4`) desde
# la 7.75, y es la que ya traen el equipo y las máquinas de GitHub. Una herramienta
# más sería código de fuera que ve la clave del almacén (docs/adr/0185).
#
# La clave entra por la entrada estándar como configuración de `curl`, no como
# argumento: así no sale en `ps`.
#
#   COPIAS_S3_ENDPOINT   https://s3.eu-central-003.backblazeb2.com (el del bucket)
#   COPIAS_S3_BUCKET     el nombre del bucket
#   COPIAS_S3_CLAVE_ID   el keyID de la clave de aplicación
#   COPIAS_S3_CLAVE      la applicationKey
#   COPIAS_S3_REGION     opcional: se saca del endpoint de B2 (eu-central-003)
# ---------------------------------------------------------------------------
copias_s3_preparar() {
  local falta
  for falta in COPIAS_S3_ENDPOINT COPIAS_S3_BUCKET COPIAS_S3_CLAVE_ID COPIAS_S3_CLAVE; do
    [[ -n ${!falta:-} ]] || copias_falla almacen "falta $falta."
  done
  # Un salto de línea en la clave sería una línea más de la configuración de
  # `curl`, que la lee de la entrada (`copias_s3`): otra opción metida de tapadillo.
  if [[ $COPIAS_S3_CLAVE_ID$COPIAS_S3_CLAVE == *[$'\n\r']* ]]; then
    copias_falla almacen 'la clave del almacén lleva un salto de línea: cópiala otra vez.'
  fi
  COPIAS_S3_ENDPOINT="${COPIAS_S3_ENDPOINT%/}"
  if [[ -z ${COPIAS_S3_REGION:-} ]]; then
    if [[ $COPIAS_S3_ENDPOINT =~ ^https://s3\.([a-z0-9-]+)\.backblazeb2\.com$ ]]; then
      COPIAS_S3_REGION="${BASH_REMATCH[1]}"
    else
      copias_falla almacen 'no sé sacar la región del endpoint: ponla en COPIAS_S3_REGION.'
    fi
  fi
  # Por https, salvo a un almacén de este mismo equipo (el ensayo con MinIO).
  if [[ ! $COPIAS_S3_ENDPOINT =~ ^https:// && ! $COPIAS_S3_ENDPOINT =~ ^http://(127\.0\.0\.1|localhost)(:[0-9]+)?$ ]]; then
    copias_falla almacen 'el endpoint tiene que ir por https.'
  fi
}

# `copias_s3 argumentos-de-curl… URL`
copias_s3() {
  local id=${COPIAS_S3_CLAVE_ID//\\/\\\\} clave=${COPIAS_S3_CLAVE//\\/\\\\}
  id=${id//\"/\\\"}
  clave=${clave//\"/\\\"}
  printf 'user = "%s:%s"\n' "$id" "$clave" |
    curl --config - --fail-with-body --silent --show-error \
      --retry 3 --retry-connrefused --connect-timeout 20 \
      --aws-sigv4 "aws:amz:${COPIAS_S3_REGION}:s3" "$@"
}

copias_s3_url() { printf '%s/%s/%s' "$COPIAS_S3_ENDPOINT" "$COPIAS_S3_BUCKET" "$1"; }

# El trabajo, en una carpeta que solo lee quien la crea y que se borra al salir
# pase lo que pase: dentro va el volcado en claro.
copias_trabajo() {
  umask 077
  COPIAS_TRABAJO="$(mktemp -d "${TMPDIR:-/tmp}/copias-XXXXXXXX")"
  export COPIAS_TRABAJO
  # shellcheck disable=SC2064 # se quiere el valor de ahora
  trap "rm -rf '$COPIAS_TRABAJO'" EXIT
}

copias_exigir_age() {
  command -v age >/dev/null 2>&1 ||
    copias_falla requisitos 'no hay age en el PATH. Es un binario solo: https://github.com/FiloSottile/age/releases (docs/DESPLIEGUE.md, «Copias de la base»).'
}
