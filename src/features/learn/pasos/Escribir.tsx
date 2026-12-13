'use client';

import { useState } from 'react';

import {
  enNotacion,
  mismaNotaEscrita,
  nombreConOctava,
  type DictadoMelodico as DictadoMelodicoDef,
  type LecturaRapida as LecturaRapidaDef,
  type NotaEscrita,
} from '@core/music';
import { Button } from '@ui/Button';
import { LecturaRapida } from '@ui/ejercicios/LecturaRapida';
import { PentagramaEditable } from '@ui/ejercicios/PentagramaEditable';
import { IconoSonar } from '@ui/icons';
import { useNumeracion } from '@state/numeracion';

import type { ConSonido, PropsDelPaso } from './tipos';

/**
 * El dictado melódico escrito: suena la melodía y se escribe en el pentagrama.
 * La primera nota viene dada, como en el conservatorio, y el ritmo también: todas
 * duran lo mismo, así que lo que se escribe es la altura.
 */
export function DictadoMelodicoDelPaso({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
  onOir,
}: PropsDelPaso<DictadoMelodicoDef> & ConSonido) {
  // El nombre de cada nota lleva su octava, en la numeración elegida (adr/0177).
  const numeracion = useNumeracion();
  const [notas, setNotas] = useState<readonly (NotaEscrita | null)[]>(() =>
    ejercicio.notas.map((nota, sitio) => (sitio < ejercicio.dadas ? nota : null)),
  );
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Button onClick={() => onOir(ejercicio.oido)}>
          <IconoSonar />
          Escuchar
        </Button>
      </div>
      <PentagramaEditable
        clave={ejercicio.clave}
        armadura={ejercicio.armadura}
        notas={notas}
        fijas={ejercicio.dadas}
        onCambiar={(nuevas) => {
          setNotas(nuevas);
          onResponder({ tipo: 'notas', notas: nuevas });
        }}
        nombreDe={(nota) => enNotacion(nombreConOctava(nota, numeracion), notacion)}
        corregida={
          corregido
            ? {
                buenas: notas.map((nota, sitio) =>
                  nota === null ? false : mismaNotaEscrita(nota, ejercicio.notas[sitio]!),
                ),
              }
            : null
        }
        etiquetadaPor={etiquetadaPor}
      />
    </div>
  );
}

/** Leer deprisa: las notas una tras otra, y la marca al acabar. */
export function LecturaRapidaDelPaso({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  ahora,
}: PropsDelPaso<LecturaRapidaDef> & { readonly ahora?: () => number }) {
  return (
    <LecturaRapida
      clave={ejercicio.clave}
      notas={ejercicio.notas}
      segundos={ejercicio.segundos}
      nombreDe={(letra) => enNotacion(letra, notacion)}
      onTerminar={(letras, ms) => onResponder({ tipo: 'lectura', letras, ms })}
      onOtraVez={() => onResponder(null)}
      corregida={corregido}
      {...(ahora === undefined ? {} : { ahora })}
    />
  );
}
