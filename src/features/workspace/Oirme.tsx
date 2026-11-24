'use client';

import { useEffect, useState } from 'react';

import { useOirme } from '@state/oirme';
import { confirmarOirme, latenciaDeOirmeMs, pulsarOirme } from '@state/use-listening';

/** Cada cuánto se vuelve a leer la latencia: `outputLatency` cambia mientras suena. */
const CADA_CUANTO_LA_LATENCIA_MS = 1000;

/**
 * **El interruptor «Oírme»**, junto al medidor de nivel
 * ([adr/0189](../../../docs/adr/0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md)).
 *
 * Con la guitarra por cable a una tarjeta (adr/0188) no se oye nada si la tarjeta
 * no lo devuelve: la pastilla no suena sola. Esto devuelve lo que entra por los
 * auriculares, sin el filtro del análisis.
 *
 * - **Apagado de fábrica y al recargar**, y al encenderlo dice que hace falta
 *   llevar auriculares: por los altavoces, lo que suena vuelve a entrar por el
 *   micro y se acopla.
 * - **Con la entrada del propio ordenador pide confirmarlo antes**, y se apaga
 *   solo si la entrada pasa a serlo (`state/oirme.ts`).
 * - **Volumen propio**, y la latencia que dice el navegador, si la dice.
 * - **En el escritorio no se ofrece y se dice por qué**: la cola del programa
 *   llega tarde.
 *
 * `activo` es lo del medidor —lista abierta y micro escuchando—: solo entonces
 * se lee la latencia.
 */
export function Oirme({ activo }: { readonly activo: boolean }) {
  const encendido = useOirme((estado) => estado.encendido);
  const volumen = useOirme((estado) => estado.volumen);
  const porConfirmar = useOirme((estado) => estado.porConfirmar);
  const disponible = useOirme((estado) => estado.disponible);
  const anuncio = useOirme((estado) => estado.anuncio);
  const [latencia, setLatencia] = useState<number | null>(null);

  // Lo guardado, después de pintar: leerlo en el render daría un HTML distinto en
  // el servidor.
  useEffect(() => {
    if (!useOirme.getState().cargado) {
      useOirme.getState().acciones.cargar();
    }
  }, []);

  useEffect(() => {
    if (!activo || !encendido) {
      return;
    }
    const leer = () => setLatencia(latenciaDeOirmeMs());
    leer();
    const reloj = setInterval(leer, CADA_CUANTO_LA_LATENCIA_MS);
    return () => {
      clearInterval(reloj);
      setLatencia(null);
    };
  }, [activo, encendido]);

  if (!disponible) {
    return (
      <div className="mt-3 flex flex-col gap-1" data-oirme>
        <p className="rotulo">Oírme</p>
        <p className="text-text-muted">
          En el programa de escritorio no se puede: el sonido llega con al menos 50 ms de retraso, y
          oírse tan tarde estorba al tocar. Si tu tarjeta deja oírse por ella, usa eso.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-2" data-oirme>
      <button
        type="button"
        role="switch"
        aria-checked={encendido}
        onClick={pulsarOirme}
        className={`min-h-tap flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 transition-colors ${
          encendido
            ? 'bg-surface text-brass-bright piloto'
            : 'text-text hover:bg-surface hover:text-brass-bright'
        }`}
      >
        <span>Oírme</span>
        <span aria-hidden="true" className="text-text-muted">
          {encendido ? 'Encendido' : 'Apagado'}
        </span>
      </button>

      {/* Montada siempre y antes de su frase, para que se lea (adr/0084). */}
      <div aria-live="polite" className="flex flex-col gap-2">
        {porConfirmar && (
          <>
            <p className="text-brass-bright">
              Suena por el micro del propio ordenador: con altavoces se acopla y pita. Enciéndelo
              solo con auriculares.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={confirmarOirme}
                className="min-h-tap border-border-strong bg-surface text-text hover:border-brass-dim cursor-pointer rounded-md border px-3"
              >
                Llevo auriculares
              </button>
              <button
                type="button"
                onClick={() => useOirme.getState().acciones.apagar()}
                className="min-h-tap text-text-muted hover:text-text cursor-pointer rounded-md px-3"
              >
                Ahora no
              </button>
            </div>
          </>
        )}
        {encendido && (
          <p className="text-brass-bright">
            Con auriculares: por los altavoces, lo que suena vuelve a entrar por el micro y se
            acopla.
          </p>
        )}
        {!encendido && anuncio !== '' && <p className="text-brass-bright">{anuncio}</p>}
      </div>

      {encendido && (
        <>
          <label className="flex items-center gap-3">
            <span>Volumen</span>
            <input
              // Empieza por lo que se lee al lado (WCAG 2.5.3) y dice de qué.
              aria-label="Volumen de oírme"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(volumen * 100)}
              onChange={(evento) =>
                useOirme.getState().acciones.ponerVolumen(Number(evento.target.value) / 100)
              }
              aria-valuetext={`${Math.round(volumen * 100)} por ciento`}
              className="accent-brass min-h-tap flex-1"
            />
          </label>
          {latencia !== null && (
            <p className="text-text-muted" data-latencia-de-oirme>
              Te oyes con unos {Math.round(latencia)} ms de retraso, según el navegador.
            </p>
          )}
        </>
      )}

      <p className="text-text-muted">
        Si tu tarjeta deja oírse por ella (monitorización directa), mejor apagado: te oirías dos
        veces.
      </p>
    </div>
  );
}
