'use client';

import { useId } from 'react';

import { MAX_CAPO } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useCapo } from '@state/nota-elegida';
import { Chip } from '@ui/Chip';
import { Field } from '@ui/Field';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

/** Del cero, que es sin capo, al último traste donde cabe la mano. */
const TRASTES = Array.from({ length: MAX_CAPO + 1 }, (_, traste) => traste);

/**
 * El capo de la canción: en qué traste va, para que la tablatura, las formas
 * de los acordes y el mástil se cuenten desde él.
 *
 * **«Capo» y no «cejilla»**: en esta aplicación la cejilla es el barré de un
 * acorde (`cejillaDe`), y las dos palabras juntas en la misma pantalla serían
 * dos cosas distintas con el mismo nombre.
 *
 * **En la barra del lienzo, al lado de la banda**, y no en los ajustes: lo que
 * cambia son los números de la tablatura, que está justo debajo, y las formas
 * de los acordes de la columna de al lado, y se mira mientras se cambia. En los ajustes habría que abrir un panel, cerrarlo y
 * volver a buscar la tab para ver qué ha pasado. Y es de la canción, no de la
 * aplicación: se guarda con ella y se deshace con ella.
 *
 * **Es un `popover`** por lo mismo que la banda: la barra se desplaza de lado en
 * un teléfono y un `Disclosure` saldría recortado por ella (adr/0065).
 *
 * El botón dice lo que hay puesto —«Capo 3» o «Sin capo»—, así que el capo se
 * ve sin abrir nada.
 */
export function MandoDelCapo() {
  const capo = useCapo();
  const setCapo = useArrangementStore((state) => state.actions.setCapo);
  const panel = useId();

  return (
    <>
      <Chip
        // Lo abre el navegador por `popoverTarget`: el clic no tiene más que hacer.
        onClick={() => undefined}
        tamano="compacto"
        title="En qué traste va el capo: la tablatura y las formas de los acordes se cuentan desde él"
        popoverTarget={panel}
      >
        {capo === 0 ? 'Sin capo' : `Capo ${capo}`}
      </Chip>

      <div
        id={panel}
        popover="auto"
        aria-label="El capo"
        // Si el tabulador se sale, se cierra (adr/0084).
        onBlur={cerrarAlSalirElFoco}
        className="superficie-alta text-text backdrop:bg-night/50 m-auto w-[min(22rem,calc(100vw-1.5rem))] p-4"
      >
        <div className="flex flex-col gap-3">
          <p className="rotulo">El capo</p>

          <Field
            label="Traste del capo"
            ancho="completo"
            value={capo}
            onChange={(event) => setCapo(Number(event.target.value))}
          >
            {TRASTES.map((traste) => (
              <option key={traste} value={traste}>
                {traste === 0 ? 'Sin capo' : `Traste ${traste}`}
              </option>
            ))}
          </Field>
          {/* Lo que más sorprende del capo, dicho: **la canción no cambia de
              tono**. Aquí la canción es lo que suena, y el capo solo mueve dónde
              se toca; los números bajan y las notas siguen siendo las mismas. */}
          <p className="text-text-muted">
            Lo que suena no cambia: los trastes de la tablatura y las formas de los acordes se
            cuentan desde el capo.
          </p>
        </div>
      </div>
    </>
  );
}
