'use client';

import { useState } from 'react';

import { Aviso } from './Aviso';
import { Button } from './Button';

/**
 * «Mandar el enlace otra vez», para confirmar el correo.
 *
 * Sale donde la IA dice que no por el correo sin confirmar —el profesor y las
 * salidas— y en la cuenta. Está en `ui/` porque lo necesitan dos features y una
 * pantalla, y un feature no importa de otro. **No sabe a quién llama**: la
 * petición entra por `mandar`, que pone quien la monta desde `state/`. `ui/` no
 * habla con el servidor (adr/0124).
 *
 * Lo que contesta se lee debajo, salga bien o mal, porque las dos cosas se
 * arreglan distinto: «te hemos mandado otro» es ir al buzón, y «demasiados
 * seguidos» es esperar.
 */
export function MandarOtraVez({
  mandar,
  className = '',
}: {
  readonly mandar: () => Promise<{ readonly ok: boolean; readonly message: string }>;
  readonly className?: string;
}) {
  const [trabajando, setTrabajando] = useState(false);
  const [respuesta, setRespuesta] = useState<{ ok: boolean; message: string } | null>(null);

  async function pulsar(): Promise<void> {
    setTrabajando(true);
    try {
      setRespuesta(await mandar());
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className={className}>
      <Button variant="quiet" tamano="compacto" cargando={trabajando} onClick={() => void pulsar()}>
        Mandarme el enlace otra vez
      </Button>
      <Aviso
        className="mt-1"
        mensaje={respuesta?.message ?? null}
        tono={respuesta?.ok === true ? 'hecho' : 'error'}
      />
    </div>
  );
}
