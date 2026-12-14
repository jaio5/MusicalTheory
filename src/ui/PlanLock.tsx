'use client';

import { needsPlanMessage, type Plan } from '@core/billing';

import { PlansLink } from './PlansLink';

/**
 * El candado que dice cómo se abre.
 *
 * Un candado que solo dice «no puedes» es una pared. Este dice qué falta, cuánto
 * cuesta y lleva al sitio donde se cambia, que son las tres cosas que se van a
 * preguntar a continuación.
 *
 * Lleva a `/planes`, donde están las tarjetas con lo que incluye cada plan,
 * y no a `/cuenta`: quien se topa con un candado no viene a mirar quién es,
 * viene a ver qué tiene que pagar para abrirlo.
 *
 * Está en `ui/` y no dentro de un feature porque lo necesitan varios —aprender,
 * las salidas y las canciones—, y un feature no importa de otro. Es tonto a propósito: no
 * sabe quién eres, se lo dicen. La frase la escribe `core/billing`, que es la
 * misma que usan las rutas al rechazar una petición, y por eso la pantalla no
 * puede prometer lo que el servidor niega.
 */
export function PlanLock({
  needed,
  what,
  signedIn,
  plural = false,
  compact = false,
  secundario = false,
}: {
  /** El plan más barato que lo incluye, o nulo si no lo incluye ninguno. */
  readonly needed: Plan | null;
  /** El sujeto de la frase, escrito entero: «Las ideas para tu canción». */
  readonly what: string;
  readonly signedIn: boolean;
  /** Si ese sujeto es plural, para que el verbo concuerde. */
  readonly plural?: boolean;
  readonly compact?: boolean;
  /**
   * Que su botón no compita con la acción de la pantalla (adr/0204): el aviso
   * sigue siendo un apartado entero, pero la pantalla ya tiene su botón principal.
   */
  readonly secundario?: boolean;
}) {
  return (
    <div className={`superficie-viva ${compact ? 'px-2 py-1.5' : 'p-4 md:p-5'}`} role="note">
      <p className="text-text">{needsPlanMessage(needed, what, plural)}</p>
      {/* Compacto es una fila estrecha dentro de otra cosa; ahí el botón se come
          la fila y la palabra suelta hace el trabajo. En el resto, esto **es** la
          acción de la pantalla y se ve como tal. */}
      <PlansLink
        tono={compact ? 'enlace' : secundario ? 'boton-discreto' : 'boton'}
        className="mt-2 inline-flex"
      />
      {/* Sin cuenta hace falta una, pero no se manda a otra pantalla a por ella:
          se entra desde la misma ventana del plan, sin perder por dónde ibas.
          A la letra del cuerpo, y no en la fila compacta, donde no cabe: a 12 px
          era la línea que nadie leía (adr/0142). */}
      {!signedIn && !compact && (
        <p className="text-text-muted mt-2">
          El plan va con una cuenta, y se entra desde ahí mismo.
        </p>
      )}
    </div>
  );
}
