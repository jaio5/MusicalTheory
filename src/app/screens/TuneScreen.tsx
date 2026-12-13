'use client';

import { CuerdasDeLaAfinacion, Tuner, TuningPicker } from '@features/tuner';
import { useSessionStore } from '@state/session-store';
import { Disclosure } from '@ui/Disclosure';
import { WorkHeader } from '@ui/Screen';
import { TUNINGS } from '@core/instrument';

/**
 * Afinar y nada más: las seis cuerdas, la afinación y el botón de escuchar.
 *
 * Aquí no hay tonalidad, ni acordes, ni sugerencias. Quien viene a afinar viene
 * a eso, y cada cosa de más es una cosa que estorba.
 */
export function TuneScreen() {
  // Desde que se pide el micro, y no desde que llega. El permiso tarda más de
  // medio segundo, y lo que se recoloca pasado ese plazo ya no cuenta como
  // respuesta al clic: dejar de centrar al llegar el micro medía hasta 0,24 de
  // CLS en un teléfono. Recolocándolo al pulsar, el salto es el que se ha pedido
  // (adr/0061).
  const estado = useSessionStore((state) => state.listening);
  const escuchando = estado === 'listening' || estado === 'requesting';
  const tuningId = useSessionStore((state) => state.tuningId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader title="Afinar" />
      {/*
        **Una sola columna, en el centro: el aparato, la afinación y el botón**
        ([adr/0144](../../../docs/adr/0144-afinador-profesor-y-legales.md)).

        Iban en dos columnas: el selector, su frase y las cuerdas a la izquierda,
        y a la derecha una tarjeta con un dibujo de micro, un título, treinta
        palabras y el botón. A 1440 dejaban doscientos píxeles muertos arriba y
        una caja dentro de la columna para decir lo que las cuerdas ya decían.
        Ahora las seis cuerdas son el aparato, la afinación es una línea que se
        abre si hay que cambiarla —se elige una vez, como la tonalidad en
        componer— y debajo va «Escuchar la guitarra». Escuchando, la nota sale
        debajo de todo eso, en el mismo sitio del árbol y con el mismo ancho: lo
        de arriba no se mueve al empezar.

        **Las cuerdas fuera de lo que se pliega**: es lo que se mira mientras se
        afina, y plegadas con la afinación no se veía cuáles iban ya.

        **Parado, centrado de verdad, y no solo a lo ancho**, con `my-auto` en el
        hijo y no `justify-center` en la caja que se desplaza: con
        `justify-content: center`, cuando el contenido no cabe se sale por los dos
        lados y el desplazamiento no llega a lo que sobra. Con el margen
        automático se centra cuando sobra sitio y se desplaza cuando falta.

        **Escuchando, se queda arriba** ([adr/0061](../../../docs/adr/0061-el-afinador-no-se-mueve-mientras-escucha.md)).
        Centrado, cualquier cosa que creciera dentro —la primera nota, un aviso—
        empujaba el bloque entero la mitad hacia arriba y la otra mitad hacia
        abajo, y eso medía entre 0,19 y 0,31 de CLS. Se suelta al pedir el micro
        y no al tenerlo: lo que se recoloca pasado el medio segundo del clic ya no
        cuenta como respuesta a él.
      */}
      <div className="px-margen flex grow flex-col overflow-y-auto py-6">
        <div
          data-tour="afinar-afinador"
          className={`mx-auto flex w-full max-w-2xl flex-col gap-4 ${escuchando ? '' : 'my-auto'}`}
        >
          <CuerdasDeLaAfinacion />
          <Disclosure
            summary={
              <>
                Afinación: <span className="text-brass-bright">{TUNINGS[tuningId].name}</span>
              </>
            }
          >
            <div className="pt-3 pb-1">
              <TuningPicker />
            </div>
          </Disclosure>
          <div className="mt-2 min-w-0">
            <Tuner suelto />
          </div>
        </div>
      </div>
    </div>
  );
}
