/**
 * Pasa los pesos que deja `entrenar.py` al fichero que sirve la aplicación:
 *
 *   node --import ./scripts/alias-de-src.ts scripts/modelo-de-acordes/empaquetar.ts \
 *     <pesos.json> public/modelo-de-acordes.bin
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { empaquetarModelo } from '@audio/modelo-de-acordes';

const [entrada, salida] = process.argv.slice(2);
if (entrada === undefined || salida === undefined) {
  console.error('Uso: empaquetar.ts <pesos.json> <modelo.bin>');
  process.exit(1);
}
const crudo = JSON.parse(readFileSync(entrada, 'utf8')) as {
  contexto: number;
  capas: { w: number[][]; b: number[] }[];
};
const fichero = empaquetarModelo({
  contexto: crudo.contexto,
  capas: crudo.capas.map((capa) => ({
    entradas: capa.w.length,
    salidas: capa.b.length,
    pesos: Float32Array.from(capa.w.flat()),
    sesgos: Float32Array.from(capa.b),
  })),
});
writeFileSync(salida, new Uint8Array(fichero));
console.log(`${salida}: ${(fichero.byteLength / 1024).toFixed(0)} KB`);
