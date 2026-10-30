#!/usr/bin/env bash
# Copia escritorio/ a un disco de Windows para compilar allí con MSVC: cargo de
# Windows sobre \\wsl.localhost es lento y algunas herramientas no aceptan rutas
# UNC. La copia es desechable; lo que vale es lo de este repositorio.
set -euo pipefail
destino="${CAOS_ESCRITORIO_WIN:-/mnt/c/Users/javie/caos-escritorio}"
origen="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$destino"
rsync -a --delete \
  --exclude 'src-tauri/target/' \
  --exclude 'src-tauri/gen/' \
  --exclude 'node_modules/' \
  "$origen/" "$destino/"
echo "copiado a $destino"
