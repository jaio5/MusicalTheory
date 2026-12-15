'use client';

import { CuerdasDeLaAfinacion, Tuner, TuningPicker } from '@features/tuner';
import { useSessionStore } from '@state/session-store';
import { Disclosure } from '@ui/Disclosure';
import { WorkHeader } from '@ui/Screen';
import { Segmentado } from '@ui/Segmentado';
import { TUNINGS } from '@core/instrument';

import { lazy, Suspense, useState } from 'react';

/*
  **El metrónomo y la cejilla llegan al pedirlos** (adr/0211). Quien abre esta
  pantalla viene casi siempre a afinar, y la cejilla se trae el almacén de la
  canción: en diferido, el afinador pesa lo que pesaba.
*/
const MetronomoEntero = lazy(() =>
  import('@features/metronome/MetronomoEntero').then((modulo) => ({
    default: modulo.MetronomoEntero,
  })),
);
const Cejilla = lazy(() =>
  import('@features/arrange/Cejilla').then((modulo) => ({ default: modulo.Cejilla })),
);

type Herramienta = 'afinador' | 'metronomo' | 'cejilla';

const HERRAMIENTAS: ReadonlyArray<{ readonly valor: Herramienta; readonly texto: string }> = [
  { valor: 'afinador', texto: 'Afinador' },
  { valor: 'metronomo', texto: 'Metrónomo' },
  { valor: 'cejilla', texto: 'Cejilla' },
];

/**
 * Las herramientas de quien toca, una cada vez: afinador, metrónomo y cejilla
 * ([adr/0211](../../../docs/adr/0211-las-herramientas-son-una-pantalla-con-pestanas.md)).
 *
 * Se entra por el afinador, que sigue siendo las seis cuerdas, la afinación y el
 * botón de escuchar y nada más: ni tonalidad, ni acordes, ni sugerencias. Lo
 * demás no se ve hasta que se cambia de pestaña.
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
  const [herramienta, setHerramienta] = useState<Herramienta>('afinador');

  /*
    **El micro no se cierra al cambiar de pestaña**, como no se cierra al cambiar
    de pantalla: es uno, y se ve y se apaga en la barra de arriba (adr/0079). El
    afinador se queda montado y escondido, con las cuerdas que ya iban afinadas
    apuntadas para cuando se vuelva.
  */
  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader title="Herramientas" />
      {/*
        **Una sola columna, en el centro: el aparato, la afinación y el botón**
        ([adr/0144](../../../docs/adr/0144-afinador-profesor-y-legales.md)).

        Iban en dos columnas: el selector, su frase y las cuerdas a la izquierda,
        y a la derecha una tarjeta con un dibujo de micro, un título, treinta
        palabras y el botón. A 1440 dejaban doscientos píxeles muertos arriba y
        una caja dentro de la columna para decir lo que las cuerdas ya decían.
        Ahora las seis cuerdas son el aparato, la afinación es una línea que se
        abre si hay que cambiarla —se elige una vez, como la tonalidad en
        componer— y debajo va «Escuchar la guitarra». Escuchando, el orden
        cambia: la nota sube arriba del todo, con las cuerdas debajo (adr/0212).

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
        <Segmentado
          etiqueta="Herramientas"
          opciones={HERRAMIENTAS}
          valor={herramienta}
          onCambiar={setHerramienta}
          className="mx-auto mb-6 shrink-0"
        />
        {herramienta !== 'afinador' && (
          <div className="mx-auto w-full max-w-2xl">
            <Suspense fallback={null}>
              {herramienta === 'metronomo' ? <MetronomoEntero /> : <Cejilla />}
            </Suspense>
          </div>
        )}
        <div
          data-tour="afinar-afinador"
          hidden={herramienta !== 'afinador'}
          className={`mx-auto w-full max-w-2xl ${escuchando ? '' : 'my-auto'}`}
        >
          {/*
            **Escuchando, la nota va arriba y las cuerdas debajo de ella**
            (adr/0212). Parado, el orden de siempre: cuerdas, afinación y botón.
            Las coloca el afinador, que las reordena sin desmontarlas: las
            cuerdas recuerdan cuáles van ya afinadas.
          */}
          <Tuner
            suelto
            aparato={<CuerdasDeLaAfinacion />}
            ajustes={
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
            }
          />
        </div>
      </div>
    </div>
  );
}
