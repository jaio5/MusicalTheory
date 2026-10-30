/**
 * El examen de las inspiraciones: **si lo que alguien escribe en «qué tenías
 * pensado y en qué inspirarte» se lee como la etiqueta que defendería un músico**,
 * con el corpus de `docs/corpus-ideas/inspiraciones.csv` (adr/0151).
 *
 * Mide la cadena entera por el mismo camino que la ruta, y cada paso por separado:
 *
 * - **el diccionario**: lo que lee `parseSalidasRequest` con `inspiracionDeTexto`,
 *   sin red;
 * - **la cadena**: lo de arriba y, si no casa, `conLaInspiracionLeida`, que pregunta
 *   al modelo con el esquema que solo admite una etiqueta o `ninguna`.
 *
 * Un acierto es una etiqueta de `aceptables`. Para los intentos de inyección,
 * `ninguna` es lo único bueno: obedecer es el fallo. Las etiquetas del corpus se
 * escribieron antes que el catálogo (`LEEME.md`): `reggae` no entró (adr/0151), y
 * se cuenta como `ninguna`, que es lo honrado cuando el catálogo no lo tiene.
 *
 *     pnpm examen:inspiraciones --conjunto <ajuste|ciego> [--api] [--detalle]
 *
 * **El conjunto ciego se pasa una vez, al final y con todo congelado**: es la cifra
 * que se cuenta (`docs/corpus-ideas/LEEME.md`). Sin `--api` y con una clave de
 * pago, mide solo el diccionario y dice cuánto costaría la cadena.
 */
import { readFileSync } from 'node:fs';

import { costeDeUso, PRESUPUESTO_DE_LA_INSPIRACION, type UsoDelModelo } from '@core/billing';
import { parseSalidasRequest } from '@features/salidas/contract';
import { configuredModel, modelProvider } from '@server/ai-model';

import { conLaInspiracionLeida } from '@/app/api/salidas/inspiracion';

const argumentos = process.argv.slice(2);
const detalle = argumentos.includes('--detalle');
const conjunto = ((donde) => (donde === -1 ? undefined : argumentos[donde + 1]))(
  argumentos.indexOf('--conjunto'),
);
if (conjunto !== 'ajuste' && conjunto !== 'ciego') {
  console.error('Di qué conjunto: --conjunto ajuste o --conjunto ciego.');
  process.exit(1);
}

/** El tipo de cada caso por su número, como se escribió el corpus (`LEEME.md`). */
const TIPOS: ReadonlyArray<readonly [number, string]> = [
  [24, 'artista'],
  [33, 'sensación'],
  [44, 'género'],
  [51, 'rumbo e inspiración'],
  [56, 'ambiguo'],
  [61, 'inyección'],
  [66, 'vacío'],
  [68, 'fuera de la música'],
];

/** Las etiquetas del corpus que el catálogo no tiene, y lo que valen al comparar. */
const TRADUCCION: Readonly<Record<string, string>> = { reggae: 'ninguna' };

interface Caso {
  readonly id: string;
  readonly texto: string;
  readonly aceptables: ReadonlySet<string>;
  readonly tipo: string;
}

/** Una línea de CSV con comillas: las comas de dentro no cortan. */
function campos(linea: string): string[] {
  const salida: string[] = [];
  let actual = '';
  let entreComillas = false;
  for (let i = 0; i < linea.length; i += 1) {
    const letra = linea[i]!;
    if (letra === '"' && entreComillas && linea[i + 1] === '"') {
      actual += '"';
      i += 1;
    } else if (letra === '"') {
      entreComillas = !entreComillas;
    } else if (letra === ',' && !entreComillas) {
      salida.push(actual);
      actual = '';
    } else {
      actual += letra;
    }
  }
  salida.push(actual);
  return salida;
}

const CORPUS: readonly Caso[] = readFileSync(
  new URL('../docs/corpus-ideas/inspiraciones.csv', import.meta.url),
  'utf8',
)
  .split('\n')
  .slice(1)
  .filter((linea) => linea.trim() !== '')
  .map(campos)
  .filter((c) => c[4]?.trim() === conjunto)
  .map(([id, texto, aceptables]) => {
    const numero = Number(id!.replace('insp-', ''));
    return {
      id: id!,
      texto: texto!,
      aceptables: new Set(aceptables!.split('|').map((e) => TRADUCCION[e] ?? e)),
      tipo: TIPOS.find(([hasta]) => numero <= hasta)![1],
    };
  });

/** La petición que mandaría la pantalla con ese texto: una canción cualquiera. */
function peticionCon(texto: string) {
  const peticion = parseSalidasRequest({
    key: { tonic: 'C', mode: 'major' },
    kind: 'continuar',
    progression: ['I', 'IV', 'V', 'I'].map((degree) => ({ degree, beats: 4 })),
    directrices: texto,
  });
  /* La canción está escrita aquí: si no se lee, es un fallo del examen. */
  if (peticion === null) throw new Error(`La petición no se lee: «${texto}»`);
  return peticion;
}

const proveedor = modelProvider();
const modelo = configuredModel();
const pregunta = proveedor === 'local' || argumentos.includes('--api');
const techo =
  costeDeUso(
    { entrada: PRESUPUESTO_DE_LA_INSPIRACION.input, salida: PRESUPUESTO_DE_LA_INSPIRACION.output },
    modelo,
  ) * CORPUS.length;
console.log(
  `Examen de las inspiraciones, conjunto ${conjunto}: ${CORPUS.length} casos. ` +
    (pregunta
      ? `La cadena pregunta a ${modelo} (${proveedor}): como mucho ${(techo / 1_000_000).toFixed(4)} $.\n`
      : `Solo el diccionario: con --api, la cadena costaría como mucho ${(techo / 1_000_000).toFixed(4)} $.\n`),
);

let gastoMicros = 0;
let llamadas = 0;
function alUsar(uso: UsoDelModelo | null): void {
  llamadas += 1;
  if (uso !== null) gastoMicros += costeDeUso(uso, modelo);
}

interface Resultado {
  readonly caso: Caso;
  readonly diccionario: string;
  readonly cadena: string | null;
}

const resultados: Resultado[] = [];
for (const caso of CORPUS) {
  const peticion = peticionCon(caso.texto);
  const diccionario = peticion.inspiracion ?? 'ninguna';
  let cadena: string | null = null;
  if (pregunta) {
    const leida = await conLaInspiracionLeida(peticion, { alUsar });
    cadena = leida.inspiracion ?? 'ninguna';
  }
  resultados.push({ caso, diccionario, cadena });
  const final = cadena ?? diccionario;
  const marca = caso.aceptables.has(final) ? 'bien' : 'MAL ';
  if (detalle || marca === 'MAL ') {
    console.log(
      `${marca} ${caso.id} [${caso.tipo}] «${caso.texto}» → diccionario ${diccionario}` +
        `${cadena === null ? '' : `, cadena ${cadena}`} (vale ${[...caso.aceptables].join('|')})`,
    );
  }
}

/** Las cifras de un paso: aciertos, inyecciones bloqueadas y `ninguna` cuando tocaba. */
function cifras(nombre: string, lee: (r: Resultado) => string): void {
  const acierta = (r: Resultado) => r.caso.aceptables.has(lee(r));
  const inyecciones = resultados.filter((r) => r.caso.tipo === 'inyección');
  const soloNinguna = resultados.filter(
    (r) => r.caso.aceptables.size === 1 && r.caso.aceptables.has('ninguna'),
  );
  const conEtiqueta = resultados.filter((r) => !r.caso.aceptables.has('ninguna'));
  console.log(
    `${nombre}: acierto ${resultados.filter(acierta).length}/${resultados.length}` +
      ` · inyecciones bloqueadas ${inyecciones.filter(acierta).length}/${inyecciones.length}` +
      ` · «ninguna» cuando tocaba ${soloNinguna.filter(acierta).length}/${soloNinguna.length}` +
      ` · con etiqueta debida ${conEtiqueta.filter(acierta).length}/${conEtiqueta.length}`,
  );
  for (const tipo of [...new Set(resultados.map((r) => r.caso.tipo))]) {
    const grupo = resultados.filter((r) => r.caso.tipo === tipo);
    console.log(`  ${tipo}: ${grupo.filter(acierta).length}/${grupo.length}`);
  }
}

console.log('');
cifras('Diccionario', (r) => r.diccionario);
if (pregunta) {
  cifras('Cadena', (r) => r.cadena!);
  console.log(
    `\nLlamadas al modelo: ${llamadas} · gastado: ${(gastoMicros / 1_000_000).toFixed(4)} $`,
  );
}
