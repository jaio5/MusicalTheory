import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_TUTORIALES } from '@core/tutorial';

const currentSession = vi.fn();
const listar = vi.fn();
const leerUno = vi.fn();
const crear = vi.fn();
const retocar = vi.fn();
const borrar = vi.fn();
const freno = vi.fn();

vi.mock('@server/entitlements', () => ({ currentSession: () => currentSession() }));
vi.mock('@server/tope-por-cuenta', () => ({
  TOPE_DE_TUTORIALES: { limit: 20, windowMs: 60_000 },
  frenoPorCuenta: (...a: unknown[]) => freno(...a),
}));
vi.mock('@server/tutoriales-repo', () => ({
  listarTutoriales: (...a: unknown[]) => listar(...a),
  leerTutorial: (...a: unknown[]) => leerUno(...a),
  crearTutorial: (...a: unknown[]) => crear(...a),
  retocarTutorial: (...a: unknown[]) => retocar(...a),
  borrarTutorial: (...a: unknown[]) => borrar(...a),
}));

const { GET, POST, PUT, DELETE } = await import('./route');

const SESION = { userId: 'u1', account: { plan: 'basico' } };
const RESUMEN = { titulo: 'La de prueba', video: 'aqz-KE-bpKQ', inicioMs: 1200, ritmo: 1 };
const ENTERA = { ...RESUMEN, fichero: 'QUJD' };
const ID = '11111111-1111-4111-8111-111111111111';

function pedir(metodo: string, body?: unknown, consulta = ''): Request {
  return new Request(`http://x/api/tutoriales${consulta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function leer(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

function codigo(body: Record<string, unknown>): unknown {
  return (body['error'] as Record<string, unknown> | undefined)?.['code'];
}

beforeEach(() => {
  for (const m of [currentSession, listar, leerUno, crear, retocar, borrar, freno]) {
    m.mockReset();
  }
  currentSession.mockResolvedValue(SESION);
  freno.mockResolvedValue(null);
});

describe('la puerta, igual en los cuatro verbos', () => {
  const verbos = [
    ['GET', () => GET(pedir('GET'))],
    ['POST', () => POST(pedir('POST', ENTERA))],
    ['PUT', () => PUT(pedir('PUT', { ...RESUMEN, id: ID }))],
    ['DELETE', () => DELETE(pedir('DELETE', { id: ID }))],
  ] as const;

  it.each(verbos)('sin cuenta, %s contesta 401 y no toca nada', async (_, llamar) => {
    currentSession.mockResolvedValue(null);

    const { status, body } = await leer(await llamar());

    expect(status).toBe(401);
    expect(codigo(body)).toBe('sin-cuenta');
    for (const m of [listar, crear, retocar, borrar]) {
      expect(m).not.toHaveBeenCalled();
    }
  });

  it.each(verbos)('sin un plan que guarde, %s contesta 402', async (_, llamar) => {
    currentSession.mockResolvedValue({ userId: 'u1', account: { plan: 'free' } });

    const { status, body } = await leer(await llamar());

    expect(status).toBe(402);
    expect(codigo(body)).toBe('plan-necesario');
  });

  it('crear y retocar se frenan por cuenta; leer y borrar no', async () => {
    freno.mockResolvedValue(new Response('{}', { status: 429 }));
    listar.mockResolvedValue([]);
    borrar.mockResolvedValue('ok');

    expect((await POST(pedir('POST', ENTERA))).status).toBe(429);
    expect((await PUT(pedir('PUT', { ...RESUMEN, id: ID }))).status).toBe(429);
    expect((await GET(pedir('GET'))).status).toBe(200);
    expect((await DELETE(pedir('DELETE', { id: ID }))).status).toBe(200);
    expect(freno).toHaveBeenCalledWith('tutoriales', 'u1', expect.anything());
  });
});

describe('leer', () => {
  it('la lista viene sin tablaturas', async () => {
    listar.mockResolvedValue([{ ...RESUMEN, id: ID, updatedAt: 1 }]);

    const { status, body } = await leer(await GET(pedir('GET')));

    expect(status).toBe(200);
    expect(body['tutoriales']).toEqual([{ ...RESUMEN, id: ID, updatedAt: 1 }]);
    expect(listar).toHaveBeenCalledWith('u1');
  });

  it('si la lista no se puede leer, lo dice', async () => {
    listar.mockResolvedValue(null);

    expect((await GET(pedir('GET'))).status).toBe(502);
  });

  it('con su identificador, una viene entera', async () => {
    leerUno.mockResolvedValue({ kind: 'ok', tutorial: { ...ENTERA, id: ID, updatedAt: 1 } });

    const { body } = await leer(await GET(pedir('GET', undefined, `?id=${ID}`)));

    expect((body['tutorial'] as Record<string, unknown>)['fichero']).toBe('QUJD');
    expect(leerUno).toHaveBeenCalledWith('u1', ID);
  });

  it.each([
    ['no-existe', 404],
    ['error', 502],
  ])('una que da «%s» contesta %i', async (kind, status) => {
    leerUno.mockResolvedValue({ kind });

    expect((await GET(pedir('GET', undefined, `?id=${ID}`))).status).toBe(status);
  });
});

describe('crear', () => {
  it('guarda una entera y no se cree el identificador del cuerpo', async () => {
    crear.mockResolvedValue({ kind: 'ok', tutorial: { ...RESUMEN, id: ID, updatedAt: 1 } });

    const { status, body } = await leer(await POST(pedir('POST', { ...ENTERA, id: 'colado' })));

    expect(status).toBe(200);
    expect((body['tutorial'] as Record<string, unknown>)['id']).toBe(ID);
    expect(crear).toHaveBeenCalledWith('u1', expect.objectContaining({ id: 'nueva' }));
  });

  it('sin tablatura no hay nada que guardar', async () => {
    const { status, body } = await leer(await POST(pedir('POST', RESUMEN)));

    expect(status).toBe(400);
    expect(codigo(body)).toBe('incompleta');
    expect(crear).not.toHaveBeenCalled();
  });

  it('cuando no caben más, dice cuántas caben', async () => {
    crear.mockResolvedValue({ kind: 'llena' });

    const { status, body } = await leer(await POST(pedir('POST', ENTERA)));

    expect(status).toBe(409);
    expect((body['error'] as Record<string, string>)['message']).toContain(String(MAX_TUTORIALES));
  });

  it('si la base falla, lo dice', async () => {
    crear.mockResolvedValue({ kind: 'error' });

    expect((await POST(pedir('POST', ENTERA))).status).toBe(502);
  });
});

describe('retocar', () => {
  it('escribe el título, el vídeo y la coincidencia, sin tablatura', async () => {
    retocar.mockResolvedValue({ kind: 'ok', tutorial: { ...RESUMEN, id: ID, updatedAt: 2 } });

    const res = await PUT(pedir('PUT', { ...RESUMEN, id: ID, inicioMs: 1250 }));

    expect(res.status).toBe(200);
    expect(retocar).toHaveBeenCalledWith('u1', expect.objectContaining({ id: ID, inicioMs: 1250 }));
    expect(retocar.mock.calls[0]?.[1]).not.toHaveProperty('fichero');
  });

  // Cambiar de pista (adr/0240): la tablatura viaja, y se mide como al crearla.
  it('con tablatura, la escribe también', async () => {
    retocar.mockResolvedValue({ kind: 'ok', tutorial: { ...RESUMEN, id: ID, updatedAt: 2 } });

    const res = await PUT(pedir('PUT', { ...ENTERA, id: ID }));

    expect(res.status).toBe(200);
    expect(retocar).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ id: ID, fichero: 'QUJD' }),
    );
  });

  it('con una tablatura que no vale no escribe nada: no deja la de antes diciendo que sí', async () => {
    expect((await PUT(pedir('PUT', { ...RESUMEN, id: ID, fichero: 'no es base64' }))).status).toBe(
      400,
    );
    expect(retocar).not.toHaveBeenCalled();
  });

  it('sin identificador no hay a quién retocar', async () => {
    expect((await PUT(pedir('PUT', RESUMEN))).status).toBe(404);
    expect(retocar).not.toHaveBeenCalled();
  });

  it('con datos que no valen, no escribe', async () => {
    expect((await PUT(pedir('PUT', { ...RESUMEN, id: ID, ritmo: 40 }))).status).toBe(400);
  });

  it('la que no es tuya no está', async () => {
    retocar.mockResolvedValue({ kind: 'no-existe' });

    expect((await PUT(pedir('PUT', { ...RESUMEN, id: ID }))).status).toBe(404);
  });
});

describe('borrar', () => {
  it.each([
    ['ok', 200],
    ['no-existe', 404],
    ['error', 502],
  ])('un borrado que da «%s» contesta %i', async (resultado, status) => {
    borrar.mockResolvedValue(resultado);

    expect((await DELETE(pedir('DELETE', { id: ID }))).status).toBe(status);
    expect(borrar).toHaveBeenCalledWith('u1', ID);
  });
});
