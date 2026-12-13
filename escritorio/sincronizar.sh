#!/usr/bin/env bash
# Copia escritorio/ a un disco de Windows para compilar allí con MSVC: cargo de
# Windows sobre \\wsl.localhost es lento y algunas herramientas no aceptan rutas
# UNC. La copia es desechable; lo que vale es lo de este repositorio.
#
# La copia repite la forma del repositorio —`escritorio/` y, al lado, el
# `package.json` de la raíz— porque `tauri.conf.json` lee la versión de
# `../../package.json`. El CLI de Tauri vive en `cli/`, junto a las dos, y no lo
# toca esta copia.
set -euo pipefail
destino="${CAOS_ESCRITORIO_WIN:-/mnt/c/Users/javie/caos-escritorio}"
origen="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$destino/escritorio"
rsync -a --delete \
  --exclude 'src-tauri/target/' \
  --exclude 'src-tauri/gen/' \
  --exclude 'node_modules/' \
  "$origen/" "$destino/escritorio/"
cp "$origen/../package.json" "$destino/package.json"
echo "copiado a $destino/escritorio"
