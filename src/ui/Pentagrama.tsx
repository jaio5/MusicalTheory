import {
  describirPentagrama,
  pasoDeLaArmadura,
  pasoEnElPentagrama,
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
