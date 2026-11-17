import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Tu suscripción desde «Cuenta»: que haga falta sesión, que cada acción vaya al
 * cobrador con la cuenta de la sesión y que lo que conteste se traduzca sin
 * repetir lo que dijo la pasarela.
 */

const currentSession = vi.fn();
const esperaPorFrecuencia = vi.fn<() => Promise<number | null>>();
const cobrador = {
  estado: vi.fn(),
  programarBaja: vi.fn<(i: { userId: string; seguir: boolean }) => Promise<{ ok: boolean }>>(),
  desistir: vi.fn(),
};

vi.mock('@server/entitlements', () => ({ currentSession: () => currentSession() }));
vi.mock('@server/billing', () => ({ billing: () => cobrador }));
vi.mock('@server/rate-limit-db', () => ({ esperaPorFrecuencia: () => esperaPorFrecuencia() }));

const { GET, POST } = await import('./route');

function pedir(body: unknown): Request {
  return new Request('http://x/api/suscripcion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function leer(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  currentSession.mockReset();
  currentSession.mockResolvedValue({ userId: 'u1', account: { plan: 'medio' } });
  esperaPorFrecuencia.mockReset();
  esperaPorFrecuencia.mockResolvedValue(null);
  cobrador.estado.mockReset();
  cobrador.programarBaja.mockReset();
  cobrador.programarBaja.mockResolvedValue({ ok: true });
  cobrador.desistir.mockReset();
});

describe('cómo está', () => {
  it('viva, con las fechas en ISO', async () => {
    cobrador.estado.mockResolvedValue({
      kind: 'viva',
      seCancelaEl: new Date('2026-12-17T09:00:00Z'),
      renuevaEl: null,
      desistirHasta: null,
    });
    expect(await leer(await GET())).toEqual({
      status: 200,
      body: {
        estado: 'viva',
        seCancelaEl: '2026-12-17T09:00:00.000Z',
        renuevaEl: null,
        desistirHasta: null,
      },
    });
    expect(cobrador.estado).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('sin suscripción o sin saber, solo el estado', async () => {
    cobrador.estado.mockResolvedValue({ kind: 'sin-suscripcion' });
    expect((await leer(await GET())).body).toEqual({ estado: 'sin-suscripcion' });
  });

  it('sin sesión, nada', async () => {
    currentSession.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect((await POST(pedir({ accion: 'cancelar' }))).status).toBe(401);
    expect(cobrador.estado).not.toHaveBeenCalled();
  });
});

describe('cancelar y deshacerlo', () => {
  it('cancelar programa la baja; seguir la deshace; con la cuenta de la sesión', async () => {
    expect((await leer(await POST(pedir({ accion: 'cancelar', userId: 'otro' })))).body).toEqual({
      ok: true,
    });
    expect(cobrador.programarBaja).toHaveBeenLastCalledWith({ userId: 'u1', seguir: false });
    await POST(pedir({ accion: 'seguir' }));
    expect(cobrador.programarBaja).toHaveBeenLastCalledWith({ userId: 'u1', seguir: true });
  });

  it('si la pasarela no lo hace, 502', async () => {
    cobrador.programarBaja.mockResolvedValue({ ok: false });
    const { status, body } = await leer(await POST(pedir({ accion: 'cancelar' })));
    expect(status).toBe(502);
    expect((body['error'] as { code: string }).code).toBe('no-hecho');
  });

  it('una acción que no existe no hace nada', async () => {
    expect((await POST(pedir({ accion: 'regalar' }))).status).toBe(400);
    expect(cobrador.programarBaja).not.toHaveBeenCalled();
  });

  it('con demasiadas seguidas, espera', async () => {
    esperaPorFrecuencia.mockResolvedValue(30);
    expect((await POST(pedir({ accion: 'cancelar' }))).status).toBe(429);
    expect(cobrador.programarBaja).not.toHaveBeenCalled();
  });
});

describe('desistir', () => {
  it('hecho, con lo devuelto', async () => {
    cobrador.desistir.mockResolvedValue({ kind: 'hecho', devuelto: 466 });
    expect((await leer(await POST(pedir({ accion: 'desistir' })))).body).toEqual({
      ok: true,
      devuelto: 466,
    });
    expect(cobrador.desistir).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('fuera de plazo es 409 y dice qué se puede hacer; un fallo, 502', async () => {
    cobrador.desistir.mockResolvedValueOnce({ kind: 'fuera-de-plazo' });
    const fuera = await leer(await POST(pedir({ accion: 'desistir' })));
    expect(fuera.status).toBe(409);
    expect(JSON.stringify(fuera.body)).toContain('Puedes cancelar');

    cobrador.desistir.mockResolvedValueOnce({ kind: 'error' });
    expect((await POST(pedir({ accion: 'desistir' }))).status).toBe(502);
  });
});
