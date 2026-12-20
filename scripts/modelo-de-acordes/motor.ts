/**
 * El modelo de acordes con la forma que pide el banco de medida:
 *
 *   pnpm medir:tomas <carpeta> --motor scripts/modelo-de-acordes/motor.ts
 *
 * Lee el fichero empaquetado, que es el que sirve la aplicación: lo que se mide
 * es lo que se publica. `PESOS` apunta a otro fichero y `CAMBIAR` mueve lo que
 * cuesta cambiar de acorde, para probar.
 */
import { readFileSync } from 'node:fs';

import { CAMBIAR_DE_ACORDE, acordesDelModelo, leerModelo } from '@audio/modelo-de-acordes';
import type { MotorDeAcordes } from '@core/music/medir-por-tiempo';

const ruta = process.env.PESOS ?? 'public/modelo-de-acordes.bin';
const bytes = readFileSync(ruta);
const modelo = leerModelo(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
);
if (modelo === null) {
  throw new Error(`${ruta} no es un fichero de pesos`);
}
const cambiar = Number(process.env.CAMBIAR ?? CAMBIAR_DE_ACORDE);

export const motor: MotorDeAcordes = async (samples, sampleRate) =>
  acordesDelModelo(samples, sampleRate, modelo, cambiar);
