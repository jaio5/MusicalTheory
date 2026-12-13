/**
 * La barra de una lección: cuánto llevas de los pasos que tiene.
 *
 * Sustituye al «Pregunta 1 de 6» a 12 px de la pregunta de antes: el número
 * estaba para el lector de pantalla y se leía como letra pequeña, y una barra
 * que crece se entiende de reojo, con la guitarra en las manos. **El número no
 * se pierde**: va en `aria-valuetext` («Paso 3 de 7»), que es lo que dice un
 * lector al llegar a la barra.
 *
 * **El total puede crecer.** Lo fallado vuelve al final de la lección, así que
 * al fallar la barra retrocede un poco: es verdad, queda más camino, y nadie
 * pierde nada por ello. Quien la monta pasa los dos números y la barra no sabe
 * por qué cambian.
 *
 * Se llena con un movimiento suave (`.barra-leccion-relleno`): una tira entera
 * que se desliza dentro del carril, sin cambiar de ancho, así que no recoloca
 * nada ni deforma la punta. Con menos movimiento salta a su sitio.
 */
export function BarraDeLeccion({
  hechos,
  total,
  className = '',
}: {
  /** Los pasos ya contestados (o leídos, si son una idea). */
  readonly hechos: number;
  /** Los pasos que tiene la lección ahora, los que vuelven incluidos. */
  readonly total: number;
  readonly className?: string;
}) {
  const tope = Math.max(1, total);
  const llevas = Math.min(tope, Math.max(0, hechos));
  // Lo que falta, en tanto por ciento del carril: es lo que se esconde a la izquierda.
  const falta = 100 - (llevas / tope) * 100;

  return (
    <div
      role="progressbar"
      aria-label="Avance de la lección"
      aria-valuemin={0}
      aria-valuemax={tope}
      aria-valuenow={llevas}
      aria-valuetext={`Paso ${Math.min(tope, llevas + 1)} de ${tope}`}
      className={`bg-surface-raised border-border relative h-3 w-full overflow-hidden rounded-sm border ${className}`}
    >
      <div
        data-relleno
        className="barra-leccion-relleno bg-brass filo-luz absolute inset-0 rounded-sm"
        style={{ translate: `-${falta}% 0` }}
      />
    </div>
  );
}
