'use client';

import { useId } from 'react';

import { STYLE_GROUPS, STYLES, type PistasDeLaBanda, type StyleId } from '@core/music';
import { useSessionStore } from '@state/session-store';
import { volumenDeLaPista } from '@state/workspace';
import { Chip } from '@ui/Chip';
import { Field } from '@ui/Field';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

const PISTAS: ReadonlyArray<{ id: keyof PistasDeLaBanda; nombre: string }> = [
  { id: 'bateria', nombre: 'Batería' },
  { id: 'bajo', nombre: 'Bajo' },
  { id: 'acompanamiento', nombre: 'Acompañamiento' },
];

/**
 * La banda: que suene una base debajo de la canción, con el estilo que tenga
 * (adr/0170).
 *
 * **Es un `popover` y no un `Disclosure`** porque vive en la barra del lienzo,
 * que en un teléfono se desplaza de lado (adr/0065): el panel de un `Disclosure`
 * saldría recortado por la propia barra.
 *
 * **El estilo es el de la canción**, el mismo de Ajustes: cambiarlo aquí cambia
 * también lo que se propone en Ideas, y se dice debajo para que no sorprenda.
 * Las pistas se apagan sueltas; sin acompañamiento queda la batería y el bajo,
 * que es lo que se quiere para tocar uno mismo la guitarra encima.
 *
 * **Las pistas se oyen al momento**, también a mitad de canción: se programan
 * las tres y el interruptor mueve su volumen (adr/0227). Encender la banda o
 * cambiar de estilo cambia lo programado, y la canción sigue desde donde va con
 * lo nuevo (adr/0304); grabando encima, no.
 */
export function MandoDeLaBanda() {
  const banda = useSessionStore((state) => state.banda);
  const styleId = useSessionStore((state) => state.styleId);
  const acciones = useSessionStore((state) => state.actions);
  const panel = useId();

  const nombre = STYLES[styleId].name;

  return (
    <>
      <Chip
        // Lo abre el navegador por `popoverTarget`: el clic no tiene más que hacer.
        onClick={() => undefined}
        tamano="compacto"
        title="La batería, el bajo y el acompañamiento que tocan debajo"
        ariaLabel={banda.encendida ? `Banda: ${nombre}, encendida` : 'Banda, apagada'}
        popoverTarget={panel}
      >
        {banda.encendida ? `Banda: ${nombre}` : 'Banda'}
      </Chip>

      <div
        id={panel}
        popover="auto"
        aria-label="La banda"
        // Si el tabulador se sale, se cierra (adr/0084).
        onBlur={cerrarAlSalirElFoco}
        className="superficie-alta text-text backdrop:bg-night/50 m-auto w-[min(22rem,calc(100vw-1.5rem))] p-4"
      >
        <div className="flex flex-col gap-3">
          <p className="rotulo">La banda</p>

          <Chip
            onClick={() => acciones.setBanda({ ...banda, encendida: !banda.encendida })}
            pressed={banda.encendida}
          >
            {banda.encendida ? 'Toca debajo de la canción' : 'Que toque debajo de la canción'}
          </Chip>

          <Field
            label="Estilo"
            compact
            value={styleId}
            onChange={(event) => acciones.setStyle(event.target.value as StyleId)}
          >
            {STYLE_GROUPS.map((grupo) => (
              <optgroup key={grupo.name} label={grupo.name}>
                {grupo.ids.map((id) => (
                  <option key={id} value={id}>
                    {STYLES[id].name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Field>
          <p className="text-text-muted">
            Es el estilo de la canción: también cambia lo que te propone Ideas.
          </p>

          {/* Cada pista, con su interruptor y su volumen al lado (adr/0244): el
              interruptor la quita y la pone, y el volumen la deja detrás o delante. */}
          <div role="group" aria-label="Qué pistas suenan" className="flex flex-col gap-1">
            {PISTAS.map((pista) => {
              const volumen = Math.round(volumenDeLaPista(banda, pista.id) * 100);
              return (
                <div key={pista.id} className="flex items-center gap-3">
                  <Chip
                    onClick={() =>
                      acciones.setBanda({
                        ...banda,
                        pistas: { ...banda.pistas, [pista.id]: !banda.pistas[pista.id] },
                      })
                    }
                    pressed={banda.pistas[pista.id]}
                    disabled={!banda.encendida}
                    tone="quiet"
                    tamano="compacto"
                    className="w-[9.5rem] shrink-0"
                  >
                    {pista.nombre}
                  </Chip>
                  <input
                    aria-label={`Volumen: ${pista.nombre}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={volumen}
                    disabled={!banda.encendida || !banda.pistas[pista.id]}
                    onChange={(evento) =>
                      acciones.setBanda({
                        ...banda,
                        volumenes: {
                          ...banda.volumenes,
                          [pista.id]: Number(evento.target.value) / 100,
                        },
                      })
                    }
                    aria-valuetext={`${volumen} por ciento`}
                    className="accent-brass min-h-tap min-w-0 flex-1 disabled:opacity-50"
                  />
                </div>
              );
            })}
          </div>
          <p className="text-text-muted">
            Sin acompañamiento, la guitarra la pones tú. Todo se oye al momento, también a mitad de
            canción.
          </p>
        </div>
      </div>
    </>
  );
}
