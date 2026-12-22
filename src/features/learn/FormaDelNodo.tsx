import type { CSSProperties } from 'react';

import { LECCIONES_POR_UNIDAD, type Asignatura } from '@core/music';

/**
 * Cómo está una unidad en el camino, visto desde su dibujo.
 *
 * Es lo que pinta el nodo y nada más: quien decide si se puede entrar es
 * `unitAccess`, y el nombre accesible lo pone el botón.
 */
export type EstadoDelNodo =
  'hecha' | 'redonda' | 'agrietada' | 'aqui' | 'activa' | 'abierta' | 'cerrada';

/**
 * **La forma dice la asignatura**, y no el color: los colores ya dicen el estado
 * —el verde de lo hecho, el latón de lo que toca, el granate de lo que espera
 * repaso— y no hay más en la paleta (adr/0070). Es la misma regla que `ui/Marca`
 * aplica al acorde: círculo, anillo y rombo se distinguen sin ver el color.
 *
 * - **Lenguaje Musical**, el círculo: lo de siempre, lo que se estudia cada semana.
 * - **Armonía**, el anillo: un círculo con otro dentro, porque es el lenguaje con
 *   una capa más.
 * - **Análisis**, el hexágono: se mira una obra por sus caras.
 * - **Guitarra**, el rombo: la única forma con puntas, y se ve de reojo que esa se
 *   toca o es de la guitarra.
 *
 * En un mismo curso conviven como mucho dos —Lenguaje o Armonía o Análisis, y
 * Guitarra—, así que dentro de un curso la diferencia que importa es siempre la
 * de redondo contra rombo.
 */
export const NOMBRE_DE_LA_FORMA: Readonly<Record<Asignatura | 'hito', string>> = {
  lenguaje: 'círculo',
  armonia: 'anillo',
  analisis: 'hexágono',
  guitarra: 'rombo',
  hito: 'cuadrado',
};

/**
 * Lo que dibuja un nodo: una asignatura, o el hito del repaso del curso, que es un
 * cuadrado de esquinas suaves —una caja, un cofre— para que no se confunda con
 * ninguna de las cuatro.
 */
export type FormaDeNodo = Asignatura | 'hito';

/** Las esquinas de un polígono regular de `lados` en el lienzo de 100, la primera arriba. */
function poligono(lados: number, radio: number): string {
  return Array.from({ length: lados }, (_, i) => {
    const angulo = ((-90 + (360 / lados) * i) * Math.PI) / 180;
    return `${(50 + radio * Math.cos(angulo)).toFixed(2)},${(50 + radio * Math.sin(angulo)).toFixed(2)}`;
  }).join(' ');
}

const HEXAGONO = poligono(6, 37);
const ROMBO = poligono(4, 39);

/** El trazo de la forma, del relleno al borde, según el estado. */
const TRAZO: Readonly<Record<EstadoDelNodo, string>> = {
  hecha: 'fill-tube/20 stroke-tube',
  redonda: 'fill-brass/20 stroke-brass-bright',
  agrietada: 'fill-surface stroke-oxblood-bright',
  aqui: 'fill-surface-raised stroke-brass-bright',
  activa: 'fill-surface-raised stroke-brass-bright',
  abierta: 'fill-surface-raised stroke-brass-dim',
  cerrada: 'fill-surface stroke-border-strong',
};

function Forma({
  asignatura,
  clases,
}: {
  readonly asignatura: FormaDeNodo;
  readonly clases: string;
}) {
  if (asignatura === 'hito') {
    return <rect x={17} y={17} width={66} height={66} rx={14} className={clases} />;
  }
  if (asignatura === 'guitarra') {
    return <polygon points={ROMBO} className={clases} strokeLinejoin="round" />;
  }
  if (asignatura === 'analisis') {
    return <polygon points={HEXAGONO} className={clases} strokeLinejoin="round" />;
  }
  return (
    <>
      <circle cx={50} cy={50} r={35} className={clases} />
      {asignatura === 'armonia' && (
        <circle cx={50} cy={50} r={26} className={`fill-none ${clases.split(' ').at(-1)}`} />
      )}
    </>
  );
}

/**
 * Un arco de la muesca `i` de las tres que rodean el nodo: un tercio de vuelta
 * menos un hueco a cada lado, empezando arriba y en el sentido del reloj.
 */
function arco(i: number): string {
  const radio = 47;
  const punto = (grados: number) => {
    const angulo = (grados * Math.PI) / 180;
    return `${(50 + radio * Math.cos(angulo)).toFixed(2)} ${(50 + radio * Math.sin(angulo)).toFixed(2)}`;
  };
  const tercio = 360 / LECCIONES_POR_UNIDAD;
  const desde = -90 + tercio * i + 9;
  const hasta = -90 + tercio * (i + 1) - 9;
  return `M${punto(desde)} A${radio} ${radio} 0 0 1 ${punto(hasta)}`;
}

/**
 * El dibujo de un nodo del camino: la forma de su asignatura con el color de su
 * estado y, alrededor, **una muesca por lección** que se enciende al hacerla.
 *
 * Las muescas son lo que el camino no enseñaba: una unidad son tres lecciones
 * (adr/0161), y sin ellas quien llevaba dos hechas veía el mismo nodo que quien no
 * había empezado. Se encienden en verde cuando la unidad está hecha y en latón
 * mientras va a medias. En lo cerrado no se pintan: no hay nada que contar.
 *
 * **La redonda cierra las tres en un aro entero**, del color de acento: el reto son las tres
 * lecciones del tirón, y el aro sin huecos lo dice sin fiarlo al color (adr/0258).
 *
 * SVG y no cajas con borde redondeado: un rombo y un hexágono con borde no salen
 * de un `rounded`, y así las cuatro formas comparten trazo, relleno y halo.
 */
export function FormaDelNodo({
  asignatura,
  estado,
  lecciones,
  className = '',
}: {
  readonly asignatura: FormaDeNodo;
  readonly estado: EstadoDelNodo;
  /** Las lecciones hechas, de 0 a 3, o nulo para no pintar las muescas. */
  readonly lecciones: number | null;
  readonly className?: string;
}) {
  // El halo de «aquí» es un `drop-shadow` y no el `box-shadow` de antes: el de
  // caja dibuja un círculo alrededor de un rombo.
  const estilo: CSSProperties | undefined =
    estado === 'aqui'
      ? {
          filter:
            'drop-shadow(0 0 7px color-mix(in srgb, var(--color-brass-bright) 45%, transparent))',
        }
      : undefined;
  const grueso = estado === 'aqui' || estado === 'activa' ? 5 : 3.5;

  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      data-forma={NOMBRE_DE_LA_FORMA[asignatura]}
      data-estado={estado}
      className={`pointer-events-none absolute inset-0 size-full overflow-visible ${className}`}
      style={estilo}
    >
      <g strokeWidth={grueso}>
        <Forma asignatura={asignatura} clases={TRAZO[estado]} />
      </g>
      {estado === 'redonda' && (
        <circle
          cx={50}
          cy={50}
          r={47}
          fill="none"
          strokeWidth={4}
          data-aro="entero"
          className="stroke-brass-bright"
        />
      )}
      {estado !== 'redonda' &&
        lecciones !== null &&
        Array.from({ length: LECCIONES_POR_UNIDAD }, (_, i) => (
          <path
            key={i}
            d={arco(i)}
            fill="none"
            strokeWidth={4}
            strokeLinecap="round"
            data-muesca={i < lecciones ? 'encendida' : 'apagada'}
            className={
              i < lecciones
                ? lecciones >= LECCIONES_POR_UNIDAD
                  ? 'stroke-tube-bright'
                  : 'stroke-brass-bright'
                : 'stroke-border'
            }
          />
        ))}
    </svg>
  );
}

/**
 * La forma de una asignatura en pequeño, al lado de su nombre: la leyenda que el
 * camino no lleva, puesta donde se nombra cada asignatura (la vista «Por
 * asignatura»).
 */
export function FormaDeAsignatura({ asignatura }: { readonly asignatura: Asignatura }) {
  return (
    <span aria-hidden="true" className="relative inline-block size-5 shrink-0">
      <FormaDelNodo asignatura={asignatura} estado="abierta" lecciones={null} />
    </span>
  );
}
