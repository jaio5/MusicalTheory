/**
 * La racha: una válvula que se calienta, no una llama.
 *
 * «Caliente» es la metáfora de la casa —el muñeco es una válvula y lo encendido
 * es lo que escucha— y una llama naranja sería la de cualquier otra aplicación.
 * El filamento sube de temperatura con los días seguidos:
 *
 * - **fría** (0): el filamento apagado, del color del borde;
 * - **tibia** (1-2): latón a media luz;
 * - **naranja** (3-6): latón encendido, con su halo;
 * - **blanca** (7 y más): blanco de calor, con el halo vivo.
 *
 * Es de píxel, como el muñeco y la escena: una rejilla de 12×17 a múltiplos
 * enteros, `crispEdges`, y los colores son los dieciséis de la paleta por su
 * token, así que cambia con el tema sin saber cuál hay. Al subir de temperatura
 * se puede pedir que se encienda (`encendiendose`): tres golpes de luz con
 * `steps(3)`, una vez, y nada con menos movimiento.
 *
 * **No es el único canal**: la cifra va al lado en texto («4 días seguidos»), y
 * el dibujo lleva ese mismo nombre o va `aria-hidden` si el texto ya está.
 */
export type Calor = 'fria' | 'tibia' | 'naranja' | 'blanca';

export function calorDeLaRacha(dias: number): Calor {
  if (dias >= 7) {
    return 'blanca';
  }
  if (dias >= 3) {
    return 'naranja';
  }
  return dias >= 1 ? 'tibia' : 'fria';
}

/*
  El dibujo, fila a fila. Cada letra es una pieza y cada pieza un token:
  o contorno · g cristal · r reflejo · h halo · f filamento · w soporte
  b zócalo de latón · s su sombra · p patillas.
*/
const DIBUJO = [
  '....oooo....',
  '..oogrggoo..',
  '.ogrggggggo.',
  '.ogrghhhhgo.',
  'oggrhffffhgo',
  'oggrhfggfhgo',
  'oggghfggfhgo',
  'oggghfggfhgo',
  'oggghhffhhgo',
  'oggggwggwggo',
  'oggggwggwggo',
  '.ogggwggwgo.',
  'obbbbbbbbbbo',
  'obssssssssbo',
  'oooooooooooo',
  '..p..pp..p..',
  '..p..pp..p..',
] as const;

export const ANCHO_VALVULA = 12;
export const ALTO_VALVULA = DIBUJO.length;

/** Cada pieza, a rectángulos: un `<path>` por color, como el muñeco. */
function trazo(pieza: string): string {
  return DIBUJO.flatMap((fila, y) =>
    [...fila].flatMap((letra, x) => (letra === pieza ? [`M${x} ${y}h1v1h-1z`] : [])),
  ).join('');
}

const PIEZAS = {
  contorno: trazo('o'),
  cristal: trazo('g'),
  reflejo: trazo('r'),
  halo: trazo('h'),
  filamento: trazo('f'),
  soporte: trazo('w'),
  zocalo: trazo('b'),
  sombra: trazo('s'),
  patillas: trazo('p'),
};

/** De qué color va el filamento y su halo a cada temperatura, por su token. */
const LUZ: Readonly<Record<Calor, { filamento: string; halo: string; brillo: number }>> = {
  fria: { filamento: 'fill-border-strong', halo: 'fill-transparent', brillo: 0 },
  tibia: { filamento: 'fill-brass/60', halo: 'fill-brass/15', brillo: 0 },
  naranja: { filamento: 'fill-brass', halo: 'fill-brass/35', brillo: 4 },
  blanca: { filamento: 'fill-bulb', halo: 'fill-brass-bright/70', brillo: 7 },
};

export function ValvulaDeRacha({
  dias,
  escala = 4,
  encendiendose = false,
  etiqueta,
  className = '',
}: {
  readonly dias: number;
  /** Píxeles de pantalla por píxel del dibujo: entero, o deja de ser de píxel. */
  readonly escala?: 2 | 3 | 4 | 6;
  /** Que se encienda al aparecer: cuando la racha acaba de subir. */
  readonly encendiendose?: boolean;
  /** El nombre accesible; sin él va `aria-hidden`, porque el texto de al lado lo dice. */
  readonly etiqueta?: string;
  readonly className?: string;
}) {
  const calor = calorDeLaRacha(dias);
  const luz = LUZ[calor];
  return (
    <svg
      viewBox={`0 0 ${ANCHO_VALVULA} ${ALTO_VALVULA}`}
      width={ANCHO_VALVULA * escala}
      height={ALTO_VALVULA * escala}
      shapeRendering="crispEdges"
      data-calor={calor}
      className={`shrink-0 overflow-visible ${className}`}
      style={
        luz.brillo > 0
          ? {
              filter: `drop-shadow(0 0 ${luz.brillo}px color-mix(in srgb, var(--color-brass-bright) 55%, transparent))`,
            }
          : undefined
      }
      {...(etiqueta === undefined
        ? { 'aria-hidden': true, focusable: false }
        : { role: 'img', 'aria-label': etiqueta })}
    >
      <path d={PIEZAS.cristal} className="fill-text/10" />
      <path d={PIEZAS.reflejo} className="fill-bulb/50" />
      <g className={encendiendose ? 'valvula-calienta' : undefined}>
        <path d={PIEZAS.halo} className={luz.halo} />
        <path d={PIEZAS.filamento} className={luz.filamento} />
      </g>
      <path d={PIEZAS.soporte} className="fill-border-strong" />
      <path d={PIEZAS.contorno} className="fill-border-strong" />
      <path d={PIEZAS.zocalo} className="fill-brass" />
      <path d={PIEZAS.sombra} className="fill-brass/70" />
      <path d={PIEZAS.patillas} className="fill-text-muted" />
    </svg>
  );
}
