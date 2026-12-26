/**
 * El candado de precisión: siete grabaciones de guitarra de verdad pasan por el
 * motor de acordes y **lo que acierta no puede bajar** de lo apuntado.
 *
 * Las pruebas dicen que el motor hace lo que su código dice; no dicen que oiga
 * bien. Eso se mide a mano con bancos que no viven en el repositorio
 * (`docs/MEDIR.md`), así que un cambio que empeorase los acordes con una guitarra
 * real pasaba todos los comprobantes. Esto lo frena en cada empujón (adr/0309).
 *
 *     pnpm candado            # mide y compara con el suelo
 *     pnpm candado --apuntar  # mide y escribe el suelo nuevo
 *
 * Mide con el mismo guion que el banco entero, `medir-tomas.ts`, y por tanto con
 * el motor y los pesos que sirve la aplicación. Las grabaciones están en FLAC y
 * se descomprimen con `ffmpeg` a un WAV con sus mismas muestras: el camino que
 * tiene `medir-tomas` para lo comprimido remuestrea, y lo que diese dependería de
 * la versión de `ffmpeg` de cada equipo.
 *
 * **No es la precisión de la aplicación.** Son 2,8 minutos de dos guitarristas, y
 * salen más difíciles que la media: la cifra que se cuenta fuera es la del banco
 * entero. Esto solo avisa de que algo se ha movido.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const AQUI = join(import.meta.dirname, 'candado-de-precision');
const GRABACIONES = join(AQUI, 'grabaciones');
const SUELO = join(AQUI, 'suelo.json');

/**
 * Lo que se vigila. Las dos primeras no pueden bajar y las dos últimas no pueden
 * subir: acertar por segundos, con el acorde exacto y con la tríada; afirmar algo
 * falso sin «?»; y escribir acordes en un punteo, que no toca ninguno.
 */
const CIFRAS = [
  { clave: 'porTiempoExacto', nombre: 'acorde exacto, por tiempo', mejorEs: 'mas', holgura: 0.02 },
  { clave: 'porTiempoTriada', nombre: 'tríada, por tiempo', mejorEs: 'mas', holgura: 0.02 },
  {
    clave: 'segurosYFalsosPorMinuto',
    nombre: 'seguro y falso, por minuto',
    mejorEs: 'menos',
    holgura: 0.4,
  },
  {
    clave: 'escritosEnPunteoPorMinuto',
    nombre: 'escrito en el punteo, por minuto',
    mejorEs: 'menos',
    holgura: 0.4,
  },
] as const;

type Clave = (typeof CIFRAS)[number]['clave'];
type Medida = Record<Clave, number>;

/** Con dos decimales y coma, o en tanto por ciento si es una parte de uno. */
function decir(clave: Clave, valor: number): string {
  return clave.startsWith('porTiempo')
    ? `${(valor * 100).toFixed(1).replace('.', ',')} %`
    : valor.toFixed(2).replace('.', ',');
}

/** Descomprime las grabaciones, las mide y devuelve el resumen de todas. */
function medir(): Medida {
  const carpeta = mkdtempSync(join(tmpdir(), 'candado-'));
  try {
    for (const fichero of readdirSync(GRABACIONES)) {
      if (fichero.endsWith('.flac')) {
        execFileSync(
          'ffmpeg',
          [
            '-v',
            'error',
            '-i',
            join(GRABACIONES, fichero),
            '-c:a',
            'pcm_s16le',
            join(carpeta, fichero.replace(/\.flac$/, '.wav')),
          ],
          { stdio: ['ignore', 'ignore', 'inherit'] },
        );
      }
    }
    copyFileSync(join(GRABACIONES, 'etiquetas.csv'), join(carpeta, 'etiquetas.csv'));
    const resumen = join(carpeta, 'resumen.json');
    execFileSync(
      process.execPath,
      [
        '--import',
        './scripts/alias-de-src.ts',
        'scripts/medir-tomas.ts',
        carpeta,
        '--json',
        resumen,
      ],
      { cwd: join(import.meta.dirname, '..'), stdio: ['ignore', 'ignore', 'inherit'] },
    );
    const leido = JSON.parse(readFileSync(resumen, 'utf8')) as { todo: Medida & { tomas: number } };
    const cuantas = readdirSync(GRABACIONES).filter((f) => f.endsWith('.flac')).length;
    if (leido.todo.tomas !== cuantas) {
      throw new Error(`se han medido ${leido.todo.tomas} tomas de ${cuantas}`);
    }
    return leido.todo;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

let medida: Medida;
try {
  medida = medir();
} catch (fallo) {
  console.error(`El candado no ha podido medir: ${(fallo as Error).message}`);
  console.error('Hace falta ffmpeg para descomprimir las grabaciones (sudo apt install ffmpeg).');
  process.exit(1);
}

if (process.argv.includes('--apuntar')) {
  const nuevo = Object.fromEntries(
    CIFRAS.map(({ clave }) => [clave, Math.round(medida[clave] * 1000) / 1000]),
  );
  writeFileSync(SUELO, `${JSON.stringify(nuevo, null, 2)}\n`);
  console.log(`Apuntado en ${SUELO}. Di en el commit por qué se mueve.`);
  process.exit(0);
}

const suelo = JSON.parse(readFileSync(SUELO, 'utf8')) as Medida;
const peores: string[] = [];
const mejores: string[] = [];
console.log('El candado de precisión, con siete tomas de GuitarSet:\n');
for (const { clave, nombre, mejorEs, holgura } of CIFRAS) {
  const signo = mejorEs === 'mas' ? 1 : -1;
  // Positivo es que ha mejorado, en cualquiera de las cuatro.
  const mejora = signo * (medida[clave] - suelo[clave]);
  console.log(
    `  ${nombre.padEnd(34)} ${decir(clave, medida[clave]).padStart(8)}   apuntado ${decir(clave, suelo[clave])}`,
  );
  if (mejora < -holgura) {
    peores.push(nombre);
  } else if (mejora > holgura) {
    mejores.push(nombre);
  }
}

if (peores.length > 0) {
  console.error(`\nHa empeorado: ${peores.join('; ')}.`);
  console.error(
    'Si el cambio lo vale por otra cosa, mídelo con el banco entero (docs/MEDIR.md) y apunta el suelo nuevo con `pnpm candado --apuntar`, diciendo por qué.',
  );
  process.exit(1);
}
if (mejores.length > 0) {
  console.log(
    `\nHa mejorado: ${mejores.join('; ')}. Apúntalo con \`pnpm candado --apuntar\` para que no se pierda.`,
  );
}
console.log('\nNo ha bajado.');
