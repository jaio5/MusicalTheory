/**
 * ¿Está el entorno de producción listo para abrir la beta? Variable a variable.
 *
 *     pnpm listo .env.produccion                 el fichero, y el camino que parezca
 *     pnpm listo .env.produccion --camino=docker  diciéndolo
 *     pnpm listo                                  el entorno de este proceso
 *
 * Con fichero, **solo el fichero**: el entorno de quien lo pasa es el de
 * desarrollo, y mezclarlo daría por buenas variables que en producción no
 * están. Para Vercel, primero `vercel env pull .env.produccion --environment=production`.
 *
 * Nunca escribe el valor de un secreto. Sale con 1 si falta algo, para poder
 * ponerlo delante de un despliegue. La lógica entera está en
 * `src/server/listo-para-publicar.ts`, con sus tests; esto solo lee y escribe.
 */

import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import {
  comprobarEntorno,
  caminoDe,
  informe,
  listoParaAbrir,
  type Camino,
  type Entorno,
} from '../src/server/listo-para-publicar.ts';

const argumentos = process.argv.slice(2);
const fichero = argumentos.find((a) => !a.startsWith('--'));
const pedido = argumentos.find((a) => a.startsWith('--camino='))?.slice('--camino='.length);

if (pedido !== undefined && pedido !== 'vercel' && pedido !== 'docker') {
  console.error(`--camino=${pedido}: vale vercel o docker.`);
  process.exit(2);
}

let entorno: Entorno;
try {
  entorno = fichero === undefined ? process.env : parseEnv(readFileSync(fichero, 'utf8'));
} catch {
  console.error(`No se puede leer ${fichero}.`);
  process.exit(2);
}

const camino: Camino = (pedido as Camino | undefined) ?? caminoDe(entorno);
const comprobaciones = comprobarEntorno(entorno, camino);

console.log(informe(comprobaciones, camino));
process.exit(listoParaAbrir(comprobaciones) ? 0 : 1);
