import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { MAX_TUTORIALES, type Tutorial } from '@core/tutorial';

import { levantarBaseDePrueba, type BaseDePrueba } from './db/para-tests';
import type * as Repo from './tutoriales-repo';
import type * as Users from './users';

/**
 * Contra una base de verdad, por lo mismo que `repos.test.ts`: lo que aquí puede
 * fallar es un filtro por cuenta que falta o dos guardados a la vez, y eso no lo
 * ve un doble.
 */

let base: BaseDePrueba;
let repo: typeof Repo;
let users: typeof Users;

beforeAll(async () => {
  base = await levantarBaseDePrueba();
  [repo, users] = await Promise.all([import('./tutoriales-repo'), import('./users')]);
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.limpiar();
});

async function cuenta(email = 'a@b.c'): Promise<string> {
  const result = await users.createUser({ mayorDe14: true, email, password: 'unaContrasenaLarga' });
  if (result.kind !== 'ok') {
    throw new Error(result.kind);
  }
  return result.user.id;
}

const UN_ID = '00000000-0000-4000-8000-000000000000';

const CANCION: Tutorial = {
  id: 'nueva',
  titulo: 'La de prueba',
  video: 'aqz-KE-bpKQ',
  inicioMs: 1234,
  ritmo: 1.002,
  updatedAt: 0,
  fichero: 'QUJD',
};

async function crear(userId: string, titulo = CANCION.titulo): Promise<string> {
  const creada = await repo.crearTutorial(userId, { ...CANCION, titulo });
  if (creada.kind !== 'ok') {
    throw new Error(creada.kind);
  }
  return creada.tutorial.id;
}

describe('guardar y leer', () => {
  it('lo guardado vuelve igual, y la lista no trae la tablatura', async () => {
    const userId = await cuenta();
    const id = await crear(userId);

    const lista = await repo.listarTutoriales(userId);
    expect(lista).toHaveLength(1);
    expect(lista?.[0]).toMatchObject({ id, titulo: 'La de prueba', inicioMs: 1234, ritmo: 1.002 });
    expect(lista?.[0]).not.toHaveProperty('fichero');

    const leida = await repo.leerTutorial(userId, id);
    expect(leida.kind === 'ok' && leida.tutorial.fichero).toBe('QUJD');
  });

  it('retocar cambia la coincidencia y deja la tablatura', async () => {
    const userId = await cuenta();
    const id = await crear(userId);

    const retocada = await repo.retocarTutorial(userId, {
      ...CANCION,
      id,
      titulo: 'Otro título',
      inicioMs: 2000.4,
      ritmo: 0.998,
    });

    expect(retocada.kind === 'ok' && retocada.tutorial).toMatchObject({
      titulo: 'Otro título',
      inicioMs: 2000,
      ritmo: 0.998,
    });
    const leida = await repo.leerTutorial(userId, id);
    expect(leida.kind === 'ok' && leida.tutorial.fichero).toBe('QUJD');
  });

  it('retocar con tablatura la cambia: es cambiar de pista', async () => {
    const userId = await cuenta();
    const id = await crear(userId);

    const retocada = await repo.retocarTutorial(userId, { ...CANCION, id, fichero: 'REVG' });

    expect(retocada.kind).toBe('ok');
    const leida = await repo.leerTutorial(userId, id);
    expect(leida.kind === 'ok' && leida.tutorial.fichero).toBe('REVG');
  });

  it('los puntos de coincidencia van y vuelven, y sin ninguno no hay campo', async () => {
    const userId = await cuenta();
    const puntos = [{ compas: 9, tabMs: 16_000, videoMs: 21_000 }];

    const creada = await repo.crearTutorial(userId, { ...CANCION, puntos });
    if (creada.kind !== 'ok') {
      throw new Error(creada.kind);
    }
    expect(creada.tutorial.puntos).toEqual(puntos);
    const leida = await repo.leerTutorial(userId, creada.tutorial.id);
    expect(leida.kind === 'ok' && leida.tutorial.puntos).toEqual(puntos);

    const retocada = await repo.retocarTutorial(userId, { ...CANCION, id: creada.tutorial.id });
    expect(retocada.kind === 'ok' && retocada.tutorial).not.toHaveProperty('puntos');
  });

  it('borrar la quita', async () => {
    const userId = await cuenta();
    const id = await crear(userId);

    expect(await repo.borrarTutorial(userId, id)).toBe('ok');
    expect(await repo.listarTutoriales(userId)).toHaveLength(0);
  });
});

describe('lo de otra cuenta', () => {
  it('ni se lista, ni se lee, ni se retoca, ni se borra', async () => {
    const mia = await cuenta('mia@b.c');
    const tuya = await cuenta('tuya@b.c');
    const id = await crear(mia);

    expect(await repo.listarTutoriales(tuya)).toHaveLength(0);
    expect((await repo.leerTutorial(tuya, id)).kind).toBe('no-existe');
    expect((await repo.retocarTutorial(tuya, { ...CANCION, id, titulo: 'Robada' })).kind).toBe(
      'no-existe',
    );
    expect(await repo.borrarTutorial(tuya, id)).toBe('no-existe');
    expect((await repo.listarTutoriales(mia))?.[0]?.titulo).toBe('La de prueba');
  });

  it('un identificador sin forma no llega a la base', async () => {
    const userId = await cuenta();

    expect((await repo.leerTutorial(userId, 42)).kind).toBe('no-existe');
    expect((await repo.retocarTutorial(userId, { ...CANCION, id: '' })).kind).toBe('no-existe');
    expect(await repo.borrarTutorial(userId, null)).toBe('no-existe');
    expect((await repo.leerTutorial(userId, UN_ID)).kind).toBe('no-existe');
    expect(await repo.borrarTutorial(userId, UN_ID)).toBe('no-existe');
  });
});

describe('el tope', () => {
  it('no caben más de las que caben, tampoco guardando a la vez', async () => {
    const userId = await cuenta();
    for (let i = 0; i < MAX_TUTORIALES - 1; i += 1) {
      await crear(userId, `La ${i}`);
    }

    const aLaVez = await Promise.all(
      [1, 2, 3].map((i) => repo.crearTutorial(userId, { ...CANCION, titulo: `A la vez ${i}` })),
    );

    expect(aLaVez.filter((r) => r.kind === 'ok')).toHaveLength(1);
    expect(aLaVez.filter((r) => r.kind === 'llena')).toHaveLength(2);
    expect(await repo.listarTutoriales(userId)).toHaveLength(MAX_TUTORIALES);
  });
});

describe('cuando la base no está', () => {
  it('sin base de datos, ninguna función finge que ha ido bien', async () => {
    const guardada = process.env['DATABASE_URL'];
    delete process.env['DATABASE_URL'];
    try {
      expect(await repo.listarTutoriales('u1')).toBeNull();
      expect((await repo.leerTutorial('u1', UN_ID)).kind).toBe('error');
      expect((await repo.crearTutorial('u1', CANCION)).kind).toBe('error');
      expect((await repo.retocarTutorial('u1', { ...CANCION, id: UN_ID })).kind).toBe('error');
      expect(await repo.borrarTutorial('u1', UN_ID)).toBe('error');
    } finally {
      process.env['DATABASE_URL'] = guardada;
    }
  });

  it('con la base rota, tampoco', async () => {
    const userId = await cuenta();
    await base.ejecutar('alter table tutoriales rename to tutoriales_escondida');
    try {
      expect(await repo.listarTutoriales(userId)).toBeNull();
      expect((await repo.leerTutorial(userId, UN_ID)).kind).toBe('error');
      expect((await repo.crearTutorial(userId, CANCION)).kind).toBe('error');
      expect((await repo.retocarTutorial(userId, { ...CANCION, id: UN_ID })).kind).toBe('error');
      expect(await repo.borrarTutorial(userId, UN_ID)).toBe('error');
    } finally {
      await base.ejecutar('alter table tutoriales_escondida rename to tutoriales');
    }
  });
});
