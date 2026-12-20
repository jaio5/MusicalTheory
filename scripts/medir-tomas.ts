/**
 * Medir el motor de acordes con guitarras de verdad: **una carpeta de grabaciones,
 * lo que se tocó en cada una y lo que escribió el motor**, en una tabla por acorde,
 * por guitarra y por micro. El protocolo de grabación y el umbral que decide están
 * en `docs/MEDIR.md`.
 *
 *     pnpm medir:tomas <carpeta> [--etiquetas <csv>] [--detalle]
 *                      [--ciego] [--micro <micro>] [--motor <modulo>] [--plantillas]
 *                      [--json <fichero>]
 *
 * Lo tocado sale del nombre del fichero —`guitarra1_portatil_Am.wav`,
 * `guitarra2_movil_C-G-Am-F_rasgueo.m4a`— o de un `etiquetas.csv` en la carpeta,
 * que manda sobre el nombre. Las cuentas son de `core/music/medir-tomas.ts`.
 *
 * **Pasa por el mismo motor que la aplicación**, `acordesDeUnaGrabacion`, con el
 * fichero de pesos que se sirve (`public/modelo-de-acordes.bin`) y sus valores de
 * serie: lo que se mide es lo que escribe el análisis de una grabación entera,
 * antes de repartirlo en pulsos (`captureProgression`). Lo que no pasa es
 * el motor en vivo, que decide con ventanas cortas y mirando solo hacia atrás.
 *
 * Lee WAV directamente. Lo que graba un móvil —m4a, webm, ogg, mp3…— lo convierte
 * `ffmpeg` si está instalado; si no, se dice qué ficheros se han quedado fuera.
 *
 * Con un banco anotado por tiempo —GuitarSet, con `pnpm guitarset:etiquetas`—
 * saca además la tabla del banco (`core/music/medir-por-tiempo.ts`): acierto
 * exacto y por tríada, por orden y por tiempo, lo escrito con «?», «seguro y
 * falso» por minuto, lo inventado por minuto en los punteos y lo que tarda.
 *
 * - `--ciego`: mide **solo** el conjunto ciego (`conjunto=ciego` en el CSV). Sin
 *   él, esas tomas ni se analizan: se miran una vez, al final (`docs/MEDIR.md`).
 * - `--micro <micro>`: solo las tomas de ese micro (`u87`, `pastilla`…).
 * - `--motor <modulo>`: otro motor con la forma `MotorDeAcordes`, exportado por
 *   defecto o como `motor`. Sin él, el de serie.
 * - `--plantillas`: el de serie sin los pesos del modelo, que es lo que lee la
 *   aplicación cuando no le llegan (`adr/0233`).
 * - `--json <fichero>`: los resúmenes del banco, para guardarlos y compararlos.
 *
 * **El audio no sale del equipo**: esto lee del disco y escribe en la terminal.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { acordesDeUnaGrabacion } from '@audio/acordes-de-una-grabacion';
import {
  medirPorTiempo,
  resumenPor,
  tablaDelBanco,
  tramosEscritos,
  tramosTocados,
  type MotorDeAcordes,
  type TomaDelBanco,
} from '@core/music/medir-por-tiempo';
import {
  etiquetaDelNombre,
  leerEtiquetas,
  medirToma,
  nombreSinExtension,
  recuentoPor,
  recuentoPorAcorde,
  tablaDeRecuentos,
  UMBRAL_DE_ACIERTO,
  UMBRAL_DE_FALLOS_MARCADOS,
  veredicto,
  type TomaEtiquetada,
  type TomaMedida,
} from '@core/music/medir-tomas';
import { leerWav, type SenalLeida } from '@core/wav';

const argumentos = process.argv.slice(2);
const detalle = argumentos.includes('--detalle');
/** El valor que va detrás de una opción, si la opción está. */
function opcion(nombre: string): string | undefined {
  const donde = argumentos.indexOf(nombre);
  return donde === -1 ? undefined : argumentos[donde + 1];
}
/** Las opciones que llevan un valor detrás, para no confundir ese valor con la carpeta. */
const CON_VALOR = new Set(['--etiquetas', '--micro', '--motor', '--json']);
const carpeta = argumentos.find(
  (a, i) => !a.startsWith('--') && !CON_VALOR.has(argumentos[i - 1]!),
);
const ciego = argumentos.includes('--ciego');
const soloMicro = opcion('--micro');
const rutaDelJson = opcion('--json');

if (carpeta === undefined || !existsSync(carpeta) || !statSync(carpeta).isDirectory()) {
  console.error(
    'Uso: pnpm medir:tomas <carpeta> [--etiquetas <csv>] [--detalle] [--ciego] [--micro <micro>] [--motor <modulo>] [--plantillas] [--json <fichero>]',
  );
  console.error('El protocolo, en docs/MEDIR.md.');
  process.exit(1);
}

const WAV = new Set(['.wav', '.wave']);
/** Lo que graba un móvil o un navegador, y que solo se puede leer con ffmpeg. */
const COMPRIMIDO = new Set([
  '.m4a',
  '.mp4',
  '.aac',
  '.webm',
  '.ogg',
  '.opus',
  '.mp3',
  '.flac',
  '.3gp',
  '.caf',
  '.amr',
]);

function extension(fichero: string): string {
  const punto = fichero.lastIndexOf('.');
  return punto === -1 ? '' : fichero.slice(punto).toLowerCase();
}

/** Todas las grabaciones de la carpeta, también en subcarpetas: una por guitarra, si se quiere. */
function grabaciones(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entrada) => {
      const ruta = join(dir, entrada.name);
      if (entrada.isDirectory()) {
        return grabaciones(ruta);
      }
      const ext = extension(entrada.name);
      return WAV.has(ext) || COMPRIMIDO.has(ext) ? [ruta] : [];
    })
    .sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Si hay un `ffmpeg` que se pueda ejecutar.
 *
 * En WSL puede aparecer el de Windows por el `PATH`; si arranca, convierte igual.
 */
function hayFfmpeg(): boolean {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Una grabación comprimida, convertida a WAV mono en coma flotante por una tubería.
 *
 * Lo que `ffmpeg` dice por su salida de errores se recoge y no se pinta: con un
 * webm de navegador avisa de cabeceras de Opus que luego decodifica bien, y ese
 * ruido tapaba la tabla. Si falla de verdad, el mensaje viaja en la excepción.
 */
function convertir(ruta: string): SenalLeida {
  let wav: Buffer;
  try {
    wav = execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-i',
        ruta,
        '-ac',
        '1',
        '-ar',
        '48000',
        '-c:a',
        'pcm_f32le',
        '-f',
        'wav',
        'pipe:1',
      ],
      { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch (fallo) {
    const dijo = String((fallo as { stderr?: unknown }).stderr ?? '')
      .trim()
      .split('\n')
      .at(-1);
    throw new Error(`ffmpeg no ha podido leerlo (${dijo})`);
  }
  return leerWav(new Uint8Array(wav.buffer, wav.byteOffset, wav.byteLength));
}

// --- Las etiquetas ------------------------------------------------------------------

const rutaDeEtiquetas = opcion('--etiquetas') ?? join(carpeta, 'etiquetas.csv');
let etiquetas = new Map<string, TomaEtiquetada>();
if (existsSync(rutaDeEtiquetas)) {
  try {
    etiquetas = leerEtiquetas(readFileSync(rutaDeEtiquetas, 'utf8'));
  } catch (fallo) {
    console.error((fallo as Error).message);
    process.exit(1);
  }
}

// --- El motor ----------------------------------------------------------------------

const sinModelo = argumentos.includes('--plantillas');

/** Los pesos que sirve la aplicación, o nulo con `--plantillas` o si no están. */
function pesosDeSerie(): ArrayBuffer | null {
  const ruta = join(import.meta.dirname, '..', 'public', 'modelo-de-acordes.bin');
  if (sinModelo || !existsSync(ruta)) {
    return null;
  }
  const bytes = readFileSync(ruta);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
const pesos = pesosDeSerie();

/**
 * El de serie, con la forma del contrato: el mismo `acordesDeUnaGrabacion` que
 * llama la aplicación, con la tonalidad cuando se sabe, como hace `SalidasPanel`.
 */
const motorDeSerie: MotorDeAcordes = async (samples, sampleRate, pistas) =>
  acordesDeUnaGrabacion(
    samples,
    {
      sampleRate,
      ...(pistas?.tonalidad === undefined ? {} : { key: pistas.tonalidad }),
    },
    pesos,
  );

async function cargarMotor(ruta: string | undefined): Promise<MotorDeAcordes> {
  if (ruta === undefined) {
    return motorDeSerie;
  }
  const modulo = (await import(pathToFileURL(resolve(ruta)).href)) as {
    default?: unknown;
    motor?: unknown;
  };
  const motor = modulo.motor ?? modulo.default;
  if (typeof motor !== 'function') {
    console.error(`${ruta} no exporta un motor (por defecto o como «motor»).`);
    process.exit(1);
  }
  return motor as MotorDeAcordes;
}

const motor = await cargarMotor(opcion('--motor'));

// --- Cada toma ---------------------------------------------------------------------

const ficheros = grabaciones(carpeta);
if (ficheros.length === 0) {
  console.error(`No hay grabaciones en ${carpeta} (WAV, o m4a/webm/ogg/mp3 con ffmpeg).`);
  process.exit(1);
}

const conFfmpeg = ficheros.some((f) => COMPRIMIDO.has(extension(f))) && hayFfmpeg();
const medidas: TomaMedida[] = [];
const delBanco: TomaDelBanco[] = [];
const sinMedir: string[] = [];
let apartadas = 0;

for (const ruta of ficheros) {
  let toma: TomaEtiquetada;
  try {
    const etiqueta = etiquetas.get(nombreSinExtension(ruta));
    toma = etiqueta === undefined ? etiquetaDelNombre(ruta) : { ...etiqueta, fichero: ruta };
  } catch (fallo) {
    sinMedir.push(`${ruta}: ${(fallo as Error).message}`);
    continue;
  }
  // Lo ciego ni se lee si no se pide, y al pedirlo no se lee lo demás.
  if (
    (toma.conjunto === 'ciego') !== ciego ||
    (soloMicro !== undefined && toma.micro !== soloMicro)
  ) {
    apartadas += 1;
    continue;
  }

  let senal: SenalLeida;
  try {
    if (COMPRIMIDO.has(extension(ruta))) {
      if (!conFfmpeg) {
        sinMedir.push(`${ruta}: hace falta ffmpeg para leerlo (sudo apt install ffmpeg)`);
        continue;
      }
      senal = convertir(ruta);
    } else {
      senal = leerWav(new Uint8Array(readFileSync(ruta)));
    }
  } catch (fallo) {
    sinMedir.push(`${ruta}: ${(fallo as Error).message}`);
    continue;
  }

  // Con bemoles si lo tocado se escribió con bemoles: es solo cómo se pinta.
  const accidental = toma.acordes.some((a) => /^[A-G]b/.test(a.symbol)) ? 'flat' : 'sharp';
  const empieza = performance.now();
  const oidos = await motor(senal.samples, senal.sampleRate, {
    ruta,
    ...(toma.tonalidad === undefined ? {} : { tonalidad: toma.tonalidad }),
  });
  const msDeAnalisis = performance.now() - empieza;
  const duracion = senal.samples.length / senal.sampleRate;
  const medida = medirToma(toma.acordes, oidos, accidental);
  // Un punteo no toca acordes: va solo al banco, que lo cuenta como inventado.
  if (toma.forma !== 'punteo') {
    medidas.push({ toma, medida });
  }
  const tocadosConTiempo = tramosTocados(toma);
  delBanco.push({
    toma,
    duracion,
    msDeAnalisis,
    exacto: medida,
    triada: medirToma(toma.acordes, oidos, accidental, 'triada'),
    porTiempo:
      tocadosConTiempo === null
        ? null
        : medirPorTiempo(tocadosConTiempo, tramosEscritos(oidos, duracion), duracion),
  });

  if (!detalle && delBanco.length % 25 === 0) {
    process.stderr.write(`  ${delBanco.length} tomas…\n`);
  }
  if (detalle) {
    const tocado = toma.acordes.map((a) => a.symbol).join(' ');
    const escrito =
      oidos.length === 0
        ? '(nada)'
        : medida.parejas
            .filter((p) => p.escrito !== null)
            .map((p) => `${p.escrito}${p.dudoso ? '?' : ''}${p.bien ? '' : '✗'}`)
            .join(' ');
    console.log(`${nombreSinExtension(ruta)}\n  tocado:  ${tocado}\n  escrito: ${escrito}`);
  }
}

// --- El informe --------------------------------------------------------------------

if (detalle && medidas.length > 0) {
  console.log('');
}
console.log(
  `${delBanco.length} tomas medidas (${delBanco.length - medidas.length} punteos) de ${ficheros.length}${apartadas > 0 ? ` (${apartadas} apartadas: ${ciego ? 'las de ajuste' : 'el conjunto ciego'}${soloMicro === undefined ? '' : ` y las de otro micro`})` : ''}. «?» es lo que la aplicación marcaría como dudoso; ✗, lo escrito mal.\n`,
);

if (delBanco.length > 0) {
  const porMicro = resumenPor(delBanco, (t) => t.micro);
  console.log('El banco. Exacto y tríada, por orden; tiempo, por segundos (WCSR).\n');
  console.log(tablaDelBanco('micro', porMicro));
  console.log('');
  console.log(
    tablaDelBanco(
      'guitarra',
      resumenPor(delBanco, (t) => t.guitarra),
    ),
  );
  console.log('');
  console.log(
    tablaDelBanco(
      'forma',
      resumenPor(delBanco, (t) => t.forma ?? 'sin decir'),
    ),
  );
  console.log('');
  const total = resumenPor(delBanco, () => 'todas');
  console.log(tablaDelBanco('todo', total));
  console.log('');
  if (rutaDelJson !== undefined) {
    writeFileSync(
      rutaDelJson,
      `${JSON.stringify(
        {
          fecha: new Date().toISOString(),
          carpeta,
          motor:
            opcion('--motor') ??
            (pesos === null ? 'plantillas (de serie, sin modelo)' : 'modelo de acordes (de serie)'),
          conjunto: ciego ? 'ciego' : 'ajuste',
          micro: soloMicro ?? 'todos',
          todo: total[0],
          porMicro,
          porForma: resumenPor(delBanco, (t) => t.forma ?? 'sin decir'),
          porGuitarra: resumenPor(delBanco, (t) => t.guitarra),
          porMicroYForma: resumenPor(delBanco, (t) => `${t.micro} ${t.forma ?? 'sin decir'}`),
        },
        null,
        2,
      )}\n`,
    );
    console.log(`Guardado en ${rutaDelJson}.\n`);
  }
}

if (medidas.length > 0) {
  const porAcorde = recuentoPorAcorde(medidas);
  console.log(tablaDeRecuentos('acorde', porAcorde));
  console.log('');
  console.log(
    tablaDeRecuentos(
      'guitarra',
      recuentoPor(medidas, (t) => t.guitarra),
    ),
  );
  console.log('');
  console.log(
    tablaDeRecuentos(
      'micro',
      recuentoPor(medidas, (t) => t.micro),
    ),
  );
  if (medidas.some((m) => m.toma.forma !== null)) {
    console.log('');
    console.log(
      tablaDeRecuentos(
        'forma',
        recuentoPor(medidas, (t) => t.forma ?? 'sin decir'),
      ),
    );
  }
  console.log('');
  console.log(
    tablaDeRecuentos(
      'todo',
      recuentoPor(medidas, () => 'todas'),
    ),
  );

  console.log(
    `\nEl umbral: cada acorde abierto con acierto ≥ ${Math.round(UMBRAL_DE_ACIERTO * 100)} % y, de lo que falla, ≥ ${Math.round(UMBRAL_DE_FALLOS_MARCADOS * 100)} % con «?».`,
  );
  for (const v of veredicto(porAcorde)) {
    console.log(`  ${v.acorde.padEnd(3)} ${v.estado.padEnd(9)} ${v.porque}`);
  }
}

if (sinMedir.length > 0) {
  console.log(`\nSin medir (${sinMedir.length}):`);
  for (const linea of sinMedir) {
    console.log(`  ${linea}`);
  }
}
