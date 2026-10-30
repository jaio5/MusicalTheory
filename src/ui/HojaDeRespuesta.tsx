'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from './Button';
import { IconoAcierto, IconoFallo, IconoSonar } from './icons';

/**
 * Lo que se sabe al comprobar: si fue bien y por qué.
 *
 * **La pieza no corrige**: quien la monta ya sabe si la respuesta era buena —lo
 * decide el dominio— y le pasa el resultado escrito. Al fallar se dice siempre
 * cuál era la buena, entre comillas, que puede ser una nota, un acorde o una
 * frase entera (`docs/ESTILO.md`, «Fallar dice cuál era la buena»).
 */
export type ResultadoDeRespuesta =
  | {
      readonly acierto: true;
      /** «Eso es.», «Bien oído.», «Exacto.»: rotan desde fuera para no repetirse. */
      readonly titulo?: string;
      readonly porque?: ReactNode;
    }
  | {
      readonly acierto: false;
      /** La respuesta buena, tal cual se escribe en la opción. */
      readonly buena: string;
      readonly porque?: ReactNode;
      /** Que el paso vuelve al final de la lección; se dice la primera vez y ya. */
      readonly vuelve?: boolean;
    };

/**
 * La barra de abajo de una lección: la acción mientras se contesta, y la hoja de
 * respuesta al comprobar.
 *
 * **La hoja sube desde abajo y tapa la barra, no la pregunta** (`.hoja-sube`):
 * lo que se acaba de contestar sigue a la vista, con la buena marcada, que es
 * justo lo que hay que mirar entonces. Al acertar es verde de válvula y al fallar
 * granate, y **las dos llevan forma además de color** —la marca y el texto—: el
 * verde contra el rojo es la pareja que no distingue uno de cada doce hombres. El
 * fallo no bloquea ni quita nada: «Continuar» está en el mismo sitio en los dos
 * casos, para pulsarlo sin mirar.
 *
 * **La región viva está montada desde el principio y vacía** (ESTILO: una región
 * que aparece ya llena no la anuncia nadie), y es la misma caja que se ve: dicho
 * dos veces se oiría dos veces. Al comprobar, **el foco va a «Continuar»**, así
 * que Intro comprueba y otra vez Intro sigue; lo de volver al enunciado del paso
 * nuevo es de quien cambia de paso.
 *
 * El muñeco, si va, se sienta aquí a la izquierda del porqué (`valvula`): en la
 * lección no flota ni reserva hueco en cada línea, y así habla en los dos casos
 * sin tapar nada. Lo pinta quien monta la hoja, que es quien sabe qué cara poner.
 */
export function HojaDeRespuesta({
  resultado,
  onContinuar,
  accion,
  valvula,
  onOirOtraVez,
  onExplicar,
  sinConexion = false,
  continuar = 'Continuar',
  className = '',
}: {
  /** `null` mientras se contesta: la barra enseña `accion`. */
  readonly resultado: ResultadoDeRespuesta | null;
  readonly onContinuar: () => void;
  /** Lo de la barra antes de comprobar: «Comprobar», y debajo «Ahora sin guitarra» si va. */
  readonly accion: ReactNode;
  /** El muñeco, ya con su cara; va `aria-hidden` porque lo que dice está en texto. */
  readonly valvula?: ReactNode;
  /** En una pregunta de oído: vuelve a sonar con la respuesta delante (adr/0022). */
  readonly onOirOtraVez?: () => void;
  /** Al fallar: «¿Te lo explico?» lleva al profesor. */
  readonly onExplicar?: () => void;
  /** Sin red el profesor no contesta, y su botón lo dice en vez de desaparecer. */
  readonly sinConexion?: boolean;
  readonly continuar?: string;
  /** Para colocarla: `sticky bottom-0` en la columna de la lección. */
  readonly className?: string;
}) {
  const botonesRef = useRef<HTMLDivElement>(null);
  const contestada = resultado !== null;

  // «Continuar» es el primer botón de la fila: se busca ahí y no con una
  // referencia, que `ui/Button` no reenvía.
  useEffect(() => {
    if (contestada) {
      botonesRef.current?.querySelector('button')?.focus();
    }
  }, [contestada]);

  const tono =
    resultado === null
      ? 'border-border bg-surface'
      : resultado.acierto
        ? 'hoja-sube border-tube bg-tube/15 rounded-t-lg border-t-2'
        : 'hoja-sube border-oxblood-bright bg-oxblood/10 rounded-t-lg border-t-2';

  return (
    <section
      aria-label="Respuesta"
      data-estado={resultado === null ? 'contestando' : resultado.acierto ? 'acierto' : 'fallo'}
      className={`border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${tono} ${className}`}
    >
      <div className="mx-auto flex w-full max-w-160 flex-col">
        {/* Sin respuesta, esta fila se queda sin nada y sin alto, pero montada: es
            la región viva, y una que se esconde con `display` y aparece ya llena
            no la anuncia nadie. */}
        <div className="flex gap-3">
          {contestada && valvula !== undefined && (
            <div aria-hidden className="shrink-0 self-end">
              {valvula}
            </div>
          )}
          <div role="status" aria-live="polite" className="flex min-w-0 flex-1 flex-col gap-1">
            {resultado !== null && <Texto resultado={resultado} />}
          </div>
        </div>

        {resultado === null ? (
          accion
        ) : (
          <div ref={botonesRef} className="mt-3 flex flex-wrap items-center gap-2">
            <Button className="min-w-0 flex-1" onClick={onContinuar}>
              {continuar}
            </Button>
            {onOirOtraVez && (
              <Button variant="quiet" onClick={onOirOtraVez} aria-label="Oír otra vez">
                <IconoSonar />
              </Button>
            )}
            {!resultado.acierto && (onExplicar || sinConexion) && (
              <Button
                variant="quiet"
                onClick={sinConexion ? undefined : onExplicar}
                aria-disabled={sinConexion || undefined}
              >
                {sinConexion ? 'Sin conexión' : '¿Te lo explico?'}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Texto({ resultado }: { readonly resultado: ResultadoDeRespuesta }) {
  return (
    <>
      <p
        className={`titulo-apartado flex items-center gap-2 ${
          resultado.acierto ? 'text-tube-bright' : 'text-oxblood-bright'
        }`}
      >
        <span
          aria-hidden
          className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${
            resultado.acierto ? 'border-tube-bright' : 'border-oxblood-bright'
          }`}
        >
          {resultado.acierto ? <IconoAcierto /> : <IconoFallo />}
        </span>
        {resultado.acierto ? (resultado.titulo ?? 'Eso es.') : `La buena era «${resultado.buena}».`}
      </p>
      {resultado.porque !== undefined && <p>{resultado.porque}</p>}
      {!resultado.acierto && resultado.vuelve && (
        <p className="text-text-muted">Vuelve al final de la lección.</p>
      )}
    </>
  );
}
