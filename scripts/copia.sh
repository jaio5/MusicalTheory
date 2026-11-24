#!/usr/bin/env bash
#
# La copia de la base: volcar, comprobar que se restaura, cifrar y subir.
#
# La corre cada noche `.github/workflows/copia.yml`, y es el mismo guion en casa
# para ensayarla (`pnpm copia --sin-subir`). Lo que hace, en orden:
#
# 1. **Abre una transacción de solo lectura y cuenta las filas de cada tabla**, y
#    con la misma foto de la base —`pg_export_snapshot`— hace el `pg_dump`. Así los
#    recuentos son los del volcado exactamente, y restaurar se puede comprobar
#    comparando números y no «más o menos».
# 2. **Si hay `COPIAS_COMPROBAR_URL`, restaura el volcado en esa base vacía y
#    compara los recuentos.** En GitHub es un Postgres del propio trabajo, que
#    desaparece con él: así se sabe cada noche que la copia se restaura, sin que la
#    clave privada pase nunca por GitHub (docs/adr/0185).
# 3. **Cifra con age** para las claves públicas de `COPIAS_AGE_DESTINATARIOS`. El
#    volcado y sus recuentos van juntos en un tar, y en claro no salen de aquí.
# 4. **Lo sube** al bucket con la API compatible con S3 de Backblaze B2, con su
#    `Content-MD5` para que el almacén compruebe que ha llegado entero. Con
#    `--sin-subir` lo deja en `.copias/` (o en `--salida DIR`) y no habla con nadie.
#
# Las variables:
#
#   COPIAS_DATABASE_URL        la cadena **directa** de la base, con el rol
#                              `caos_copias` (scripts/rol-de-las-copias.mjs)
#   COPIAS_AGE_DESTINATARIOS   una o varias claves públicas `age1…`, separadas por
#                              espacios o líneas. Nunca la privada: se comprueba.
#   COPIAS_COMPROBAR_URL       opcional: una base vacía donde restaurar de prueba
#   COPIAS_S3_*                el almacén (scripts/copias-comun.sh); no con --sin-subir
#   COPIAS_S3_PREFIJO          opcional: la carpeta del bucket, `diaria/` si no
#
# Falla con código distinto de cero en cualquier paso, y entonces el flujo de
# GitHub falla y GitHub manda el correo.

set -euo pipefail

# shellcheck source=scripts/copias-comun.sh
source "$(dirname "$0")/copias-comun.sh"

subir=1
salida=''
while [[ $# -gt 0 ]]; do
  case $1 in
    --sin-subir) subir=0 ;;
    --salida)
      salida=${2:?--salida pide una carpeta}
      shift
      ;;
    *) copias_falla uso "no conozco «$1». Uso: copia.sh [--sin-subir] [--salida DIR]" ;;
  esac
  shift
done

# ---------------------------------------------------------------------------
# Antes de tocar la base: que esté todo lo que hace falta, para no volcar y
# descubrir después que no hay con qué cifrar.
# ---------------------------------------------------------------------------
copias_exigir_age
copias_preparar_pg
[[ -n ${COPIAS_DATABASE_URL:-} ]] || copias_falla requisitos 'falta COPIAS_DATABASE_URL.'
[[ $subir == 0 ]] || copias_s3_preparar

copias_trabajo

destinatarios="$COPIAS_TRABAJO/destinatarios.txt"
# **Si alguien pega aquí la clave privada, se para sin enseñarla.** Una privada en
# una variable de GitHub es justo lo que esto existe para evitar.
if [[ ${COPIAS_AGE_DESTINATARIOS:-} == *AGE-SECRET-KEY* ]]; then
  copias_falla cifrado 'COPIAS_AGE_DESTINATARIOS lleva una clave PRIVADA. Bórrala de donde esté, genera otra pareja y pon solo la pública (age1…).'
fi
tr -s ' \t' '\n' <<<"${COPIAS_AGE_DESTINATARIOS:-}" | sed '/^$/d' >"$destinatarios"
[[ -s $destinatarios ]] || copias_falla cifrado 'falta COPIAS_AGE_DESTINATARIOS: la clave pública age1… a la que se cifra.'
if grep -qv '^age1[0-9a-z]\{20,\}$' "$destinatarios"; then
  copias_falla cifrado 'COPIAS_AGE_DESTINATARIOS solo admite claves públicas age1….'
fi

# ---------------------------------------------------------------------------
# 1. Contar y volcar desde la misma foto.
#
# `psql` se queda abierto como coproceso con la transacción, porque una foto
# exportada solo vale mientras la transacción que la exportó siga abierta.
# ---------------------------------------------------------------------------
(
  copias_partir COPIAS_DATABASE_URL

  coproc PSQL { copias_psql 2>&1; }
  # La entrada y la salida del coproceso, con nombre: los descriptores de
  # `${PSQL[…]}` desaparecen en cuanto termina, y con ellos el mensaje del error.
  exec {entrada}>&"${PSQL[1]}" {salida_psql}<&"${PSQL[0]}"

  leer_hasta_el_fin() {
    local linea
    while IFS= read -r -t 600 linea <&"$salida_psql"; do
      [[ $linea == '--fin--' ]] && return 0
      printf '%s\n' "$linea"
    done
    return 1
  }

  {
    echo 'begin isolation level repeatable read read only;'
    echo 'select pg_export_snapshot();'
    echo "select current_setting('server_version');"
    echo "select '--fin--';"
  } >&"$entrada"
  leer_hasta_el_fin >"$COPIAS_TRABAJO/cabecera.txt" || true
  mapfile -t cabecera <"$COPIAS_TRABAJO/cabecera.txt"
  foto=${cabecera[0]:-}
  version_servidor=${cabecera[1]:-}
  if [[ ! $foto =~ ^[0-9A-F]+-[0-9A-F]+-[0-9]+$ ]]; then
    # Lo que haya dicho `psql` —contraseña mal, la máquina no contesta— es lo
    # único útil del fallo, y no lleva la contraseña.
    copias_falla volcado "no se pudo abrir la transacción en la base: ${cabecera[*]:-sin respuesta}"
  fi

  { copias_sql_recuentos; echo "select '--fin--';"; } >&"$entrada"
  leer_hasta_el_fin >"$COPIAS_TRABAJO/recuentos.txt" ||
    copias_falla volcado 'no se pudieron contar las filas.'
  if grep -qv '^[a-z_][a-z0-9_]*\.[a-z0-9_]*|[0-9]*$' "$COPIAS_TRABAJO/recuentos.txt"; then
    copias_falla volcado "al contar, la base dijo: $(grep -v '|' "$COPIAS_TRABAJO/recuentos.txt" | head -n 3 | tr '\n' ' ')"
  fi

  args=(--format=custom --snapshot="$foto" --lock-wait-timeout=60000 --file="$COPIAS_TRABAJO/caos.dump")
  for esquema in "${COPIAS_ESQUEMAS[@]}"; do args+=(--schema="$esquema"); done
  copias_pg pg_dump "${args[@]}"

  # `\q` y no solo cerrar: el coproceso guarda su propia copia de la entrada, y
  # sin decirle que acabe, `psql` espera más órdenes para siempre.
  printf 'commit;\n\\q\n' >&"$entrada"
  exec {entrada}>&-
  wait "$PSQL_PID" 2>/dev/null || true

  {
    echo "fecha=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "servidor=$version_servidor"
    echo "pg_dump=$(copias_pg pg_dump --version)"
    echo "esquemas=${COPIAS_ESQUEMAS[*]}"
  } >"$COPIAS_TRABAJO/copia.txt"
)

tablas="$(wc -l <"$COPIAS_TRABAJO/recuentos.txt" | tr -d ' ')"
[[ $tablas -gt 0 ]] || copias_falla volcado 'la base no tiene ninguna tabla: o la cadena apunta a otra base o el rol no ve nada.'
copias_log volcado "$tablas tablas, $(du -h "$COPIAS_TRABAJO/caos.dump" | cut -f1) de volcado."

# ---------------------------------------------------------------------------
# 2. Restaurar de prueba, si hay dónde.
# ---------------------------------------------------------------------------
if [[ -n ${COPIAS_COMPROBAR_URL:-} ]]; then
  (
    copias_partir COPIAS_COMPROBAR_URL
    copias_exigir_vacia
    copias_pg_restore "$COPIAS_TRABAJO/caos.dump"
    copias_recuentos >"$COPIAS_TRABAJO/recuentos-restaurada.txt"
  )
  cuadran="$(copias_comparar "$COPIAS_TRABAJO/recuentos.txt" "$COPIAS_TRABAJO/recuentos-restaurada.txt" comprobacion)"
  copias_log comprobacion "restaurada en una base vacía: las ${cuadran%% *} tablas cuadran fila a fila."
fi

# ---------------------------------------------------------------------------
# 3. Cifrar. El tar va directo a age: en claro, solo el volcado de la carpeta de
# trabajo, que se borra al salir.
# ---------------------------------------------------------------------------
nombre="caos-$(date -u +%Y-%m-%dT%H%M%SZ).tar.age"
cifrada="$COPIAS_TRABAJO/$nombre"
tar -C "$COPIAS_TRABAJO" -cf - copia.txt recuentos.txt caos.dump |
  age --encrypt --recipients-file "$destinatarios" --output "$cifrada"
rm -f "$COPIAS_TRABAJO/caos.dump"
copias_log cifrado "$nombre, para $(wc -l <"$destinatarios" | tr -d ' ') clave(s) pública(s)."

# ---------------------------------------------------------------------------
# 4. Subir, o dejarla aquí.
# ---------------------------------------------------------------------------
if [[ $subir == 0 ]]; then
  salida=${salida:-$COPIAS_RAIZ/.copias}
  mkdir -p "$salida"
  mv "$cifrada" "$salida/$nombre"
  copias_log listo "sin subir: $salida/$nombre"
  exit 0
fi

clave_objeto="${COPIAS_S3_PREFIJO-diaria/}$nombre"
md5="$(openssl dgst -md5 -binary "$cifrada" | base64)"
sha="$(sha256sum "$cifrada" | cut -d' ' -f1)"
# De la respuesta, si falla, solo el código y el mensaje del error: el XML entero
# trae también el identificador de la clave, y el registro es público.
respuesta="$COPIAS_TRABAJO/respuesta.xml"
if ! copias_s3 --upload-file "$cifrada" \
  -H "Content-MD5: $md5" -H "x-amz-content-sha256: $sha" \
  -H 'Content-Type: application/octet-stream' \
  --output "$respuesta" "$(copias_s3_url "$clave_objeto")"; then
  grep -o '<Code>[^<]*</Code>\|<Message>[^<]*</Message>' "$respuesta" 2>/dev/null | sed 's/<[^>]*>//g' >&2 || true
  copias_falla subida "el almacén no aceptó $clave_objeto."
fi
copias_log listo "subida $clave_objeto ($(du -h "$cifrada" | cut -f1))."
