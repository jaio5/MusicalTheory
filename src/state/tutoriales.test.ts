import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  borrarTutorial,
  crearTutorial,
  retocarTutorial,
  traerTutorial,
  traerTutoriales,
} from './tutoriales';

const ID = '11111111-1111-4111-8111-111111111111';
const RESUMEN = { id: ID, titulo: 'La de prueba', video: 'aqz-KE-bpKQ', inicioMs: 1200, ritmo: 1 };
const fetchFalso = vi.fn();

function contesta(cuerpo: unknown, status = 200): void {
  fetchFalso.mockResolvedValue(
    new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status }),
  );
}

beforeEach(() => {
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('traer la lista', () => {
  it('trae las que se dejan leer y se cae la que no', async () => {
    contesta({
      tutoriales: [
        { ...RESUMEN, updatedAt: 5 },
        { id: 'x', titulo: '' },
        { ...RESUMEN, id: 7 },
        RESUMEN,
      ],
    });

    const traidas = await traerTutoriales();

    expect(traidas).toEqual({
      ok: true,
      valor: [
        { ...RESUMEN, updatedAt: 5 },
        { ...RESUMEN, updatedAt: 0 },
      ],
    });
    expect(fetchFalso).toHaveBeenCalledWith('/api/tutoriales', {});
  });

  it('si no viene una lista, lo dice', async () => {
    contesta({ tutoriales: 'ninguna' });

    expect(await traerTutoriales()).toMatchObject({ ok: false, code: null });
  });

  it('un error del servidor llega con su código y su frase', async () => {
    contesta({ error: { code: 'sin-cuenta', message: 'Entra con tu cuenta.' } }, 401);

    expect(await traerTutoriales()).toEqual({
      ok: false,
      code: 'sin-cuenta',
      message: 'Entra con tu cuenta.',
    });
  });

  it('un error sin cuerpo que se entienda lleva una frase de respaldo', async () => {
    contesta('<html>', 500);

    const traidas = await traerTutoriales();

    expect(traidas.ok).toBe(false);
    expect(!traidas.ok && traidas.message).not.toBe('');
  });

  it('sin red no lanza: lo dice', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'));

    expect(await traerTutoriales()).toMatchObject({ ok: false, code: null });
  });
});

describe('traer una', () => {
  it('viene con su tablatura', async () => {
    contesta({ tutorial: { ...RESUMEN, updatedAt: 9, fichero: 'QUJD' } });

    expect(await traerTutorial(ID)).toEqual({
      ok: true,
      valor: { ...RESUMEN, updatedAt: 9, fichero: 'QUJD' },
    });
    expect(fetchFalso.mock.calls[0]?.[0]).toBe(`/api/tutoriales?id=${ID}`);
  });

  it('sin fecha, la fecha es cero', async () => {
    contesta({ tutorial: { ...RESUMEN, fichero: 'QUJD' } });

    const traida = await traerTutorial(ID);

    expect(traida.ok && traida.valor.updatedAt).toBe(0);
  });

  it('sin tablatura no es una canción', async () => {
    contesta({ tutorial: RESUMEN });

    expect((await traerTutorial(ID)).ok).toBe(false);
  });

  it('el error del servidor se pasa', async () => {
    contesta({ error: { code: 'no-existe', message: 'Ya no está.' } }, 404);

    expect(await traerTutorial(ID)).toMatchObject({ ok: false, code: 'no-existe' });
  });
});

describe('guardar', () => {
  it('crear manda todo, con la tablatura', async () => {
    contesta({ tutorial: { ...RESUMEN, updatedAt: 3 } });
    const nueva = { titulo: RESUMEN.titulo, video: RESUMEN.video, inicioMs: 1200, ritmo: 1 };

    const creada = await crearTutorial({ ...nueva, fichero: 'QUJD' });

    expect(creada).toEqual({ ok: true, valor: { ...RESUMEN, updatedAt: 3 } });
    const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body as string)).toMatchObject({
      fichero: 'QUJD',
      titulo: 'La de prueba',
    });
  });

  it('retocar manda el resumen, sin tablatura', async () => {
    contesta({ tutorial: { ...RESUMEN, inicioMs: 1250 } });

    const retocada = await retocarTutorial({ ...RESUMEN, inicioMs: 1250, updatedAt: 0 });

    expect(retocada.ok && retocada.valor.inicioMs).toBe(1250);
    const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).not.toHaveProperty('fichero');
  });

  it('si el servidor dice que no, se pasa su frase', async () => {
    contesta({ error: { code: 'llena', message: 'No caben más.' } }, 409);

    expect(await retocarTutorial({ ...RESUMEN, updatedAt: 0 })).toEqual({
      ok: false,
      code: 'llena',
      message: 'No caben más.',
    });
  });

  it('si contesta algo que no es una canción, lo dice', async () => {
    contesta({ tutorial: { id: ID } });

    expect((await retocarTutorial({ ...RESUMEN, updatedAt: 0 })).ok).toBe(false);
  });
});

describe('borrar', () => {
  it('manda el identificador', async () => {
    contesta({ borrada: true });

    expect(await borrarTutorial(ID)).toEqual({ ok: true, valor: true });
    const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('DELETE');
    expect(JSON.parse(init.body as string)).toEqual({ id: ID });
  });

  it('si no se pudo, lo dice', async () => {
    contesta({ error: { code: 'no-existe', message: 'Ya no está.' } }, 404);

    expect(await borrarTutorial(ID)).toMatchObject({ ok: false, message: 'Ya no está.' });
  });
});
