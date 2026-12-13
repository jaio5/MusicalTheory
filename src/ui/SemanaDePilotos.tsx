const DIAS = [
  { letra: 'L', nombre: 'lunes' },
  { letra: 'M', nombre: 'martes' },
  { letra: 'X', nombre: 'miércoles' },
  { letra: 'J', nombre: 'jueves' },
  { letra: 'V', nombre: 'viernes' },
  { letra: 'S', nombre: 'sábado' },
  { letra: 'D', nombre: 'domingo' },
] as const;

type Piloto = 'encendido' | 'hoy' | 'apagado' | 'por-venir';

/** Lo que dice cada piloto a quien no lo ve. */
const DICHO: Readonly<Record<Piloto, string>> = {
  encendido: 'practicaste',
  hoy: 'hoy, sin hacer aún',
  apagado: 'sin practicar',
  'por-venir': 'por venir',
};

/**
 * La semana, de lunes a domingo, con un piloto por día.
 *
 * Es la misma luz que dice «esto está puesto» en toda la aplicación
 * (`.piloto`, ESTILO): **encendida** el día que practicaste, **un aro** el de hoy
 * mientras no hayas hecho nada —está a tiro, no perdido—, y apagada la que no.
 * Los que faltan por llegar son un punto tenue, que no se lean como fallos.
 * Cuatro estados y cuatro formas, así que no hace falta distinguir el latón.
 *
 * Es una lista y cada día dice el suyo («martes, practicaste»): la letra sola
 * («M») no dice si es martes o miércoles, y por eso el miércoles es «X», como en
 * cualquier calendario de aquí.
 */
export function SemanaDePilotos({
  practicados,
  hoy,
  className = '',
}: {
  /** Siete valores, de lunes a domingo: si ese día de esta semana se practicó. */
  readonly practicados: readonly boolean[];
  /** Qué día es hoy, de 0 (lunes) a 6 (domingo). */
  readonly hoy: number;
  readonly className?: string;
}) {
  return (
    <ol aria-label="Esta semana" className={`grid grid-cols-7 gap-1 ${className}`}>
      {DIAS.map((dia, indice) => {
        const piloto: Piloto =
          practicados[indice] === true
            ? 'encendido'
            : indice === hoy
              ? 'hoy'
              : indice < hoy
                ? 'apagado'
                : 'por-venir';
        return (
          <li
            key={dia.letra}
            data-piloto={piloto}
            aria-label={`${dia.nombre}, ${DICHO[piloto]}`}
            aria-current={indice === hoy ? 'date' : undefined}
            className="flex flex-col items-center gap-2"
          >
            <span
              aria-hidden
              className={`text-base font-medium ${indice === hoy ? 'text-brass-bright' : 'text-text-muted'}`}
            >
              {dia.letra}
            </span>
            <Luz piloto={piloto} />
          </li>
        );
      })}
    </ol>
  );
}

function Luz({ piloto }: { readonly piloto: Piloto }) {
  if (piloto === 'encendido') {
    return (
      <span
        aria-hidden
        className="bg-brass-bright block size-3.5 rounded-full shadow-[0_0_8px_1px_color-mix(in_srgb,var(--color-brass-bright)_55%,transparent)]"
      />
    );
  }
  if (piloto === 'hoy') {
    return (
      <span aria-hidden className="border-brass-bright block size-3.5 rounded-full border-2" />
    );
  }
  if (piloto === 'apagado') {
    return <span aria-hidden className="bg-border-strong/50 block size-3.5 rounded-full" />;
  }
  return <span aria-hidden className="bg-border block size-1.5 rounded-full" />;
}
