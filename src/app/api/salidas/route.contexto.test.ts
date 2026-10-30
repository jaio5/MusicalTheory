import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Music from '@core/music';

/**
 * **El mismo contexto en todos los sitios que construyen el menú.**
 *
 * La ruta construye el menú al leer la petición, al contestar y al validar, y cada
 * idea va por su número. Si uno de esos sitios se olvidara del contexto —el estilo,
 * las especies, el punteo—, su menú sería otro y el número señalaría otra salida.
 *
 * Aquí el generador es de mentira: lo que se comprueba no es qué salidas salen,
 * sino con qué se pidieron.
 */

const salidasPosibles = vi.fn();

vi.mock('@server/entitlements', () => ({
  spendAi: async () => ({ kind: 'ok', account: {}, leftMonth: 10, reserva: null }),
  currentSession: async () => ({
    userId: crypto.randomUUID(),
    account: { correo: 'confirmado', plan: 'medio' },
  }),
}));
vi.mock('@core/music', async (original) => ({
  ...(await original<typeof Music>()),
  salidasPosibles: (...args: unknown[]) => salidasPosibles(...args),
}));

const { POST } = await import('./route');

/** Un menú de dos salidas que continúan, como lo construiría el dominio. */
const MENU: Music.SalidaPosible[] = ['V I', 'IV I'].map((cierre) => ({
  path: 'seguir',
  nombre: `Cierre ${cierre}`,
  que: `Añade un cierre, ${cierre}.`,
  colores: ['cierra'],
  secciones: [
    {
      name: 'Lo que llevas',
      yours: true,
      steps: [
        { degree: 'I', beats: 4, move: null },
        { degree: 'vi', beats: 4, move: null },
      ],
    },
    {
      name: 'Cierre',
      yours: false,
      steps: cierre.split(' ').map((degree) => ({
        degree: degree as Music.DegreeSymbol,
        beats: 4,
        move: null,
      })),
    },
  ],
}));

/** Una petición con todo el contexto que puede llevar. */
const CON_CONTEXTO = {
  key: { tonic: 'C', mode: 'major' },
  kind: 'continuar',
  role: 'estribillo',
  estilo: 'blues',
  pulsosPorCompas: 3,
  progression: [
    { degree: 'I', beats: 4, especie: 'dominant7', notas: [{ nota: 4, fuerte: true }] },
    { degree: 'vi', beats: 4, heard: true },
  ],
};

const CONTEXTO: Music.ContextoDeSalidas = {
  estilo: 'blues',
  pulsosPorCompas: 3,
  papel: 'estribillo',
  especies: ['dominant7', null],
  dudosos: [false, true],
  melodia: [[{ nota: 4, fuerte: true }], []],
};

let direccion = 0;
function pedir(body: unknown): Request {
  direccion += 1;
  return new Request('http://x/api/salidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.7.0.${direccion}` },
    body: JSON.stringify(body),
  });
}

/** El contexto con el que se pidió cada menú. */
function contextos(): unknown[] {
  return salidasPosibles.mock.calls.map((llamada) => llamada[3]);
}

beforeEach(() => {
  salidasPosibles.mockReset();
  salidasPosibles.mockReturnValue(MENU);
});

describe('el contexto llega al menú', () => {
  it('al leer, al contestar y al validar, el mismo', async () => {
    const res = await POST(pedir(CON_CONTEXTO));
    const body = (await res.json()) as { versions: { title: string; nombre: string }[] };

    expect(res.status).toBe(200);
    // En llano, y el de oficio aparte.
    expect(body.versions.map((v) => v.nombre)).toEqual(['Cierre V I', 'Cierre IV I']);
    expect(body.versions.map((v) => v.title)).toEqual([
      'Sigue y cierra en casa, pasando por G',
      'Sigue y cierra en casa, pasando por F',
    ]);
    expect(contextos().length).toBeGreaterThanOrEqual(3);
    for (const contexto of contextos()) {
      expect(contexto).toEqual(CONTEXTO);
    }
  });

  // Los nombres los escribe quien compone: son texto libre y no llegan a ningún sitio.
  it('el nombre de la parte no llega, aunque lo manden', async () => {
    await POST(pedir({ ...CON_CONTEXTO, nombre: 'Mi estribillo', name: 'Mi estribillo' }));

    expect(JSON.stringify(salidasPosibles.mock.calls)).not.toContain('Mi estribillo');
  });
});
