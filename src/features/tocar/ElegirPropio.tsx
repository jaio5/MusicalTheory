'use client';

/**
 * Elegir el vídeo o el sonido del equipo con el que se toca una canción
 * (adr/0219). Se usa al montarla y al abrir una guardada, que guarda todo menos
 * eso (adr/0220).
 */

import { useId, useState } from 'react';

import { Aviso } from '@ui/Aviso';

/** Medio giga: una canción grabada en vídeo cabe, y una película no. */
const MAX_PROPIO = 512 * 1024 * 1024;

export function ElegirPropio({
  rotulo,
  alElegir,
}: {
  readonly rotulo: string;
  /** Con el fichero elegido, o con nulo si se quita o no vale. */
  readonly alElegir: (propio: File | null) => void;
}) {
  const id = useId();
  const [malo, setMalo] = useState<string | null>(null);

  function elegir(elegido: File | undefined): void {
    const pesaDeMas = elegido !== undefined && elegido.size > MAX_PROPIO;
    setMalo(pesaDeMas ? 'Ese fichero pesa demasiado para tocar con él.' : null);
    alElegir(elegido === undefined || pesaDeMas ? null : elegido);
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-display">
        {rotulo}
      </label>
      <input
        id={id}
        type="file"
        accept="video/*,audio/*"
        className="file:bg-surface-raised file:text-text file:border-border file:h-tap file:mr-3 file:cursor-pointer file:rounded-md file:border file:px-5 file:font-semibold"
        onChange={(e) => elegir(e.target.files?.[0])}
      />
      <p className="text-text-muted">
        Suena desde este aparato y no sube a ningún sitio. Si guardas la canción, se guarda sin él y
        al abrirla te lo vuelve a pedir.
      </p>
      {malo !== null && <Aviso mensaje={malo} />}
    </div>
  );
}
