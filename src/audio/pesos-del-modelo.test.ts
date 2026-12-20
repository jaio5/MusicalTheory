import { afterEach, describe, expect, it, vi } from 'vitest';

import { RUTA_DE_LOS_PESOS, olvidarLosPesos, pesosDelModelo } from './pesos-del-modelo';

function respuesta(ok: boolean, bytes = new ArrayBuffer(8)): Response {
  return { ok, arrayBuffer: () => Promise.resolve(bytes) } as Response;
}

afterEach(() => {
  olvidarLosPesos();
  vi.unstubAllGlobals();
});

describe('pesosDelModelo', () => {
  it('los pide al propio sitio y devuelve lo que llegue', async () => {
    const bytes = new ArrayBuffer(16);
    const pedir = vi.fn().mockResolvedValue(respuesta(true, bytes));

    expect(await pesosDelModelo(pedir)).toBe(bytes);
    expect(pedir).toHaveBeenCalledWith(RUTA_DE_LOS_PESOS);
  });

  it('los pide una vez: la segunda grabación no vuelve a bajarlos', async () => {
    const pedir = vi.fn().mockResolvedValue(respuesta(true));

    const [uno, otro] = await Promise.all([pesosDelModelo(pedir), pesosDelModelo(pedir)]);
    await pesosDelModelo(pedir);

    expect(otro).toBe(uno);
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('si el servidor no los tiene, nulo, y la próxima vez lo intenta de nuevo', async () => {
    const pedir = vi
      .fn()
      .mockResolvedValueOnce(respuesta(false))
      .mockResolvedValue(respuesta(true));

    expect(await pesosDelModelo(pedir)).toBeNull();
    expect(await pesosDelModelo(pedir)).not.toBeNull();
    expect(pedir).toHaveBeenCalledTimes(2);
  });

  it('sin red no rechaza: nulo', async () => {
    const pedir = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(pesosDelModelo(pedir)).resolves.toBeNull();
  });

  it('si pedir lanza en el acto, tampoco rechaza', async () => {
    const pedir = vi.fn(() => {
      throw new TypeError('Invalid URL');
    });

    await expect(pesosDelModelo(pedir as unknown as typeof fetch)).resolves.toBeNull();
  });

  it('sin decirle con qué, usa el fetch del navegador', async () => {
    const pedir = vi.fn().mockResolvedValue(respuesta(true));
    vi.stubGlobal('fetch', pedir);

    await pesosDelModelo();

    expect(pedir).toHaveBeenCalledWith(RUTA_DE_LOS_PESOS);
  });
});
