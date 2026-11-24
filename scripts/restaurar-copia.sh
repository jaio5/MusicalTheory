#!/usr/bin/env bash
#
# Restaurar una copia de la base: bajarla, descifrarla, restaurarla en una base
# vacía y comprobar que están todas las tablas con todas sus filas.
#
# Es lo que se hace **una vez al mes** con la última copia de verdad, y lo que se
# haría el día que haga falta (docs/DESPLIEGUE.md, «Copias de la base»). Corre en
# el equipo del titular, que es donde vive la clave privada: ni en GitHub ni en el
# servidor.
#
#   pnpm copia:restaurar --identidad ~/claves/caos-copias.txt --ultima
#   pnpm copia:restaurar --identidad … --objeto diaria/caos-2026-11-24T031700Z.tar.age
#   pnpm copia:restaurar --identidad … --fichero .copias/caos-….tar.age
#
# Con `--crear-base` la base de destino se crea si no existe —hace falta un rol que
# pueda crear bases, como el `caos` de `pnpm docker:db` o el dueño de Neon—; sin
# él, tiene que existir y estar vacía. Nunca restaura encima de nada.
#
# Las variables:
#
#   COPIAS_DESTINO_URL   la base vacía donde restaurar
#   COPIAS_S3_*          el almacén, con la clave **de leer** (no la de GitHub, que
#                        solo escribe); no hacen falta con --fichero
#   COPIAS_S3_PREFIJO    opcional: la carpeta del bucket, `diaria/` si no
#
# Después de restaurar, la base no tiene los roles: si va a servir a la aplicación,
# `scripts/rol-de-la-aplicacion.mjs` con la cadena del dueño.

set -euo pipefail

# shellcheck source=scripts/copias-comun.sh
source "$(dirname "$0")/copias-comun.sh"

identidad=''
origen=''
valor=''
crear=0
while [[ $# -gt 0 ]]; do
  case $1 in
    --identidad)
      identidad=${2:?--identidad pide el fichero de la clave privada}
      shift
      ;;
    --fichero | --objeto)
      origen=${1#--}
      valor=${2:?$1 pide un valor}
      shift
      ;;
    --ultima) origen=ultima ;;
    --crear-base) crear=1 ;;
    *) copias_falla uso "no conozco «$1». Uso: restaurar-copia.sh --identidad FICHERO (--ultima | --objeto CLAVE | --fichero RUTA) [--crear-base]" ;;
  esac
  shift
done

[[ -n $identidad ]] || copias_falla uso 'falta --identidad: el fichero con la clave privada de age.'
[[ -n $origen ]] || copias_falla uso 'falta qué copia: --ultima, --objeto CLAVE o --fichero RUTA.'
[[ -r $identidad ]] || copias_falla uso "no puedo leer $identidad."
# La clave privada abre todas las copias: que no la lea nadie más del equipo.
if [[ -n $(find "$identidad" -perm /077 2>/dev/null) ]]; then
  copias_falla uso "$identidad lo pueden leer otros usuarios del equipo: chmod 600 $identidad"
fi
[[ -n ${COPIAS_DESTINO_URL:-} ]] || copias_falla uso 'falta COPIAS_DESTINO_URL: la base vacía donde restaurar.'

copias_exigir_age
copias_preparar_pg
copias_trabajo

# ---------------------------------------------------------------------------
# 1. La copia, de un fichero o del almacén.
# ---------------------------------------------------------------------------
cifrada="$COPIAS_TRABAJO/copia.tar.age"
if [[ $origen == fichero ]]; then
  cp "$valor" "$cifrada"
  copias_log bajada "del fichero $valor."
else
  copias_s3_preparar
  prefijo=${COPIAS_S3_PREFIJO-diaria/}
  if [[ $origen == ultima ]]; then
    # Los nombres llevan la fecha en UTC con todos sus ceros, así que la última en
    # orden alfabético es la última en el tiempo. ListObjectsV2 da mil por página,
    # y con la retención de 35 días y la regla de ciclo de vida no se llega.
    listado="$COPIAS_TRABAJO/listado.xml"
    copias_s3 --get --data-urlencode 'list-type=2' --data-urlencode "prefix=$prefijo" \
      --output "$listado" "$COPIAS_S3_ENDPOINT/$COPIAS_S3_BUCKET" ||
      copias_falla bajada 'el almacén no dejó listar las copias (¿la clave tiene listFiles?).'
    valor="$(grep -o '<Key>[^<]*</Key>' "$listado" | sed 's/<[^>]*>//g' | grep '\.tar\.age$' | sort | tail -n 1)"
    [[ -n $valor ]] || copias_falla bajada "no hay ninguna copia en $prefijo."
  fi
  cabeceras="$COPIAS_TRABAJO/cabeceras.txt"
  copias_s3 --dump-header "$cabeceras" --output "$cifrada" "$(copias_s3_url "$valor")" ||
    copias_falla bajada "el almacén no dio $valor (¿la clave tiene readFiles?)."
  copias_log bajada "$valor, $(du -h "$cifrada" | cut -f1)."
  # Que el almacén diga hasta cuándo no se puede borrar: es la otra mitad de que
  # sea una copia (docs/adr/0185). Solo lo dice si la clave puede leer retenciones.
  modo="$(sed -n 's/^x-amz-object-lock-mode: *\([^\r]*\).*/\1/Ip' "$cabeceras")"
  hasta="$(sed -n 's/^x-amz-object-lock-retain-until-date: *\([^\r]*\).*/\1/Ip' "$cabeceras")"
  if [[ -n $modo ]]; then
    copias_log bajada "bloqueada en modo $modo hasta $hasta."
  else
    copias_log bajada 'el almacén no ha dicho si está bloqueada (la clave no lee retenciones, o el bucket no tiene Object Lock): míralo en su consola.'
  fi
fi

# ---------------------------------------------------------------------------
# 2. Descifrar. age comprueba al descifrar que nadie ha tocado un byte.
# ---------------------------------------------------------------------------
age --decrypt --identity "$identidad" "$cifrada" | tar -C "$COPIAS_TRABAJO" -xf - copia.txt recuentos.txt caos.dump 2>/dev/null ||
  copias_falla descifrado 'no se pudo descifrar: o la clave no es la de esta copia, o la copia está dañada.'
copias_log descifrado "$(grep '^fecha=' "$COPIAS_TRABAJO/copia.txt" | cut -d= -f2), de $(grep '^servidor=' "$COPIAS_TRABAJO/copia.txt" | cut -d= -f2)."

# ---------------------------------------------------------------------------
# 3. Restaurar en una base vacía y contar.
# ---------------------------------------------------------------------------
(
  copias_partir COPIAS_DESTINO_URL
  if [[ $crear == 1 ]]; then
    base=$PGDATABASE
    # Por la entrada y no con `-c`: `psql` solo sustituye sus variables —el nombre,
    # con sus comillas bien puestas— en lo que lee de ahí.
    existe="$(PGDATABASE=postgres copias_psql -v base="$base" <<<"select count(*) from pg_database where datname = :'base';")"
    if [[ $existe == 0 ]]; then
      PGDATABASE=postgres copias_psql -v base="$base" <<<'create database :"base";'
      copias_log restaurar "creada la base «$base»."
    fi
  fi
  copias_exigir_vacia
  copias_pg_restore "$COPIAS_TRABAJO/caos.dump"
  copias_recuentos >"$COPIAS_TRABAJO/recuentos-restaurada.txt"
  copias_log restaurar "restaurada en «$PGDATABASE»."
)

cuadran="$(copias_comparar "$COPIAS_TRABAJO/recuentos.txt" "$COPIAS_TRABAJO/recuentos-restaurada.txt" restaurar)"
# Aquí sí, tabla a tabla: esto corre en el equipo del titular, no en un registro público.
column -t -s'|' "$COPIAS_TRABAJO/recuentos-restaurada.txt" | sed 's/^/  /'
copias_log listo "las ${cuadran%% *} tablas y las ${cuadran##* } filas cuadran con las de la copia."
