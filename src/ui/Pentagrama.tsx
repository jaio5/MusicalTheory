import {
  describirPentagrama,
  figuraDe,
  pasoDeLaArmadura,
  pasoEnElPentagrama,
  type Golpe,
  type PentagramaDibujado,
} from '@core/music';

import {
  BOLITA,
  CABEZA_DE_FA,
  CLAVE_DE_FA,
  CLAVE_DE_SOL,
  ESPACIO_CLAVE,
  PUNTOS_DE_FA,
} from './clef';
import * as G from './grabado';

/** Medio espacio: lo que sube una nota de una línea al espacio de encima. */
const PASO = 6;
const ESCALA_CLAVE = (2 * PASO) / ESPACIO_CLAVE;

/*
  Dónde se planta el origen de cada clave. Es el centro de la espiral en la de
  sol y la cabeza en la de fa, y las dos se ensanchan hacia la izquierda: la de
  sol 24 unidades (14,6 px a esta escala) y la de fa 15,4 (9,2 px).
*/
const X_CLAVE = { sol: 19, fa: 14 } as const;
/** La línea de cada clave: la segunda en la de sol y la cuarta en la de fa. */
const LINEA_DE_LA_CLAVE = { sol: 2, fa: 6 } as const;

const MARGEN = 4;
const CLAVE_HASTA = 44;
const PASO_ARMADURA = 9;
/** Lo que ocupa cada nota a lo ancho, con el hueco para su alteración delante. */
const ANCHO_NOTA = 40;
const HUECO_ALTERACION = 20;

/*
  La redonda: una elipse con el hueco inclinado, como en cualquier método de
  lectura. Va sin plica porque aquí no se mide el tiempo, solo dónde está; y la
  plica obligaría a decidir hacia dónde va, que es otra lección.
*/
const CABEZA_RX = PASO * 1.45;
const CABEZA_RY = PASO;
const HUECO_RX = PASO * 0.8;
const HUECO_RY = PASO * 0.5;
const HUECO_GIRO = -35;
const LARGO_ADICIONAL = CABEZA_RX + 4;

/** Un camino de una elipse girada, para restarla de otra con `evenodd`. */
function elipse(cx: number, cy: number, rx: number, ry: number, grados: number): string {
  const rad = (grados * Math.PI) / 180;
  const dx = rx * Math.cos(rad);
  const dy = rx * Math.sin(rad);
  return `M ${cx - dx} ${cy - dy} a ${rx} ${ry} ${grados} 1 0 ${2 * dx} ${2 * dy} a ${rx} ${ry} ${grados} 1 0 ${-2 * dx} ${-2 * dy} Z`;
}

/*
  Los signos se escriben con su carácter, como en la partitura de componer: el
  sostenido y el bemol están en las fuentes de sistema. El doble sostenido de
  Unicode (U+1D12A) no, y saldría un cuadro; se escribe con el aspa, que es como
  se ve impreso.
*/
function signo(alter: number): string {
  if (alter === 2) {
    return '×';
  }
  return (alter > 0 ? '♯' : '♭').repeat(Math.abs(alter));
}

/**
 * Un pentagrama para leer: una clave, si va una armadura, y unas notas.
 *
 * Es el paso que faltaba de la lectura. Las claves se preguntaban con palabras
 * —«¿qué nota va en el tercer espacio?»—, y leer es otra cosa: es ver la nota y
 * contar líneas. Esta pieza la dibuja y nada más: **no sabe qué se pregunta**,
 * recibe lo que hay que pintar (`PentagramaDibujado`, de `@core/music`) y lo
 * pinta. Por eso está en `ui/` y no en `features/learn/`: la usa la pregunta, que
 * la comparten la unidad y el repaso, y puede usarla cualquiera que tenga que
 * enseñar una nota escrita.
 *
 * **Quien no ve el dibujo tiene el sitio, no el nombre.** El `aria-label` dice
 * la clave, la armadura contada y en qué línea o espacio va cada nota, que es lo
 * mismo que se ve; el nombre de la nota es la respuesta, y decirlo sería
 * contestar por quien pregunta.
 *
 * Todo va en `currentColor`, del color del texto: es tinta sobre el papel que
 * haya debajo, y así vale igual en los dos temas.
 */
export function Pentagrama({
  pentagrama,
  className = '',
}: {
  readonly pentagrama: PentagramaDibujado;
  readonly className?: string;
}) {
  const { clave, notas, armadura } = pentagrama;
  const pasos = notas.map((nota) => pasoEnElPentagrama(nota, clave));
  const alteraciones = armadura?.letters ?? [];
  const pasosArmadura = alteraciones.map((letra) =>
    pasoDeLaArmadura(letra, armadura!.accidental, clave),
  );

  // Lo que asoma la clave de sol por arriba y por abajo, y lo que asome una nota.
  const arriba = Math.max(11, ...pasos.map((paso) => paso + 2));
  const abajo = Math.min(-4, ...pasos.map((paso) => paso - 2), ...pasosArmadura);
  const y = (paso: number) => (arriba - paso) * PASO;
  const alto = (arriba - abajo) * PASO;

  const empiezanNotas = CLAVE_HASTA + alteraciones.length * PASO_ARMADURA + HUECO_ALTERACION + 6;
  const ancho = Math.max(120, empiezanNotas + notas.length * ANCHO_NOTA);
  const xNota = (indice: number) => empiezanNotas + indice * ANCHO_NOTA + CABEZA_RX;

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      width={ancho}
      height={alto}
      className={`text-text h-auto max-w-full ${className}`}
      role="img"
      aria-label={describirPentagrama(pentagrama)}
    >
      {[0, 2, 4, 6, 8].map((paso) => (
        <line
          key={paso}
          x1={MARGEN}
          x2={ancho - MARGEN}
          y1={y(paso)}
          y2={y(paso)}
          stroke="currentColor"
          strokeOpacity={0.7}
          strokeWidth={1}
        />
      ))}

      {clave === 'sol' ? (
        <g
          data-clave="sol"
          transform={`translate(${X_CLAVE.sol} ${y(LINEA_DE_LA_CLAVE.sol)}) scale(${ESCALA_CLAVE})`}
          fill="currentColor"
          fillOpacity={0.85}
        >
          <path d={CLAVE_DE_SOL} />
          <circle cx={BOLITA.x} cy={BOLITA.y} r={BOLITA.r} />
        </g>
      ) : (
        <g
          data-clave="fa"
          transform={`translate(${X_CLAVE.fa} ${y(LINEA_DE_LA_CLAVE.fa)}) scale(${ESCALA_CLAVE})`}
          fill="currentColor"
          fillOpacity={0.85}
        >
          <path d={CLAVE_DE_FA} />
          <circle cx={CABEZA_DE_FA.x} cy={CABEZA_DE_FA.y} r={CABEZA_DE_FA.r} />
          {PUNTOS_DE_FA.map((punto) => (
            <circle key={punto.y} cx={punto.x} cy={punto.y} r={punto.r} />
          ))}
        </g>
      )}

      {alteraciones.map((letra, indice) => (
        <text
          key={letra}
          data-armadura={letra}
          x={CLAVE_HASTA + indice * PASO_ARMADURA}
          y={y(pasosArmadura[indice]!) + 5}
          fontSize={16}
          fill="currentColor"
          aria-hidden
        >
          {signo(armadura!.accidental === 'sharp' ? 1 : -1)}
        </text>
      ))}

      {notas.map((nota, indice) => {
        const paso = pasos[indice]!;
        const x = xNota(indice);
        const cy = y(paso);
        // Las adicionales van en las líneas pares que hay entre el pentagrama y
        // la nota, la de la nota incluida si cae en línea.
        const adicionales = [
          ...Array.from({ length: Math.max(0, Math.floor((paso - 8) / 2)) }, (_, i) => 10 + 2 * i),
          ...Array.from({ length: Math.max(0, Math.floor(-paso / 2)) }, (_, i) => -2 - 2 * i),
        ];
        return (
          <g key={indice} data-nota={indice}>
            {adicionales.map((linea) => (
              <line
                key={linea}
                data-adicional={linea}
                x1={x - LARGO_ADICIONAL}
                x2={x + LARGO_ADICIONAL}
                y1={y(linea)}
                y2={y(linea)}
                stroke="currentColor"
                strokeOpacity={0.7}
                strokeWidth={1}
              />
            ))}
            {nota.alter !== 0 && (
              // Delante de la cabeza, a su izquierda, que es donde se lee antes que
              // la nota. Anclada por el final: el doble bemol es el doble de ancho, y
              // crece hacia la izquierda en vez de pisar la nota.
              <text
                x={x - CABEZA_RX - 3}
                y={cy + 5}
                fontSize={16}
                textAnchor="end"
                fill="currentColor"
                aria-hidden
              >
                {signo(nota.alter)}
              </text>
            )}
            <path
              d={`${elipse(x, cy, CABEZA_RX, CABEZA_RY, 0)} ${elipse(x, cy, HUECO_RX, HUECO_RY, HUECO_GIRO)}`}
              fill="currentColor"
              fillRule="evenodd"
            />
          </g>
        );
      })}
    </svg>
  );
}

/*
  ─── El ritmo: figuras sueltas sobre una línea ───

  El dictado rítmico se escribe como en los métodos de Lenguaje Musical: en una
  sola línea, sin clave ni alturas, porque lo que se pregunta es cuánto dura cada
  cosa y no dónde está. Las medidas son las del grabado de la casa (`ui/grabado`),
  así que una negra mide aquí lo mismo que en la partitura de componer.
*/

/** Dónde va la línea: debajo de lo que sube la plica y por encima de las marcas. */
const Y_LINEA = G.PLICA_LARGO + 10;
const ALTO_RITMO = Y_LINEA + 26;
/** Una figura sola no lleva marca debajo: le basta con lo que baja el silencio de negra. */
const ALTO_FIGURA = Y_LINEA + 20;
/** Lo que ocupa una negra a lo ancho; las figuras cortas no bajan de `ANCHO_MINIMO`. */
const ANCHO_NEGRA = 34;
const ANCHO_MINIMO = 22;
const MARGEN_RITMO = 10;
/** Lo que avanza cada golpe dentro de una ficha, dure lo que dure (el puntillo cabe). */
const ANCHO_EN_FICHA = (golpe: Golpe) => (figuraDe(golpe.negras).punto ? 26 : 20);

/** Una celda de ritmo: los golpes que van juntos y cómo se llaman. */
export interface CeldaDeRitmo {
  readonly golpes: readonly Golpe[];
  /** «dos corcheas», «silencio de negra»: lo que dice el lector de pantalla. */
  readonly nombre: string;
  /** Ya corregida: bien o mal, con forma además de color. */
  readonly marca?: 'bien' | 'mal';
}

/** Un tercio de negra es una corchea de tresillo: se escribe como corchea con su tres. */
function esDeTresillo(negras: number): boolean {
  return Math.abs(negras - 1 / 3) < 1e-6;
}

function anchoDe(golpe: Golpe): number {
  return Math.max(ANCHO_MINIMO, golpe.negras * ANCHO_NEGRA);
}

/** Lo que dibuja cada golpe: lo de `figuraDe`, con el tresillo leído como corchea. */
function rasgos(negras: number) {
  if (esDeTresillo(negras)) {
    return { hueca: false, plica: true, corchetes: 1, punto: false };
  }
  const { hueca, plica, corchetes, punto } = figuraDe(negras);
  return { hueca, plica, corchetes, punto };
}

/**
 * Los golpes de una celda, colocados: dónde va cada cabeza y qué golpes se unen
 * con barra. Se barran los que suenan seguidos y duran menos de una negra, que es
 * como se escribe una parte partida (dos corcheas, un tresillo); uno solo lleva
 * su corchete.
 */
function colocarCelda(golpes: readonly Golpe[], desde: number, ancho = anchoDe) {
  let x = desde;
  const colocados = golpes.map((golpe) => {
    const cabeza = x + G.CABEZA_MEDIO_ANCHO + 2;
    x += ancho(golpe);
    return { golpe, x: cabeza };
  });
  const barrados: number[][] = [];
  let tramo: number[] = [];
  colocados.forEach(({ golpe }, indice) => {
    if (golpe.suena && golpe.negras < 1) {
      tramo.push(indice);
      return;
    }
    barrados.push(tramo);
    tramo = [];
  });
  barrados.push(tramo);
  return { colocados, barras: barrados.filter((grupo) => grupo.length > 1), hasta: x };
}

function SilencioDeRitmo({ negras, x }: { readonly negras: number; readonly x: number }) {
  const y = (paso: number) => Y_LINEA - (paso - 4) * G.PASO;
  const { punto } = figuraDe(negras);
  const base = punto ? (negras * 2) / 3 : negras;
  return (
    <g data-silencio={negras} fill="currentColor" stroke="currentColor">
      {base >= 4 && <rect x={x - 6} y={Y_LINEA} width={12} height={G.PASO * 0.9} stroke="none" />}
      {base === 2 && (
        <rect x={x - 6} y={Y_LINEA - G.PASO * 0.9} width={12} height={G.PASO * 0.9} stroke="none" />
      )}
      {base === 1 && (
        <path
          d={`M ${x - 2} ${y(7)} L ${x + 3} ${y(5.5)} L ${x - 2} ${y(4)} L ${x + 3} ${y(2.5)} Q ${x - 5} ${y(2.5)} ${x} ${y(1)}`}
          fill="none"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
      )}
      {base <= 0.5 && (
        <>
          <circle cx={x - 2} cy={y(5)} r={2.2} stroke="none" />
          {base <= 0.25 && <circle cx={x - 4} cy={y(3)} r={2.2} stroke="none" />}
          <path
            d={`M ${x - 2} ${y(5) + 1} Q ${x + 1} ${y(5) + 2} ${x + 3} ${y(5.5)} L ${x - 1} ${y(base <= 0.25 ? 0 : 2)}`}
            fill="none"
            strokeWidth={1.4}
          />
        </>
      )}
      {punto && <circle cx={x + 9} cy={y(5)} r={1.6} stroke="none" />}
    </g>
  );
}

/** Una celda dibujada: cabezas, plicas, corchetes o barras, silencios y su tres. */
function CeldaDibujada({
  golpes,
  desde,
  ancho,
}: {
  readonly golpes: readonly Golpe[];
  readonly desde: number;
  readonly ancho?: (golpe: Golpe) => number;
}) {
  const { colocados, barras } = colocarCelda(golpes, desde, ancho);
  const barrado = new Set(barras.flat());
  const finPlica = Y_LINEA - G.PLICA_LARGO;
  const xPlica = (x: number) => x + G.CABEZA_MEDIO_ANCHO;

  return (
    <>
      {colocados.map(({ golpe, x }, indice) => {
        if (!golpe.suena) {
          return <SilencioDeRitmo key={indice} negras={golpe.negras} x={x} />;
        }
        const { hueca, plica, corchetes, punto } = rasgos(golpe.negras);
        return (
          <g key={indice} data-golpe={golpe.negras}>
            <ellipse
              cx={x}
              cy={Y_LINEA}
              rx={G.CABEZA_RX}
              ry={G.CABEZA_RY}
              transform={`rotate(-${G.INCLINACION} ${x} ${Y_LINEA})`}
              fill={hueca ? 'none' : 'currentColor'}
              stroke="currentColor"
              strokeWidth={hueca ? 1.6 : 1}
            />
            {punto && (
              <circle
                cx={x + G.CABEZA_MEDIO_ANCHO + 5}
                cy={Y_LINEA - 3}
                r={1.6}
                fill="currentColor"
              />
            )}
            {plica && (
              <line
                x1={xPlica(x)}
                x2={xPlica(x)}
                y1={Y_LINEA}
                y2={finPlica}
                stroke="currentColor"
                strokeWidth={1.3}
              />
            )}
            {!barrado.has(indice) &&
              Array.from({ length: corchetes }, (_, cual) => (
                <path
                  key={cual}
                  data-corchete
                  d={`M ${xPlica(x)} ${finPlica + cual * G.SEPARACION_CORCHETES} q 9 5 8 14`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                />
              ))}
          </g>
        );
      })}
      {barras.map((grupo) => {
        const primero = colocados[grupo[0]!]!;
        const ultimo = colocados[grupo.at(-1)!]!;
        const tresillo = grupo.every((indice) => esDeTresillo(colocados[indice]!.golpe.negras));
        // La segunda barra une las semicorcheas vecinas; una sola entre corcheas
        // lleva un trozo hacia la de al lado, como en cualquier partitura.
        const semi = (posicion: number) =>
          grupo[posicion] !== undefined &&
          rasgos(colocados[grupo[posicion]!]!.golpe.negras).corchetes >= 2;
        const segundas = grupo.flatMap((indice, posicion) => {
          if (!semi(posicion) || semi(posicion - 1)) {
            return [];
          }
          const desdeX = xPlica(colocados[indice]!.x);
          if (semi(posicion + 1)) {
            return [[desdeX, xPlica(colocados[grupo[posicion + 1]!]!.x)] as const];
          }
          return [[desdeX, desdeX + (posicion + 1 < grupo.length ? 8 : -8)] as const];
        });
        return (
          <g key={grupo[0]} data-barra={grupo.length}>
            <rect
              x={xPlica(primero.x) - 0.65}
              y={finPlica}
              width={xPlica(ultimo.x) - xPlica(primero.x) + 1.3}
              height={4}
              fill="currentColor"
            />
            {segundas.map(([a, b]) => (
              <rect
                key={`${a}-${b}`}
                x={Math.min(a, b) - 0.65}
                y={finPlica + G.SEPARACION_CORCHETES}
                width={Math.abs(b - a) + 1.3}
                height={4}
                fill="currentColor"
              />
            ))}
            {tresillo && (
              <text
                x={(xPlica(primero.x) + xPlica(ultimo.x)) / 2}
                y={finPlica - 4}
                fontSize={12}
                textAnchor="middle"
                fill="currentColor"
                className="font-display"
                aria-hidden
              >
                3
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

function duracionDe(golpes: readonly Golpe[]): number {
  return golpes.reduce((suma, golpe) => suma + golpe.negras, 0);
}

/**
 * Dónde va cada celda de un ritmo y dónde caen las barras de compás: una cuenta
 * hecha fuera del pintado, que acumula de izquierda a derecha.
 */
function colocarRitmo(
  celdas: readonly CeldaDeRitmo[],
  pulsos: number | undefined,
  compases: number,
) {
  let x = MARGEN_RITMO;
  let negras = 0;
  const barrasDeCompas: number[] = [];
  const dibujadas: { celda: CeldaDeRitmo; desde: number; hasta: number; indice: number }[] = [];
  celdas.forEach((celda, indice) => {
    const desde = x;
    x = colocarCelda(celda.golpes, desde).hasta;
    negras += duracionDe(celda.golpes);
    if (
      pulsos !== undefined &&
      negras < pulsos * compases &&
      Math.abs(negras / pulsos - Math.round(negras / pulsos)) < 1e-6
    ) {
      barrasDeCompas.push(x - 4);
    }
    dibujadas.push({ celda, desde, hasta: x, indice });
  });
  return { dibujadas, barrasDeCompas, x, negras };
}

/**
 * Un ritmo escrito en una línea: lo que se ha construido en un dictado, o el de
 * una opción.
 *
 * Con `pulsos`, pinta la barra de compás cada tantas negras, y lo que falta hasta
 * llenar los `compases` va como un hueco punteado: se ve cuánto queda por
 * escribir sin contarlo. Las celdas ya corregidas llevan debajo su marca con
 * forma —círculo bien, rombo mal— y su color, nunca solo el color.
 *
 * Como el pentagrama de arriba, **no sabe qué se pregunta**: recibe las celdas
 * con su nombre y las dibuja. El nombre es lo que lee el lector de pantalla, que
 * aquí sí puede decirse: lo escrito es lo que tú has puesto, no la respuesta.
 */
export function PentagramaDeRitmo({
  celdas,
  pulsos,
  compases = 1,
  etiqueta,
  className = '',
}: {
  readonly celdas: readonly CeldaDeRitmo[];
  /** Negras por compás. Sin él no hay barras ni hueco: es un ritmo suelto. */
  readonly pulsos?: number;
  readonly compases?: number;
  /** El nombre accesible; por defecto, los nombres de las celdas. */
  readonly etiqueta?: string;
  readonly className?: string;
}) {
  const { dibujadas, barrasDeCompas, x, negras } = colocarRitmo(celdas, pulsos, compases);

  const capacidad = pulsos === undefined ? negras : pulsos * compases;
  const queda = Math.max(0, capacidad - negras);
  const anchoHueco = queda * ANCHO_NEGRA;
  const ancho = Math.max(60, x + anchoHueco + MARGEN_RITMO + (pulsos === undefined ? 0 : 6));
  const nombre =
    etiqueta ??
    (celdas.length === 0
      ? 'Ritmo sin escribir'
      : `Ritmo: ${celdas.map((celda) => celda.nombre).join(', ')}`);

  return (
    <svg
      viewBox={`0 0 ${ancho} ${ALTO_RITMO}`}
      width={ancho}
      height={ALTO_RITMO}
      className={`text-text h-auto max-w-full ${className}`}
      role="img"
      aria-label={queda > 0 && pulsos !== undefined ? `${nombre}. Faltan ${queda} negras.` : nombre}
    >
      <line
        x1={2}
        x2={ancho - 2}
        y1={Y_LINEA}
        y2={Y_LINEA}
        stroke="currentColor"
        strokeOpacity={0.7}
        strokeWidth={1}
      />
      {dibujadas.map(({ celda, desde, hasta, indice }) => (
        <g
          key={indice}
          data-celda={indice}
          className={
            celda.marca === 'bien'
              ? 'text-tube-bright'
              : celda.marca === 'mal'
                ? 'text-oxblood-bright'
                : undefined
          }
        >
          <CeldaDibujada golpes={celda.golpes} desde={desde} />
          {celda.marca === 'bien' && (
            <circle
              data-marca="bien"
              cx={(desde + hasta) / 2}
              cy={ALTO_RITMO - 7}
              r={4}
              fill="currentColor"
            />
          )}
          {celda.marca === 'mal' && (
            <rect
              data-marca="mal"
              x={(desde + hasta) / 2 - 3.5}
              y={ALTO_RITMO - 10.5}
              width={7}
              height={7}
              transform={`rotate(45 ${(desde + hasta) / 2} ${ALTO_RITMO - 7})`}
              fill="currentColor"
            />
          )}
        </g>
      ))}
      {barrasDeCompas.map((xBarra) => (
        <line
          key={xBarra}
          data-barra-de-compas
          x1={xBarra}
          x2={xBarra}
          y1={Y_LINEA - 2 * G.PASO * 2}
          y2={Y_LINEA + 2 * G.PASO * 2}
          stroke="currentColor"
          strokeWidth={1}
        />
      ))}
      {queda > 0 && (
        <rect
          data-hueco={queda}
          x={x + 2}
          y={Y_LINEA - 2 * G.PASO * 2}
          width={anchoHueco - 4}
          height={4 * G.PASO * 2}
          rx={4}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeDasharray="4 4"
        />
      )}
      {pulsos !== undefined && (
        <g data-doble-barra>
          <line
            x1={ancho - 8}
            x2={ancho - 8}
            y1={Y_LINEA - 2 * G.PASO * 2}
            y2={Y_LINEA + 2 * G.PASO * 2}
            stroke="currentColor"
            strokeWidth={1}
          />
          <line
            x1={ancho - 4}
            x2={ancho - 4}
            y1={Y_LINEA - 2 * G.PASO * 2}
            y2={Y_LINEA + 2 * G.PASO * 2}
            stroke="currentColor"
            strokeWidth={3}
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Una celda sola, para ponerla dentro de una ficha: el dibujo y nada más.
 *
 * Va `aria-hidden` porque la ficha ya se llama como la celda; con las dos, el
 * lector diría «dos corcheas, imagen, dos corcheas».
 */
export function FiguraRitmica({
  golpes,
  className = '',
}: {
  readonly golpes: readonly Golpe[];
  readonly className?: string;
}) {
  // Junta y no proporcional: en una ficha lo que dura ya lo dice la figura, y una
  // blanca el doble de ancha que una negra dejaba la cabeza pegada a un lado.
  const { hasta } = colocarCelda(golpes, 4, ANCHO_EN_FICHA);
  const ancho = hasta + 8;
  return (
    <svg
      viewBox={`0 0 ${ancho} ${ALTO_FIGURA}`}
      width={ancho}
      height={ALTO_FIGURA}
      className={`h-auto max-w-full ${className}`}
      aria-hidden
      focusable={false}
    >
      <line
        x1={0}
        x2={ancho}
        y1={Y_LINEA}
        y2={Y_LINEA}
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeWidth={1}
      />
      <CeldaDibujada golpes={golpes} desde={4} ancho={ANCHO_EN_FICHA} />
    </svg>
  );
}
