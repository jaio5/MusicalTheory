import Link from 'next/link';

import { estiloBoton } from '@ui/Button';
import { Screen } from '@ui/Screen';

/**
 * Lo que se dice ante una dirección que no lleva a ninguna parte: qué ha pasado
 * y por dónde se sigue.
 *
 * Lo pintan los dos `not-found.tsx`, el de la raíz y el de `(marco)`, y por eso
 * vive aparte: estaba copiado en los dos. Las tres salidas son las tres cosas
 * que se vienen a hacer aquí, y la primera es el camino: quien llega perdido
 * casi nunca quería la portada.
 *
 * **Con la cabecera compacta de la aplicación** (adr/0142), y la línea en un
 * renglón: que lo de antes sigue estando y se entra por otro sitio ya lo dicen
 * las tres salidas.
 */
export function LaDireccionNoExiste() {
  return (
    <Screen
      cabecera="compacta"
      title="Esta dirección no existe"
      lead="Puede que el enlace sea viejo o que sobre una letra."
      ancho="lectura"
    >
      <div className="flex flex-wrap gap-2">
        <Link href="/aprender" className={estiloBoton('primary')}>
          Ir al camino
        </Link>
        <Link href="/componer" className={estiloBoton('quiet')}>
          Componer
        </Link>
        <Link href="/" className={estiloBoton('quiet')}>
          La portada
        </Link>
      </div>
    </Screen>
  );
}
