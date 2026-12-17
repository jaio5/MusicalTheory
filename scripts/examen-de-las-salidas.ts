/**
 * El examen de las salidas: **lo que sirve la ruta**, con el corpus de
 * `core/music/salidas/corpus/corpus-de-salidas.ts`.
 *
 * **Las ideas las elige el dominio, y la IA solo entiende lo que escribes**
 * (adr/0155). Este examen medía si lo que elegía el modelo de entre el menú era lo
 * que propondría un arreglista; medido contra la API con inspiración, el dominio
 * solo daba alguna idea que cumplía en 14 peticiones de 16 y el modelo en 11
 * (`docs/MEDIR.md`, §4), y la elección se quitó. Ahora mide **las tres ideas que
 * sirve la ruta** por el mismo camino que ella (`SALIDAS`, en
 * `app/api/salidas/salidas.ts`):
 *
 * - **nota**: si las ideas cumplen el `debe` y el `noDebe` del corpus, examinadas
 *   como las ve quien compone —lo servido para las dos cosas—, al lado de la nota
 *   del menú solo, las tres primeras de seis para el `debe` y las seis para el
 *   `noDebe`, que es la cifra de siempre;
 * - **en pantalla verdad**: el porqué que llega a la pantalla, pasado por
 *   `loQueNoEsta`;
 * - **directrices**: ocho peticiones del corpus con lo que pide quien toca —«más
 *   triste», «que suene a jazz», «cierra fuerte»…— y una comprobación de lo que eso
 *   quiere decir en grados: si alguna de las ideas lo cumple, y si había alguna en
 *   las seis primeras del juez, que es el techo;
 * - **inspiración**: lo que se escribe en «Ideas» —«a lo flamenco», «como Chet
 *   Baker»— leído como lo lee la ruta: el diccionario y, si no casa, la traducción
 *   del modelo (`SALIDAS.preparar`). Se cuenta **cuántas ideas cumplen la
 *   etiqueta** con su predicado `cumple`, y en cuántas peticiones alguna.
 *
 * Lo único que no pasa son las puertas: frecuencia, cuenta y cupo, que no cambian lo
 * que se contesta.
 *
 *     pnpm examen:salidas [--api] [--detalle] [--solo <caso|familia|continuar|retocar|directrices|inspiracion>] [--tonos <mayor>:<menor>] [--json <fichero>]
 *
 * `--solo` admite varios separados por comas: `--solo pop-eje,andaluza`. `--tonos
 * D:B` pregunta en Re mayor y Si menor en vez de Do y La.
 *
 * **Sin modelo, o con uno de pago y sin `--api`, no llama a nadie**: lee las
 * directrices solo con el diccionario y no cuesta nada. Con el modelo de casa
 * (`OLLAMA_URL`), o con la clave y `--api`, la traducción va contra él; antes dice
 * el techo de lo que puede costar (`contra-la-api.ts`, `docs/MEDIR.md`). **No está
 * entre los seis comandos**: el dominio lo miden ya los corpus en `pnpm test`.
 */
import { writeFileSync } from 'node:fs';

import { costeDeUso, requestCostMicros, type UsoDelModelo } from '@core/billing';
import {
  cumpleLoPedido,
  INSPIRACIONES,
  salidasPosibles,
  type InspiracionId,
  type NoteName,
  type SalidaPosible,
} from '@core/music';
import {
  CORPUS,
  enGrados,
  examinarCaso,
  grupoDe,
  PRIMERAS,
  type CasoDelCorpus,
  type NotaDeUnCaso,
} from '@core/music/salidas/corpus/corpus-de-salidas';
import { loQueNoEsta, parseSalidasRequest, type SalidaPropuesta } from '@features/salidas/contract';
import type { SalidasRequest } from '@features/salidas/peticion';
import { contextoDe, MAX_OPCIONES_DEL_MENU } from '@features/salidas/menu';
import { configuredModel, modelProvider } from '@server/ai-model';

import { SALIDAS } from '@/app/api/salidas/salidas';

type Kind = 'continuar' | 'retocar';

/** Lo que salió de un caso, para el recuento. */
interface Resultado {
  readonly caso: CasoDelCorpus;
  readonly kind: Kind;
  /** Por cada idea servida: lo falso de su porqué en pantalla, o nulo. */
  readonly enPantalla: readonly (string | null)[];
  /** Lo servido, examinado para el `debe` y el `noDebe`. */
  readonly servido: NotaDeUnCaso;
  /** Las tres primeras de seis para el `debe` y las seis para el `noDebe`: la cifra de siempre. */
  readonly menu: NotaDeUnCaso;
  /** Lo que pidió, si la petición llevaba directrices. */
  readonly directriz: Directriz | null;
  /** Si alguna de las ideas servidas lo cumple, y si había alguna en las seis. */
  readonly sigue: boolean;
  readonly hayEnElMenu: boolean;
}

/**
 * Una petición con directrices: lo que se escribe y lo que quiere decir en grados.
 *
 * La comprobación es lo que el dominio sabe contar —un color, un final, una
 * especie—, no el oído: dice si lo elegido va hacia ahí, no si suena bien.
 */
interface Directriz {
  readonly caso: string;
  readonly kind: Kind;
  readonly texto: string;
  readonly cumple: (salida: SalidaPosible, peticion: SalidasRequest) => boolean;
}

const pasosDe = (salida: SalidaPosible) => salida.secciones.flatMap((seccion) => seccion.steps);
const pulsos = (pasos: readonly { readonly beats: number }[]) =>
  pasos.reduce((total, paso) => total + paso.beats, 0);
const tonicaDe = (peticion: SalidasRequest) => (peticion.key.mode === 'major' ? 'I' : 'i');

const DIRECTRICES: readonly Directriz[] = [
  {
    caso: 'pop-eje',
    kind: 'continuar',
    texto: 'más triste',
    cumple: (s) => s.colores.includes('oscurece'),
  },
  {
    caso: 'tres-acordes',
    kind: 'retocar',
    texto: 'que suene a jazz',
    // Una séptima, una dominante secundaria o un sustituto tritonal.
    cumple: (s) =>
      pasosDe(s).some(
        (paso) =>
          (paso.especie !== undefined && paso.especie !== null && paso.especie.endsWith('7')) ||
          paso.degree.includes('/') ||
          paso.move === 'tritono',
      ),
  },
  {
    caso: 'periodo-abierto',
    kind: 'continuar',
    texto: 'cierra fuerte',
    // Una cadencia perfecta: V y la tónica al final.
    cumple: (s, p) => {
      const pasos = pasosDe(s);
      return pasos.at(-1)!.degree === tonicaDe(p) && pasos.at(-2)?.degree === 'V';
    },
  },
  {
    caso: 'dos-acordes',
    kind: 'continuar',
    texto: 'algo más largo',
    // Que lo que añade sea al menos el doble de lo tuyo.
    cumple: (s, p) => pulsos(pasosDe(s)) >= 3 * pulsos(p.progression),
  },
  {
    caso: 'rock-mixo',
    kind: 'retocar',
    texto: 'sin acordes raros',
    // Nada prestado ni secundario.
    cumple: (s) =>
      !s.colores.includes('prestado') && !pasosDe(s).some((p) => p.degree.includes('/')),
  },
  {
    caso: 'eolico-pop',
    kind: 'retocar',
    texto: 'más alegre',
    cumple: (s) => s.colores.includes('aclara'),
  },
  {
    caso: 'canon',
    kind: 'retocar',
    texto: 'que quede abierto, que pida seguir',
    cumple: (s, p) => pasosDe(s).at(-1)!.degree !== tonicaDe(p),
  },
  {
    caso: 'folk-semicadencia',
    kind: 'retocar',
    texto: 'más lento, que respire',
    cumple: (s) => s.colores.includes('mas-lento'),
  },
];

/**
 * Una petición con inspiración: lo que se escribe en «Ideas», sobre un caso del
 * corpus. Los textos son de aquí, no de `docs/corpus-ideas/` —ese mide la
 * traducción y su conjunto ciego no se reutiliza—; casi todos los lee el
 * diccionario, y dos de artistas pasan por el modelo si se le pregunta.
 */
interface ConInspiracion {
  readonly caso: string;
  readonly kind: Kind;
  readonly texto: string;
}

const INSPIRACIONES_DEL_EXAMEN: readonly ConInspiracion[] = [
  { caso: 'pop-eje', kind: 'continuar', texto: 'más triste' },
  { caso: 'pop-eje', kind: 'continuar', texto: 'épico, de película' },
  { caso: 'pop-eje', kind: 'continuar', texto: 'a lo flamenco' },
  { caso: 'canon', kind: 'retocar', texto: 'que suene a jazz' },
  { caso: 'canon', kind: 'retocar', texto: 'rollo bossa nova' },
  { caso: 'tres-acordes', kind: 'retocar', texto: 'un blues' },
  { caso: 'tres-acordes', kind: 'continuar', texto: 'como Chet Baker' },
  { caso: 'rock-mixo', kind: 'retocar', texto: 'más country' },
  { caso: 'periodo-abierto', kind: 'continuar', texto: 'que suba al final' },
  { caso: 'folk-semicadencia', kind: 'retocar', texto: 'como un bolero' },
  { caso: 'dos-acordes', kind: 'continuar', texto: 'algo funk' },
  { caso: 'eolico-pop', kind: 'retocar', texto: 'más alegre' },
  { caso: 'eolico-pop', kind: 'retocar', texto: 'flamenco' },
  { caso: 'descenso-menor', kind: 'continuar', texto: 'heavy metal' },
  { caso: 'andaluza', kind: 'continuar', texto: 'tipo Bon Jovi' },
  { caso: 'menor-vamp', kind: 'continuar', texto: 'más sencillo' },
];

const argumentos = process.argv.slice(2);
const detalle = argumentos.includes('--detalle');
/** El valor que va detrás de una opción, si la opción está. */
function opcion(nombre: string): string | undefined {
  const donde = argumentos.indexOf(nombre);
  return donde === -1 ? undefined : argumentos[donde + 1];
}
const solo = opcion('--solo')?.split(',');
const [MAYOR, MENOR] = (opcion('--tonos') ?? 'C:A').split(':') as [NoteName, NoteName];
const json = opcion('--json');

const proveedor = modelProvider();
const modelo = configuredModel();
/** Si se le pregunta al modelo por lo que no lee el diccionario. */
const pregunta = proveedor === 'local' || (proveedor !== 'ninguno' && argumentos.includes('--api'));

/** Lo gastado de verdad, con el `usage` de cada llamada: el techo de la puerta es otra cosa. */
let gastoMicros = 0;
let llamadas = 0;
function alUsar(uso: UsoDelModelo | null): void {
  llamadas += 1;
  if (uso !== null) gastoMicros += costeDeUso(uso, modelo);
}

/**
 * El cuerpo que mandaría la pantalla de componer para este caso: la tonalidad en
 * Do o en La —o las de `--tonos`—, los grados con su especie, el papel, el estilo y el compás.
 */
function cuerpoDe(caso: CasoDelCorpus, kind: Kind, directrices?: string): unknown {
  const { estilo, papel, pulsosPorCompas, especies } = caso.contexto;
  return {
    key: { tonic: caso.mode === 'major' ? MAYOR : MENOR, mode: caso.mode },
    kind,
    progression: caso.compases.map((paso, i) => ({
      degree: paso.degree,
      beats: paso.beats,
      ...(especies?.[i] ? { especie: especies[i] } : {}),
    })),
    ...(papel === undefined ? {} : { role: papel }),
    ...(estilo === undefined ? {} : { estilo }),
    ...(pulsosPorCompas === undefined ? {} : { pulsosPorCompas }),
    ...(directrices === undefined ? {} : { directrices }),
  };
}

/** Una salida y una versión validada son la misma si suenan igual compás a compás. */
function mismaCancion(salida: SalidaPosible, version: SalidaPropuesta): boolean {
  const pasos = salida.secciones.flatMap((seccion) => seccion.steps);
  return (
    pasos.length === version.steps.length &&
    pasos.every(
      (paso, i) =>
        paso.degree === version.steps[i]!.degree && paso.beats === version.steps[i]!.beats,
    )
  );
}

/** Las seis primeras del juez para esta petición: de donde se escogen las tres. */
function lasSeis(peticion: SalidasRequest): readonly SalidaPosible[] {
  return salidasPosibles(
    peticion.key.mode,
    peticion.kind,
    peticion.progression,
    contextoDe(peticion),
  ).slice(0, MAX_OPCIONES_DEL_MENU);
}

/** La petición como la lee la ruta: el contrato y, si hace falta y se puede, el modelo. */
async function comoLaLeeLaRuta(cuerpo: unknown, que: string): Promise<SalidasRequest> {
  const leida = parseSalidasRequest(cuerpo);
  /* El corpus está escrito aquí: un caso que no se lea es un fallo del corpus. */
  if (leida === null) throw new Error(`No se lee la petición de ${que}`);
  return pregunta && SALIDAS.necesitaElModelo(leida) ? SALIDAS.preparar(leida, { alUsar }) : leida;
}

/** Las salidas del menú que se sirvieron, por cómo suenan. */
function lasServidas(
  seis: readonly SalidaPosible[],
  versiones: readonly SalidaPropuesta[],
): SalidaPosible[] {
  return versiones
    .map((version) => seis.find((s) => mismaCancion(s, version)))
    .filter((s): s is SalidaPosible => s !== undefined);
}

async function examinarUno(
  caso: CasoDelCorpus,
  kind: Kind,
  directriz: Directriz | null,
): Promise<Resultado | null> {
  const peticion = await comoLaLeeLaRuta(
    cuerpoDe(caso, kind, directriz?.texto),
    `${caso.id} (${kind})`,
  );
  const seis = lasSeis(peticion);
  const delMenu = examinarCaso(caso, kind, seis.slice(0, PRIMERAS), seis);
  if (delMenu === null) return null;

  const { salidas: servidasPorLaRuta } = SALIDAS.contestar(peticion, null);
  const servidas = lasServidas(seis, servidasPorLaRuta);
  return {
    caso,
    kind,
    enPantalla: servidasPorLaRuta.map((version) => loQueNoEsta(version.why, version, peticion)),
    servido: examinarCaso(caso, kind, servidas, servidas)!,
    menu: delMenu,
    directriz,
    sigue: directriz !== null && servidas.some((s) => directriz.cumple(s, peticion)),
    hayEnElMenu: directriz !== null && seis.some((s) => directriz.cumple(s, peticion)),
  };
}

const banco = [
  ...CORPUS.flatMap((caso) =>
    (['continuar', 'retocar'] as const)
      .filter((kind) => caso[kind] !== undefined)
      .map((kind) => ({ caso, kind, directriz: null as Directriz | null })),
  ),
  ...DIRECTRICES.map((directriz) => {
    const caso = CORPUS.find((c) => c.id === directriz.caso);
    /* Las directrices se escriben sobre casos del corpus: si falta uno, es un fallo de aquí. */
    if (caso === undefined) throw new Error(`No hay caso ${directriz.caso} en el corpus`);
    return { caso, kind: directriz.kind, directriz };
  }),
].filter(
  ({ caso, kind, directriz }) =>
    solo === undefined ||
    solo.some(
      (s) =>
        s === caso.id ||
        s === caso.familia ||
        s === kind ||
        (s === 'directrices' && directriz !== null),
    ),
);

const deInspiracion = INSPIRACIONES_DEL_EXAMEN.filter(
  ({ caso }) => solo === undefined || solo.some((s) => s === 'inspiracion' || s === caso),
);

// Solo las peticiones con texto pueden llamar al modelo, y una vez cada una.
const conTexto = banco.filter((b) => b.directriz !== null).length + deInspiracion.length;
const techo = requestCostMicros('salidas', modelo) * conTexto;
console.log(
  `Examen de las salidas, en ${MAYOR} mayor y ${MENOR} menor: ${banco.length + deInspiracion.length} peticiones. ` +
    (pregunta
      ? `Lo que no lee el diccionario lo lee ${modelo} (${proveedor}): como mucho ${(techo / 1_000_000).toFixed(4)} $.\n`
      : `Las directrices, solo con el diccionario${proveedor === 'ninguno' ? '' : `: con --api las leería ${modelo}, como mucho ${(techo / 1_000_000).toFixed(4)} $`}.\n`),
);

const resultados: Resultado[] = [];
for (const { caso, kind, directriz } of banco) {
  const r = await examinarUno(caso, kind, directriz);
  if (r === null) continue;
  resultados.push(r);

  const marca = r.servido.incumplidas.length === 0 ? 'BIEN ' : 'MAL  ';
  console.log(
    `${marca} ${caso.id}:${kind}${directriz === null ? '' : ` «${directriz.texto}» ${r.sigue ? 'la sigue' : 'NO la sigue'} (hay ${r.hayEnElMenu ? 'sí' : 'no'})`} [${grupoDe(r.servido)}] · ${r.servido.cumplidas}/${r.servido.total} (menú ${r.menu.cumplidas}/${r.menu.total})`,
  );
  if (detalle || r.servido.incumplidas.length > 0) {
    r.servido.elegidas.forEach((salida) => console.log(`      ${enGrados(caso, kind, salida)}`));
    for (const { donde, dice } of r.servido.incumplidas) console.log(`      ${donde}: ${dice}`);
  }
  for (const falso of r.enPantalla) {
    if (falso !== null) console.log(`      porqué FALSO en pantalla: ${falso}`);
  }
}

/*
  La nota de lo servido va al lado de la del menú: son las mismas tres salvo que la
  variedad o lo pedido cambien alguna. «En pantalla verdad» es lo que lee quien
  compone.
*/
function cifras(grupo: readonly Resultado[]): string {
  const n = grupo.length;
  const suma = (f: (r: Resultado) => number) => grupo.reduce((t, r) => t + f(r), 0);
  const por100 = (a: number, b: number) => (b === 0 ? '—' : `${Math.round((a / b) * 100)} %`);
  const cumplidas = suma((r) => r.servido.cumplidas);
  const total = suma((r) => r.servido.total);
  const delMenu = suma((r) => r.menu.cumplidas);
  const totalMenu = suma((r) => r.menu.total);
  const enPantalla = grupo.flatMap((r) => r.enPantalla);
  return [
    `nota ${cumplidas}/${total} (${por100(cumplidas, total)})`,
    `enteros ${grupo.filter((r) => r.servido.incumplidas.length === 0).length}/${n}`,
    `menú solo ${delMenu}/${totalMenu} (${por100(delMenu, totalMenu)})`,
    `en pantalla verdad ${enPantalla.filter((f) => f === null).length}/${enPantalla.length}`,
  ].join(' · ');
}

const sinDirectrices = resultados.filter((r) => r.directriz === null);
const conDirectrices = resultados.filter((r) => r.directriz !== null);
if (sinDirectrices.length > 0) {
  console.log(`\nTodas: ${cifras(sinDirectrices)}`);
  for (const grupo of [...new Set(sinDirectrices.map((r) => grupoDe(r.servido)))]) {
    console.log(
      `  ${grupo}: ${cifras(sinDirectrices.filter((r) => grupoDe(r.servido) === grupo))}`,
    );
  }
}
if (conDirectrices.length > 0) {
  const cuenta = (f: (r: Resultado) => boolean) => conDirectrices.filter(f).length;
  console.log(
    `Con directrices: ${cifras(conDirectrices)}\n` +
      `  sigue lo pedido ${cuenta((r) => r.sigue)}/${conDirectrices.length} · ` +
      `había en las seis ${cuenta((r) => r.hayEnElMenu)}`,
  );
}

/** Lo que salió de una petición con inspiración. */
interface DeInspiracion {
  readonly pedido: ConInspiracion;
  readonly leida: InspiracionId | null;
  /** Cuántas ideas servidas cumplen la etiqueta, de cuántas. */
  readonly servidas: readonly [number, number];
  /** Lo mismo con las seis de donde se escogen. */
  readonly seis: readonly [number, number];
}

async function examinarInspiracion(pedido: ConInspiracion): Promise<DeInspiracion> {
  const caso = CORPUS.find((c) => c.id === pedido.caso);
  /* Se escriben sobre casos del corpus: si falta uno, es un fallo de aquí. */
  if (caso === undefined) throw new Error(`No hay caso ${pedido.caso} en el corpus`);
  const peticion = await comoLaLeeLaRuta(
    cuerpoDe(caso, pedido.kind, pedido.texto),
    `${pedido.caso} con «${pedido.texto}»`,
  );
  const leida = peticion.inspiracion ?? null;
  const seis = lasSeis(peticion);
  const servidas = lasServidas(seis, SALIDAS.contestar(peticion, null).salidas);
  const cuantas = (salidas: readonly SalidaPosible[]): readonly [number, number] => [
    leida === null
      ? 0
      : salidas.filter((s) =>
          cumpleLoPedido(peticion.key.mode, peticion.progression, { inspiracion: leida }, s),
        ).length,
    salidas.length,
  ];
  return { pedido, leida, servidas: cuantas(servidas), seis: cuantas(seis) };
}

const deLasInspiraciones: DeInspiracion[] = [];
for (const pedido of deInspiracion) {
  const r = await examinarInspiracion(pedido);
  deLasInspiraciones.push(r);
  const nombre = r.leida === null ? 'sin leer' : INSPIRACIONES[r.leida].nombre.toLowerCase();
  console.log(
    `${r.servidas[0] > 0 ? '     ' : 'NINGUNA'} ${pedido.caso}:${pedido.kind} «${pedido.texto}» → ${nombre} · cumplen ${r.servidas[0]}/${r.servidas[1]} (en las seis ${r.seis[0]}/${r.seis[1]})`,
  );
}
if (deLasInspiraciones.length > 0) {
  const suma = (f: (r: DeInspiracion) => readonly [number, number]) =>
    deLasInspiraciones.reduce(([a, b], r) => [a + f(r)[0], b + f(r)[1]] as const, [
      0, 0,
    ] as readonly [number, number]);
  const alguna = (f: (r: DeInspiracion) => readonly [number, number]) =>
    deLasInspiraciones.filter((r) => f(r)[0] > 0).length;
  const [s, st] = suma((r) => r.servidas);
  const [h, ht] = suma((r) => r.seis);
  const n = deLasInspiraciones.length;
  console.log(
    `\nCon inspiración (${n}): leídas ${deLasInspiraciones.filter((r) => r.leida !== null).length}/${n} · ` +
      `cumplen ${s}/${st}, en las seis ${h}/${ht} · ` +
      `alguna que cumple: servidas ${alguna((r) => r.servidas)}, en las seis ${alguna((r) => r.seis)}`,
  );
}
console.log(
  `\nLlamadas al modelo: ${llamadas} · gastado: ${(gastoMicros / 1_000_000).toFixed(4)} $`,
);

if (json !== undefined) {
  writeFileSync(
    json,
    JSON.stringify(
      {
        resultados: resultados.map((r) => ({
          caso: r.caso.id,
          kind: r.kind,
          directrices: r.directriz?.texto ?? null,
          sigue: r.sigue,
          hayEnElMenu: r.hayEnElMenu,
          grupo: grupoDe(r.servido),
          salidas: r.servido.elegidas.map((s) => enGrados(r.caso, r.kind, s)),
          enPantalla: r.enPantalla,
          cumplidas: r.servido.cumplidas,
          total: r.servido.total,
          incumplidas: r.servido.incumplidas,
          menu: { cumplidas: r.menu.cumplidas, total: r.menu.total },
        })),
        inspiraciones: deLasInspiraciones.map((r) => ({
          caso: r.pedido.caso,
          kind: r.pedido.kind,
          texto: r.pedido.texto,
          leida: r.leida,
          servidas: r.servidas,
          seis: r.seis,
        })),
      },
      null,
      2,
    ),
  );
}
