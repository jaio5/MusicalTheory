'use client';

import { useEffect, useRef, useState } from 'react';

import { crearMedidorDeNivel } from '@core/nivel-de-entrada';
import { escucharElPicoDeLaEntrada } from '@state/use-listening';

/**
 * **Cuánto entra por el micro, y si satura**, en la lista del mando del micro
 * ([adr/0187](../../../docs/adr/0187-el-canal-de-la-tarjeta-y-su-nivel.md)).
 *
 * Con una tarjeta de sonido, la ganancia la pone quien toca con una rueda, y la
 * única manera de ponerla bien es ver el nivel mientras se toca fuerte: si el
 * pico llega al techo, la tarjeta recorta, y lo recortado ni se oye bien ni se
 * analiza bien. El pico lo mide el worklet sobre la señal cruda
 * (`audio/procesador-de-tono.ts`).
 *
 * **La barra se mueve sin pasar por React**: veinte picos por segundo son veinte
 * renders de la lista entera, y el medidor solo cambia un ancho. Lo que sí pasa
 * por React es el aviso de saturación, que cambia una vez cada mucho.
 *
 * Solo escucha mientras está `activo` —con la lista abierta y el micro
 * escuchando—: cerrado, no hay nada que pintar.
 */
export function MedidorDeNivel({ activo }: { readonly activo: boolean }) {
  const barra = useRef<HTMLSpanElement>(null);
  const [satura, setSatura] = useState(false);
  const [hayPico, setHayPico] = useState(false);

  useEffect(() => {
    if (!activo) {
      return;
    }
    const medir = crearMedidorDeNivel();
    const baja = escucharElPicoDeLaEntrada((pico) => {
      const lectura = medir(pico, performance.now());
      barra.current?.style.setProperty('width', `${Math.round(lectura.ancho * 100)}%`);
      setHayPico(true);
      setSatura(lectura.satura);
    });
    return () => {
      baja();
      setHayPico(false);
      setSatura(false);
    };
  }, [activo]);

  return (
    <div className="mt-3 flex flex-col gap-1" data-medidor-de-nivel>
      <p className="rotulo">Nivel</p>
      {/* Un `meter` no: su valor tendría que cambiar veinte veces por segundo y
          lo leería un lector de pantalla. Lo que se dice es el aviso. */}
      <span aria-hidden="true" className="hueco block h-2 w-full overflow-hidden rounded-sm">
        <span
          ref={barra}
          className={`block h-full w-0 transition-[width] duration-75 ${
            satura ? 'bg-oxblood' : 'bg-tube'
          }`}
        />
      </span>
      <p role="status" className={satura ? 'text-oxblood-bright' : 'text-text-muted'}>
        {satura
          ? 'Satura: baja la ganancia de la tarjeta hasta que deje de avisar.'
          : hayPico
            ? 'Toca fuerte: la barra no debería llegar al final.'
            : 'El nivel sale mientras se escucha.'}
      </p>
    </div>
  );
}
