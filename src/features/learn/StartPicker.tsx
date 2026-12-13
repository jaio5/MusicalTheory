'use client';

import { isCourseIncluded, type PlanId } from '@core/billing';
import { COURSES, GRADES, enNotacion, type Progress } from '@core/music';
import { useNotacion } from '@state/notacion';
import { Field } from '@ui/Field';

/**
 * Por dónde empiezas.
 *
 * Hasta ahora el camino empezaba siempre en «qué es un grado». Para quien no ha
 * tocado nunca eso está bien; para quien lleva diez años tocando y viene a por las
 * sustituciones es un muro de once unidades, y la forma más rápida de que cierre la
 * aplicación.
 *
 * Un `<select>` nativo y no una lista de tarjetas: son unos pocos cursos en sus
 * grados, caben en un desplegable con un grupo por grado, y el desplegable del
 * sistema ya sabe abrirse bien en un móvil con una mano ocupada.
 *
 * Los cursos que el plan no incluye salen deshabilitados y con su llave. Ofrecerlos
 * como si se pudieran elegir sería vender un punto de partida que se cierra en la
 * cara al pulsarlo.
 */
const PRIMERO = COURSES[0]!;
const PRIMER_GRADO = GRADES.find((grade) => grade.id === PRIMERO.grade)!.name;

export function StartPicker({
  progress,
  plan,
  onChange,
}: {
  readonly progress: Progress;
  readonly plan: PlanId;
  readonly onChange: (courseId: string | null) => void;
}) {
  // **Sin frase debajo.** Explicaba que saltar no da por hechas las anteriores,
  // a 12 px y en tres versiones; es lo que pasa y se ve en el camino —lo de antes
  // sigue abierto—, y a 16 px eran tres renglones entre la meta y el camino
  // (adr/0142).
  const notacion = useNotacion();
  return (
    <Field
      label="Empiezo por"
      value={progress.startCourse ?? ''}
      onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
    >
      {/* El principio sale del temario y no va escrito: si el primer curso
            cambia de nombre o de grado, esto no se queda diciendo el viejo. */}
      <option value="">
        El principio: {PRIMERO.year}º del {PRIMER_GRADO}
      </option>
      {GRADES.map((grade) => (
        <optgroup key={grade.id} label={grade.name}>
          {COURSES.filter((course) => course.grade === grade.id).map((course) => {
            const incluido = isCourseIncluded(plan, course);
            return (
              <option key={course.id} value={course.id} disabled={!incluido}>
                {course.year}º · {enNotacion(course.title, notacion)}
                {incluido ? '' : ' · va con plan'}
              </option>
            );
          })}
        </optgroup>
      ))}
    </Field>
  );
}
