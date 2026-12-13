import type { ReactNode } from 'react';

import { enlaceParaAvisarDeUnFallo, titular } from '@server/titular';

/**
 * «Avisar de un fallo»: un correo a quien publica, con el asunto y las preguntas
 * ya escritas.
 *
 * Componente de servidor porque el correo sale del entorno en cada petición
 * (`server/titular.ts`), como en el aviso legal. **Sin `TITULAR_CORREO` no pinta
 * nada**: un enlace que no lleva a nadie es peor que no tenerlo.
 *
 * Lo pintan el pie de la portada y las condiciones de uso, que son los dos sitios
 * donde se busca a quién decirle algo.
 */
export function AvisarDeUnFallo({
  className = 'enlace',
  children = 'Avisar de un fallo',
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const enlace = enlaceParaAvisarDeUnFallo(titular());
  if (enlace === null) {
    return null;
  }
  return (
    <a href={enlace} className={className}>
      {children}
    </a>
  );
}
