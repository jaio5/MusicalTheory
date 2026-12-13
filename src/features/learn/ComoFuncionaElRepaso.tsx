import {
  dueReview,
  findUnit,
  MASTERED_HITS,
  REPASO_DIARIO,
  REVIEW_INTERVALS,
  REVIEW_LIMIT,
  type Progress,
  type ReviewItem,
} from '@core/music';

/**
 * Lo que acompaña al repaso: cómo funciona y qué hay hoy en la cola.
 *
 * **Las dos pantallas del repaso eran una columna en un rincón.** Sin plan, tres
 * renglones y un candado: a 1920 px usaban el 34 % del ancho y el resto era negro.
 * Con plan, la pregunta en una columna de 672 px en medio de la pantalla. Lo que
 * llena ese lado no es estirar la pregunta —una pregunta se lee igual de estrecha—
 * sino contestar lo que se pregunta quien está delante: **¿qué es esto, y qué me
 * espera?**
 *
 * Cada frase sale de lo que hace el código, no de lo que sonaría bien: las
 * esperas, el tope del día y el de la cola salen de `core/music/review.ts`. Si
 * cambian allí, cambian aquí solos. Decía «vuelve hoy, y otra vez mañana», que
 * era verdad con la espera de dos pasos y dejó de serlo con la de cinco
 * (adr/0162).
 */
export function ComoFuncionaElRepaso() {
  const pasos = [
    {
      titulo: 'Fallas una pregunta',
      texto: 'Se apunta su sitio, no la frase: vuelve con los acordes de la tonalidad que tengas.',
    },
    {
      titulo: 'Vuelve el mismo día',
      texto: `Y cada vez que la aciertas, más tarde: a ${enDias(REVIEW_INTERVALS)} días. Como mucho ${REPASO_DIARIO} al día.`,
    },
    {
      titulo: `Acertada ${MASTERED_HITS} veces seguidas, sale`,
      texto: `Fallarla la pone a cero. En la cola caben ${REVIEW_LIMIT}.`,
    },
  ];

  return (
    // **Tres renglones sobre el fondo, y no tres tarjetas** (adr/0142): eran
    // tres cajas con su relieve, al lado de un párrafo que contaba lo mismo, y
    // una lista que se lee de arriba abajo no se compara. Cada paso es su
    // título y media frase; lo que no cabía —qué pasa al llenarse la cola, cómo
    // vuelven las notas de tocar— se ve al usarlo.
    <section aria-label="Cómo funciona el repaso" className="flex flex-col gap-3">
      <h2 className="rotulo">Cómo funciona</h2>
      <ol className="flex flex-col gap-3">
        {pasos.map(({ titulo, texto }, indice) => (
          <li key={titulo} className="flex gap-3">
            <span aria-hidden="true" className="text-brass-bright shrink-0 font-mono">
              {indice + 1}
            </span>
            <p className="min-w-0">
              <span className="text-text">{titulo}.</span>{' '}
              <span className="text-text-muted">{texto}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** «1, 3, 7, 16 y 35»: las esperas dichas como se dicen. */
function enDias(esperas: readonly number[]): string {
  return `${esperas.slice(0, -1).join(', ')} y ${esperas.at(-1)}`;
}

/**
 * Lo que vuelve hoy, unidad por unidad.
 *
 * El número suelto («hay 3 preguntas») dice cuánto; esto dice **de qué**, que es
 * lo que hace que apetezca empezar: tres de grados no es lo mismo que tres de
 * armaduras. Nada si la cola está vacía, porque una lista vacía con su título es
 * un hueco con rótulo.
 */
export function LaColaDeHoy({
  progress,
  day,
}: {
  readonly progress: Progress;
  readonly day: string | null;
}) {
  if (day === null) {
    return null;
  }
  const porUnidad = agrupar(dueReview(progress.review, day));
  if (porUnidad.length === 0) {
    return null;
  }

  return (
    <section aria-label="Lo que vuelve hoy" className="flex flex-col gap-3">
      <h2 className="rotulo">Lo que vuelve hoy</h2>
      <ul className="border-border divide-border divide-y border-y">
        {porUnidad.map(({ unitId, titulo, cuantas }) => (
          <li key={unitId} className="flex items-baseline justify-between gap-4 py-2 text-base">
            <span className="text-text min-w-0">{titulo}</span>
            <span className="text-brass-bright shrink-0 font-mono tabular-nums">
              {cuantas === 1 ? '1 pregunta' : `${cuantas} preguntas`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Las preguntas de la cola juntas por unidad, en el orden en que salen. */
function agrupar(
  items: readonly ReviewItem[],
): ReadonlyArray<{ unitId: string; titulo: string; cuantas: number }> {
  const cuentas = new Map<string, number>();
  for (const item of items) {
    cuentas.set(item.unitId, (cuentas.get(item.unitId) ?? 0) + 1);
  }
  return [...cuentas].map(([unitId, cuantas]) => ({
    unitId,
    // Lo que ya no está en el temario se descarta al leer el avance
    // (`parseProgress`), así que aquí no llega; si llegara, se nombra sin inventar.
    /* v8 ignore next -- `parseProgress` tira lo que no lleva a una unidad */
    titulo: findUnit(unitId)?.unit.title ?? 'Una unidad de antes',
    cuantas,
  }));
}
