'use client';

import { golpesDeLaTablatura, type PatronDeRasgueo, type Tablatura } from '@core/instrument';
import {
  compasesEscritos,
  describirPartitura,
  figuraDe,
  seEscribeOctavado,
  type FiguraEscrita,
  type NotaDeLaFigura,
  type Numeracion,
} from '@core/music';
import { useMemo } from 'react';

import { BOLITA, CLAVE_DE_SOL } from './clef';
import {
  CABEZA_MEDIO_ANCHO,
  CABEZA_RX,
  CABEZA_RY,
  CLAVE_HASTA,
  ESCALA_CLAVE,
  INCLINACION,
  LARGO_ADICIONAL,
  MARGEN_CLAVE,
  PASO,
  PLICA_LARGO,
  PROPORCION_CIFRA,
  SEPARACION_CORCHETES,
} from './grabado';
import { useAncho } from './use-medida';

/** Lo que ocupan las cifras del compás después de la clave. */
const ANCHO_CIFRAS = 26;
/** El hueco delante de cada figura, para sus alteraciones. */
const HUECO_ALTERACION = 14;
/** Lo que se aparta cada columna de alteraciones de la anterior cuando se pisarían. */
const COLUMNA_ALTERACION = 9;
const RELLENO = 10;
const BANDA_CIFRADO = 26;
const ENTRE_SISTEMAS = 10;
/** El cuerpo del cifrado en unidades de la hoja, como mucho: más ancho pisaría al siguiente. */
const CUERPO_CIFRADO = 17;
/**
 * Lo que mide el cifrado **en pantalla**: lo mismo que en la tablatura, su vecina
 * en Ideas, que lo pinta a 16. Con el mínimo de la hoja en los doce píxeles de todo
 * lo que se lee, metía todos los compases que podía y a 1440 los cifrados salían a
 * 13 al lado de los 16 de la tablatura. Ahora la hoja se encoge menos —caben menos
 * compases por sistema— y el cuerpo se corrige con la escala, como en el lienzo
 * (`CIFRADO_PX / escala`, adr/0119): al crecer la hoja tampoco se hace cartel.
 */
const CIFRADO_EN_PANTALLA = 16;
/** Lo menos que se encoge: lo justo para que el cifrado quepa a `CIFRADO_EN_PANTALLA`. */
const ESCALA_MINIMA = CIFRADO_EN_PANTALLA / CUERPO_CIFRADO;
const ESCALA_MAXIMA = 1.6;
const COMPASES_SIN_MEDIR = 2;

/**
 * Lo que mide un pulso, por la figura más corta: dos semicorcheas seguidas
 * necesitan sitio para dos acordes con sus alteraciones delante.
 */
export function anchoDelPulsoEscrito(figuras: readonly FiguraEscrita[]): number {
  const menor = Math.min(1, ...figuras.map((figura) => figura.duracion));
  return Math.max(34, (2 * CABEZA_MEDIO_ANCHO + HUECO_ALTERACION) / menor);
}

function signo(alter: number): string {
  if (alter === 0) {
    return '♮';
  }
  if (alter === 2) {
    return '×';
  }
  return (alter > 0 ? '♯' : '♭').repeat(Math.abs(alter));
}

/** La plica sube si el acorde cae por debajo de la tercera línea, y baja si no. */
export function plicaArriba(pasos: readonly number[]): boolean {
  return (Math.max(...pasos) + Math.min(...pasos)) / 2 < 4;
}

/**
 * Las cabezas de un acorde, con las que van al otro lado de la plica: dos notas
 * a una letra de distancia no caben una encima de otra, y la de arriba (con la
 * plica hacia arriba) o la de abajo (hacia abajo) se escribe al otro lado, como
 * en cualquier partitura.
 */
export function colocarCabezas(
  pasos: readonly number[],
  plicaArriba: boolean,
): { readonly paso: number; readonly fuera: boolean }[] {
  const orden = [...pasos].sort((a, b) => (plicaArriba ? a - b : b - a));
  const colocadas: { paso: number; fuera: boolean }[] = [];
  for (const paso of orden) {
    const anterior = colocadas.at(-1);
    const fuera = anterior !== undefined && !anterior.fuera && Math.abs(paso - anterior.paso) === 1;
    colocadas.push({ paso, fuera });
  }
  return colocadas;
}

/**
 * La columna de cada alteración, de la nota más aguda hacia abajo: una alteración
 * es alta (casi tres espacios), así que dos a menos de una sexta se pisan y la
 * segunda se aparta a la izquierda.
 */
export function columnasDeAlteraciones(pasos: readonly number[]): number[] {
  const orden = pasos.map((paso, indice) => ({ paso, indice })).sort((a, b) => b.paso - a.paso);
  const columnas = pasos.map(() => 0);
  const ultimaEnColumna: number[] = [];
  for (const { paso, indice } of orden) {
    let columna = 0;
    while (ultimaEnColumna[columna] !== undefined && ultimaEnColumna[columna]! - paso < 6) {
      columna += 1;
    }
    ultimaEnColumna[columna] = paso;
    columnas[indice] = columna;
  }
  return columnas;
}

/**
 * Los acordes de una idea en partitura, de solo lectura: en bloques, o con el
 * ritmo del rasgueo si hay patrón.
 *
 * Es el hermano de `ui/Pentagrama` con figuras: **no sabe de dónde salen los
 * acordes**, recibe la tablatura ya digitada y la escribe. Cada golpe de la mano
 * derecha es una figura con las notas que ese golpe toca —el bajo de un bolero es
 * una nota sola—, y entre golpes van los silencios. Las medidas del grabado son
 * las de la partitura de componer (`ui/grabado`), para que una negra mida lo
 * mismo en las dos.
 *
 * Con las digitaciones, va en **clave de sol con el ocho debajo**: la guitarra
 * suena una octava por debajo de lo escrito, que es como se ha escrito siempre.
 *
 * No hay armadura: cada acorde trae sus alteraciones, y una alteración vale hasta
 * la barra (`compasesEscritos` decide cuándo se repite).
 */
export function PartituraDeAcordes({
  tablatura,
  patron,
  numeracion,
  className = '',
}: {
  readonly tablatura: Tablatura;
  /** Cómo se numeran las octavas al decir las notas (adr/0177). */
  readonly numeracion: Numeracion;
  /** Sin patrón, un bloque por acorde. */
  readonly patron: PatronDeRasgueo | null;
  readonly className?: string;
}) {
  const compases = useMemo(
    () =>
      compasesEscritos(tablatura, patron === null ? null : golpesDeLaTablatura(tablatura, patron)),
    [tablatura, patron],
  );
  const { ref, ancho } = useAncho<HTMLDivElement>();
  const octavado = seEscribeOctavado(tablatura);

  const todas = compases.flatMap((compas) => compas.figuras);
  // Lo que asoma por arriba y por abajo: la clave, las notas y las plicas, que
  // salen hacia un lado u otro según dónde caiga el acorde. Con un margen fijo
  // para todas, un acorde al aire dejaba media hoja en blanco encima.
  const alcances = todas.flatMap((figura) => {
    if (figura.notas.length === 0) {
      return [];
    }
    const pasos = figura.notas.map((nota) => nota.paso);
    const alto = Math.max(...pasos);
    const bajo = Math.min(...pasos);
    const plica = figuraDe(figura.duracion).plica;
    const arriba = plicaArriba(pasos);
    return [
      plica && arriba ? alto + PLICA_LARGO / PASO + 1 : alto + 2,
      plica && !arriba ? bajo - PLICA_LARGO / PASO - 1 : bajo - 2,
    ];
  });
  const techo = Math.max(11, ...alcances);
  const suelo = Math.min(-4, ...alcances);
  const altoSistema = BANDA_CIFRADO + (techo - suelo) * PASO;
  const y = (paso: number) => BANDA_CIFRADO + (techo - paso) * PASO;

  const pulso = anchoDelPulsoEscrito(todas);
  const anchoCompas = tablatura.pulsosPorCompas * pulso + 2 * RELLENO;
  const margen = CLAVE_HASTA + ANCHO_CIFRAS;
  const porLinea =
    ancho <= 0
      ? Math.min(COMPASES_SIN_MEDIR, compases.length)
      : Math.max(
          1,
          Math.min(compases.length, Math.floor((ancho / ESCALA_MINIMA - margen - 4) / anchoCompas)),
        );
  const sistemas = Math.ceil(compases.length / porLinea);
  const anchoTotal = margen + porLinea * anchoCompas + 4;
  const altoTotal = sistemas * (altoSistema + ENTRE_SISTEMAS) - ENTRE_SISTEMAS;
  const anchoEnPantalla = ancho > 0 ? Math.min(ancho, anchoTotal * ESCALA_MAXIMA) : anchoTotal;
  const cuerpoCifras = (4 * PASO) / PROPORCION_CIFRA;
  // Más estrecha que un compás a la escala mínima, el cifrado se encoge con la hoja.
  const cuerpoCifrado = Math.min(
    CUERPO_CIFRADO,
    CIFRADO_EN_PANTALLA / (anchoEnPantalla / anchoTotal),
  );

  const xDe = (enLaLinea: number, inicio: number) =>
    margen + enLaLinea * anchoCompas + RELLENO + HUECO_ALTERACION + inicio * pulso;

  return (
    <div ref={ref} className={`w-full ${className}`}>
      <svg
        viewBox={`0 0 ${anchoTotal} ${altoTotal}`}
        width={anchoEnPantalla}
        className="text-text h-auto max-w-full"
        role="img"
        aria-label={describirPartitura(compases, {
          octavado,
          swing: patron?.swing === true,
          numeracion,
        })}
      >
        {Array.from({ length: sistemas }, (_, sistema) => {
          const suyos = compases.slice(sistema * porLinea, (sistema + 1) * porLinea);
          const fin = margen + suyos.length * anchoCompas;
          const ultimo = sistema === sistemas - 1;
          return (
            <g
              key={sistema}
              data-sistema={sistema}
              transform={`translate(0 ${sistema * (altoSistema + ENTRE_SISTEMAS)})`}
            >
              {[0, 2, 4, 6, 8].map((paso) => (
                <line
                  key={paso}
                  x1={4}
                  x2={fin}
                  y1={y(paso)}
                  y2={y(paso)}
                  stroke="currentColor"
                  strokeOpacity={0.7}
                  strokeWidth={1}
                />
              ))}

              <g
                transform={`translate(${MARGEN_CLAVE} ${y(2)}) scale(${ESCALA_CLAVE})`}
                fill="currentColor"
                fillOpacity={0.85}
                aria-hidden
              >
                <path d={CLAVE_DE_SOL} />
                <circle cx={BOLITA.x} cy={BOLITA.y} r={BOLITA.r} />
              </g>
              {octavado && (
                <text
                  x={MARGEN_CLAVE - 2}
                  y={y(-4) + 4}
                  fontSize={12}
                  textAnchor="middle"
                  fill="currentColor"
                  data-octava
                  aria-hidden
                >
                  8
                </text>
              )}

              {sistema === 0 && (
                <g
                  className="font-display"
                  fontSize={cuerpoCifras}
                  fontWeight={700}
                  textAnchor="middle"
                  fill="currentColor"
                  aria-hidden
                >
                  <text x={CLAVE_HASTA + ANCHO_CIFRAS / 2 - 4} y={y(4)}>
                    {tablatura.pulsosPorCompas}
                  </text>
                  <text x={CLAVE_HASTA + ANCHO_CIFRAS / 2 - 4} y={y(0)}>
                    4
                  </text>
                </g>
              )}
              {sistema === 0 && patron?.swing && (
                <text
                  x={margen}
                  y={14}
                  fontSize={12}
                  fill="currentColor"
                  className="text-text-muted"
                  data-swing
                >
                  Con swing
                </text>
              )}

              {suyos.map((compas, enLaLinea) => {
                const barra = margen + (enLaLinea + 1) * anchoCompas;
                const final = ultimo && enLaLinea === suyos.length - 1;
                return (
                  <g key={compas.numero} data-compas={compas.numero + 1}>
                    <line
                      x1={barra}
                      x2={barra}
                      y1={y(8)}
                      y2={y(0)}
                      stroke="currentColor"
                      strokeWidth={final ? 3 : 1}
                    />
                    {final && (
                      <line
                        x1={barra - 5}
                        x2={barra - 5}
                        y1={y(8)}
                        y2={y(0)}
                        stroke="currentColor"
                        strokeWidth={1}
                      />
                    )}
                    {compas.figuras.map((figura, i) => {
                      const x = xDe(enLaLinea, figura.inicio);
                      const siguiente = compas.figuras[i + 1];
                      const hastaX =
                        siguiente === undefined
                          ? barra + RELLENO + HUECO_ALTERACION
                          : xDe(enLaLinea, siguiente.inicio);
                      return figura.notas.length === 0 ? (
                        <Silencio key={figura.inicio} figura={figura} x={x} y={y} />
                      ) : (
                        <Acorde
                          key={figura.inicio}
                          figura={figura}
                          x={x}
                          y={y}
                          hastaX={hastaX}
                          cuerpoCifrado={cuerpoCifrado}
                        />
                      );
                    })}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Un acorde escrito: las cabezas, la plica, los corchetes, las alteraciones y la ligadura. */
function Acorde({
  figura,
  x,
  y,
  hastaX,
  cuerpoCifrado,
}: {
  readonly figura: FiguraEscrita;
  readonly x: number;
  readonly y: (paso: number) => number;
  readonly hastaX: number;
  /** En unidades de la hoja, para que en pantalla mida `CIFRADO_EN_PANTALLA`. */
  readonly cuerpoCifrado: number;
}) {
  const { hueca, plica, corchetes, punto } = figuraDe(figura.duracion);
  const pasos = figura.notas.map((nota) => nota.paso);
  const alto = Math.max(...pasos);
  const bajo = Math.min(...pasos);
  const arriba = plicaArriba(pasos);
  const cabezas = colocarCabezas(pasos, arriba);
  const hayFuera = cabezas.some((cabeza) => cabeza.fuera);
  const lado = arriba ? 1 : -1;
  const xPlica = x + lado * CABEZA_MEDIO_ANCHO;
  const finPlica = arriba ? y(alto) - PLICA_LARGO : y(bajo) + PLICA_LARGO;
  const conSigno = figura.notas.filter(
    (nota): nota is NotaDeLaFigura & { signo: number } => nota.signo !== null,
  );
  const columnas = columnasDeAlteraciones(conSigno.map((nota) => nota.paso));
  const ancho = LARGO_ADICIONAL + (hayFuera ? 2 * CABEZA_MEDIO_ANCHO : 0);
  const adicionales = [
    ...Array.from({ length: Math.max(0, Math.floor((alto - 8) / 2)) }, (_, i) => 10 + 2 * i),
    ...Array.from({ length: Math.max(0, Math.floor(-bajo / 2)) }, (_, i) => -2 - 2 * i),
  ];

  return (
    <g data-figura={figura.duracion} data-notas={figura.notas.length}>
      {figura.cifrado !== null && (
        <text
          x={x - CABEZA_MEDIO_ANCHO}
          y={18}
          fontSize={cuerpoCifrado}
          fill="currentColor"
          className="font-display"
        >
          {figura.cifrado}
        </text>
      )}
      {adicionales.map((linea) => (
        <line
          key={linea}
          data-adicional={linea}
          x1={hayFuera && !arriba ? x - ancho : x - LARGO_ADICIONAL}
          x2={hayFuera && arriba ? x + ancho : x + LARGO_ADICIONAL}
          y1={y(linea)}
          y2={y(linea)}
          stroke="currentColor"
          strokeOpacity={0.7}
          strokeWidth={1}
        />
      ))}
      {conSigno.map((nota, i) => (
        <text
          key={`${nota.letter}${nota.octave}`}
          x={x - CABEZA_MEDIO_ANCHO - 3 - columnas[i]! * COLUMNA_ALTERACION}
          y={y(nota.paso) + 5}
          fontSize={14}
          textAnchor="end"
          fill="currentColor"
          aria-hidden
        >
          {signo(nota.signo)}
        </text>
      ))}
      {cabezas.map(({ paso, fuera }) => {
        const cx = fuera ? x + lado * 2 * CABEZA_MEDIO_ANCHO : x;
        const cy = y(paso);
        return (
          <g key={paso}>
            <ellipse
              cx={cx}
              cy={cy}
              rx={CABEZA_RX}
              ry={CABEZA_RY}
              transform={`rotate(-${INCLINACION} ${cx} ${cy})`}
              fill={hueca ? 'none' : 'currentColor'}
              stroke="currentColor"
              strokeWidth={hueca ? 1.6 : 1}
            />
            {punto && (
              <circle
                cx={x + (hayFuera && arriba ? 3 : 1) * CABEZA_MEDIO_ANCHO + 4}
                cy={paso % 2 === 0 ? cy - PASO : cy}
                r={1.6}
                fill="currentColor"
              />
            )}
            {figura.ligada && (
              <path
                data-ligadura
                d={`M ${cx + 3} ${cy + lado * (CABEZA_RY + 2)} Q ${(cx + hastaX) / 2} ${cy + lado * (CABEZA_RY + 9)} ${hastaX - 3} ${cy + lado * (CABEZA_RY + 2)}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.2}
              />
            )}
          </g>
        );
      })}
      {plica && (
        <line
          x1={xPlica}
          x2={xPlica}
          y1={arriba ? y(bajo) : y(alto)}
          y2={finPlica}
          stroke="currentColor"
          strokeWidth={1.3}
        />
      )}
      {Array.from({ length: corchetes }, (_, cual) => (
        <path
          key={cual}
          d={
            arriba
              ? `M ${xPlica} ${finPlica + cual * SEPARACION_CORCHETES} q 9 5 8 14`
              : `M ${xPlica} ${finPlica - cual * SEPARACION_CORCHETES} q 9 -5 8 -14`
          }
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
        />
      ))}
    </g>
  );
}

/**
 * Un silencio, con la forma de cada uno: el de redonda cuelga de la cuarta línea
 * y el de blanca se apoya en la tercera; el de negra es el zigzag, y los de
 * corchea y semicorchea, un gancho con una o dos bolitas.
 */
function Silencio({
  figura,
  x,
  y,
}: {
  readonly figura: FiguraEscrita;
  readonly x: number;
  readonly y: (paso: number) => number;
}) {
  // Sin puntillos: los silencios se cuentan por pulsos (`partirSilencio`) y
  // nunca salen con puntillo.
  const base = figura.duracion;
  return (
    <g data-silencio={figura.duracion} aria-hidden fill="currentColor" stroke="currentColor">
      {base === 4 && <rect x={x - 6} y={y(6)} width={12} height={PASO * 0.9} stroke="none" />}
      {base === 2 && (
        <rect x={x - 6} y={y(4) - PASO * 0.9} width={12} height={PASO * 0.9} stroke="none" />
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
          {base === 0.25 && <circle cx={x - 4} cy={y(3)} r={2.2} stroke="none" />}
          <path
            d={`M ${x - 2} ${y(5) + 1} Q ${x + 1} ${y(5) + 2} ${x + 3} ${y(5.5)} L ${x - 1} ${y(base === 0.25 ? 0 : 2)}`}
            fill="none"
            strokeWidth={1.4}
          />
        </>
      )}
    </g>
  );
}
